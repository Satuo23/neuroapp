// Cereora's sandbox never writes test subscriptions into the training database.
import {DatabaseSync} from 'node:sqlite';
import path from 'node:path';
import {createBilling,createLiveBilling} from './commerce.mjs';

export function siteBilling(db,origin,directory,env=process.env,send=fetch){
  if(origin!=='https://cereora.com')return createBilling(db,origin,env,send);
  if(env.NF_BILLING_MODE==='live')return createLiveBilling(db,origin,env,send);

  const preview=createBilling(db,origin,{NF_BILLING_MODE:'preview'},send);
  if(env.NF_BILLING_MODE!=='test'){
    if(env.NF_BILLING_MODE && env.NF_BILLING_MODE!=='preview')
      console.warn('Invalid billing mode. Public preview retained.');
    return preview;
  }
  let sandbox;
  try{
    if(!env.STRIPE_SECRET_KEY?.startsWith('rk_test_') ||
        !env.STRIPE_ANNUAL_PRICE_ID || !env.STRIPE_PORTAL_CONFIGURATION_ID)
      throw Error('Incomplete sandbox configuration.');
    sandbox=new DatabaseSync(path.join(directory,'stripe-sandbox.sqlite'));
    sandbox.exec('PRAGMA foreign_keys=ON; PRAGMA busy_timeout=5000; CREATE TABLE IF NOT EXISTS users(id TEXT PRIMARY KEY)');
    const tests=createBilling(sandbox,origin,{...env,STRIPE_AUTOMATIC_TAX:'true'},send);
    const ensurePlayer=sandbox.prepare('INSERT OR IGNORE INTO users(id) VALUES(?)');
    const player=db.prepare('SELECT 1 FROM users WHERE id=?');
    return {
      membership:id=>id?tests.membership(id):preview.membership(),
      payment:async(id,...args)=>{
        if(!id || !player.get(id))return preview.payment(id,...args);
        ensurePlayer.run(id);
        return tests.payment(id,...args);
      },
      webhook:tests.webhook,
      removeAccount:(id,erase)=>preview.removeAccount(id,()=>{
        erase();
        sandbox.prepare('DELETE FROM users WHERE id=?').run(id);
      })
    };
  }catch{
    sandbox?.close();
    console.warn('Stripe sandbox is unavailable. Public preview retained.');
    return preview;
  }
}
