import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {siteBilling} from '../stripe-sandbox.mjs';

const config={NF_BILLING_MODE:'test',
  STRIPE_SECRET_KEY:'rk_test_fixture',STRIPE_WEBHOOK_SECRET:'whsec_fixture',
  STRIPE_PRICE_ID:'price_month',STRIPE_ANNUAL_PRICE_ID:'price_year',STRIPE_PORTAL_CONFIGURATION_ID:'bpc_test'};
const origin='https://cereora.com';
const guest={mode:'preview',full:true,manage:false};
function setup(t){
  const dir=mkdtempSync(path.join(tmpdir(),'cereora-billing-'));
  const db=new DatabaseSync(':memory:');
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  db.exec("PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT UNIQUE); INSERT INTO users VALUES('a','tester'),('b','player')");
  return {db,dir};
}
test('Cereora keeps public preview when sandbox settings are incomplete or mismatched',async t=>{
  const {db,dir}=setup(t);
  t.mock.method(console,'warn',()=>{});
  for(const delta of [{NF_BILLING_MODE:'preview'},
     {STRIPE_SECRET_KEY:'rk_live_fixture'},{STRIPE_SECRET_KEY:'sk_test_fixture'},{STRIPE_SECRET_KEY:''},
     {STRIPE_WEBHOOK_SECRET:''},{STRIPE_PRICE_ID:'bad'},{STRIPE_ANNUAL_PRICE_ID:''},{STRIPE_PORTAL_CONFIGURATION_ID:''}]){
    const billing=siteBilling(db,origin,dir,{...config,...delta},()=>assert.fail('unexpected Stripe request'));
    assert.deepEqual(billing.membership('a'),guest);
    assert.deepEqual(billing.membership('b'),guest);
    await assert.rejects(billing.payment('a','checkout'),{status:409});
  }
});
test('signed-in players can test, guests keep preview and billing never enters the game database',async t=>{
  const {db,dir}=setup(t);
  const billing=siteBilling(db,origin,dir,config,async (url,opts)=>{
    const path=new URL(url).pathname;
    if(path==='/v1/prices/price_month')return Response.json({id:'price_month',unit_amount:999,currency:'aud',
      active:true,livemode:false,type:'recurring',tax_behavior:'exclusive',
      recurring:{interval:'month',interval_count:1,usage_type:'licensed'}});
    if(path==='/v1/customers')return Response.json({id:'cus_tester'});
    if(opts.method==='GET')return Response.json({data:[]});
    assert.equal(path,'/v1/checkout/sessions');
    assert.equal(opts.body.get('automatic_tax[enabled]'),'true');
    assert.equal(opts.body.get('success_url'),origin+'/#/membership/success');
    return Response.json({url:'https://checkout.stripe.com/test'});
  });
  assert.deepEqual(billing.membership(),guest);
  assert.equal(billing.membership('b').mode,'test');
  assert.equal(billing.membership('a').mode,'test');
  await assert.rejects(billing.payment(null,'checkout'),{status:409});
  await assert.rejects(billing.payment('unknown','portal'),{status:409});
  assert.equal((await billing.payment('a','checkout')).url,'https://checkout.stripe.com/test');
  assert.equal(billing.membership('a').full,false);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM customers').get().n,0);
  const sandbox=new DatabaseSync(path.join(dir,'stripe-sandbox.sqlite'),{readOnly:true});
  t.after(()=>sandbox.close());
  assert.equal(sandbox.prepare('SELECT customer FROM customers WHERE owner=?').get('a').customer,'cus_tester');
  assert.equal(sandbox.prepare('SELECT COUNT(*) AS n FROM users').get().n,1);
});

test('deleting a training account clears its sandbox records without a Stripe call',async t=>{
  const {db,dir}=setup(t);
  const billing=siteBilling(db,origin,dir,config,()=>assert.fail('unexpected request'));
  const s=new DatabaseSync(path.join(dir,'stripe-sandbox.sqlite'));
  t.after(()=>s.close());
  s.exec("INSERT INTO users VALUES('a'); INSERT INTO customers VALUES('a','test','cus_1'); INSERT INTO subscriptions VALUES('sub_1','cus_1','active',4102444800,'price_month',1)");
  assert.equal(billing.membership('a').full,true);
  assert.equal(billing.membership('b').full,false);
  await billing.removeAccount('a',()=>db.prepare('DELETE FROM users WHERE id=?').run('a'));
  for(const table of ['users','customers','subscriptions'])
    assert.equal(s.prepare('SELECT count(*) AS n FROM '+table).get().n,0);
  assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n,1);
});
