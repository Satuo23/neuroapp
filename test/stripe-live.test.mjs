import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createHmac} from 'node:crypto';
import {Readable} from 'node:stream';
import {siteBilling} from '../stripe-sandbox.mjs';

const origin='https://cereora.com';
const env={NF_BILLING_MODE:'live',STRIPE_SECRET_KEY:'rk_live_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture'};
function setup(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY); INSERT INTO users VALUES('a'),('b')");
  const start=(send,settings={})=>siteBilling(db,origin,null,{...env,...settings},send);
  t.mock.method(console,'warn',()=>{});
  return {db,start};
}
function prices(){
  return ['monthly','annual'].map((plan,i)=>({
    id:'price_'+plan,product:'prod_pro',lookup_key:'cereora_pro_'+plan+'_aud',
    active:true,livemode:true,currency:'aud',unit_amount:i?4699:999,type:'recurring',tax_behavior:'inclusive',
    recurring:{interval:i?'year':'month',interval_count:1,usage_type:'licensed'}
  }));
}
const listing=(data=prices())=>Response.json({data,has_more:false});
function session(price,id='cs_live_fixture'){
  return {id,client_secret:id+'_secret_example',customer:'cus_a',client_reference_id:'a',livemode:true,
    mode:'subscription',ui_mode:'elements',status:'open',payment_status:'unpaid',automatic_tax:{enabled:true},
    return_url:origin+'/#/membership/success',currency:'aud',amount_total:price.unit_amount,
    metadata:{plan:price.id},line_items:{data:[{quantity:1,price}],has_more:false}};
}

test('first live startup stays in preview without valid restricted credentials and a matching product pair',async t=>{
  const {db,start}=setup(t);
  let requests=0;
  async function preview(instance){
    assert.deepEqual(instance.membership('a'),{mode:'preview',full:true,manage:false});
    await assert.rejects(instance.payment('a','checkout'),{status:409});
  }
  for(const settings of [{NF_BILLING_MODE:'Live'},{STRIPE_SECRET_KEY:''},{STRIPE_SECRET_KEY:'sk_live_fixture'},
    {STRIPE_SECRET_KEY:'rk_test_fixture'},{STRIPE_WEBHOOK_SECRET:''},{STRIPE_WEBHOOK_SECRET:'bad'}]){
    await preview(await start(()=>{requests++;return listing();},settings));
  }
  assert.equal(requests,0);
  const [month,year]=prices();
  for(const data of [[],[month],[month,month],[month,year,year],
    ...[{active:false},{tax_behavior:'exclusive'},{currency:'usd'},{unit_amount:999},{livemode:false},
      {product:'prod_other'},{lookup_key:'unrelated'},{id:month.id},{type:'one_time'},
      {recurring:month.recurring},{recurring:{...year.recurring,interval_count:2}},
      {recurring:{...year.recurring,usage_type:'metered'}},{transform_quantity:{divide_by:2}}]
      .map(delta=>[month,{...year,...delta}])]){
    await preview(await start(()=>listing(data)));
  }
  await preview(await start(()=>{throw Error('Never log '+env.STRIPE_SECRET_KEY);}));
  assert.equal(db.prepare('SELECT count(*) n FROM cereora_live_prices').get().n,0);
  assert.ok(console.warn.mock.calls.length>0);
  assert.doesNotMatch(JSON.stringify(console.warn.mock.calls.map(c=>c.arguments)),/fixture|Never log/);
});

for(const [i,plan] of ['monthly','annual'].entries())test('Cereora live '+plan+' uses validated inclusive prices and the default portal',async t=>{
  const {db,start}=setup(t);
  const offers=prices();
  let requests=0;
  const billing=await start((url,opts)=>{
    const {origin:host,pathname,searchParams}=new URL(url);
    assert.equal(host,'https://api.stripe.com');
    assert.equal(opts.headers.Authorization,'Bearer '+env.STRIPE_SECRET_KEY);
    if(pathname==='/v1/prices'){
      requests++;
      assert.equal(opts.method,'GET');
      assert.equal(searchParams.get('active'),'true');
      assert.deepEqual(searchParams.getAll('lookup_keys[]'),offers.map(p=>p.lookup_key));
      return listing([...offers].reverse());
    }
    if(pathname==='/v1/prices/'+offers[i].id)return Response.json(offers[i]);
    if(pathname==='/v1/customers')return Response.json({id:'cus_a'});
    if(opts.method==='GET')return Response.json({data:[],has_more:false});
    if(pathname==='/v1/billing_portal/sessions'){
      assert.equal(opts.body.has('configuration'),false);
      return Response.json({url:'https://billing.stripe.com/example'});
    }
    assert.equal(pathname,'/v1/checkout/sessions');
    assert.equal(opts.body.get('line_items[0][price]'),offers[i].id);
    assert.equal(opts.body.get('automatic_tax[enabled]'),'true');
    assert.equal(opts.body.get('customer_update[address]'),'auto');
    assert.equal(opts.body.get('return_url'),origin+'/#/membership/success');
    assert.equal(opts.body.get('ui_mode'),'elements');
    assert.equal(opts.body.get('billing_address_collection'),'auto');
    assert.equal(opts.body.get('currency'),'aud');
    assert.equal(opts.body.get('expand[]'),'line_items');
    for(const key of ['success_url','cancel_url','redirect_on_completion'])assert.ok(!opts.body.has(key));
    return Response.json(session(offers[i]));
  },{STRIPE_PRICE_ID:'price_ignored',STRIPE_PORTAL_CONFIGURATION_ID:'bpc_ignored',STRIPE_AUTOMATIC_TAX:'false'});
  assert.equal(requests,1);
  assert.deepEqual(billing.membership(),{mode:'live',full:false,manage:false,annualAvailable:true});
  const cached=db.prepare('SELECT * FROM cereora_live_prices').get();
  assert.deepEqual({...cached},{monthly:'price_monthly',annual:'price_annual',product:'prod_pro'});
  offers[i].tax_behavior='exclusive';
  await assert.rejects(billing.payment('a','checkout',plan),{status:409});
  offers[i].tax_behavior='inclusive';
  assert.deepEqual(await billing.payment('a','checkout',plan),{clientSecret:session(offers[i]).client_secret});
  assert.equal(billing.membership('a').full,false);
  assert.equal((await billing.payment('a','portal')).url,'https://billing.stripe.com/example');
});

test('live checkout resumes, replaces hosted sessions, switches plans and never returns a stale secret',async t=>{
  const {db,start}=setup(t);
  const offers=prices();
  let current={...session(offers[0],'cs_live_old'),ui_mode:'hosted_page',client_secret:null,
    success_url:origin+'/#/membership/success',cancel_url:origin+'/#/membership/cancel'};
  const keys=new Set(), expired=[];
  const billing=await start((url,opts)=>{
    const {pathname,searchParams}=new URL(url);
    if(pathname==='/v1/prices')return listing();
    if(pathname.startsWith('/v1/prices/'))return Response.json(offers.find(p=>pathname.endsWith(p.id)));
    if(pathname==='/v1/subscriptions')return listing([]);
    if(pathname==='/v1/checkout/sessions' && opts.method==='GET'){
      assert.equal(searchParams.get('expand[]'),'data.line_items');
      return listing([current]);
    }
    if(pathname==='/v1/checkout/sessions/'+current.id+'/expire'){
      assert.equal(opts.method,'POST');
      expired.push(current.id);
      return Response.json({id:current.id,status:'expired'});
    }
    assert.equal(pathname,'/v1/checkout/sessions');
    const key=opts.headers['Idempotency-Key'];
    assert.ok(key && !keys.has(key));
    keys.add(key);
    current=session(offers.find(p=>p.id===opts.body.get('line_items[0][price]')),'cs_live_'+keys.size);
    return Response.json(current);
  });
  db.exec("INSERT INTO customers VALUES('a','live','cus_a')");
  for(const [plan,i] of [['monthly',1],['monthly',1],['annual',2],['monthly',3]]){
    assert.deepEqual(await billing.payment('a','checkout',plan),{clientSecret:'cs_live_'+i+'_secret_example'});
  }
  assert.deepEqual(expired,['cs_live_old','cs_live_1','cs_live_2']);
});

test('unrelated or inconsistent sessions cannot be used or expired, and webhook lag cannot duplicate subscriptions',async t=>{
  const {db,start}=setup(t);
  const [month,year]=prices();
  let pending,subscriptions=[];
  const billing=await start((url,opts)=>{
    const {pathname}=new URL(url);
    assert.equal(opts.method,'GET');
    if(pathname==='/v1/prices')return listing();
    if(pathname==='/v1/prices/'+month.id)return Response.json(month);
    if(pathname==='/v1/subscriptions')return listing(subscriptions);
    assert.equal(pathname,'/v1/checkout/sessions');
    return listing(pending);
  });
  db.exec("INSERT INTO customers VALUES('a','live','cus_a')");
  for(const change of [{client_reference_id:'b'},{customer:'cus_b'},{status:'complete'},{mode:'payment'},
    {livemode:false},{currency:'usd'},{payment_status:'paid'},{subscription:'sub_existing'},
    {automatic_tax:{enabled:false}},{line_items:session(year).line_items},{metadata:{plan:'price_other'}},
    {id:'../other'},{ui_mode:'hosted_page'}]){
    pending=[{...session(month),...change}];
    await assert.rejects(billing.payment('a','checkout'),{status:409});
  }
  for(const change of [{amount_total:12},{return_url:'https://example.com'},{client_secret:null},
    {client_secret:'cs_live_someone_else_secret_fixture'}]){
    pending=[{...session(month),...change}];
    await assert.rejects(billing.payment('a','checkout'),{status:502});
  }
  pending=[session(month),session(year)];
  await assert.rejects(billing.payment('a','checkout'),{status:409});
  pending=[session(month)];subscriptions=[{status:'active'}];
  await assert.rejects(billing.payment('a','checkout'),{status:409});
});

test('cached prices preserve paid access, webhook sync and portal during startup failure, never authorising checkout',async t=>{
  const {db,start}=setup(t);
  await start(()=>listing());
  db.exec("INSERT INTO customers VALUES('a','live','cus_a'); INSERT INTO subscriptions VALUES('sub_a','cus_a','active',4102444800,'price_monthly',1)");
  const send=(url,opts)=>{
    const path=new URL(url).pathname;
    if(path==='/v1/prices')return new Response(null,{status:503});
    if(path==='/v1/billing_portal/sessions'){
      assert.equal(opts.body.get('customer'),'cus_a');
      return Response.json({url:'https://billing.stripe.com/example'});
    }
    if(path==='/v1/subscriptions/sub_a')return Response.json({id:'sub_a',customer:'cus_a',livemode:true,
      status:'active',metadata:{account:'a'},latest_invoice:{status:'open'},
      items:{data:[{price:{id:'price_monthly'},current_period_end:4102444800}]}});
    assert.fail(path);
  };
  for(const settings of [{STRIPE_SECRET_KEY:'sk_live_fixture'},{STRIPE_WEBHOOK_SECRET:''},{}]){
    const billing=await start(send,settings);
    assert.equal(billing.membership('a').full,true);
    assert.equal(billing.membership('a').manage,true);
    assert.equal(billing.membership('b').full,false);
    await assert.rejects(billing.payment('b','checkout'),{status:503});
    if(settings.STRIPE_SECRET_KEY)await assert.rejects(billing.payment('a','portal'),{status:503});
    else assert.equal((await billing.payment('a','portal')).url,'https://billing.stripe.com/example');
  }
  const rotated=await start(()=>listing(prices().map(p=>({...p,id:p.id+'_new'}))));
  assert.equal(rotated.membership('a').full,true);
  const billing=await start(send);
  const now=Math.floor(Date.now()/1000);
  const raw=Buffer.from(JSON.stringify({id:'evt_open',type:'customer.subscription.updated',created:now,livemode:true,
    data:{object:{id:'sub_a',customer:'cus_a'}}}));
  const signature=createHmac('sha256',env.STRIPE_WEBHOOK_SECRET).update(now+'.').update(raw).digest('hex');
  const req=Readable.from([raw]);
  req.headers={'stripe-signature':'t='+now+',v1='+signature};
  await billing.webhook(req);
  assert.equal(billing.membership('a').full,false);
  assert.equal(billing.membership('a').manage,true);
});

test('other deployments still accept explicitly configured live price IDs without discovery',async t=>{
  const {db}=setup(t);
  const billing=await siteBilling(db,'https://other.example',null,{...env,STRIPE_PRICE_ID:'price_other'},
    ()=>assert.fail('unexpected lookup'));
  assert.equal(billing.membership().mode,'live');
  assert.equal(billing.membership().annualAvailable,false);
});

async function receiptFixture(t,index=0){
  const {db,start}=setup(t);
  const now=Math.floor(Date.now()/1000),cutoff=now*1000;
  const price=prices()[index];
  const invoice={id:'in_paid',number:'B4CA-0123',receipt_number:'1234-8765',livemode:true,
    customer:'cus_a',customer_email:'original@example.invalid',amount_paid:price.unit_amount,currency:'aud',
    status:'paid',created:now-60,status_transitions:{finalized_at:now-55,paid_at:now-50},
    parent:{type:'subscription_details',subscription_details:{subscription:'sub_a',metadata:{account:'a'}}}};
  const item={price,quantity:1,current_period_end:now+86400};
  const sub={id:'sub_a',customer:'cus_a',livemode:true,status:'active',metadata:{account:'a'},
    items:{data:[item],has_more:false},latest_invoice:invoice};
  const requests=[];
  const mock={send:()=>Response.json(sub)};
  const billing=await start((url,opts)=>{
    if(new URL(url).pathname==='/v1/prices')return listing();
    requests.push([url,opts.method,opts.body]);
    return mock.send();
  });
  db.exec("INSERT INTO customers VALUES('a','live','cus_a'),('b','live','cus_b')");
  db.prepare("INSERT INTO subscriptions VALUES('sub_a','cus_a','active',?,?,?)").run(item.current_period_end,price.id,now);
  const lookup=()=>billing.receiptEmail('a',invoice.number,cutoff);
  return {db,start,billing,invoice,item,sub,now,cutoff,requests,mock,lookup};
}

test('only the exact live invoice or receipt number resolves the frozen email, read-only',async t=>{
  const {db,billing,invoice,cutoff,requests}=await receiptFixture(t);
  db.exec('PRAGMA query_only=ON');
  invoice.customer={id:'cus_a',email:'changed@example.invalid'};
  invoice.metadata={email:'ignored@example.invalid'};
  for(const ref of [' #b4ca-0123  ','B4CA-0123',' # 1234-8765 ']){
    assert.equal(await billing.receiptEmail('a',ref,cutoff),invoice.customer_email);
  }
  assert.equal(requests.length,3);
  for(const ref of ['0123','B4CA0123','B4CA-01234','in_paid','cus_a','sub_a','1234','##1234-8765',
    invoice.customer_email,'','#',null,{},['B4CA-0123']]){
    assert.equal(await billing.receiptEmail('a',ref,cutoff),undefined);
  }
  invoice.receipt_number=null;
  invoice.parent.subscription_details.metadata=null;
  assert.equal(await billing.receiptEmail('a',invoice.number,cutoff),invoice.customer_email);
  for(const request of requests)assert.deepEqual(request,[
    'https://api.stripe.com/v1/subscriptions/sub_a?expand[]=latest_invoice','GET',undefined
  ]);
  assert.equal(console.warn.mock.calls.length,0);
});

test('receipt recovery rejects inconsistent subscription, customer, plan and invoice details',async t=>{
  const {invoice,item,sub,mock,lookup,now}=await receiptFixture(t,1);
  assert.equal(await lookup(),invoice.customer_email);
  const changedItem=change=>({items:{data:[{...item,...change}],has_more:false}});
  const changedInvoice=change=>({latest_invoice:{...invoice,...change}});
  for(const change of [
    {id:'sub_other'},{customer:'cus_b'},{livemode:false},{status:'trialing'},{status:'past_due'},
    {pause_collection:{}},{metadata:null},{metadata:{account:'b'}},{metadata:{account:'a',plan:'price_monthly'}},
    {items:{data:[]}},{items:{data:[item,item]}},{items:{data:[item],has_more:true}},
    changedItem({quantity:2}),changedItem({current_period_end:now}),changedItem({price:prices()[0]}),
    changedItem({current_period_end:now+100}),changedItem({price:{...item.price,livemode:false}}),
    changedItem({price:{...item.price,currency:'usd'}}),
    changedItem({price:{...item.price,product:'prod_other'}}),{latest_invoice:'in_paid'},{latest_invoice:null},
    ...[{id:null},{customer:'cus_b'},{livemode:false},{parent:null},
      {parent:{type:'subscription_details',subscription_details:{subscription:'sub_other'}}},
      {parent:{type:'subscription_details',subscription_details:{subscription:'sub_a',metadata:{account:'b'}}}},
      {metadata:{plan:'price_other'}},{status:'open'},{amount_paid:0},{amount_paid:-1},{amount_paid:'4699'},
      {currency:'usd'},{disputed:true},{charge:{disputed:true}},{customer_email:null},
      {customer_email:'bad'},{customer_email:'bad\x00address@example.invalid'},
      {customer_email:'original@example.invalid\nBcc: other@example.invalid'},
      {created:now},{created:null},{created:now-52},{status_transitions:null},
      {status_transitions:{finalized_at:now-55}},{status_transitions:{paid_at:now-50}},
      {status_transitions:{finalized_at:now-55,paid_at:now}},
      {status_transitions:{finalized_at:now,paid_at:now-50}}
    ].map(changedInvoice)
  ]){
    mock.send=()=>Response.json({...sub,...change});
    assert.equal(await lookup(),undefined,JSON.stringify(change));
  }
});

test('receipt lookup checks local eligibility before Stripe and again after the request',async t=>{
  const {db,billing,sub,invoice,lookup,cutoff,mock,requests}=await receiptFixture(t);
  for(const owner of ['b','missing',null])assert.equal(await billing.receiptEmail(owner,invoice.number,cutoff),undefined);
  for(const time of [null,0,Infinity,'123',cutoff+86400000])assert.equal(await billing.receiptEmail('a',invoice.number,time),undefined);
  for(const change of [
    "UPDATE subscriptions SET status='trialing'","UPDATE subscriptions SET until=0",
    "UPDATE customers SET mode='test'","UPDATE subscriptions SET price='price_other'",
    "UPDATE subscriptions SET id='../other'",
    "INSERT INTO subscriptions SELECT 'sub_also',customer,status,until,price,updated FROM subscriptions"
  ]){
    db.exec('SAVEPOINT fixture; '+change);
    assert.equal(await lookup(),undefined);
    db.exec('ROLLBACK TO fixture; RELEASE fixture');
  }
  assert.equal(requests.length,0);
  db.exec('CREATE TABLE stripe_reviews(event TEXT,invoice TEXT,subscription TEXT,reason TEXT,created INTEGER)');
  mock.send=()=>{
    db.exec("INSERT INTO stripe_reviews VALUES('evt_review','in_paid','sub_a','charge.dispute.created',1)");
    return Response.json(sub);
  };
  assert.equal(await lookup(),undefined);
  assert.equal(await lookup(),undefined);
  assert.equal(requests.length,1);
  db.exec('DELETE FROM stripe_reviews');
  mock.send=()=>{
    db.exec("UPDATE subscriptions SET until=until+86400");
    return Response.json(sub);
  };
  assert.equal(await lookup(),undefined);
  db.exec("UPDATE subscriptions SET until=until-86400");
  mock.send=()=>{
    db.exec("UPDATE subscriptions SET status='canceled'");
    return Response.json(sub);
  };
  assert.equal(await lookup(),undefined);
});

test('receipt lookup fails quietly on provider errors, unverified prices and preview mode',async t=>{
  const {start,invoice,cutoff,mock,lookup}=await receiptFixture(t);
  for(const send of [()=>{throw Error('private fixture');},()=>new Response(null,{status:403}),()=>new Response('invalid')]){
    mock.send=send;
    assert.equal(await lookup(),undefined);
  }
  assert.equal(console.warn.mock.calls.length,0);
  let requests=0;
  const unavailable=()=>{requests++;return new Response(null,{status:503});};
  const paused=await start(unavailable),preview=await start(unavailable,{NF_BILLING_MODE:'preview'});
  assert.equal(requests,1);
  for(const service of [paused,preview])assert.equal(await service.receiptEmail('a',invoice.number,cutoff),undefined);
  assert.equal(requests,1);
});
