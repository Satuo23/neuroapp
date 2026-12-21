import test from 'node:test';
import assert from 'node:assert/strict';
import {createHmac} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {Readable} from 'node:stream';
import {createBilling} from '../commerce.mjs';

const origin='https://staging.example';
const config={NF_BILLING_MODE:'test',STRIPE_SECRET_KEY:'rk_test_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture',
  STRIPE_PRICE_ID:'price_month',STRIPE_ANNUAL_PRICE_ID:'price_year',STRIPE_AUTOMATIC_TAX:'true',
  STRIPE_PORTAL_CONFIGURATION_ID:'bpc_fixture'};
const stamp=()=>Math.floor(Date.now()/1000);
function database(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec("CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('alpha'),('beta')");
  return db;
}

test('sandbox accepts restricted and standard test keys only',t=>{
  const db=database(t);
  const build=key=>createBilling(db,origin,{...config,STRIPE_SECRET_KEY:key},()=>assert.fail('unexpected call'));
  for(const key of ['rk_test_fixture','sk_test_fixture'])assert.equal(build(key).membership().mode,'test');
  for(const key of ['rk_live_fixture','sk_live_fixture','pk_test_fixture','invalid'])assert.throws(()=>build(key));
});

function sandbox(t,reviewLookup){
  const offer={id:config.STRIPE_ANNUAL_PRICE_ID,active:true,livemode:false,currency:'aud',unit_amount:4699,
    type:'recurring',recurring:{interval:'year',interval_count:1,usage_type:'licensed'},tax_behavior:'exclusive'};
  const sub={id:'sub_1',customer:'cus_1',livemode:false,status:'active',metadata:{account:'alpha'},
    latest_invoice:{id:'in_1',status:'paid'},items:{data:[{price:offer,current_period_end:stamp()+86400}]}};
  const posts={},db=database(t);
  const billing=createBilling(db,origin,config,async (url,opts)=>{
    const {pathname,searchParams}=new URL(url);
    assert.equal(opts.headers.Authorization,'Bearer '+config.STRIPE_SECRET_KEY);
    if(opts.method==='POST')posts[pathname]=Object.fromEntries(opts.body);
    if(pathname==='/v1/prices/'+offer.id)return Response.json(offer);
    if(pathname==='/v1/customers')return Response.json({id:sub.customer});
    if(pathname==='/v1/subscriptions/'+sub.id){
      assert.ok([...searchParams.values()].includes('latest_invoice'));
      return Response.json(sub);
    }
    if(pathname==='/v1/subscriptions'||(pathname==='/v1/checkout/sessions'&&opts.method==='GET'))
      return Response.json({data:[],has_more:false});
    if(pathname==='/v1/checkout/sessions')return Response.json({url:'https://checkout.stripe.com/fixture'});
    if(pathname==='/v1/billing_portal/sessions')return Response.json({url:'https://billing.stripe.com/fixture'});
    if(reviewLookup && opts.method==='GET')return Response.json(reviewLookup(pathname,searchParams));
    assert.fail(pathname);
  });
  let seq=0;
  function event(type,object,id='evt_'+(++seq)){
    const time=stamp();
    const raw=Buffer.from(JSON.stringify({id,type,created:time,livemode:false,
      data:{object:{customer:sub.customer,...object}}}));
    const signature=createHmac('sha256',config.STRIPE_WEBHOOK_SECRET).update(time+'.').update(raw).digest('hex');
    const req=Readable.from([raw]);
    req.headers={'stripe-signature':'t='+time+',v1='+signature};
    return billing.webhook(req);
  }
  return {db,offer,sub,posts,billing,event,checkout:()=>billing.payment('alpha','checkout','annual'),
    full:()=>billing.membership('alpha').full};
}

test('exclusive annual price, automatic tax and the configured customer portal',async t=>{
  const {offer,posts,billing,checkout,full}=sandbox(t);
  for(const behavior of ['inclusive','unspecified',undefined]){
    offer.tax_behavior=behavior;
    await assert.rejects(checkout(),{status:409});
    assert.deepEqual(posts,{});
  }
  offer.tax_behavior='exclusive';
  await checkout();
  const session=posts['/v1/checkout/sessions'];
  assert.equal(session.mode,'subscription');
  assert.equal(session['line_items[0][price]'],offer.id);
  assert.equal(session['automatic_tax[enabled]'],'true');
  assert.equal(session['customer_update[address]'],'auto');
  assert.equal(full(),false);
  await billing.payment('alpha','portal');
  const portal=posts['/v1/billing_portal/sessions'];
  assert.equal(portal.configuration,config.STRIPE_PORTAL_CONFIGURATION_ID);
  assert.equal(portal.customer,'cus_1');
});

test('signed invoice events resolve the subscription and follow its current payment state',async t=>{
  const {sub,billing,checkout,event,full}=sandbox(t);
  await checkout();
  const invoice={id:'in_1',parent:{type:'subscription_details',subscription_details:{subscription:sub.id}}};
  await event('invoice.paid',{...invoice,status:'paid'});
  assert.equal(full(),true);
  assert.equal(billing.membership('beta').full,false);
  sub.status='past_due';
  sub.latest_invoice={id:'in_2',status:'open'};
  await event('invoice.payment_failed',{...invoice,id:'in_2',status:'open'});
  assert.equal(full(),false);
  assert.equal(billing.membership('alpha').manage,true);
  await event('invoice.paid',{...invoice,status:'paid'});
  assert.equal(full(),false);
});

test('a delayed checkout cannot unlock access until payment succeeds',async t=>{
  const {sub,checkout,event,full}=sandbox(t);
  await checkout();
  const session={id:'cs_test_fixture',mode:'subscription',subscription:sub.id};
  for(const payment_status of ['unpaid',undefined]){
    await event('checkout.session.completed',{...session,payment_status});
    assert.equal(full(),false);
  }
  await event('checkout.session.async_payment_succeeded',{...session,payment_status:'paid'});
  assert.equal(full(),true);
});

test('active subscriptions require an expanded paid invoice, while trials can start without one',async t=>{
  const {sub,checkout,event,full}=sandbox(t);
  await checkout();
  for(const invoice of [null,'in_1',{id:'in_1',status:'open'}]){
    sub.latest_invoice=invoice;
    await event('customer.subscription.updated',{id:sub.id});
    assert.equal(full(),false);
  }
  sub.status='trialing';
  sub.latest_invoice=null;
  await event('customer.subscription.updated',{id:sub.id});
  assert.equal(full(),true);
});

function paidInvoice(id){
  return {id,customer:'cus_1',livemode:false,status:'paid',
    parent:{type:'subscription_details',subscription_details:{subscription:'sub_1'}}};
}

test('refund, dispute and Radar events queue each matching invoice once without cancelling Pro',async t=>{
  let charges=0,pages=0,lookups=0;
  const {db,checkout,event,full}=sandbox(t,(path,query)=>{
    if(path==='/v1/charges/ch_1'){charges++;return {payment_intent:{id:'pi_1'}};}
    if(path==='/v1/invoices/in_2'){lookups++;return paidInvoice('in_2');}
    assert.equal(path,'/v1/invoice_payments');
    assert.equal(query.get('payment[type]'),'payment_intent');
    assert.equal(query.get('payment[payment_intent]'),'pi_1');
    assert.equal(query.get('status'),'paid');
    assert.equal(query.get('expand[]'),'data.invoice');
    pages++;
    if(!query.has('starting_after'))return {has_more:true,data:[
      {id:'inpay_other',invoice:{...paidInvoice('in_other'),customer:'cus_other'}},
      {id:'inpay_live',invoice:{...paidInvoice('in_live'),livemode:true}},
      {id:'inpay_1',invoice:paidInvoice('in_1')}]};
    assert.equal(query.get('starting_after'),'inpay_1');
    return {has_more:false,data:[{id:'inpay_2',invoice:'in_2'},{id:'inpay_3',invoice:paidInvoice('in_1')}]};
  });
  await checkout();
  await event('invoice.paid',paidInvoice('in_1'));
  const cases=[
    ['charge.refunded',{id:'ch_1',payment_intent:'pi_1',amount_refunded:200}],
    ['charge.dispute.created',{id:'dp_1',charge:'ch_1',payment_intent:{id:'pi_1'}}],
    ['radar.early_fraud_warning.created',{id:'issfr_1',charge:{id:'ch_1'}}]
  ];
  for(const [index,[reason,object]] of cases.entries()){
    const id='evt_review_'+index;
    await event(reason,object,id);
    await event(reason,object,id);
    const rows=db.prepare('SELECT * FROM stripe_reviews WHERE event=? ORDER BY invoice').all(id);
    assert.deepEqual(rows.map(r=>[r.invoice,r.subscription,r.reason]),[['in_1','sub_1',reason],['in_2','sub_1',reason]]);
    assert.equal(full(),true);
  }
  assert.deepEqual([charges,pages,lookups],[1,6,3]);
});

test('incomplete payment history and pending subscription sync allow the same event to retry',async t=>{
  let broken=true;
  const {checkout,db,event}=sandbox(t,path=>{
    assert.equal(path,'/v1/invoice_payments');
    return {has_more:broken,data:broken?[]:[{id:'inpay_1',invoice:paidInvoice('in_1')}]};
  });
  await checkout();
  const retry=()=>event('charge.refunded',{id:'ch_1',payment_intent:'pi_1'},'evt_retry');
  const recorded=()=>db.prepare("SELECT COUNT(*) AS n FROM stripe_events WHERE id='evt_retry'").get().n;
  await assert.rejects(retry(),{status:502});
  assert.equal(recorded(),0);
  broken=false;
  await assert.rejects(retry(),{status:503});
  assert.equal(recorded(),0);
  await event('invoice.paid',paidInvoice('in_1'));
  await retry();
  assert.equal(recorded(),1);
  assert.equal(db.prepare("SELECT invoice FROM stripe_reviews WHERE event='evt_retry'").get().invoice,'in_1');
});

test('an invoice must belong to the same customer as the subscription',async t=>{
  const {db,event,checkout}=sandbox(t,()=>({has_more:false,data:[
    {id:'inpay_x',invoice:{...paidInvoice('in_mismatch'),customer:'cus_2'}}]}));
  await checkout();
  await event('invoice.paid',paidInvoice('in_1'));
  db.prepare("INSERT INTO customers VALUES('beta','test','cus_2')").run();
  await event('charge.refunded',{id:'ch_1',payment_intent:'pi_1'});
  assert.equal(db.prepare('SELECT count(*) AS n FROM stripe_reviews').get().n,0);
});
