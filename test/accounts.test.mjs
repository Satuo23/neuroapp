import {createRecovery} from '../recovery.mjs';
import {createHash,randomBytes} from 'node:crypto';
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
  const identity=await call(primary,'me?identity=1',undefined,undefined,login.cookie.split(';')[0]);
  assert.deepEqual(identity.body,{user:login.body.user});
  assert.deepEqual((await call(primary,'me?identity=1')).body,{user:null});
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
    signal:{...newSave.signal(),step:7,city:2,seed:73,marks:4,home:1,best:3},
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
  assert.deepEqual(restored.prefs.signal,books.signal);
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

test('first sign-in setup, signed-in-only changes and expiring private recovery keep account identity',async t=>{
  const {origin,directory}=await testServer(t);
  const post=(route,data,Cookie='')=>fetch(origin+'/api/'+route,{
    method:'POST',headers:{Origin:origin,'Content-Type':'application/json',Cookie},body:JSON.stringify(data)
  });
  const me=async(Cookie='')=>(await fetch(origin+'/api/me',{headers:{Cookie}})).json();
  const creds={name:'player-two',password:'local test password',setupRecovery:true};
  const registration=await post('register',creds);
  const token=registration.headers.getSetCookie()[0].split(';')[0];
  const {code,user:{id:owner}}=await registration.json();
  assert.match(code,/^[A-Za-z0-9_-]{32}$/);
  assert.deepEqual((await me()).recovery,{emailAvailable:false});
  assert.deepEqual((await me(token)).recovery,{emailAvailable:false,hasCode:true,verified:false});
  assert.equal((await (await post('login',creds)).json()).code,undefined);
  assert.equal((await post('forgot-password',{name:creds.name})).status,503);
  const request={owner,email:'test@example.invalid',password:creds.password};
  for(const route of ['recovery-email-start','recovery-email-remove','recovery-email-confirm']){
    assert.equal((await post(route,request)).status,401);
    assert.equal((await post(route,{...request,owner:'another'},token)).status,401);
  }
  assert.equal((await post('recovery-email-start',{...request,password:'a wrong password'},token)).status,403);
  assert.equal((await post('recovery-email-start',request,token)).status,503);
  const db=new DatabaseSync(path.join(directory,'training.sqlite'));
  t.after(()=>db.close());
  const temp=randomBytes(24).toString('base64url');
  db.prepare('INSERT INTO support_recovery VALUES(?,?,?)').run(owner,createHash('sha256').update(temp).digest('hex'),Date.now()-1);
  const updated={...creds,password:'updated local password'};
  const reset=value=>post('reset-password',{...updated,code:value});
  assert.equal((await reset(temp)).status,400);
  assert.equal((await me(token)).recovery.hasCode,true);
  db.prepare('UPDATE support_recovery SET expires=? WHERE owner=?').run(Date.now()+900000,owner);
  const attempts=await Promise.all([reset(temp),reset(temp)]);
  assert.deepEqual(attempts.map(r=>r.status).sort(),[200,400]);
  assert.equal((await me(token)).user,null);
  assert.equal((await reset(code)).status,400);
  const login=await (await post('login',updated)).json();
  assert.equal(login.user.id,owner);
  assert.ok(login.code&&login.code!==code);
});

test('verified email changes, delivery, expiry, masking and revocation with an in-memory mailbox',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT);
    CREATE TABLE recovery(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,code TEXT);
    INSERT INTO users VALUES('one','player'),('two','other')`);
  const messages=[];
  const recovery=createRecovery(db,async(to,subject,text)=>{messages.push({to,subject,text});});
  const throttle=()=>{};
  const start=email=>recovery.start('one','session',email,throttle)();
  const code=()=>messages.at(-1).text.match(/code is ([A-F0-9]+)\./)[1];
  const email='test@example.invalid';
  for(const invalid of ['bad','user@abc','x@test.net\nBcc: a@test.net','a@test.net,b@test.net','-a@test.net']){
    assert.throws(()=>start(invalid),{status:400});
  }
  await start(email);
  const verification=code();
  assert.match(verification,/^\d{8}$/);
  assert.equal(recovery.status('one').verified,false);
  for(const name of ['unknown','other','player'])await recovery.forgot(name,throttle);
  assert.equal(messages.length,1);
  assert.throws(()=>recovery.confirm('one','wrong session',verification),{status:400});
  assert.throws(()=>recovery.confirm('two','session',verification),{status:400});
  recovery.confirm('one','session',verification);
  assert.throws(()=>recovery.confirm('one','session',verification),{status:400});
  assert.equal(recovery.status('one').maskedEmail,'t***@example.invalid');
  assert.equal(recovery.status('one').verified,true);
  await start('new@example.invalid');
  const replacement=code();
  db.exec('UPDATE recovery_pending SET expires=0');
  assert.throws(()=>recovery.confirm('one','session',replacement),{status:400});
  recovery.purge();
  assert.equal(db.prepare('SELECT count(*) n FROM recovery_pending').get().n,0);
  await recovery.forgot('player',throttle);
  const expired=code();
  assert.equal(messages.at(-1).to,email);
  db.exec('UPDATE recovery_mail SET expires=0');
  assert.equal(recovery.consume('one',expired),false);
  await recovery.forgot('player',throttle);
  const reset=code();
  assert.match(reset,/^[A-F0-9]{16}$/);
  const saved=recovery.generate('one');
  await recovery.forgot('player',throttle);
  const second=code();
  assert.equal(recovery.consume('two',reset),false);
  assert.equal(recovery.consume('one',reset.toLowerCase().match(/.{4}/g).join(' ')),true);
  for(const value of [reset,second,saved])assert.equal(recovery.consume('one',value),false);
  assert.equal(recovery.status('one').verified,true);
  await recovery.forgot('player',throttle);
  const before=code();
  await start('changed@example.invalid');
  recovery.confirm('one','session',code());
  assert.equal(recovery.consume('one',before),false);
  await recovery.forgot('player',throttle);
  assert.equal(messages.at(-1).to,'changed@example.invalid');
  recovery.remove('one');
  assert.equal(recovery.consume('one',code()),false);
  assert.equal(recovery.status('one').verified,false);
  const failed=createRecovery(db,async()=>{throw Error('Delivery failure');});
  await assert.rejects(failed.start('one','session',email,throttle)(),{status:503});
  assert.equal(db.prepare('SELECT count(*) n FROM recovery_pending').get().n,0);
});

test('legacy receipt verifies a frozen inbox once and cannot supersede user-set recovery',async t=>{
  const db=new DatabaseSync(':memory:');
  t.after(()=>db.close());
  db.exec(`PRAGMA foreign_keys=ON;
    CREATE TABLE users(id TEXT PRIMARY KEY,name TEXT);
    CREATE TABLE customers(owner TEXT,mode TEXT,customer TEXT);
    CREATE TABLE subscriptions(customer TEXT,status TEXT,until INTEGER);
    CREATE TABLE recovery(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,code TEXT);
    INSERT INTO users VALUES('a','alpha'),('b','bravo'),('c','charlie'),('d','delta'),('e','echo');
    INSERT INTO customers VALUES('a','live','c1'),('b','live','c2'),('c','live','c3'),('d','test','c4'),('e','live','c5');
    INSERT INTO subscriptions VALUES('c1','active',unixepoch()+1000),('c2','active',unixepoch()+1000),
      ('c3','active',unixepoch()+1000),('c4','active',unixepoch()+1000),('c5','active',unixepoch()-10);`);
  const deliveries=[],lookups=[];
  const deliver=async(to,subject,text)=>deliveries.push({to,text});
  const mailbox='paid@example.invalid';
  const lookup=async(owner,ref,cutoff)=>{
    lookups.push({owner,ref,cutoff});
    if(ref==='INV-123')return mailbox;
  };
  const throttle=()=>{};
  const setup=()=>createRecovery(db,deliver,lookup);
  const service=setup();
  assert.deepEqual(service.status(),{emailAvailable:true,receiptAvailable:true});
  const saved=service.generate('a');
  await service.forgot('alpha',throttle,'WRONG');
  for(const name of ['missing','charlie-new','delta','echo'])await service.forgot(name,throttle,'INV-123');
  assert.equal(deliveries.length,0);
  assert.equal(lookups.length,1);
  assert.equal(service.consume('a','INV-123'),false);
  await service.forgot('alpha',throttle,'INV-123');
  assert.equal(deliveries.length,1);
  assert.equal(deliveries[0].to,mailbox);
  assert.equal(lookups[1].owner,'a');
  assert.equal(lookups[1].cutoff,lookups[0].cutoff);
  assert.ok(lookups[1].cutoff<=Date.now());
  assert.equal(service.address('a'),undefined);
  const code=deliveries[0].text.match(/code is ([A-F0-9]{16})\./)[1];
  assert.notEqual(db.prepare('SELECT code FROM recovery_mail').get().code,code);
  assert.equal(service.consume('b',code),false);
  assert.equal(service.consume('a',code),true);
  assert.equal(service.consume('a',code),false);
  assert.equal(service.consume('a',saved),false);

  // A verified address wins even if the receipt check is already in flight.
  await service.start('b','browser','verified@example.invalid',throttle)();
  const pending=service.forgot('bravo',throttle,'INV-123');
  service.confirm('b','browser',deliveries.at(-1).text.match(/code is ([0-9]{8})\./)[1]);
  await pending;
  assert.equal(deliveries.length,2);
  assert.equal(db.prepare('SELECT count(*) n FROM recovery_mail').get().n,0);
  service.remove('b');
  service.generate('c',true);
  db.exec("UPDATE subscriptions SET until=unixepoch()+1000 WHERE customer='c5'");
  const restarted=setup();
  for(const name of ['alpha','bravo','charlie','delta','echo'])await restarted.forgot(name,throttle,'INV-123');
  assert.equal(deliveries.length,2);
  assert.equal(lookups.length,3);
});

test('admin access requires the designated login, a current password and a short-lived session key',async t=>{
  const env={NF_BILLING_MODE:'test',STRIPE_SECRET_KEY:'sk_test_fixture',STRIPE_PRICE_ID:'price_fixture',
    STRIPE_WEBHOOK_SECRET:'whsec_fixture',NF_ADMIN_USER_ID:''};
  const {origin,directory,start,stop}=await testServer(t,env);
  const api=(route,cookie='',data,from=origin)=>fetch(origin+'/api/'+route,{
    method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,
    headers:{Cookie:cookie,Origin:from,'Content-Type':'application/json'}
  });
  const password='only-for-test-'+randomBytes(12).toString('hex');
  async function sign(name,route='register'){
    const res=await api(route,'',{name,password,admin:true});
    assert.equal(res.status,200);
    const cookie=res.headers.getSetCookie()[0].split(';')[0];
    return {id:(await res.json()).user.id,cookie};
  }
  const admin=await sign('test.owner'),player=await sign('test.player');
  const owner=admin.id, target=player.id;
  const unlock={owner,password};
  assert.equal((await api('admin/unlock',admin.cookie,unlock)).status,403);
  assert.equal((await (await api('me',admin.cookie)).json()).user.admin,undefined);
  await stop();
  env.NF_ADMIN_USER_ID=owner;
  await start();
  const read=async c=>(await api('me',c)).json();
  assert.equal((await read(admin.cookie)).user.admin,true);
  assert.equal((await read(player.cookie)).user.admin,undefined);
  assert.equal((await api('admin/players','',{})).status,401);
  assert.equal((await api('admin/players',admin.cookie)).status,405);
  assert.equal((await api('admin/unlock',player.cookie,unlock)).status,403);
  assert.equal((await api('admin/unlock',admin.cookie,unlock,'https://elsewhere.example')).status,403);
  assert.equal((await api('admin/unlock',admin.cookie,{owner,password:'wrong'})).status,403);
  assert.equal((await api('admin/players',admin.cookie,{owner})).status,403);
  const access=async()=>(await api('admin/unlock',admin.cookie,unlock)).json();
  const {key,lifetime}=await access();
  assert.equal(lifetime,600000);
  assert.equal(typeof key,'string');
  const call=(action,data={})=>api('admin/'+action,admin.cookie,{owner,key,...data});
  const other=await sign('test.owner','login');
  assert.equal((await api('admin/players',other.cookie,{owner,key})).status,403);
  assert.equal((await api('admin/players',player.cookie,{owner,key})).status,403);
  assert.equal((await call('players',{owner:target})).status,403);
  const res=await call('players');
  assert.equal(res.headers.get('cache-control'),'no-store');
  const roster=await res.json();
  assert.equal(roster.total,2);
  assert.doesNotMatch(JSON.stringify(roster),/password|hash|salt|token|email|invoice|receipt|recovery/i);
  const cmd={target,days:30,reason:'gift',version:null};
  assert.equal((await api('admin/change',player.cookie,{owner,key,...cmd})).status,403);
  const launch=()=>api('launch',player.cookie,{owner:target,game:23});
  assert.equal((await launch()).status,403);
  assert.equal((await call('change',cmd)).status,200);
  assert.equal((await call('change',cmd)).status,409);
  const plan=(await read(player.cookie)).membership;
  assert.ok(plan.full&&plan.complimentary.until>Date.now()&&!plan.manage);
  assert.equal((await launch()).status,200);
  assert.equal((await api('checkout',player.cookie,{owner:target,plan:'monthly'})).status,409);
  const {grant}=await (await call('player',{target})).json();
  assert.equal((await call('change',{...cmd,days:'revoke',version:grant.version})).status,200);
  assert.equal((await launch()).status,403);
  assert.equal((await (await call('audit')).json()).total,2);
  assert.equal((await call('lock')).status,200);
  assert.equal((await call('players')).status,403);
  const second=await access();
  const db=new DatabaseSync(path.join(directory,'training.sqlite'));
  t.after(()=>db.close());
  assert.notEqual(db.prepare('SELECT fingerprint FROM admin_unlocks').get().fingerprint,second.key);
  db.exec('UPDATE admin_unlocks SET expires=0');
  assert.equal((await call('players',{key:second.key})).status,403);
  const third=await access();
  assert.equal((await api('logout',admin.cookie,{owner})).status,200);
  assert.equal(db.prepare('SELECT count(*) n FROM admin_unlocks').get().n,0);
  assert.equal((await call('audit',{key:third.key})).status,401);
});
