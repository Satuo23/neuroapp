// Node 24+. Run behind an HTTPS reverse proxy for a public deployment.
import {newSave,validAdventure} from './assets/modules/frontier-state.js';
import http from 'node:http';
import {createSqliteRooms} from './sqlite-rooms.mjs';
import {createArena} from './rift.mjs';
import * as heist from './assets/heist/rules.js';
import * as sunfall from './assets/sunfall/rules.js';
import {createMine} from './mine.mjs';
import {createDraw} from './draw.mjs';
import * as skyspell from './assets/skyspell/rules.js';
import {createRecovery,localDelivery} from './recovery.mjs';
import {siteBilling} from './stripe-sandbox.mjs';
import {createAdmin} from './admin.mjs';
import {inPlan,isActiveGame,dailyRaces} from './assets/modules/entitlements.js';
import {isIP} from 'node:net';
import {DatabaseSync} from 'node:sqlite';
import {randomBytes, randomUUID, scrypt, timingSafeEqual, createHash} from 'node:crypto';
import {promisify} from 'node:util';
import {mkdirSync, createReadStream} from 'node:fs';
import {stat,readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const root = path.dirname(fileURLToPath(import.meta.url));
const port = Number(process.env.PORT || 3000);
const origin = new URL(process.env.PUBLIC_ORIGIN || 'http://localhost:'+port);
const secure = origin.protocol === 'https:';
const trustedProxy=process.env.TRUSTED_PROXY_IP;
if(trustedProxy && !isIP(trustedProxy))throw Error('TRUSTED_PROXY_IP must be the IP address of the reverse proxy.');
if (!secure && !['localhost','127.0.0.1','[::1]'].includes(origin.hostname)) throw Error('Set PUBLIC_ORIGIN to the public HTTPS origin.');
// Keep existing Render links and installed apps usable during the domain change.
// Each host accepts writes only from its own origin.
const allowedOrigins = new Map([[origin.host, origin.origin]]);
const renderHost = process.env.RENDER_EXTERNAL_HOSTNAME;
if (secure && renderHost && /^[a-z0-9-]+\.onrender\.com$/.test(renderHost)) {
  allowedOrigins.set(renderHost, 'https://' + renderHost);
}
const dataDir = path.resolve(process.env.DATA_DIR || path.join(root,'private'));
for(const directory of ['assets','credits','games']){
  const publicDirectory=path.join(root,directory);
  if(dataDir===publicDirectory || dataDir.startsWith(publicDirectory+path.sep))throw Error('Use a private data directory.');
}
process.umask(0o077);
mkdirSync(dataDir,{recursive:true,mode:0o700});
const retired = renderHost === 'neuroforge-1pyn.onrender.com' &&
  process.env.RENDER === 'true' && dataDir === '/var/data/neuroforge' &&
  await (await import('./scripts/source-cutover.mjs')).retiredSource(dataDir,port);
let dispatch;
export function handleRequest(req,res) { return dispatch(req,res); }
if(!retired){
const db = new DatabaseSync(path.join(dataDir,'training.sqlite'));
db.exec(`PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000;
CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY,name TEXT UNIQUE NOT NULL,salt BLOB NOT NULL,hash BLOB NOT NULL);
CREATE TABLE IF NOT EXISTS logins(token TEXT PRIMARY KEY,owner TEXT NOT NULL REFERENCES users(id),expires INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(owner TEXT NOT NULL REFERENCES users(id),id TEXT NOT NULL,at TEXT NOT NULL,body TEXT NOT NULL,PRIMARY KEY(owner,id));
CREATE TABLE IF NOT EXISTS prefs(owner TEXT NOT NULL REFERENCES users(id),key TEXT NOT NULL,body TEXT NOT NULL,revision TEXT NOT NULL DEFAULT '',PRIMARY KEY(owner,key));
CREATE TABLE IF NOT EXISTS attempts(key TEXT PRIMARY KEY,n INTEGER NOT NULL,expires INTEGER NOT NULL);`);
if(!db.prepare('PRAGMA table_info(prefs)').all().some(c=>c.name==='revision')){
  db.exec("ALTER TABLE prefs ADD COLUMN revision TEXT NOT NULL DEFAULT ''");
}
db.exec('CREATE TABLE IF NOT EXISTS recovery(owner TEXT PRIMARY KEY, code TEXT NOT NULL, FOREIGN KEY(owner) REFERENCES users(id) ON DELETE CASCADE)');
const billing=await siteBilling(db,origin.origin,dataDir);
const receiptEmail=billing.membership().mode==='live'?billing.receiptEmail:undefined;
const recovery=createRecovery(db,localDelivery(origin.origin),receiptEmail);
// Aggregate counts only. No account, address, session, or per-visit records.
const pulseEvents=new Set(['visit','first','finish','return','pro','annual','monthly']);
db.exec(`CREATE TABLE IF NOT EXISTS first_flight_counts(
  day TEXT NOT NULL, event TEXT NOT NULL, n INTEGER NOT NULL,
  PRIMARY KEY(day,event)) WITHOUT ROWID`);
const countPulse=db.prepare(`INSERT INTO first_flight_counts(day,event,n) VALUES(date('now'),?,1)
  ON CONFLICT(day,event) DO UPDATE SET n=n+1`);
const sharedRooms = process.env.NF_SQLITE_ROOMS === '1';
const arenas=sharedRooms ? createSqliteRooms(new DatabaseSync(path.join(dataDir,'rooms.sqlite'))) : new Map([
  ["rift",createArena()],
  ["skyspell",createArena({rules:skyspell})],
  ["mine",createMine()],
  ["draw",createDraw()],
  ["heist",createArena({rules:heist,capacity:80})],
  ["sunfall",createArena({rules:sunfall,capacity:80})],
]);
if(!sharedRooms)setInterval(()=>{for(const game of arenas.values())game.tick();},50).unref();
const hashPassword = promisify(scrypt);
const digest = text=>createHash('sha256').update(text).digest('hex');
const tokenName=secure?'__Host-nf_login':'nf_login';
function reject(status,message){throw Object.assign(new Error(message),{status});}
function json(res,data,status=200){
  const body=JSON.stringify(data);
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Content-Length':Buffer.byteLength(body)});
  res.end(body);
}
async function body(req,limit=2*1024*1024){
  if (req.headers.origin!==allowedOrigins.get(req.headers.host) || req.headers['content-type']?.split(';')[0]!=='application/json') reject(403,'Request origin or format was rejected.');
  const chunks=[];let length=0;
  for await (const chunk of req){length+=chunk.length;if(length>limit)reject(413,'This training record is too large.');chunks.push(chunk);}
  try {const data=JSON.parse(Buffer.concat(chunks));if(data && typeof data==='object' && !Array.isArray(data))return data;}catch{}
  reject(400,'Invalid request.');
}
function cookie(req){return (req.headers.cookie||'').split(/;\s*/).find(x=>x.startsWith(tokenName+'='))?.slice(tokenName.length+1)||'';}
function setCookie(res,token,ttl){res.setHeader('Set-Cookie',tokenName+'='+token+'; Path=/; HttpOnly; SameSite=Lax; Max-Age='+ttl+(secure?'; Secure':''));}
function throttle(key,maximum){
  // Share the same persistent limit across concurrent Passenger workers.
  const t=Date.now();
  const hit=db.prepare(`INSERT INTO attempts(key,n,expires) VALUES(?,1,?)
    ON CONFLICT(key) DO UPDATE SET
      n=CASE WHEN attempts.expires>? THEN attempts.n+1 ELSE 1 END,
      expires=CASE WHEN attempts.expires>? THEN attempts.expires ELSE excluded.expires END
    WHERE attempts.expires<=? OR attempts.n<?`).run(key,t+900000,t,t,t,maximum);
  if(!hit.changes)reject(429,'Too many attempts. Try again in 15 minutes.');
}
function clientAddress(req){
  const peer=req.socket.remoteAddress;
  if(trustedProxy && peer===trustedProxy){
    const last=String(req.headers['x-forwarded-for']||'').split(',').at(-1).trim();
    if(isIP(last))return last;
  }
  return peer;
}
const prefKeys=new Set([...Object.keys(newSave),'settings','plan','savedGames','assessment','vocabulary','acceptedWords']);
const isObject=v=>v!==null && typeof v==='object' && !Array.isArray(v);
const validCosmetic=(n,limit=4)=>Number.isInteger(n)&&n>=0&&n<limit;
function validSession(s){
  return isObject(s) && typeof s.id==='string' && /^[\w-]{1,80}$/.test(s.id) && Number.isInteger(s.game) && s.game>=1 && s.game<=42 &&
    typeof s.mode==='string' && s.mode.length<=150 && typeof s.date==='string' && Number.isFinite(Date.parse(s.date)) &&
    (s.ship==null || validCosmetic(s.ship,6)) && (s.engine==null || validCosmetic(s.engine)) &&
    (s.localDay==null || typeof s.localDay==='string' && /^\d{4}-\d{2}-\d{2}$/.test(s.localDay) && Number.isFinite(Date.parse(s.localDay))) &&
    (s.level==null || Number.isInteger(s.level) && s.level>=1 && s.level<=7) &&
    (s.stairStreak==null || Number.isInteger(s.stairStreak) && s.stairStreak>=0 && s.stairStreak<=2) &&
    (s.ghostId==null || typeof s.ghostId==='string' && /^[\w-]{1,80}$/.test(s.ghostId) && s.ghostId!==s.id) &&
    (s.variant==null || typeof s.variant==='string' && s.variant.length<=150) &&
    (s.completed==null || typeof s.completed==='boolean') &&
    (s.assessment==null || typeof s.assessment==='string' && /^[\w-]{1,80}$/.test(s.assessment)) &&
    Number.isFinite(s.seconds) && s.seconds>=0 && Array.isArray(s.trials) && s.trials.length<=12000 &&
    s.trials.every(t=>isObject(t) && (t.correct===null || typeof t.correct==='boolean') && (t.rt==null || Number.isFinite(t.rt) && t.rt>=0) &&
      ['readMs','words','wordCount','repetitions','clusters','switches'].every(k=>t[k]==null || Number.isFinite(t[k])));
}
function validPref(key,v){
  if(!prefKeys.has(key))return false;
  if(Object.hasOwn(newSave,key))return validAdventure(key,v);
  if(key==='plan'||key==='savedGames')return Array.isArray(v)&&v.length<=(key==='plan'?6:42)&&v.every(i=>Number.isInteger(i)&&i>=1&&i<=42);
  if(key==='assessment')return v===null || typeof v==='string' && /^[\w-]{1,80}$/.test(v);
  if(!isObject(v))return false;
  if(key==='settings'){
    return Object.entries(v).every(([k,x])=>k==='finish'?['classic','tide','ember','quasar'].includes(x):
      k==='ship'?validCosmetic(x,6):k==='engine'?validCosmetic(x):
      k==='trail'?typeof x==='string' && /^(sky[0-5])?$/.test(x):
      k==='insignia'?['runs','games','chain','wins','streak','labs','gold','diamond'].includes(x):
      ['name','accent'].includes(k)?typeof x==='string' && x.length<=100:
      ['music','effects','voice'].includes(k)?Number.isInteger(x)&&x>=0&&x<=100:
      ['volume','level','deadline','voiceRate'].includes(k)?(typeof x==='number' || typeof x==='string' && /^[0-9.]+$/.test(x)) && Number.isFinite(Number(x)) && String(x).length<=8 :
      ['haptics','stereo','motion','contrast','colours','spoken','transcript'].includes(k) && typeof x==='boolean');
  }
  return Object.entries(v).every(([word,entry])=>{
    if(!word.length || word.length>100 || ['__proto__','constructor','prototype'].includes(word))return false;
    if(key==='vocabulary')return isObject(entry) && Number.isFinite(entry.due) && Number.isFinite(entry.days) && entry.days>=0;
    return Array.isArray(entry) && entry.every(w=>typeof w==='string');
  });
}
let authJobs=0;
function transaction(action){
  db.exec('BEGIN IMMEDIATE');
  try{action();db.exec('COMMIT');}catch(err){db.exec('ROLLBACK');throw err;}
}
const kdf=(pw,salt)=>hashPassword(pw,salt,64,{N:32768,r:8,p:3,maxmem:64*1024*1024});
const admin=createAdmin(db,billing,{
  transaction,digest,adminId:process.env.NF_ADMIN_USER_ID,
  cpanel:process.env.CEREORA_CPANEL,origin:origin.origin,
  async verify(account,password){
    if(typeof password!=='string'||!password||Buffer.byteLength(password)>256)
      reject(400,'Enter your current password.');
    if(authJobs>=4)reject(503,'Please try again shortly.');
    const counter='admin-unlock:'+account.id;
    throttle(counter,6);
    authJobs++;
    try{
      const hash=await kdf(password,account.salt);
      if(!timingSafeEqual(hash,account.hash))reject(403,'Check your current password.');
      db.prepare('DELETE FROM attempts WHERE key=?').run(counter);
      return hash;
    }finally{authJobs--;}
  }
});
async function privateAction(req,res,user,route,data){
  const reset=route==='reset-password';
  if(!reset && (!user||data.owner!==user.id))reject(401,'Sign in again.');
  if(reset && user)reject(409,'Sign out before recovery.');
  const name=reset?String(data.name||'').trim().toLowerCase():user.name;
  const pw=data.password;
  const session=digest(cookie(req));
  const credential=()=>db.prepare('SELECT users.hash FROM users JOIN logins ON owner=users.id WHERE users.id=? AND token=? AND expires>?')
    .get(user.id,session,Date.now());
  if(route==='recovery-email-confirm'){
    throttle('bind-confirm:'+user.id,10);
    let old;
    transaction(()=>{
      if(!credential())reject(401,'Sign in again.');
      old=recovery.address(user.id);
      recovery.confirm(user.id,session,data.code);
    });
    if(old!==recovery.address(user.id))recovery.notify(old,'recovery email was changed');
    return json(res,{ok:true,recovery:recovery.status(user.id)});
  }
  if(!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(name)||typeof pw!=='string'||pw.length<12||Buffer.byteLength(pw)>256)
    reject(400,'Enter your username and a password of 12 or more characters.');
  throttle('privacy-ip:'+clientAddress(req),50);throttle('privacy:'+name,10);
  if(authJobs>=4)reject(503,'Please try again shortly.');
  authJobs++;
  try{
    const record=db.prepare('SELECT * FROM users WHERE name=?').get(name);
    const salt=reset||!record?randomBytes(16):record.salt;
    const hash=await kdf(pw,salt);
    if(reset){
      let email;
      transaction(()=>{
        if(!record||!recovery.consume(record.id,data.code))
          reject(400,'Check your username and recovery code. Temporary codes expire after 15 minutes.');
        email=recovery.address(record.id);
        db.prepare('UPDATE users SET salt=?,hash=? WHERE id=?').run(salt,hash,record.id);
        db.prepare('DELETE FROM logins WHERE owner=?').run(record.id);
        db.prepare('DELETE FROM attempts WHERE key IN (?,?,?)').run('name:'+name,'privacy:'+name,'bind-confirm:'+record.id);
      });
      recovery.notify(email,'password was reset');
      return json(res,{ok:true});
    }
    // Recheck the session and password under the same lock as any credential change.
    let code,send,old;
    transaction(()=>{
      const active=credential();
      if(!active||!timingSafeEqual(active.hash,hash))reject(403,'Check your current password.');
      if(route==='recovery')code=recovery.generate(user.id,true);
      if(route==='recovery-email-start'){
        throttle('bind-ip:'+clientAddress(req),12);
        send=recovery.start(user.id,session,data.email,throttle);
      }
      if(route==='recovery-email-remove'){
        old=recovery.address(user.id);
        recovery.remove(user.id);
      }
    });
    if(route!=='delete-account'){
      if(send)await send();
      if(old)recovery.notify(old,'recovery email was removed');
      return json(res,{ok:true,code,recovery:recovery.status(user.id)});
    }
    if(route==='delete-account'){
      if(data.confirm!==name)reject(400,'Type your username to confirm.');
      await billing.removeAccount(user.id,()=>transaction(()=>{
        if(!db.prepare('SELECT 1 FROM logins WHERE owner=? AND token=? AND expires>?').get(user.id,digest(cookie(req)),Date.now()))reject(401,'Sign in again.');
        for(const table of ['prefs','sessions','logins','recovery','customers'])db.prepare('DELETE FROM '+table+' WHERE owner=?').run(user.id);
        db.prepare('DELETE FROM users WHERE id=?').run(user.id);
        db.prepare('DELETE FROM attempts WHERE key IN (?,?)').run('name:'+name,'privacy:'+name);
      }));
      setCookie(res,'',0);return json(res,{ok:true});
    }
  }finally{authJobs--;}
}
async function api(req,res,route,params){
  if(route==='pulse'){
    if(req.method!=='POST')reject(405,'Unsupported method.');
    const data=await body(req,64);
    if(Object.keys(data).length!==1 || !pulseEvents.has(data.event))reject(400,'Unknown event.');
    if(req.headers.dnt!=='1' && req.headers['sec-gpc']!=='1')countPulse.run(data.event);
    return json(res,{ok:true});
  }
  const game=arenas.get(route);
  if(game){
    if(req.method!=='POST')reject(405,'Unsupported method.');
    const result=await game.handle(await body(req,route==='draw'?2048:1024),clientAddress(req),res);
    if(result&&!res.destroyed)json(res,result);
    return;
  }
  if(route==='stripe/webhook'&&req.method==='POST'){await billing.webhook(req);return json(res,{received:true});}
  const user=db.prepare('SELECT u.id,u.name FROM logins l JOIN users u ON u.id=l.owner WHERE l.token=? AND l.expires>?').get(digest(cookie(req)),Date.now());
  if(route.startsWith('admin/')){
    if(req.method!=='POST')reject(405,'Unsupported method.');
    if(!user)reject(401,'Sign in again.');
    if(req.headers.host!==origin.host||!admin.isAdmin(user.id,user.name))reject(403,'Administrator access required.');
    const data=await body(req,2048);
    if(data.owner!==user.id)reject(403,'Administrator access required.');
    return json(res,await admin.run(digest(cookie(req)),route.slice(6),data));
  }
  if(route==='me' && req.method==='GET'){
    if(admin.isAdmin(user?.id,user?.name)&&req.headers.host===origin.host)user.admin=true;
    // A returning tab only needs to know if its session changed.
    if(params.get('identity')==='1')return json(res,{user:user||null,
      ...user&&params.has('access')?{full:admin.membership(user.id).full}:{}});
    const membership=admin.membership(user?.id);
    if(!user)return json(res,{user:null,membership,recovery:recovery.status()});
    const saved=db.prepare('SELECT key,body,revision FROM prefs WHERE owner=?').all(user.id);
    const prefs=Object.fromEntries(saved.map(p=>[p.key,JSON.parse(p.body)]));
    const lastWrite=saved.reduce((value,p)=>Math.max(value,Number(p.revision.slice(0,16))),0);
    const sessions=db.prepare('SELECT body FROM sessions WHERE owner=? ORDER BY at DESC,id DESC').all(user.id).map(s=>JSON.parse(s.body));
    return json(res,{user,prefs,sessions,lastWrite,membership,recovery:recovery.status(user.id)});
  }
  if(req.method!=='POST')reject(405,'Unsupported method.');
  const data=await body(req);
  if(route==='forgot-password'){
    recovery.requireDelivery();
    const name=typeof data.name==='string'?data.name.trim().toLowerCase():'';
    if(!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(name))reject(400,'Enter a valid username.');
    const receipt=data.receipt;
    if(receipt!==undefined&&(!receiptEmail||typeof receipt!=='string'||receipt.length>70||!/^#?\s*[A-Za-z0-9-]{3,64}$/.test(receipt.trim())))
      reject(400,'Enter the receipt or invoice number from your latest Cereora Pro payment.');
    throttle('forgot-ip:'+clientAddress(req),35);
    throttle('forgot-name:'+digest(name),3);
    json(res,{ok:true});
    // Lookup, quota checks and delivery happen only after returning the same response.
    setImmediate(()=>void recovery.forgot(name,throttle,receipt).catch(()=>{}));
    return;
  }
  if(['reset-password','recovery','delete-account','recovery-email-start','recovery-email-confirm','recovery-email-remove'].includes(route))
    return privateAction(req,res,user,route,data);
  if(route==='register'||route==='login'){
    if(user)reject(409,'Sign out before switching accounts.');
    const name=String(data.name||'').trim().toLowerCase(),pw=data.password;
    if(!/^[a-z0-9][a-z0-9_.-]{2,31}$/.test(name)||typeof pw!=='string'||pw.length<(route==='register'?12:1)||Buffer.byteLength(pw)>256)reject(400,'Use a 3–32 character username and a password of at least 12 characters (up to 256 bytes).');
    throttle('ip:'+clientAddress(req),100);throttle('name:'+name,12);
    if(authJobs>=4)reject(503,'The server is busy. Please retry.');
    authJobs++;
    try{
      const existing=db.prepare('SELECT * FROM users WHERE name=?').get(name);
      const salt=route==='login'&&existing?existing.salt:randomBytes(16);
      const hashed=await kdf(pw,salt);
      let owner,code;
      const token=randomBytes(32).toString('hex'),ttl=30*86400;
      transaction(()=>{
        if(route==='register'){
          owner=randomUUID();
          const r=db.prepare('INSERT OR IGNORE INTO users VALUES(?,?,?,?)').run(owner,name,salt,hashed);
          if(!r.changes)reject(409,'That username is unavailable.');
        }else{
          if(!existing || !timingSafeEqual(existing.hash,hashed) || !db.prepare("SELECT 1 FROM users WHERE id=? AND hash=?").get(existing.id,hashed))reject(401,'Incorrect username or password.');
          owner=existing.id;
        }
        db.prepare('DELETE FROM attempts WHERE key=?').run('name:'+name);
        db.prepare('INSERT INTO logins VALUES(?,?,?)').run(digest(token),owner,Date.now()+ttl*1000);
        if(data.setupRecovery===true)code=recovery.generate(owner);
      });
      setCookie(res,token,ttl);return json(res,{user:{id:owner,name},code});
    }finally{authJobs--;}
  }
  if(!user||data.owner!==user.id)reject(401,'Sign in to the same account to save these changes.');
  if(route==='membership')return json(res,admin.membership(user.id));
  if(route==='checkout'||route==='portal'){
    if(route==='checkout'&&admin.membership(user.id).complimentary)
      reject(409,'You already have complimentary Pro access. Refresh your membership.');
    throttle('billing:'+user.id,20);
    return json(res,await billing.payment(user.id,route,data.plan));
  }
  if(route==='launch'){
    const {full}=admin.membership(user.id);
    const game=data.game;
    if(!Number.isInteger(game)||game<1||game>42)reject(400,'Choose a valid game.');
    if(!isActiveGame(game))reject(410,'This game has been retired.');
    if(!inPlan(game,full))reject(403,'A Pro plan is required for this game.');
    if(data.race&&!full){
      const day=data.day;
      if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day)||!(Math.abs(Date.parse(day+'T12:00:00Z')-Date.now())<27*3600000))reject(400,'Check your device date.');
      const rows=db.prepare("SELECT count(*) AS used FROM sessions WHERE owner=? AND json_extract(body,'$.localDay')=? AND json_extract(body,'$.completed')=1 AND json_extract(body,'$.ghostId') IS NOT NULL").get(user.id,day);
      if(rows.used>=dailyRaces)reject(403,'Your free ghost race is complete for today.');
    }
    return json(res,{allowed:true});
  }
  if(route==='logout'){
    db.prepare('DELETE FROM logins WHERE token=?').run(digest(cookie(req)));setCookie(res,'',0);return json(res,{ok:true});
  }
  if(route==='session'){
    const s=data.value;if(!validSession(s))reject(400,'Invalid session.');
    db.prepare('INSERT OR IGNORE INTO sessions VALUES(?,?,?,?)').run(user.id,s.id,new Date(s.date).toISOString(),JSON.stringify(s));
  }else if(route==='preference'){
    if(!validPref(data.key,data.value) || typeof data.revision!=='string' || !/^\d{16}-[\da-f-]{36}$/.test(data.revision))reject(400,'Invalid preference.');
    db.prepare(`INSERT INTO prefs(owner,key,body,revision) VALUES(?,?,?,?)
      ON CONFLICT(owner,key) DO UPDATE SET body=excluded.body,revision=excluded.revision
      WHERE excluded.revision>prefs.revision`).run(user.id,data.key,JSON.stringify(data.value),data.revision);
  }else reject(404,'Unknown request.');
  json(res,{ok:true});
}
setInterval(()=>{
  recovery.purge();
  for(const table of ['logins','attempts'])db.prepare('DELETE FROM '+table+' WHERE expires<=?').run(Date.now());
},900000).unref();
const types={'.html':'text/html; charset=utf-8','.css':'text/css','.js':'text/javascript','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2','.mp3':'audio/mpeg','.webmanifest':'application/manifest+json','.txt':'text/plain'};
// Link previews need an absolute URL on both the home page and game invitations.
// Resolve it from the deployment's configured origin, never from forwarded headers.
async function appDocument(requestOrigin, entry = './assets/start.js') {
  const html = await readFile(path.join(root, 'index.html'), 'utf8');
  const card = './assets/arcade/cereora-share.png';
  return Buffer.from(html.replace(card, new URL(card, requestOrigin).href).replace('./assets/start.js', entry));
}
const entries = new Map([
  ['/sunfall','./assets/launch.js'],
  ['/mind-heist','./assets/heist/launch.js'],
  ['/mine','./assets/mine/launch.js'],
  ['/draw','./assets/draw/launch.js'],
  ['/mimic','./assets/mimic/launch.js'],
  ['/alien','./assets/alien/launch.js'],
  ['/omega','./assets/omega/launch.js'],
  ['/other','./assets/other/launch.js'],
]);
// Membership is a hash route in every app document. Only those documents
// need Stripe.js, Checkout, bank authentication and Link. The service worker
// and other resources retain the same-origin policy.
const sharedCsp="default-src 'self'; media-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'";
const localCsp=sharedCsp+"; script-src 'self'; connect-src 'self'; img-src 'self' data: blob:";
const appCsp=[
  sharedCsp,
  "worker-src 'self'",
  "script-src 'self' https://js.stripe.com https://*.js.stripe.com https://checkout.stripe.com",
  "connect-src 'self' https://api.stripe.com https://checkout.stripe.com https://link.com https://*.link.com",
  "frame-src 'self' https://js.stripe.com https://*.js.stripe.com https://checkout.stripe.com https://hooks.stripe.com https://link.com https://*.link.com",
  "img-src 'self' data: blob: https://*.stripe.com https://*.link.com"
].join('; ');
// Only the empty measurement document may run the Google tag. Keep the
// arcade, checkout, account pages, API and worker policies unchanged.
const measurementCsp=[
  "default-src 'none'", "base-uri 'none'", "frame-ancestors 'self'", "form-action 'none'",
  "script-src https://www.googletagmanager.com",
  "connect-src https://www.googletagmanager.com https://*.google-analytics.com https://*.analytics.google.com",
  "img-src https://www.googletagmanager.com https://*.google-analytics.com"
].join('; ');
dispatch = async function(req,res){
  res.setHeader('Content-Security-Policy',localCsp);
  res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');res.setHeader('X-Frame-Options','DENY');
  try{
    const requestOrigin=allowedOrigins.get(req.headers.host);
    if(!requestOrigin)reject(400,'Unrecognised host.');
    const url=new URL(req.url,requestOrigin);
    if(url.pathname.startsWith('/api/'))return await api(req,res,url.pathname.slice(5),url.searchParams);
    if(!['GET','HEAD'].includes(req.method))reject(405,'Unsupported method.');
    // A direct launch must also work under an older cache-first worker.
    // The distinct document and entry URL bypass its cached route table.
    if(entries.has(url.pathname)){
      const page=await appDocument(requestOrigin,entries.get(url.pathname));
      res.setHeader('Content-Security-Policy',appCsp);
      res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
      return res.end(req.method==='HEAD'?undefined:page);
    }
    // Public guide routes have exactly one optional slug. Never serve arbitrary
    // files from games/, or add XML to the shared assets/credits extensions.
    const guide=/^\/games(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)?\/?$/.test(url.pathname);
    const name=guide ? url.pathname.slice(1).replace(/\/$/,'')+'/index.html'
      : url.pathname==='/'?'index.html':url.pathname.slice(1);
    const special = name==='sitemap.xml' ? 'application/xml; charset=utf-8'
      : name==='robots.txt' ? 'text/plain; charset=utf-8' : null;
    if(!guide&&!special&&!['index.html','manifest.webmanifest','sw.js','offline-files.js','games/guide.css'].includes(name)&&!/^(assets|credits)\/[a-zA-Z0-9_./-]+$/.test(name))reject(404,'Not found.');
    const file=path.join(root,name),type=special||types[path.extname(file)];
    if(!type || name.includes('..'))reject(404,'Not found.');
    const info=await stat(file);if(!info.isFile())reject(404,'Not found.');
    if(guide&&!url.pathname.endsWith('/')){
      res.writeHead(308,{Location:url.pathname+'/'+url.search});
      return res.end();
    }
    const page=name==='index.html'?await appDocument(requestOrigin):null;
    if(page)res.setHeader('Content-Security-Policy',appCsp);
    if(name==='assets/measurement.html'){
      res.setHeader('Content-Security-Policy',measurementCsp);
      res.setHeader('X-Frame-Options','SAMEORIGIN');
      res.setHeader('Referrer-Policy','no-referrer');
    }
    const etag=page?'"'+digest(page)+'"':'W/"'+info.size.toString(16)+'-'+Math.trunc(info.mtimeMs).toString(16)+'"';
    res.setHeader('ETag',etag);
    res.setHeader('Cache-Control','no-cache');
    const validators=(req.headers['if-none-match']||'').split(',').map(value=>value.trim());
    if(validators.includes(etag)||validators.includes('*')){res.writeHead(304);return res.end();}
    res.writeHead(200,{'Content-Type':type,'Content-Length':page?.length??info.size});
    if(req.method==='HEAD')res.end();else if(page)res.end(page);else createReadStream(file).on('error',()=>res.destroy()).pipe(res);
  }catch(error){if(!res.headersSent)json(res,{error:error.status?error.message:error.code==='ENOENT'?'Not found.':'Request failed.'},error.status||(error.code==='ENOENT'?404:500));else res.destroy();}
};
if(process.env.CEREORA_CPANEL !== '1'){
  const server=http.createServer(handleRequest);
  server.requestTimeout=20000;server.headersTimeout=15000;
  server.listen(port,process.env.BIND_HOST||'127.0.0.1',()=>console.log('Cereora running at '+origin.origin));
}
}
