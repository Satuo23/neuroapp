// Access is bound to the account ID. Short-lived panel keys are tied to one
// live login, shared by the Passenger workers and never stored in a browser.
import {randomBytes,timingSafeEqual} from 'node:crypto';
import {createAdminReports} from './admin-reports.mjs';
import {createAdminGrants} from './admin-grants.mjs';

const idPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
const lifetime=10*60*1000;

// Fingerprint of the independently verified, immutable UUID and account name.
// Neither the name alone nor a payment can confer a role. An explicit setting
// (including "off") always overrides the production pin.
const productionOwner='9d7d48f6a98023ab69e59e9466297e2f6393b2fac46dcb73b93ace39c4653866';
export function ownerAccess(digest,{adminId,cpanel,origin},pin=productionOwner){
  return (id,name)=>{
    if(typeof id!=='string'||!idPattern.test(id))return false;
    if(adminId!==undefined)return id===adminId;
    return cpanel==='1'&&origin==='https://cereora.com'&&typeof name==='string'&&
      digest('Cereora admin v1|'+id+'|'+name)===pin;
  };
}

export function createAdmin(db,billing,{transaction,digest,verify,adminId,cpanel,origin}){
  const grants=createAdminGrants(db,billing);
  const reports=createAdminReports(db,grants.access);
  const isAdmin=ownerAccess(digest,{adminId,cpanel,origin});
  db.exec(`CREATE TABLE IF NOT EXISTS admin_unlocks(
    session TEXT PRIMARY KEY NOT NULL REFERENCES logins(token) ON DELETE CASCADE,
    fingerprint TEXT NOT NULL, expires INTEGER NOT NULL
  )`);
  const identity=db.prepare(`SELECT u.id,u.name,u.hash,u.salt FROM logins l JOIN users u ON l.owner=u.id
    WHERE l.token=? AND l.owner=? AND l.expires>?`);
  const valid=db.prepare('SELECT 1 FROM admin_unlocks WHERE session=? AND fingerprint=? AND expires>?');
  const unlock=db.prepare(`INSERT INTO admin_unlocks(session,fingerprint,expires) VALUES (?,?,?)
    ON CONFLICT(session) DO UPDATE SET fingerprint=excluded.fingerprint,expires=excluded.expires`);
  const lock=db.prepare('DELETE FROM admin_unlocks WHERE session=? AND fingerprint=?');
  function current(session,owner){
    const account=identity.get(session,owner,Date.now());
    if(!account)fail(401,'Sign in again.');
    if(!isAdmin(account.id,account.name))fail(403,'Administrator access required.');
    return account;
  }
  async function run(session,action,data){
    const {owner,password,key}=data;
    const account=current(session,owner);
    if(action==='unlock'){
      const result=await verify(account,password);
      const secret=randomBytes(32).toString('hex');
      const expires=Date.now()+lifetime;
      transaction(()=>{
        if(!timingSafeEqual(current(session,owner).hash,result))fail(403,'Check your current password.');
        db.prepare('DELETE FROM admin_unlocks WHERE expires<=?').run(Date.now());
        unlock.run(session,digest(secret),expires);
      });
      return {key:secret,expires,lifetime};
    }
    let result;
    const perform=()=>{
      current(session,owner);
      if(typeof key!=='string'||key.length!==64||!valid.get(session,digest(key),Date.now()))
        fail(403,'Admin panel locked. Enter your password again.');
      switch(action){
        case 'lock': lock.run(session,digest(key));result={ok:true};break;
        case 'players': result=reports.list(data);break;
        case 'player': result=reports.detail(data.target);break;
        case 'change': result=grants.change(owner,data);break;
        case 'audit': result=grants.audit(data);break;
        default: fail(404,'Unknown admin action.');
      }
    };
    if(action==='change'||action==='lock')transaction(perform);
    else perform();
    return result;
  }
  return {run,isAdmin,membership:grants.membership};
}
