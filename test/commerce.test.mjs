import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Readable} from 'node:stream';
import {createHmac} from 'node:crypto';
import {createBilling} from '../commerce.mjs';
const origin='https://arcade.example';
const config={NF_BILLING_MODE:'test',STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture',STRIPE_PRICE_ID:'price_fixture'};
const now=Math.floor(Date.now()/1000);
function database(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('alpha'),('beta')");
  return db;
}
test('preview has no checkout and refuses incomplete or mixed environments',async t=>{
  const db=database(t);
  const billing=createBilling(db,origin,{},()=>assert.fail('unexpected network call'));
  assert.deepEqual(billing.membership(),{mode:'preview',full:true,manage:false});
  await assert.rejects(billing.payment('alpha','checkout'),{status:409});
  assert.throws(()=>createBilling(db,origin,{NF_BILLING_MODE:'test'}));
  assert.throws(()=>createBilling(db,origin,{...config,NF_BILLING_MODE:'live'}));
  assert.throws(()=>createBilling(db,'http://localhost',{...config,NF_BILLING_MODE:'live',STRIPE_SECRET_KEY:'sk_live_fixture'}));
});
test('hosted checkout, signed events, plan expiry, duplicate checkouts and safe erasure',async t=>{
  const db=database(t);
  const subscription={id:'sub_1',customer:'cus_1',livemode:false,status:'active',metadata:{account:'alpha'},
    items:{data:[{price:{id:config.STRIPE_PRICE_ID},current_period_end:now+86400}]}};
  let opens=[],existing=[],lookups=0;
  const send=async (url,opts)=>{
    const path=new URL(url).pathname;
    assert.equal(opts.headers.Authorization,'Bearer '+config.STRIPE_SECRET_KEY);
    if(path==='/v1/customers')return Response.json({id:'cus_1'});
    if(path==='/v1/subscriptions')return Response.json({data:existing});
    if(path==='/v1/checkout/sessions' && opts.method==='GET')return Response.json({data:opens});
    if(path==='/v1/checkout/sessions'){
      assert.equal(opts.body.get('subscription_data[metadata][account]'),'alpha');
      assert.equal(opts.body.get('line_items[0][price]'),'price_fixture');
      assert.ok(opts.headers['Idempotency-Key']);
      return Response.json({url:'https://checkout.stripe.com/pay'});
    }
    if(path==='/v1/billing_portal/sessions')return Response.json({url:'https://billing.stripe.com/manage'});
    if(path==='/v1/subscriptions/sub_1'){lookups++;return Response.json(subscription);}
    assert.fail(path);
  };
  const billing=createBilling(db,origin,config,send);
  assert.equal(billing.membership('alpha').full,false);
  assert.equal((await billing.payment('alpha','checkout')).url,'https://checkout.stripe.com/pay');
  assert.equal(billing.membership('alpha').full,false);
  const erase=()=>billing.removeAccount('alpha',()=>assert.fail('premature erasure'));
  opens=[{url:'resumed',mode:'subscription',metadata:{plan:config.STRIPE_PRICE_ID}}];
  assert.equal((await billing.payment('alpha','checkout')).url,'resumed');
  await assert.rejects(erase(),{status:409});
  opens=[];existing=[subscription];
  await assert.rejects(erase(),{status:409});
  await assert.rejects(billing.payment('alpha','checkout'),{status:409});
  function webhook(id,change={},time=now,secret=config.STRIPE_WEBHOOK_SECRET){
    const raw=Buffer.from(JSON.stringify({id,livemode:false,created:now,type:'customer.subscription.updated',
      data:{object:{id:'sub_1',customer:'cus_1'}},...change}));
    const sign=createHmac('sha256',secret).update(time+'.').update(raw).digest('hex');
    const req=Readable.from([raw]);
    req.headers={'stripe-signature':'t='+time+',v1='+sign};
    return billing.webhook(req);
  }
  await assert.rejects(webhook('bad',{},now,'other'),{status:400});
  await assert.rejects(webhook('bad',{},now-301),{status:400});
  await assert.rejects(webhook('bad',{livemode:true}),{status:400});
  assert.equal(lookups,0);
  await webhook('a',{type:'checkout.session.completed',data:{object:{customer:'cus_1',subscription:'sub_1'}}});
  await webhook('a');
  assert.equal(lookups,1);
  assert.equal(billing.membership('alpha').full,true);
  assert.equal(billing.membership('beta').full,false);
  assert.equal((await billing.payment('alpha','portal')).url,'https://billing.stripe.com/manage');
  await assert.rejects(erase(),{status:409});
  subscription.items.data[0].price.id='price_other';
  await webhook('b');
  assert.equal(billing.membership('alpha').full,false);
  subscription.items.data[0].price.id='price_fixture';
  subscription.items.data[0].current_period_end=now-10;
  await webhook('c');
  assert.equal(billing.membership('alpha').full,false);
  subscription.status='canceled';
  await webhook('d',{type:'customer.subscription.deleted'});
  assert.equal(billing.membership('alpha').manage,false);
  let removed=false;
  await billing.removeAccount('alpha',()=>{removed=true;});
  assert.equal(removed,true);
});
