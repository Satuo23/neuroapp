import {createHmac,timingSafeEqual} from 'node:crypto';
import {launchPricing} from './assets/modules/pricing.js';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const stamp=()=>Math.floor(Date.now()/1000);

export function signedEvent(raw,header,secret,now=stamp()){
  const parts=(header||'').split(',').map(x=>x.trim().split('='));
  const timestamp=parts.find(([k])=>k==='t')?.[1];
  if(!secret || !/^\d+$/.test(timestamp) || Math.abs(now-Number(timestamp))>300)fail(400,'Webhook signature rejected.');
  const expected=createHmac('sha256',secret).update(timestamp+'.').update(raw).digest();
  if(!parts.some(([k,v])=>k==='v1' && /^[0-9a-f]{64}$/.test(v) && timingSafeEqual(Buffer.from(v,'hex'),expected)))fail(400,'Webhook signature rejected.');
  try{return JSON.parse(raw);}catch{fail(400,'Invalid webhook.');}
}

export function createBilling(db,origin,env=process.env,send=fetch){
  const mode=env.NF_BILLING_MODE||'preview';
  const key=env.STRIPE_SECRET_KEY,secret=env.STRIPE_WEBHOOK_SECRET;
  const monthly=env.STRIPE_PRICE_ID,annual=env.STRIPE_ANNUAL_PRICE_ID||null;
  const live=mode==='live';
  if(!['preview','test','live'].includes(mode))throw Error('Unknown billing mode.');
  if(mode!=='preview' && (!key?.startsWith('sk_'+mode+'_')|| !secret?.startsWith('whsec_')||!/^price_\w+$/.test(monthly||'') || (live && !origin.startsWith('https://'))))
    throw Error('Set Stripe credentials and a recurring price for the selected billing mode.');
  if(mode!=='preview' && annual && (annual===monthly || !/^price_\w+$/.test(annual)))
    throw Error('Set a distinct Stripe annual price or leave it unset.');
  db.exec(`CREATE TABLE IF NOT EXISTS customers(owner TEXT,mode TEXT,customer TEXT UNIQUE,PRIMARY KEY(owner,mode),FOREIGN KEY(owner) REFERENCES users(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS subscriptions(id TEXT PRIMARY KEY,customer TEXT,status TEXT,until INTEGER,price TEXT,updated INTEGER,FOREIGN KEY(customer) REFERENCES customers(customer) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS stripe_events(id TEXT PRIMARY KEY,created INTEGER);`);
  const customerFor=owner=>db.prepare('SELECT customer FROM customers WHERE owner=? AND mode=?').get(owner,mode)?.customer;
  function membership(owner){
    if(mode==='preview')return {mode,full:true,manage:false};
    const customer=owner && customerFor(owner);
    const active=customer && db.prepare("SELECT 1 FROM subscriptions WHERE customer=? AND price IN (?,?) AND status IN ('active','trialing') AND until>?").get(customer,monthly,annual,stamp());
    const manage=customer && db.prepare("SELECT 1 FROM subscriptions WHERE customer=? AND status NOT IN ('canceled','incomplete_expired')").get(customer);
    return {mode,full:!!active,manage:!!manage,annualAvailable:!!annual};
  }
  async function stripe(path,params,idempotency){
    const reply=await send('https://api.stripe.com/v1/'+path,{
      method:params?'POST':'GET',signal:AbortSignal.timeout(8500),
      headers:{Authorization:'Bearer '+key,'Stripe-Version':'2025-06-30.basil',...(idempotency?{'Idempotency-Key':idempotency}:{})},
      body:params?new URLSearchParams(params):undefined
    });
    if(!reply.ok)fail(502,'Stripe could not complete this request. Try again later.');
    return reply.json();
  }
  // One server owns this SQLite volume. Serialise checkout and erasure per player.
  const busy=new Set();
  async function exclusive(owner,action){
    if(busy.has(owner))fail(409,'A billing update is in progress. Please retry.');
    busy.add(owner);
    try{return await action();}finally{busy.delete(owner);}
  }
  async function payment(owner,kind,plan='monthly'){
    if(mode==='preview')fail(409,'Payments are off during preview.');
    let customer=customerFor(owner);
    const back=origin+'/#/membership';
    if(kind==='portal'){
      if(!customer)fail(404,'No billing profile.');
      const {url}=await stripe('billing_portal/sessions',{customer,return_url:back});
      return {url};
    }
    if(kind!=='checkout'||(plan!=='monthly' && plan!=='annual'))fail(400,'Choose a monthly or annual plan.');
    const price=plan==='annual'?annual:monthly;
    if(!price)fail(409,'The annual plan is unavailable.');
    if(membership(owner).manage)fail(409,'Manage your existing subscription instead.');
    // Check the server-selected price before creating a customer or reusing a session.
    const offer=await stripe('prices/'+price);
    if(offer.id!==price || offer.active!==true || offer.livemode!==live ||
       offer.currency!=='aud' || offer.unit_amount!==launchPricing[plan] ||
       offer.type!=='recurring' || offer.recurring?.interval!==(plan==='annual'?'year':'month') ||
       offer.recurring.interval_count!==1 || offer.recurring.usage_type!=='licensed' || offer.transform_quantity)
      fail(409,'The checkout price does not match the advertised plan. Please try again later.');
    if(!customer){
      const created=await stripe('customers',{'metadata[account]':owner},'customer-'+mode+'-'+owner);
      db.prepare('INSERT OR IGNORE INTO customers VALUES(?,?,?)').run(owner,mode,created.id);
      customer=customerFor(owner);
      if(!customer)fail(409,'Billing profile could not be linked.');
    }
    // Reuse open sessions and refuse duplicate subscriptions during webhook delivery.
    const subscriptions=await stripe('subscriptions?customer='+encodeURIComponent(customer)+'&status=all&limit=100');
    if(subscriptions.has_more||subscriptions.data.some(s=>!['canceled','incomplete_expired'].includes(s.status)))
      fail(409,'A subscription already exists. Refresh to check its status.');
    const pending=await stripe('checkout/sessions?customer='+encodeURIComponent(customer)+'&status=open&limit=5');
    const prior=pending.data.find(s=>s.mode==='subscription' && s.metadata?.plan===price);
    if(prior)return {url:prior.url};
    if(pending.data.length)fail(409,'An earlier checkout is still open. Wait for it to expire.');
    const checkout=await stripe('checkout/sessions',{customer,mode:'subscription',
      'line_items[0][price]':price,'line_items[0][quantity]':'1','metadata[plan]':price,
      'subscription_data[metadata][account]':owner,client_reference_id:owner,
      success_url:back+'/success',cancel_url:back+'/cancel'},'checkout-'+owner+'-'+price+'-'+Math.floor(stamp()/1800));
    return {url:checkout.url};
  }
  async function webhook(req){
    if(mode==='preview')fail(404,'Billing is disabled.');
    const chunks=[];let n=0;
    for await (const part of req){n+=part.length;if(n>512000)fail(413,'Event too large.');chunks.push(part);}
    const event=signedEvent(Buffer.concat(chunks),req.headers['stripe-signature'],secret);
    if(event?.livemode!==live||!event.id||!Number.isInteger(event.created))fail(400,'Unexpected Stripe event.');
    if(db.prepare('SELECT 1 FROM stripe_events WHERE id=?').get(event.id))return;
    const obj=event.data?.object;
    const id=event.type==='checkout.session.completed'?obj?.subscription:
      ['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted'].includes(event.type)?obj?.id:null;
    if(!id || !/^sub_\w+$/.test(id))return;
    const owner=db.prepare('SELECT owner FROM customers WHERE customer=? AND mode=?').get(obj.customer,mode)?.owner;
    if(!owner)return;
    // Re-read Stripe's current state so delayed or out-of-order events cannot re-enable a cancelled plan.
    const sub=await stripe('subscriptions/'+id);
    if(sub.customer!==obj.customer || sub.id!==id || sub.livemode!==live || sub.metadata?.account!==owner)return;
    const item=sub.items?.data?.find(item=>item.price?.id===monthly || (annual && item.price?.id===annual));
    const until=Number(item?.current_period_end??sub.current_period_end??0);
    db.exec('BEGIN IMMEDIATE');
    try{
      db.prepare(`INSERT INTO subscriptions VALUES(?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET
        status=excluded.status,until=excluded.until,price=excluded.price,updated=excluded.updated
        WHERE excluded.customer=subscriptions.customer AND excluded.updated>=subscriptions.updated`)
        .run(id,obj.customer,sub.status,Number.isSafeInteger(until)?until:0,item?.price.id||'',event.created);
      db.prepare('INSERT OR IGNORE INTO stripe_events VALUES(?,?)').run(event.id,event.created);
      db.prepare('DELETE FROM stripe_events WHERE created<?').run(stamp()-2592000);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
  }
  const hasContract=owner=>!!db.prepare(`SELECT 1 FROM subscriptions JOIN customers ON customers.customer=subscriptions.customer
    WHERE owner=? AND status NOT IN ('canceled','incomplete_expired')`).get(owner);
  function removeAccount(owner,erase){
    return exclusive(owner,async()=>{
      const locked=()=>fail(409,'End your subscription in Membership and wait for it to expire before deleting this account.');
      if(hasContract(owner))locked();
      const customer=customerFor(owner);
      if(customer){
        // A successful checkout may precede its signed webhook.
        const pending=await stripe('checkout/sessions?customer='+encodeURIComponent(customer)+'&status=open&limit=1');
        if(pending.data.length)fail(409,'Your checkout is still open. Wait for it to expire before deleting your account.');
        const current=await stripe('subscriptions?customer='+encodeURIComponent(customer)+'&status=all&limit=100');
        if(current.has_more||current.data.some(s=>!['canceled','incomplete_expired'].includes(s.status)))locked();
      }
      if(hasContract(owner))locked();
      erase();
    });
  }
  return {membership,payment:(owner,kind,plan)=>exclusive(owner,()=>payment(owner,kind,plan)),webhook,removeAccount};
}
