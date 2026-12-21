import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {Readable} from 'node:stream';
import {createHmac} from 'node:crypto';
import {createBilling} from '../commerce.mjs';
const origin='https://arcade.example';
const config={NF_BILLING_MODE:'test',STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture',STRIPE_PRICE_ID:'price_fixture'};
const dual={...config,STRIPE_ANNUAL_PRICE_ID:'price_year'};
function fixturePrice(annual){
  return {id:annual?dual.STRIPE_ANNUAL_PRICE_ID:config.STRIPE_PRICE_ID,
    active:true,livemode:false,currency:'aud',unit_amount:annual?4699:999,type:'recurring',
    recurring:{interval:annual?'year':'month',interval_count:1,usage_type:'licensed'}};
}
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
  await assert.rejects(billing.payment('alpha','checkout','annual'),{status:409});
  await assert.rejects(billing.payment('alpha','portal'),{status:409});
  assert.throws(()=>createBilling(db,origin,{NF_BILLING_MODE:'test'}));
  assert.throws(()=>createBilling(db,origin,{...config,NF_BILLING_MODE:'live'}));
  assert.throws(()=>createBilling(db,'http://localhost',{...config,NF_BILLING_MODE:'live',STRIPE_SECRET_KEY:'sk_live_fixture'}));
  for(const bad of ['bad',config.STRIPE_PRICE_ID])
    assert.throws(()=>createBilling(db,origin,{...config,STRIPE_ANNUAL_PRICE_ID:bad}));
});
test('only configured plan names are accepted, never arbitrary price IDs',async t=>{
  const db=database(t);
  const billing=createBilling(db,origin,config,()=>assert.fail('unexpected network call'));
  assert.deepEqual(billing.membership(),{mode:'test',full:false,manage:false,annualAvailable:false});
  await assert.rejects(billing.payment('alpha','checkout','annual'),{status:409});
  for(const invalid of [null,'','year','price_fixture','__proto__',{},['monthly'],true])
    await assert.rejects(billing.payment('alpha','checkout',invalid),{status:400});
});
test('a mismatched Stripe offer cannot create a customer or start checkout',async t=>{
  const db=database(t);
  for(const plan of ['monthly','annual']){
    const price=fixturePrice(plan==='annual');
    for(const change of [{currency:'usd'},{unit_amount:100},{active:false},{livemode:true},
        {id:'price_other'},{type:'one_time'},{recurring:null},{transform_quantity:{divide_by:2}},
        {recurring:{...price.recurring,interval:plan==='annual'?'month':'year'}},
        {recurring:{...price.recurring,interval_count:3}},{recurring:{...price.recurring,usage_type:'metered'}}]){
      const billing=createBilling(db,origin,dual,async(url,opts)=>{
        assert.equal(new URL(url).pathname,'/v1/prices/'+price.id);
        assert.equal(opts.method,'GET');
        return Response.json({...price,...change});
      });
      await assert.rejects(billing.payment('alpha','checkout',plan),{status:409});
    }
  }
});
for(const annual of [false,true])test((annual?'Annual':'Monthly')+' checkout, signed events, expiry, duplicate checkouts and safe erasure',async t=>{
  const db=database(t);
  const price=fixturePrice(annual);
  const plan=annual?'annual':undefined;
  const subscription={id:'sub_1',customer:'cus_1',livemode:false,status:'active',metadata:{account:'alpha'},latest_invoice:{status:'paid'},
    items:{data:[{price:{id:price.id},current_period_end:now+86400}]}};
  let opens=[],existing=[],lookups=0;
  const send=async (url,opts)=>{
    const path=new URL(url).pathname;
    assert.equal(opts.headers.Authorization,'Bearer '+config.STRIPE_SECRET_KEY);
    if(path==='/v1/prices/'+price.id)return Response.json(price);
    if(path==='/v1/customers')return Response.json({id:'cus_1'});
    if(path==='/v1/subscriptions')return Response.json({data:existing});
    if(path==='/v1/checkout/sessions' && opts.method==='GET')return Response.json({data:opens});
    if(path==='/v1/checkout/sessions'){
      assert.equal(opts.body.get('subscription_data[metadata][account]'),'alpha');
      assert.equal(opts.body.get('line_items[0][price]'),price.id);
      assert.equal(opts.body.get('metadata[plan]'),price.id);
      assert.ok(opts.headers['Idempotency-Key']);
      return Response.json({url:'https://checkout.stripe.com/pay'});
    }
    if(path==='/v1/billing_portal/sessions')return Response.json({url:'https://billing.stripe.com/manage'});
    if(path==='/v1/subscriptions/sub_1'){lookups++;return Response.json(subscription);}
    assert.fail(path);
  };
  const billing=createBilling(db,origin,annual?dual:config,send);
  assert.equal(billing.membership().annualAvailable,annual);
  assert.equal(billing.membership('alpha').full,false);
  assert.equal((await billing.payment('alpha','checkout',plan)).url,'https://checkout.stripe.com/pay');
  assert.equal(billing.membership('alpha').full,false);
  const erase=()=>billing.removeAccount('alpha',()=>assert.fail('premature erasure'));
  opens=[{url:'wrong',mode:'subscription',metadata:{plan:fixturePrice(!annual).id}}];
  await assert.rejects(billing.payment('alpha','checkout',plan),{status:409});
  opens=[{url:'resumed',mode:'subscription',metadata:{plan:price.id}}];
  assert.equal((await billing.payment('alpha','checkout',plan)).url,'resumed');
  await assert.rejects(erase(),{status:409});
  opens=[];existing=[subscription];
  await assert.rejects(erase(),{status:409});
  await assert.rejects(billing.payment('alpha','checkout',plan),{status:409});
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
  await webhook('a',{type:'checkout.session.completed',data:{object:{mode:'subscription',payment_status:'paid',customer:'cus_1',subscription:'sub_1'}}});
  await webhook('a');
  assert.equal(lookups,1);
  assert.equal(billing.membership('alpha').full,true);
  assert.equal(db.prepare('SELECT price FROM subscriptions').get().price,price.id);
  if(annual){
    await assert.rejects(billing.payment('alpha','checkout','monthly'),{status:409});
    subscription.items.data[0].price.id=config.STRIPE_PRICE_ID;
    await webhook('changed');
    assert.equal(billing.membership('alpha').full,true);
    assert.equal(db.prepare('SELECT price FROM subscriptions').get().price,config.STRIPE_PRICE_ID);
  }
  assert.equal(billing.membership('beta').full,false);
  assert.equal((await billing.payment('alpha','portal')).url,'https://billing.stripe.com/manage');
  await assert.rejects(erase(),{status:409});
  subscription.items.data[0].price.id='price_other';
  await webhook('b');
  assert.equal(billing.membership('alpha').full,false);
  subscription.items.data[0].price.id=price.id;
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
