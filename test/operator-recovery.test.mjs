import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {chmodSync, existsSync, mkdtempSync, rmSync, symlinkSync} from 'node:fs';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {PassThrough} from 'node:stream';
import {fileURLToPath} from 'node:url';
import {issueRecovery} from '../scripts/issue-recovery.mjs';

function fixture(t) {
  const dir = mkdtempSync(path.join(tmpdir(),'cereora-operator-'));
  const file = path.join(dir,'training.sqlite');
  const db = new DatabaseSync(file);
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  chmodSync(file,0o600);
  db.exec(`
    CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT UNIQUE,salt BLOB,hash BLOB);
    CREATE TABLE sessions(owner,id,at,body);
    CREATE TABLE prefs(owner,key,body,revision);
    CREATE TABLE logins(owner,token);
    CREATE TABLE recovery(owner TEXT PRIMARY KEY,code TEXT);
    CREATE TABLE support_recovery(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,expires INTEGER NOT NULL);
    INSERT INTO users VALUES ('one','player.one',x'10',x'20'),('two','player.two',x'30',x'40');
    INSERT INTO recovery VALUES ('one','saved-code-digest');
    INSERT INTO logins VALUES ('one','still-signed-in');
    INSERT INTO sessions VALUES ('one','session','today','{}');
    INSERT INTO prefs VALUES ('one','settings','{}','rev');
  `);
  return {dir,file,db};
}

// Simulate terminal prompts entirely with disposable streams and SQLite files.
async function run(dir, name='player.one', confirmation='VERIFIED player.one', onConfirm=()=>{}) {
  const input = new PassThrough(), output = new PassThrough();
  input.isTTY = output.isTTY = true;
  let text = '';
  output.on('data',chunk=>{
    text += chunk.toString();
    if (chunk.toString().includes('Player username:')) setImmediate(()=>input.write(name+'\n'));
    if (chunk.toString().includes('to continue:')) setImmediate(()=>{
      onConfirm();
      input.write(confirmation+'\n');
    });
  });
  await issueRecovery(dir,input,output);
  return text.match(/\n([a-zA-Z0-9_-]{32})\n/)?.[1];
}

test('verified support only writes a per-player, expiring digest and preserves account data',async t=>{
  const {dir,db} = fixture(t);
  const snap = ()=>JSON.stringify(['users','prefs','sessions','logins','recovery'].map(table=>
    db.prepare('SELECT * FROM '+table).all()));
  const before = snap(), start = Date.now();
  const digest = code=>createHash('sha256').update(code).digest('hex');
  const get = ()=>db.prepare('SELECT * FROM support_recovery').all();
  const code = await run(dir,'Player.One');
  assert.ok(code);
  assert.equal(get().length,1);
  const [row] = get();
  assert.equal(row.owner,'one');
  assert.equal(row.code,digest(code));
  assert.ok(row.expires>=start+900000 && row.expires<=Date.now()+900000);
  const second = await run(dir);
  assert.ok(second && second!==code);
  assert.equal(get().length,1);
  assert.equal(get()[0].code,digest(second));
  assert.equal(snap(),before);
});

test('operator must recheck ownership if the account changes before approval',async t=>{
  const {dir,db} = fixture(t);
  await assert.rejects(run(dir,'missing'),/No such player/);
  await assert.rejects(run(dir,'player.one','VERIFIED player.two'),/Confirmation declined/);
  await assert.rejects(run(dir,'player.one','VERIFIED player.one',()=>{
    db.exec("UPDATE users SET salt=x'99' WHERE id='one'");
  }),/Account changed/);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM support_recovery').get().n,0);
});

test('operator refuses redirection, missing or unsafe data and other database schemas',async t=>{
  const {dir,db,file} = fixture(t);
  const script = fileURLToPath(new URL('../scripts/issue-recovery.mjs',import.meta.url));
  const child = spawnSync(process.execPath,[script],{env:{...process.env,DATA_DIR:dir},encoding:'utf8'});
  assert.equal(child.status,1);
  assert.equal(child.stdout,'');
  assert.match(child.stderr,/Redirection is disabled/);
  const missing = path.join(dir,'missing');
  await assert.rejects(run(missing),/private training database/);
  assert.equal(existsSync(path.join(missing,'training.sqlite')),false);
  const link = path.join(dir,'link');
  symlinkSync(dir,link);
  await assert.rejects(run(link),/private training database/);
  chmodSync(file,0o644);
  await assert.rejects(run(dir),/private training database/);
  chmodSync(file,0o600);
  db.exec('DROP TABLE support_recovery');
  await assert.rejects(run(dir),/training schema/);
});
