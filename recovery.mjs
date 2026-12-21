// Verified addresses are separate from billing, user-editable preferences and exports.
import {accessSync,constants} from 'node:fs';
import {execFile} from 'node:child_process';
import {createHash,randomBytes,randomInt} from 'node:crypto';

const hash=value=>createHash('sha256').update(value).digest('hex');
const lifetime=15*60_000;
const sendmail='/usr/sbin/sendmail';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const validAddress=email=>email.length<=254 &&
  /^[A-Za-z0-9][A-Za-z0-9._+-]{0,63}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/.test(email) &&
  !email.includes('..')&&!email.includes('.@');

export function localDelivery(origin){
  if(process.env.CEREORA_CPANEL!=='1'||origin!=='https://cereora.com')return null;
  try{accessSync(sendmail,constants.X_OK);}catch{return null;}
  return (email,subject,text)=>new Promise((resolve,reject)=>{
    if(!validAddress(email))return reject();
    // No shell, arbitrary headers or inherited application credentials.
    const child=execFile(sendmail,['-oi','-t'],{timeout:6000,maxBuffer:4096,env:{PATH:'/usr/bin:/bin'}},
      err=>err?reject():resolve());
    child.stdin.on('error',()=>reject());
    child.stdin.end('From: Cereora <devs@cereora.com>\nTo: '+email+'\nSubject: Cereora - '+subject+
      '\nAuto-Submitted: auto-generated\nContent-Type: text/plain; charset=UTF-8\n\n'+text+'\n');
  });
}

export function createRecovery(db,deliver,receiptEmail){
  db.exec(`
    CREATE TABLE IF NOT EXISTS support_recovery(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS recovery_addresses(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS recovery_pending(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      email TEXT NOT NULL,session TEXT NOT NULL,code TEXT NOT NULL,expires INTEGER NOT NULL);
    CREATE TABLE IF NOT EXISTS recovery_mail(owner TEXT REFERENCES users(id) ON DELETE CASCADE,
      code TEXT NOT NULL,expires INTEGER NOT NULL,PRIMARY KEY(owner,code));
  `);
  // Freeze eligibility once, before serving requests. A new payment, checkout
  // email edit or restart must never add a new way into an existing account.
  db.exec('BEGIN IMMEDIATE');
  try{
    if(!db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='recovery_legacy'").get()){
      db.exec(`CREATE TABLE recovery_legacy(owner TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
        cutoff INTEGER NOT NULL)`);
      if(receiptEmail)db.prepare(`INSERT INTO recovery_legacy
        SELECT DISTINCT u.id,? FROM users u JOIN customers c ON c.owner=u.id
        JOIN subscriptions s ON s.customer=c.customer
        WHERE c.mode='live' AND s.status='active' AND s.until>unixepoch()
        AND NOT EXISTS(SELECT 1 FROM recovery_addresses a WHERE a.owner=u.id)`).run(Date.now());
    }
    db.exec('COMMIT');
  }catch(error){db.exec('ROLLBACK');throw error;}
  const address=owner=>db.prepare('SELECT email FROM recovery_addresses WHERE owner=?').get(owner)?.email;
  const purge=()=>{
    for(const table of ['recovery_pending','recovery_mail','support_recovery'])
      db.prepare('DELETE FROM '+table+' WHERE expires<=?').run(Date.now());
  };
  purge();
  function status(owner){
    const emailAvailable=!!deliver;
    if(!owner)return {emailAvailable,...(emailAvailable&&receiptEmail?{receiptAvailable:true}:{})};
    const email=address(owner);
    return {emailAvailable,verified:!!email,maskedEmail:email?email[0]+'***@'+email.split('@')[1]:undefined,
      hasCode:!!db.prepare('SELECT 1 FROM recovery WHERE owner=?').get(owner)};
  }
  function notify(email,subject){
    if(email&&deliver)void deliver(email,subject,
      'Your Cereora '+subject+'. If this was not you, contact devs@cereora.com immediately. Never share your password or recovery codes.').catch(()=>{});
  }
  function requireDelivery(){
    if(!deliver)fail(503,'Email recovery is unavailable. Use a saved recovery code or contact support.');
  }
  function revoke(owner){
    for(const table of ['recovery','support_recovery','recovery_pending','recovery_mail','recovery_legacy'])
      db.prepare('DELETE FROM '+table+' WHERE owner=?').run(owner);
  }
  // Caller holds a write transaction during generation or password replacement.
  function generate(owner,replace=false){
    const code=randomBytes(24).toString('base64url');
    if(replace)revoke(owner);
    return db.prepare('INSERT OR IGNORE INTO recovery(owner,code) VALUES(?,?)').run(owner,hash(code)).changes?code:undefined;
  }
  function consume(owner,value){
    if(typeof value!=='string'||value.length>160)return false;
    const raw=value.trim(),digest=hash(raw),now=Date.now();
    const accepted=db.prepare('SELECT 1 FROM recovery WHERE owner=? AND code=?').get(owner,digest) ||
      db.prepare('SELECT 1 FROM support_recovery WHERE owner=? AND code=? AND expires>?').get(owner,digest,now) ||
      db.prepare('SELECT 1 FROM recovery_mail WHERE owner=? AND code=? AND expires>?').get(owner,hash(raw.replace(/\s/g,'').toUpperCase()),now);
    if(!accepted)return false;
    revoke(owner);
    return true;
  }
  function start(owner,session,value,throttle){
    requireDelivery();
    const email=typeof value==='string'?value.trim():'';
    if(!validAddress(email))fail(400,'Enter a valid email address.');
    throttle('bind-address:'+hash(email.toLowerCase()),4);
    throttle('bind-owner:'+owner,4);
    purge();
    const code=String(randomInt(100_000_000)).padStart(8,'0');
    const digest=hash(owner+':'+session+':'+code);
    db.prepare('INSERT OR REPLACE INTO recovery_pending VALUES(?,?,?,?,?)')
      .run(owner,email,session,digest,Date.now()+lifetime);
    return async()=>{
      try{
        await deliver(email,'Verify recovery email','Your confirmation code is '+code+
        '. Enter it on the device where you started setup. It expires in 15 minutes.\nIf you did not request this, ignore this message. Never share this code.');
      }catch{
        db.prepare('DELETE FROM recovery_pending WHERE owner=? AND code=?').run(owner,digest);
        fail(503,'We could not send the verification code. Try again later or use a saved recovery code.');
      }
    };
  }
  function confirm(owner,session,code){
    const digest=hash(owner+':'+session+':'+(typeof code==='string'?code.trim():''));
    const row=db.prepare('DELETE FROM recovery_pending WHERE owner=? AND session=? AND code=? AND expires>? RETURNING email')
      .get(owner,session,digest,Date.now());
    if(!row)fail(400,'This verification code is invalid or expired. Check the latest email on the same device.');
    db.prepare('DELETE FROM recovery_legacy WHERE owner=?').run(owner);
    db.prepare('DELETE FROM recovery_mail WHERE owner=?').run(owner);
    db.prepare('INSERT OR REPLACE INTO recovery_addresses VALUES(?,?)').run(owner,row.email);
  }
  function remove(owner){
    for(const table of ['recovery_pending','recovery_mail','recovery_addresses','recovery_legacy'])
      db.prepare('DELETE FROM '+table+' WHERE owner=?').run(owner);
  }
  // Run after the generic HTTP response. New requests never cancel a valid code.
  async function forgot(name,throttle,receipt){
    purge();
    if(!deliver)return;
    const legacy=receipt!==undefined;
    const recipient=legacy?
      db.prepare(`SELECT l.owner,l.cutoff FROM users u JOIN recovery_legacy l ON l.owner=u.id
        WHERE u.name=? AND NOT EXISTS(SELECT 1 FROM recovery_addresses a WHERE a.owner=l.owner)`).get(name):
      db.prepare('SELECT a.owner,a.email FROM users u JOIN recovery_addresses a ON a.owner=u.id WHERE u.name=?').get(name);
    if(!recipient)return;
    const {owner,cutoff}=recipient;
    const email=legacy?await receiptEmail?.(owner,receipt,cutoff):recipient.email;
    if(typeof email!=='string'||!validAddress(email))return;
    throttle('mail-address:'+hash(email.toLowerCase()),4);
    const code=randomBytes(8).toString('hex').toUpperCase();
    const digest=hash(code);
    // Recheck eligibility atomically after the asynchronous billing lookup.
    const inserted=legacy?
      db.prepare(`INSERT INTO recovery_mail SELECT owner,?,? FROM recovery_legacy
        WHERE owner=? AND cutoff=? AND NOT EXISTS(SELECT 1 FROM recovery_addresses WHERE owner=?)`)
        .run(digest,Date.now()+lifetime,owner,cutoff,owner):
      db.prepare('INSERT INTO recovery_mail SELECT owner,?,? FROM recovery_addresses WHERE owner=? AND email=?')
        .run(digest,Date.now()+lifetime,owner,email);
    if(!inserted.changes)return;
    try{
      await deliver(email,'Reset your password','Your password reset code is '+code+
        '. It expires in 15 minutes.\n\nEnter it with your username and new password at https://cereora.com/#/account/code\n\nIf you did not request this, ignore this message. Never share this code.');
    }catch{
      db.prepare('DELETE FROM recovery_mail WHERE owner=? AND code=?').run(owner,digest);
    }
  }
  return {status,address,requireDelivery,notify,generate,consume,start,confirm,remove,forgot,purge};
}
