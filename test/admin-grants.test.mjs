import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {DatabaseSync} from 'node:sqlite';
import {createAdminGrants} from '../admin-grants.mjs';
import {createBilling} from '../commerce.mjs';

const day=86400000;
function fixture(t){
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec('PRAGMA foreign_keys=ON; CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT UNIQUE)');
  const actor=randomUUID(),target=randomUUID();
  db.prepare('INSERT INTO users VALUES(?,?),(?,?)').run(actor,'staff',target,'player');
  const billing=createBilling(db,'https://arcade.example',{
    NF_BILLING_MODE:'live',STRIPE_SECRET_KEY:'rk_live_fixture',
    STRIPE_WEBHOOK_SECRET:'whsec_fixture',STRIPE_PRICE_ID:'price_pro'
  },()=>assert.fail('Unexpected Stripe request'));
  const admin=createAdminGrants(db,billing);
  const change=(fields={},by=actor)=>{
    db.exec('BEGIN IMMEDIATE');
    try{
      const result=admin.change(by,{target,days:30,version:null,reason:'gift',...fields});
      db.exec('COMMIT');
      return result;
    }catch(error){db.exec('ROLLBACK');throw error;}
  };
  return {db,admin,actor,target,billing,change};
}

test('a gift opens Pro for one account, survives restart and expires at its exact deadline',t=>{
  const {db,admin,actor,target,billing,change}=fixture(t);
  let now=Date.now();
  t.mock.method(Date,'now',()=>now);
  const original=billing.membership(target);
  assert.deepEqual(change(),{ok:true});
  const until=now+30*day;
  const {version}=admin.access(target).grant;
  assert.deepEqual(admin.access(target),{paid:false,grant:{until,version},manage:false});
  assert.deepEqual(admin.membership(target),{...original,full:true,complimentary:{until}});
  assert.deepEqual(billing.membership(target),original);
  assert.deepEqual(admin.membership(actor),original);
  assert.deepEqual(admin.membership(),billing.membership());
  assert.equal(db.prepare('SELECT count(*) n FROM customers').get().n,0);
  const reopened=createAdminGrants(db,billing);
  now=until-1;
  assert.equal(reopened.membership(target).full,true);
  now++;
  assert.deepEqual(reopened.membership(target),original);
  assert.equal(reopened.access(target).grant,null);
  assert.throws(()=>change({version,days:'revoke'}),{status:409});
  change({days:7});
  assert.equal(reopened.access(target).grant.until,now+7*day);
  assert.deepEqual(reopened.audit().rows.map(r=>r.action),['grant','grant']);
});

test('updates and revocations check the exact reviewed version and preserve an ordered history',t=>{
  const {admin,target,change}=fixture(t);
  const now=Date.now();
  t.mock.method(Date,'now',()=>now);
  change();
  const first=admin.access(target).grant.version;
  assert.throws(()=>change(),{status:409});
  change({days:'forever',version:first,reason:'team'});
  const {version,until}=admin.access(target).grant;
  assert.notEqual(version,first);
  assert.equal(until,null);
  assert.deepEqual(admin.membership(target).complimentary,{until:null});
  assert.throws(()=>change({days:'revoke',version:first}),{status:409});
  change({days:'revoke',version,reason:'correction'});
  assert.equal(admin.membership(target).full,false);
  assert.throws(()=>change({days:'revoke'}),{status:409});
  const base={actor:'staff',target:'player',at:now};
  assert.deepEqual(admin.audit(),{page:1,total:3,rows:[
    {...base,action:'revoke',reason:'correction',until:null},
    {...base,action:'update',reason:'team',until:null},
    {...base,action:'grant',reason:'gift',until:now+30*day}
  ]});
});

test('a later paid subscription survives revocation, and managed contracts block new gifts',t=>{
  const {db,admin,target,billing,change}=fixture(t);
  change({days:90});
  const {version}=admin.access(target).grant;
  db.prepare("INSERT INTO customers VALUES(?,'live','cus_player')").run(target);
  db.prepare("INSERT INTO subscriptions VALUES('sub_player','cus_player','active',?,'price_pro',1)")
    .run(Math.floor(Date.now()/1000)+86400);
  assert.equal(admin.access(target).paid,true);
  assert.equal(admin.membership(target).manage,true);
  assert.throws(()=>change({days:365,version}),{status:409});
  const before=db.prepare('SELECT * FROM subscriptions').all();
  change({days:'revoke',version});
  assert.deepEqual(admin.access(target),{paid:true,manage:true,grant:null});
  assert.deepEqual(admin.membership(target),billing.membership(target));
  assert.equal(admin.membership(target).full,true);
  assert.throws(()=>change(),{status:409});
  assert.deepEqual(db.prepare('SELECT * FROM subscriptions').all(),before);
  db.exec("UPDATE subscriptions SET status='past_due'");
  assert.deepEqual(admin.access(target),{paid:false,manage:true,grant:null});
  assert.throws(()=>change(),{status:409});
  assert.equal(admin.audit().total,2);
});

test('invalid requests and failed audit writes leave entitlements unchanged',t=>{
  const {db,admin,actor,target,change}=fixture(t);
  assert.throws(()=>admin.change(actor,{}),/transaction/);
  assert.throws(()=>change({},randomUUID()),{status:403});
  assert.throws(()=>change({target:randomUUID()}),{status:404});
  assert.throws(()=>change({version:undefined}),{status:409});
  for(const fields of [{days:0},{days:'7'},{days:6},{reason:'free text'},{reason:['gift']},{target:'player'}])
    assert.throws(()=>change(fields),{status:400});
  db.exec("CREATE TRIGGER no_history BEFORE INSERT ON admin_grant_history BEGIN SELECT RAISE(ABORT,'history unavailable'); END");
  assert.throws(()=>change(),/history unavailable/);
  assert.equal(admin.access(target).grant,null);
  assert.equal(admin.audit().total,0);
});

test('history is paged and account deletion removes access and detaches old names',t=>{
  const {db,admin,target,actor,change}=fixture(t);
  change({target:actor,days:365});
  for(let i=0;i<20;i++)change({version:admin.access(target).grant?.version??null,reason:'support'});
  assert.equal(admin.audit().total,21);
  assert.equal(admin.audit().rows.length,20);
  assert.equal(admin.audit({page:2}).rows[0].target,'staff');
  assert.equal(admin.audit({page:3}).page,2);
  assert.throws(()=>admin.audit(null),{status:400});
  for(const page of [-1,0,1.1,'1',Number.MAX_SAFE_INTEGER])assert.throws(()=>admin.audit({page}),{status:400});
  db.prepare('DELETE FROM users WHERE id=?').run(target);
  db.prepare("INSERT INTO users VALUES(?,'player')").run(randomUUID());
  assert.equal(admin.access(target).grant,null);
  assert.equal(admin.audit().rows[0].target,null);
  db.prepare('DELETE FROM users WHERE id=?').run(actor);
  assert.equal(admin.audit().rows[0].actor,null);
  assert.equal(db.prepare('SELECT count(*) n FROM admin_grants').get().n,0);
});

test('preview access and sandbox memberships are never counted as paying players',t=>{
  const {db,target}=fixture(t);
  for(const mode of ['preview','test']){
    const admin=createAdminGrants(db,{membership:()=>({mode,full:true,manage:false})});
    assert.equal(admin.membership(target).full,true);
    assert.equal(admin.access(target).paid,false);
  }
});
