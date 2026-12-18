import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { randomBytes, createHash } from 'node:crypto';
import { Readable } from 'node:stream';
import path from 'node:path';
import os from 'node:os';
import fs from 'node:fs';
import {sendSnapshot, receiveSnapshot} from '../scripts/handoff.mjs';

function setup(t) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'handoff-test-'));
  const dest = path.join(root, 'new');
  const file = path.join(dest, 'training.sqlite');
  const db = new DatabaseSync(path.join(root, 'training.sqlite'));
  t.after(()=>{db.close();fs.rmSync(root,{recursive:true,force:true});});
  db.exec(`PRAGMA journal_mode=WAL;
  CREATE TABLE users(id PRIMARY KEY,name,salt,hash);
  CREATE TABLE logins(token,owner,expires);
  CREATE TABLE sessions(owner REFERENCES users(id),id,at,body);
  CREATE TABLE prefs(owner,key,body,revision);
  CREATE TABLE recovery(owner,code);
  CREATE TABLE attempts(key,n,expires);
  CREATE TABLE customers(owner,mode,customer);
  CREATE TABLE subscriptions(id,customer,status,until,price,updated);
  CREATE TABLE stripe_events(id,created);
  INSERT INTO users VALUES(1,'local-fixture-only',0,0);
  INSERT INTO sessions VALUES(1,'first',0,'{}');`);
  const key = randomBytes(32).toString('hex');
  const config = {dest, root, file, key, db, uploads:0};
  t.mock.method(globalThis, 'fetch', async (url, init)=>{
    assert.equal(url,'https://cereora.com/cereora-runtime/transfer-in');
    assert.equal(init.redirect,'error');
    const body = Buffer.from(init.body);
    assert.ok(!body.includes('local-fixture-only') && !body.includes('SQLite format'));
    const req = Readable.from([body]);
    req.headers = {...Object.fromEntries(new Headers(init.headers)), 'content-length':String(body.length)};
    req.method = init.method;
    let status, payload;
    if(body.length) { config.uploads++; config.change?.(req,body); }
    await receiveSnapshot(req, {
      writeHead(s){status=s;},end(value){payload=value;}
    },config.receiverKey ?? key,config.dest);
    config.status = status;
    if(config.forge && body.length) payload=payload.replace('"users":1','"users":2');
    return new Response(payload,{status});
  });
  config.send = ()=>sendSnapshot(root,key);
  return config;
}

test('WAL snapshot transfers once and retries without replacing an active database', async t=>{
  const c = setup(t);
  const a = await c.send();
  assert.equal(a.users,1);
  assert.equal(a.sessions,1);
  assert.equal(a.sha256, createHash('sha256').update(fs.readFileSync(c.file)).digest('hex'));
  assert.equal(fs.statSync(c.file).mode & 0o777,0o600);
  assert.equal(fs.statSync(c.dest).mode & 0o777,0o700);
  const db = new DatabaseSync(c.file);
  try {
    db.exec("INSERT INTO users VALUES(2,'retained',0,0)");
    const b = await c.send();
    assert.notEqual(a.id,b.id);
    assert.equal(a.sha256,b.sha256);
    assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n,2);
    c.db.exec("INSERT INTO users VALUES(3,'different',0,0)");
    await assert.rejects(c.send);
    assert.equal(c.status,403);
    assert.equal(db.prepare('SELECT count(*) AS n FROM users').get().n,2);
  } finally {db.close();}
  assert.ok(!fs.readdirSync(c.root).some(f=>f.startsWith('.snapshot-')||f.includes('handoff-lock')));
});

test('invalid key stops before sending ciphertext',async t=>{
  const c=setup(t);
  c.receiverKey=randomBytes(32).toString('hex');
  await assert.rejects(c.send);
  assert.equal(c.uploads,0);
  assert.equal(c.status,403);
  assert.ok(!fs.existsSync(c.dest));
});

test('stale signed challenge expires before uploading a snapshot', async t=>{
  const c=setup(t);
  const now=Date.now();
  let calls=0;
  t.mock.method(Date,'now',()=>now+(calls++ ? 180000 : 0));
  await assert.rejects(c.send);
  assert.equal(c.status,403);
  assert.equal(c.uploads,0);
  assert.ok(!fs.existsSync(c.dest));
});

test('auth, length, tag and unknown destination protections', async t=>{
  const c=setup(t);
  for (const change of [
    req=>{req.headers['x-cereora-proof']='z'.repeat(64);},
    req=>{req.headers['content-length']='1';},
    (_,body)=>{body[body.length-1]^=1;},
    req=>{req.headers['x-cereora-meta']='';}
  ]) {
    c.change=change;
    await assert.rejects(c.send);
    assert.equal(c.status,403);
    assert.ok(!fs.existsSync(c.dest));
  }
  c.change=null;
  fs.mkdirSync(c.dest);
  await assert.rejects(c.send);
  assert.deepEqual(fs.readdirSync(c.dest),[]);
});

test('missing table and broken foreign key fail before upload',async t=>{
  const c=setup(t);
  c.db.exec("PRAGMA foreign_keys=OFF; INSERT INTO sessions VALUES(9,'invalid',0,'{}')");
  await assert.rejects(c.send);
  c.db.exec('DELETE FROM sessions WHERE owner=9; DROP TABLE prefs;');
  await assert.rejects(c.send);
  assert.equal(c.uploads,0);
  assert.ok(!fs.existsSync(c.dest));
});

test('unconfirmed receipt can be retried without replacing data', async t=>{
  const c=setup(t);
  c.forge=true;
  await assert.rejects(c.send);
  const ino=fs.statSync(c.file).ino;
  c.forge=false;
  assert.equal((await c.send()).sessions,1);
  assert.equal(fs.statSync(c.file).ino,ino);
});
