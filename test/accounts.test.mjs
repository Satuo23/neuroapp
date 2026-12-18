import test from 'node:test';
import { newSave } from '../assets/modules/frontier-state.js';
import assert from 'node:assert/strict';
import {spawn,execFileSync} from 'node:child_process';
import {DatabaseSync} from 'node:sqlite';
import {once} from 'node:events';
import {mkdtemp, rm, mkdir, copyFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {request} from 'node:http';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const app = fileURLToPath(new URL('../server.mjs', import.meta.url));

async function testServer(t, overrides = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'cereora-test-'));
  const reservation = createServer();
  reservation.listen(0, '127.0.0.1');
  await once(reservation, 'listening');
  const port = reservation.address().port;
  await new Promise(resolve => reservation.close(resolve));
  const origin = 'http://127.0.0.1:' + port;
  let child;
  async function start(dataDir=directory) {
    child = spawn(process.execPath, [app], {
      env: {...process.env, NF_BILLING_MODE:'preview', PORT: String(port), DATA_DIR: dataDir, BIND_HOST: '127.0.0.1', PUBLIC_ORIGIN: origin, ...overrides},
      stdio: ['ignore', 'pipe', 'inherit']
    });
    await new Promise((resolve, reject) => {
      child.once('error', reject);
      child.once('exit', code => reject(Error('Startup failed (' + code + ')')));
      child.stdout.once('data', resolve);
    });
  }
  async function stop() {
    if (child?.exitCode === null && child?.signalCode === null) {
      const stopped = once(child, 'exit');
      child.kill();
      await stopped;
    }
  }
  t.after(async () => {
    await stop();
    await rm(directory, {recursive: true, force: true});
  });
  await start();
  return {origin, directory, start, stop};
}

test('Cereora shares the current site artwork on home and multiplayer entry points', async t => {
  const {origin} = await testServer(t);
  for (const page of ['/', '/index.html', '/mine', '/mind-heist', '/sunfall']) {
    const response = await fetch(origin + page);
    const html = await response.text();
    assert.equal(response.status, 200);
    assert.ok(html.includes('property="og:image" content="' + origin + '/assets/arcade/cereora-share.png"'));
    if (page === '/') {
      assert.equal(Number(response.headers.get('content-length')), Buffer.byteLength(html));
      const cached = await fetch(origin + page, {headers: {'If-None-Match':response.headers.get('etag')}});
      assert.equal(cached.status, 304);
    }
  }
});

test('the custom domain and the original Render address share accounts and enforce same-origin writes', async t => {
  const primary = 'cereora.com', legacy = 'neuroforge-1pyn.onrender.com';
  const {origin} = await testServer(t, {PUBLIC_ORIGIN: 'https://' + primary, RENDER_EXTERNAL_HOSTNAME: legacy});
  // Simulate the HTTPS proxy without contacting either public site.
  function call(host, route, data, from = 'https://' + host, cookie = '') {
    return new Promise((resolve,reject) => {
      const req = request(origin + '/api/' + route, {
        method: data ? 'POST' : 'GET',
        headers: {Host: host, Origin: from, Cookie: cookie, 'Content-Type': 'application/json'}
      }, async res => {
        let raw = '';
        for await (const part of res) raw += part;
        resolve({status: res.statusCode, body: JSON.parse(raw), cookie: res.headers['set-cookie']?.[0]});
      });
      req.on('error', reject);
      req.end(JSON.stringify(data));
    });
  }
  const credentials = {name: 'player.one', password: 'test-only passphrase'};
  const existing = await call(legacy, 'register', credentials);
  assert.equal(existing.status, 200);
  const owner = existing.body.user.id;
  const record = {id:'old-record', game:16, mode:'Visual', date:new Date().toISOString(), seconds:12, trials:[]};
  assert.equal((await call(legacy, 'session', {owner, value:record}, undefined, existing.cookie.split(';')[0])).status, 200);
  const login = await call(primary, 'login', credentials);
  assert.equal(login.status, 200);
  assert.equal(login.body.user.id, owner);
  assert.match(login.cookie, /^__Host-nf_login=.*; Secure$/);
  assert.doesNotMatch(login.cookie, /; Domain=/i);
  const me = await call(primary, 'me', undefined, undefined, login.cookie.split(';')[0]);
  assert.deepEqual(me.body.sessions, [record]);
  assert.equal((await call(primary, 'login', credentials, 'https://' + legacy)).status, 403);
  assert.equal((await call(legacy, 'login', credentials, 'https://' + primary)).status, 403);
  assert.equal((await call(primary, 'login', credentials, 'http://' + primary)).status, 403);
  assert.equal((await call('other.onrender.com', 'me')).status, 400);
  assert.equal((await call(primary + '.example', 'me')).status, 400);
});

test('accounts keep independent records and preferences across retries and restarts', async t => {
  const {origin, directory, start, stop} = await testServer(t);
  function post(route, body, cookie = '', from = origin) {
    return fetch(origin + '/api/' + route, {
      method: 'POST', headers: {Origin: from, 'Content-Type': 'application/json', Cookie: cookie}, body: JSON.stringify(body)
    });
  }
  async function me(cookie = '') {
    const response = await fetch(origin + '/api/me', {headers: {Cookie: cookie}});
    assert.equal(response.headers.get('cache-control'), 'no-store');
    return response.json();
  }
  const credentials = {name: 'example.player', password: 'sample-only phrase 123'};
  const signup = await post('register', credentials);
  assert.equal(signup.status, 200);
  const cookie = signup.headers.getSetCookie()[0].split(';')[0];
  assert.match(signup.headers.getSetCookie()[0], /HttpOnly/);
  const owner = (await signup.json()).user.id;
  for (const game of [35,37]) {
    assert.equal((await post('launch', {owner, game}, cookie)).status, 410);
  }
  assert.equal((await post('launch', {owner, game:23}, cookie)).status, 200);
  const session = {id: 'fixture-1', game: 16, mode: 'Visual', date: new Date().toISOString(), seconds: 12, trials: [{correct: true, rt: 304}]};
  const write = () => post('session', {owner, value: session}, cookie);
  assert.equal((await write()).status, 200);
  assert.equal((await write()).status, 200);
  const pref = (first, value) => post('preference', {owner, key: 'plan', value, revision: String(first).padStart(16, '0')+'-34aa88de-da6b-4c1a-8902-facae24b9320'}, cookie);
  const cosmetics = value => post('preference', {owner, key:'settings', value, revision:'0000000000000001-34aa88de-da6b-4c1a-8902-facae24b9320'}, cookie);
  const books={mine:{...newSave.mine(),games:2,wins:1,gold:true,totals:[5,0,0,0,0,0]},
    heist:{...newSave.heist(),xp:800,site:5,style:2,collection:1342,runs:8,wins:3,recent:["finished-1"]},
    prix:{...newSave.prix(),scores:[2160,0,0,0,0],wins:[1,1,1,1,1]},
    gauntlet:{...newSave.gauntlet(),cleared:6,perfect:47,survival:32},circuit:{...newSave.circuit(),races:6,cups:5},revenge:{...newSave.revenge(),wins:3},
    transmission:{...newSave.transmission(),lead:1,step:4}};
  for(const [key,value] of Object.entries(books)){
    const save=entry=>post('preference',{owner,key,value:entry,revision:'0000000000000001-34aa88de-da6b-4c1a-8902-facae24b9320'},cookie);
    assert.equal((await save(value)).status,200);
    assert.equal((await save({...value,at:-1})).status,400);
    assert.deepEqual((await me(cookie)).prefs[key],value);
  }
  const selected = {music:13,effects:0,voice:95,haptics:false,insignia:'chain',finish:'tide',trail:'sky3',contrast:true,ship:5,engine:3};
  assert.equal((await cosmetics(selected)).status,200);
  assert.equal((await cosmetics({insignia:'unknown'})).status,400);
  assert.equal((await cosmetics({finish:'unknown'})).status,400);
  assert.equal((await cosmetics({voice:-1})).status,400);
  assert.equal((await cosmetics({music:101})).status,400);
  assert.equal((await cosmetics({haptics:1})).status,400);
  assert.equal((await cosmetics({ship:6})).status,400);
  assert.equal((await cosmetics({engine:-1})).status,400);
  assert.equal((await post("session",{owner,value:{...session,ship:"invalid"}},cookie)).status,400);
  assert.equal((await post('session',{owner,value:{...session,ghostId:session.id}},cookie)).status,400);
  assert.equal((await pref(220, [16, 24])).status, 200);
  assert.equal((await pref(110, [1, 2])).status, 200);
  assert.equal((await post('session', {owner, value: session}, cookie, 'http://other.invalid')).status, 403);
  const other = await post('register', {name: 'another.player', password: credentials.password});
  const otherCookie = other.headers.getSetCookie()[0].split(';')[0];
  assert.equal((await post('session', {owner, value: session}, otherCookie)).status, 401);
  assert.deepEqual((await me(otherCookie)).sessions, []);
  assert.equal((await fetch(origin + '/private/training.sqlite')).status, 404);
  await stop();
  await start();
  const restored = await me(cookie);
  assert.deepEqual(restored.sessions, [session]);
  assert.deepEqual(restored.prefs.settings, selected);
  assert.deepEqual(restored.prefs.plan, [16, 24]);
  assert.equal((await post('logout', {owner}, cookie)).status, 200);
  assert.equal((await me(cookie)).user, null);
  assert.equal((await post('login', {...credentials,password: 'a different password'})).status, 401);
  const login=await post('login',credentials);
  assert.equal(login.status,200);
  const token=login.headers.getSetCookie()[0].split(';')[0];
  assert.equal((await post('checkout',{owner},token)).status,409);
  assert.equal((await post('recovery',{owner,password:'wrong password'},token)).status,403);
  const recovery=async()=> (await (await post('recovery',{owner,password:credentials.password},token)).json()).code;
  const old=await recovery(),code=await recovery();
  assert.ok(code.length>=30);
  assert.equal(JSON.stringify(await me(token)).includes(code),false);
  const updated={name:credentials.name,password:'different sample passphrase'};
  const reset=code=>post('reset-password',{...updated,code});
  assert.equal((await reset(old)).status,400);
  assert.equal((await reset(code)).status,200);
  assert.equal((await reset(code)).status,400);
  assert.equal((await me(token)).user,null);
  assert.equal((await post('login',credentials)).status,401);
  const next=await post('login',updated);
  const fresh=next.headers.getSetCookie()[0].split(';')[0];
  assert.deepEqual((await me(fresh)).sessions,[session]);
  const backup=execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/backup.mjs',import.meta.url))],
    {env:{...process.env,DATA_DIR:directory,NF_BACKUP_DIR:path.join(directory,'backups')},encoding:'utf8'}).trim();
  const copy=new DatabaseSync(backup,{readOnly:true});
  try{
    assert.equal(copy.prepare("PRAGMA integrity_check").get().integrity_check,'ok');
    assert.deepEqual(JSON.parse(copy.prepare("SELECT body FROM sessions WHERE owner=?").get(owner).body),session);
  }finally{copy.close();}
  const erase=confirm=>post('delete-account',{owner,confirm,password:updated.password},fresh);
  assert.equal((await erase('not-my-name')).status,400);
  assert.equal((await erase(updated.name)).status,200);
  assert.equal((await me(fresh)).user,null);
  assert.equal((await post('login',updated)).status,401);
  assert.deepEqual((await me(otherCookie)).sessions,[]);

  // Simulate a cold restart with just the snapshot, without the source WAL or SHM.
  await stop();
  const restoreDir=path.join(directory,'restore');
  await mkdir(restoreDir);
  await copyFile(backup,path.join(restoreDir,'training.sqlite'));
  await start(restoreDir);
  const recoveredLogin=await post('login',updated);
  const restoredToken=recoveredLogin.headers.getSetCookie()[0].split(';')[0];
  const recoveredState=await me(restoredToken);
  assert.deepEqual(recoveredState.sessions,[session]);
  assert.deepEqual(recoveredState.prefs.settings,selected);
  for(const [key,value] of Object.entries(books))assert.deepEqual(recoveredState.prefs[key],value);
  assert.equal((await post('session',{owner,value:{...session,id:'after-restore'}},restoredToken)).status,200);
  assert.equal((await me(restoredToken)).sessions.length,2);
});
