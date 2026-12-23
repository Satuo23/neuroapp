import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {createAdminReports} from '../admin-reports.mjs';

const now = Date.parse('2026-12-23T12:00:00Z');
const day = 86400000;
const iso = offset => new Date(now+offset).toISOString();

function fixture(t) {
  t.mock.method(Date,'now',()=>now);
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY, name TEXT UNIQUE, hash TEXT DEFAULT 'PRIVATE');
    CREATE TABLE sessions(owner TEXT,id TEXT,at TEXT,body TEXT,PRIMARY KEY(owner,id));
    CREATE TABLE customers(owner TEXT,mode TEXT);
    CREATE TABLE admin_grants(owner TEXT PRIMARY KEY,until INTEGER,version TEXT);
  `);
  const add=name=>db.prepare('INSERT INTO users(id,name) VALUES(?,?)').run(name+'-id',name);
  const save=(name,id,offset,game,seconds,trials=[],extra={})=>db.prepare(
    'INSERT INTO sessions VALUES(?,?,?,?)').run(name+'-id',id,iso(offset),JSON.stringify({game,seconds,trials,...extra}));
  const checked=[];
  const reports=createAdminReports(db,id=>{
    checked.push(id);
    const grant=db.prepare("SELECT * FROM admin_grants WHERE owner=? AND (until IS NULL OR until>?)").get(id,now);
    const paid=!!db.prepare("SELECT 1 FROM customers WHERE mode='live' AND owner=?").get(id);
    return {paid,manage:paid,grant:grant?{...grant,secret:'PRIVATE'}:null,email:'PRIVATE'};
  });
  return {db,add,save,checked,...reports};
}

test('directory search is literal, stable and paginated, with independent global metrics',t=>{
  const {add,save,list,checked}=fixture(t);
  for(let i=0;i<40;i++)add('pilot'+String(i).padStart(2,'0'));
  add('pilot_1');
  save('pilot39','a',-day,1,12.25);
  save('pilot39','b',-day,1,3.5);
  save('pilot33','a',-10,1,44);
  const first=list({sort:'name'});
  assert.equal(first.rows.length,20);
  assert.equal(first.total,41);
  assert.equal(first.rows[0].name,'pilot00');
  assert.equal(first.rows[19].name,'pilot19');
  assert.equal(list({sort:'name',page:2}).rows[0].name,'pilot20');
  const last=list({sort:'name',page:100});
  assert.equal(last.page,3);
  assert.deepEqual(last.rows.map(r=>r.name),['pilot_1']);
  const one=list({q:' PILOT_1 '});
  assert.equal(one.matches,1);
  assert.equal(one.rows[0].lastAt,null);
  assert.equal(one.rows[0].seconds,0);
  assert.equal(one.sessions,3);
  assert.equal(list({q:'%'}).matches,0);
  assert.equal(list({q:"' OR 1=1 --"}).matches,0);
  assert.equal(list().rows[0].name,'pilot33');
  assert.equal(list({sort:'sessions'}).rows[0].seconds,15.75);
  assert.equal(checked.length,0,'No per-player billing queries for accounts without access records');
});

test('active is a rolling week, daily usage counts unique UTC players, and empty days are present',t=>{
  const {list,save,add}=fixture(t);
  assert.equal(list().trend.length,14);
  assert.equal(list().page,1);
  for(const name of ['a1','b2','c3','d4']) add(name);
  save('a1','a',-7*day,1,8);
  save('b2','a',-7*day-1,2,3);
  save('c3','a',-13*day,3,23);
  save('c3','b',-13*day+1,3,2);
  save('c3','c',-16*day,4,12);
  save('c3','d',0,4,12);
  save('d4','a',day,4,30);
  const result=list({filter:'active'});
  assert.equal(result.active,2);
  assert.deepEqual(result.rows.map(row=>row.name),['c3','a1']);
  assert.equal(list({filter:'inactive'}).matches,2);
  assert.deepEqual(result.trend[0],{day:'2026-12-10',players:1,sessions:2});
  assert.deepEqual(result.trend[1],{day:'2026-12-11',players:0,sessions:0});
  assert.deepEqual(result.trend[6],{day:'2026-12-16',players:2,sessions:2});
  assert.deepEqual(result.trend[13],{day:'2026-12-23',players:1,sessions:1});
});

test('paid and complimentary filters can overlap, expired grants and test charges are free',t=>{
  const {db,add,list,detail}=fixture(t);
  for(const name of ['grant','paid','both','expired','sandbox'])add(name);
  db.exec(`
    INSERT INTO customers VALUES('paid-id','live'),('both-id','live'),('sandbox-id','test');
    INSERT INTO admin_grants VALUES('both-id',NULL,'v1'),('grant-id',${now+day},'v2'),('expired-id',${now},'v3');
  `);
  const granted=list({filter:'granted'});
  assert.equal(granted.paid,2);
  assert.equal(granted.granted,2);
  assert.deepEqual(granted.rows.map(row=>row.name),['both','grant']);
  assert.deepEqual(granted.rows[0].grant,{until:null,version:'v1'});
  assert.deepEqual(list({filter:'paid'}).rows.map(row=>row.name),['both','paid']);
  assert.deepEqual(list({filter:'free'}).rows.map(row=>row.name),['expired','sandbox']);
  assert.equal(detail('both-id').manage,true);
  assert.doesNotMatch(JSON.stringify([granted,detail('both-id')]),/PRIVATE|email|hash/);
});

test('game breakdown counts only boolean non-practice trials and reveals no text or answers',t=>{
  const {add,save,detail}=fixture(t);
  add('pilot');add('friend');add('empty');
  save('pilot','a',-day,16,15,[{correct:true,answer:'PRIVATE'},{correct:null},{correct:false},{correct:true,practice:true}],{completed:true});
  save('pilot','b',-100,16,9,[{correct:true}],{completed:false});
  save('pilot','c',-day,7,12,[{correct:true}],{practice:true});
  save('pilot','d',-1,8,7,[],{reflection:'PRIVATE'});
  save('friend','a',-day,16,999,[{correct:true}]);
  const row=detail('pilot-id');
  assert.equal(row.sessions,4);
  assert.equal(row.seconds,43);
  assert.equal(row.completed,3);
  assert.equal(row.lastAt,iso(-1));
  assert.equal(row.scored,3);
  assert.equal(row.correct,2);
  assert.deepEqual(row.games[0],{game:16,sessions:2,seconds:24,scored:3,correct:2,lastAt:iso(-100)});
  assert.deepEqual(row.games.map(g=>g.scored),[3,0,0]);
  assert.doesNotMatch(JSON.stringify(row),/PRIVATE|reflection|answer|trials|body/);
  assert.deepEqual(detail('empty-id').games,[]);
  assert.equal(detail('empty-id').lastAt,null);
});

test('reject invalid query types, invalid filters, invalid pages and missing accounts',t=>{
  const {list,detail}=fixture(t);
  for(const options of [null,[],{q:3},{q:'x'.repeat(33)},{sort:'constructor'},{filter:'both'},{page:0},{page:'1'},{page:1.5}]){
    assert.throws(()=>list(options),{status:400});
  }
  for(const id of [null,{},[],33,'','abc\0def'])assert.throws(()=>detail(id),{status:400});
  assert.throws(()=>detail('missing'),{status:404});
});
