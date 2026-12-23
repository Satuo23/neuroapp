import {randomUUID} from 'node:crypto';

const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/;
const terms=new Set([7,30,90,365,'forever','revoke']);
const reasons=new Set(['gift','support','team','promotion','correction']);
const pageSize=20;
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};

// Local entitlements are independent of Stripe contracts, webhooks and receipts.
export function createAdminGrants(db,billing){
  db.exec(`
    CREATE TABLE IF NOT EXISTS admin_grants(
      owner TEXT PRIMARY KEY NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      until INTEGER, version TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_grant_history(
      id INTEGER PRIMARY KEY,
      actor TEXT REFERENCES users(id) ON DELETE SET NULL,
      target TEXT REFERENCES users(id) ON DELETE SET NULL,
      action TEXT NOT NULL CHECK(action IN ('grant','update','revoke')),
      at INTEGER NOT NULL, until INTEGER, reason TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS admin_history_actor ON admin_grant_history(actor);
    CREATE INDEX IF NOT EXISTS admin_history_target ON admin_grant_history(target);
  `);
  const exists=db.prepare('SELECT 1 FROM users WHERE id=?');
  const active=db.prepare('SELECT until,version FROM admin_grants WHERE owner=? AND (until IS NULL OR until>?)');
  const save=db.prepare(`INSERT INTO admin_grants(owner,until,version) VALUES(?,?,?)
    ON CONFLICT(owner) DO UPDATE SET until=excluded.until, version=excluded.version`);
  const remove=db.prepare('DELETE FROM admin_grants WHERE owner=?');
  const append=db.prepare('INSERT INTO admin_grant_history(actor,target,action,at,until,reason) VALUES(?,?,?,?,?,?)');
  const history=db.prepare(`SELECT a.name AS actor,t.name AS target,h.action,h.at,h.until,h.reason
    FROM admin_grant_history h LEFT JOIN users a ON a.id=h.actor LEFT JOIN users t ON t.id=h.target
    ORDER BY h.id DESC LIMIT ? OFFSET ?`);

  function membership(id){
    const plan=billing.membership(id);
    const grant=id && active.get(id,Date.now());
    return grant?{...plan,full:true,complimentary:{until:grant.until}}:plan;
  }

  function access(id,now=Date.now()){
    const plan=billing.membership(id);
    const grant=active.get(id,now);
    return {paid:plan.mode==='live' && plan.full===true,grant:grant?{...grant}:null,manage:plan.manage===true};
  }

  // The caller checks the admin session and performs the change in one BEGIN IMMEDIATE transaction.
  function change(actor,command){
    if(!db.isTransaction)throw Error('Grant changes require an authorised transaction.');
    if(typeof actor!=='string'||!exists.get(actor))fail(403,'Administrator account unavailable.');
    const {target,version,days,reason}=command??{};
    if(typeof target!=='string'||!uuid.test(target))fail(400,'Choose a player from the directory.');
    if(!terms.has(days))fail(400,'Choose a valid access period.');
    if(!reasons.has(reason))fail(400,'Choose a reason for the change.');
    if(!exists.get(target))fail(404,'This player no longer exists.');
    const now=Date.now();
    const {paid,grant,manage}=access(target,now);
    if(version!==(grant?.version??null))fail(409,'This grant changed or expired. Refresh the player and try again.');
    const revoke=days==='revoke';
    if(revoke&&!grant)fail(409,'There is no active complimentary access to revoke.');
    if(!revoke&&(paid||manage))fail(409,'This player has a subscription. Leave billing and access unchanged.');
    const action=revoke?'revoke':grant?'update':'grant';
    const until=typeof days==='number'?now+days*86400000:null;
    if(revoke)remove.run(target);
    else save.run(target,until,randomUUID());
    append.run(actor,target,action,now,until,reason);
    return {ok:true};
  }

  const count=db.prepare('SELECT count(*) AS n FROM admin_grant_history');
  function audit(options={}){
    if(!options||typeof options!=='object'||Array.isArray(options))fail(400,'Choose a valid history page.');
    const {page:requested=1}=options;
    if(!Number.isSafeInteger(requested)||requested<1||!Number.isSafeInteger((requested-1)*pageSize))
      fail(400,'Choose a valid history page.');
    const total=count.get().n;
    const page=Math.min(requested,Math.ceil(total/pageSize)||1);
    return {page,total,rows:history.all(pageSize,(page-1)*pageSize).map(row=>({...row}))};
  }

  return {membership,access,change,audit};
}
