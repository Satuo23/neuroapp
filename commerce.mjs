import {createHmac,timingSafeEqual} from 'node:crypto';
import {launchPricing} from './assets/modules/pricing.js';

const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};
const stamp=()=>Math.floor(Date.now()/1000);
const stripeVersion='2026-12-16.endive';
const lookup={monthly:'cereora_pro_monthly_aud',annual:'cereora_pro_annual_aud'};

function validOffer(offer,plan,live,tax){
  return /^price_\w+$/.test(offer?.id) && offer.active===true && offer.livemode===live &&
    (!tax || offer.tax_behavior===(live?'inclusive':'exclusive')) &&
    offer.currency==='aud' && offer.unit_amount===launchPricing[plan] &&
    offer.type==='recurring' && offer.recurring?.interval===(plan==='annual'?'year':'month') &&
    offer.recurring.interval_count===1 && offer.recurring.usage_type==='licensed' && !offer.transform_quantity;
}

// The public site never accepts a price ID from the browser or the sandbox.
// Only previously verified price pairs, never credentials, survive a restart.
export async function createLiveBilling(db,origin,env,send=fetch){
  if(origin!=='https://cereora.com' || env.NF_BILLING_MODE!=='live')
    throw Error('Unexpected live billing origin or mode.');
  const key=/^rk_live_[a-zA-Z0-9_]+$/.test(env.STRIPE_SECRET_KEY||'')?env.STRIPE_SECRET_KEY:null;
  const secret=/^whsec_[a-zA-Z0-9_]+$/.test(env.STRIPE_WEBHOOK_SECRET||'')?env.STRIPE_WEBHOOK_SECRET:null;
  let catalog,verified=false;
  try{
    db.exec('CREATE TABLE IF NOT EXISTS cereora_live_prices(monthly TEXT,annual TEXT,product TEXT,PRIMARY KEY(monthly,annual))');
    const previous=db.prepare('SELECT monthly,annual,product FROM cereora_live_prices ORDER BY rowid DESC LIMIT 1').get();
    if(previous && /^price_\w+$/.test(previous.monthly) && /^price_\w+$/.test(previous.annual) &&
       previous.monthly!==previous.annual && /^prod_\w+$/.test(previous.product))catalog=previous;
    if(!key || !secret)throw Error();
    const query=new URLSearchParams({active:'true'});
    for(const name of Object.values(lookup))query.append('lookup_keys[]',name);
    const response=await send('https://api.stripe.com/v1/prices?'+query,{
      method:'GET',signal:AbortSignal.timeout(3000),
      headers:{Authorization:'Bearer '+key,'Stripe-Version':stripeVersion}
    });
    if(!response.ok)throw Error();
    const {data,has_more}=await response.json();
    if(has_more || !Array.isArray(data) || data.length!==2)throw Error();
    const monthly=data.find(p=>p.lookup_key===lookup.monthly);
    const annual=data.find(p=>p.lookup_key===lookup.annual);
    if(!validOffer(monthly,'monthly',true,true) || !validOffer(annual,'annual',true,true) ||
       monthly.id===annual.id || !/^prod_\w+$/.test(monthly.product) || monthly.product!==annual.product ||
       (catalog && catalog.product!==monthly.product))throw Error();
    if(catalog?.monthly!==monthly.id || catalog?.annual!==annual.id){
      db.prepare('INSERT OR REPLACE INTO cereora_live_prices VALUES(?,?,?)').run(monthly.id,annual.id,monthly.product);
      catalog={monthly:monthly.id,annual:annual.id,product:monthly.product};
    }
    verified=true;
  }catch{
    console.warn(catalog?'Stripe live setup unavailable. Existing memberships retained, checkout paused.':
      'Stripe live setup unavailable. Public preview retained.');
  }
  if(!catalog)return createBilling(db,origin,{NF_BILLING_MODE:'preview'},send);
  return billingService(db,origin,{NF_BILLING_MODE:'live',STRIPE_SECRET_KEY:key,STRIPE_WEBHOOK_SECRET:secret,
    STRIPE_PRICE_ID:catalog.monthly,STRIPE_ANNUAL_PRICE_ID:catalog.annual,STRIPE_AUTOMATIC_TAX:'true'},
    send,{product:catalog.product,verified});
}

export function signedEvent(raw,header,secret,now=stamp()){
  const parts=(header||'').split(',').map(x=>x.trim().split('='));
  const timestamp=parts.find(([k])=>k==='t')?.[1];
  if(!secret || !/^\d+$/.test(timestamp) || Math.abs(now-Number(timestamp))>300)fail(400,'Webhook signature rejected.');
  const expected=createHmac('sha256',secret).update(timestamp+'.').update(raw).digest();
  if(!parts.some(([k,v])=>k==='v1' && /^[0-9a-f]{64}$/.test(v) && timingSafeEqual(Buffer.from(v,'hex'),expected)))fail(400,'Webhook signature rejected.');
  try{return JSON.parse(raw);}catch{fail(400,'Invalid webhook.');}
}

export function createBilling(db,origin,env=process.env,send=fetch){
  return billingService(db,origin,env,send,null);
}

function billingService(db,origin,env,send,catalog){
  const mode=env.NF_BILLING_MODE||'preview';
  const key=env.STRIPE_SECRET_KEY,secret=env.STRIPE_WEBHOOK_SECRET;
  const monthly=env.STRIPE_PRICE_ID,annual=env.STRIPE_ANNUAL_PRICE_ID||null;
  const live=mode==='live';
  const tax=env.STRIPE_AUTOMATIC_TAX==='true';
  const portal=env.STRIPE_PORTAL_CONFIGURATION_ID;
  if(!['preview','test','live'].includes(mode))throw Error('Unknown billing mode.');
  const validKey=new RegExp('^[sr]k_'+mode+'_[a-zA-Z0-9_]+$').test(key||'');
  if(live && origin==='https://cereora.com' && !catalog)throw Error('Cereora requires verified live prices.');
  const paused=catalog?.verified===false;
  if(mode!=='preview' && ((!paused && (!validKey || !secret?.startsWith('whsec_'))) ||
     !/^price_\w+$/.test(monthly||'') || (live && !origin.startsWith('https://'))))
    throw Error('Set Stripe credentials and a recurring price for the selected billing mode.');
  if(mode!=='preview' && ((portal && !/^bpc_\w+$/.test(portal)) ||
     ![undefined,'true','false'].includes(env.STRIPE_AUTOMATIC_TAX)))
    throw Error('Invalid Stripe portal or automatic tax setting.');
  if(mode!=='preview' && annual && (annual===monthly || !/^price_\w+$/.test(annual)))
    throw Error('Set a distinct Stripe annual price or leave it unset.');
  db.exec(`CREATE TABLE IF NOT EXISTS customers(owner TEXT,mode TEXT,customer TEXT UNIQUE,PRIMARY KEY(owner,mode),FOREIGN KEY(owner) REFERENCES users(id) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS subscriptions(id TEXT PRIMARY KEY,customer TEXT,status TEXT,until INTEGER,price TEXT,updated INTEGER,FOREIGN KEY(customer) REFERENCES customers(customer) ON DELETE CASCADE);
    CREATE TABLE IF NOT EXISTS stripe_events(id TEXT PRIMARY KEY,created INTEGER);`);
  const customerFor=owner=>db.prepare('SELECT customer FROM customers WHERE owner=? AND mode=?').get(owner,mode)?.customer;
  const acceptedPrices=new Set([monthly,annual].filter(Boolean));
  // A lookup key can move to a new price while a paid renewal still uses the old ID.
  if(catalog)for(const pair of db.prepare('SELECT monthly,annual FROM cereora_live_prices WHERE product=?').all(catalog.product)){
    acceptedPrices.add(pair.monthly);
    acceptedPrices.add(pair.annual);
  }
  function membership(owner){
    if(mode==='preview')return {mode,full:true,manage:false};
    const customer=owner && customerFor(owner);
    const active=customer && db.prepare("SELECT price FROM subscriptions WHERE customer=? AND status IN ('active','trialing') AND until>?")
      .all(customer,stamp()).some(row=>acceptedPrices.has(row.price));
    const manage=customer && db.prepare("SELECT 1 FROM subscriptions WHERE customer=? AND status NOT IN ('canceled','incomplete_expired')").get(customer);
    return {mode,full:!!active,manage:!!manage,annualAvailable:!!annual};
  }
  async function stripe(path,params,idempotency){
    if(!validKey)fail(503,'Billing is temporarily unavailable.');
    const reply=await send('https://api.stripe.com/v1/'+path,{
      method:params?'POST':'GET',signal:AbortSignal.timeout(8500),
      headers:{Authorization:'Bearer '+key,'Stripe-Version':stripeVersion,...(idempotency?{'Idempotency-Key':idempotency}:{})},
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
  // Verify the account, actual line item and price before disclosing a session
  // secret, or closing an unpaid checkout when a player changes plan.
  function ownedSession(s,owner,customer){
    const item=s?.line_items?.data?.[0];
    return /^cs_live_\w+$/.test(s?.id) && s.livemode===true && s.mode==='subscription' &&
      s.customer===customer && s.client_reference_id===owner && s.status==='open' &&
      s.payment_status==='unpaid' && !s.subscription && s.currency==='aud' &&
      s.automatic_tax?.enabled===true && acceptedPrices.has(s.metadata?.plan) &&
      !s.line_items?.has_more && s.line_items?.data?.length===1 && item.quantity===1 &&
      item.price?.id===s.metadata.plan;
  }
  function checkoutResult(s,owner,customer,plan,price){
    if(!ownedSession(s,owner,customer) || s.ui_mode!=='elements' || s.metadata.plan!==price ||
       s.amount_total!==launchPricing[plan] || s.return_url!==origin+'/#/membership/success' ||
       typeof s.client_secret!=='string' || !s.client_secret.startsWith(s.id+'_secret_'))
      fail(502,'Could not verify this checkout. Refresh your membership and try again.');
    return {clientSecret:s.client_secret};
  }
  async function liveAttempt(owner,customer,price){
    const path='checkout/sessions?customer='+encodeURIComponent(customer);
    const pending=await stripe(path+'&status=open&limit=2&expand[]=data.line_items');
    const prior=pending.data[0];
    if(pending.has_more || pending.data.length>1 || (prior && !ownedSession(prior,owner,customer)))
      fail(409,'Another checkout is in progress. Refresh your membership before trying again.');
    if(prior){
      if(prior.ui_mode==='elements' && prior.metadata.plan===price)return {prior};
      const hosted=['hosted_page','hosted'].includes(prior.ui_mode) &&
        prior.success_url===origin+'/#/membership/success' && prior.cancel_url===origin+'/#/membership/cancel';
      if(!hosted && !(prior.ui_mode==='elements' && prior.return_url===origin+'/#/membership/success'))
        fail(409,'Another checkout is in progress.');
      const expired=await stripe('checkout/sessions/'+prior.id+'/expire',{});
      if(expired.id!==prior.id || expired.status!=='expired')fail(409,'Refresh to check your subscription status.');
      return {after:prior.id};
    }
    // A retry after an interrupted switch must use the same new key, even
    // when switching back to a price selected earlier this half hour.
    const latest=await stripe(path+'&status=expired&limit=1');
    return {after:latest.data[0]?.id||'first'};
  }
  async function payment(owner,kind,plan='monthly'){
    if(mode==='preview')fail(409,'Payments are off during preview.');
    let customer=customerFor(owner);
    const back=origin+'/#/membership';
    if(kind==='portal'){
      if(!customer)fail(404,'No billing profile.');
      const {url}=await stripe('billing_portal/sessions',{customer,return_url:back,...(portal?{configuration:portal}:{})});
      return {url};
    }
    if(kind!=='checkout'||(plan!=='monthly' && plan!=='annual'))fail(400,'Choose a monthly or annual plan.');
    if(paused)fail(503,'Checkout is temporarily unavailable.');
    const price=plan==='annual'?annual:monthly;
    if(!price)fail(409,'The annual plan is unavailable.');
    if(membership(owner).manage)fail(409,'Manage your existing subscription instead.');
    // Check the server-selected price before creating a customer or reusing a session.
    const offer=await stripe('prices/'+price);
    if(!validOffer(offer,plan,live,tax) || offer.id!==price ||
       (catalog && (offer.product!==catalog.product || offer.lookup_key!==lookup[plan])))
      fail(409,'The checkout price does not match the advertised plan. Please try again later.');
    if(!customer){
      const created=await stripe('customers',{'metadata[account]':owner},'customer-'+mode+'-'+owner);
      db.prepare('INSERT OR IGNORE INTO customers VALUES(?,?,?)').run(owner,mode,created.id);
      customer=customerFor(owner);
      if(!customer)fail(409,'Billing profile could not be linked.');
    }
    // Check subscriptions after reading the pending session, so a completed
    // checkout cannot slip between the two reads while its webhook is in flight.
    const embedded=catalog && await liveAttempt(owner,customer,price);
    const subscriptions=await stripe('subscriptions?customer='+encodeURIComponent(customer)+'&status=all&limit=100');
    if(subscriptions.has_more||subscriptions.data.some(s=>!['canceled','incomplete_expired'].includes(s.status)))
      fail(409,'A subscription already exists. Refresh to check its status.');
    if(embedded?.prior)return checkoutResult(embedded.prior,owner,customer,plan,price);
    if(!embedded){
      const pending=await stripe('checkout/sessions?customer='+encodeURIComponent(customer)+'&status=open&limit=5');
      const prior=pending.data.find(s=>s.mode==='subscription' && s.metadata?.plan===price && !!s.automatic_tax?.enabled===tax);
      if(prior)return {url:prior.url};
      if(pending.data.length)fail(409,'An earlier checkout is still open. Wait for it to expire.');
    }
    // Keep the identifier stable across retries with the same idempotency key.
    const attempt='checkout-'+owner+'-'+price+'-'+Number(tax)+'-'+Math.floor(stamp()/1800)+
      (embedded?'-elements-'+embedded.after:'');
    const tag=Array.from(createHmac('sha256',secret).update(attempt).digest().subarray(0,8),n=>String.fromCharCode(97+n%26)).join('');
    const checkout=await stripe('checkout/sessions',{customer,mode:'subscription',
      integration_identifier:'cereora_'+tag,
      ...(tax?{'automatic_tax[enabled]':'true','customer_update[address]':'auto'}:{}),
      'line_items[0][price]':price,'line_items[0][quantity]':'1','metadata[plan]':price,
      'subscription_data[metadata][account]':owner,client_reference_id:owner,
      ...(embedded?{ui_mode:'elements',currency:'aud',billing_address_collection:'auto',
        return_url:back+'/success','expand[]':'line_items'}:{success_url:back+'/success',cancel_url:back+'/cancel'})},attempt);
    return embedded?checkoutResult(checkout,owner,customer,plan,price):{url:checkout.url};
  }
  // Reconcile money movements to the correct subscription. A partial refund or
  // warning is a review item, not an instruction to cancel a player's contract.
  const objectId=value=>typeof value==='string'?value:value?.id;
  const invoiceSub=invoice=>invoice?.parent?.type==='subscription_details'
    ?objectId(invoice.parent.subscription_details?.subscription):null;
  // Recovery can only use one unambiguous, active contract. A webhook creates
  // stripe_reviews on the first refund, dispute or fraud warning.
  function receiptCandidate(owner,invoice=null){
    const rows=db.prepare(`SELECT s.id,s.customer,s.status,s.price,s.until
      FROM subscriptions s JOIN customers c ON c.customer=s.customer
      WHERE c.owner=? AND c.mode='live' AND s.status NOT IN ('canceled','incomplete_expired') LIMIT 2`).all(owner);
    const row=rows[0];
    if(rows.length!==1 || row.status!=='active' || !Number.isSafeInteger(row.until) || row.until<=stamp() ||
       !/^sub_\w+$/.test(row.id) || !/^cus_\w+$/.test(row.customer) || !acceptedPrices.has(row.price))return;
    if(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='stripe_reviews'").get() &&
       db.prepare(`SELECT 1 FROM stripe_reviews WHERE invoice=? OR subscription IN
         (SELECT id FROM subscriptions WHERE customer=?)`).get(invoice,row.customer))return;
    return row;
  }
  // Server-only destination for a one-time challenge. Never use a mutable
  // customer profile, a checkout email or an address supplied by the caller.
  async function receiptEmail(owner,reference,cutoffMs){
    try{
      if(!live || !catalog?.verified || typeof owner!=='string' || !owner ||
         !Number.isSafeInteger(cutoffMs) || cutoffMs<=0 || cutoffMs>Date.now())return;
      const normalize=value=>typeof value==='string'?value.trim().replace(/^#/,'').trim().toUpperCase():'';
      const ref=normalize(reference);
      if(!ref || ref.length>255)return;
      const local=receiptCandidate(owner);
      if(!local)return;
      const sub=await stripe('subscriptions/'+local.id+'?expand[]=latest_invoice');
      const item=sub.items?.data?.[0],invoice=sub.latest_invoice;
      const until=item?.current_period_end??sub.current_period_end;
      if(sub.id!==local.id || sub.livemode!==true || sub.status!=='active' || sub.pause_collection ||
         objectId(sub.customer)!==local.customer || sub.metadata?.account!==owner ||
         !Array.isArray(sub.items?.data) || sub.items.data.length!==1 || sub.items.has_more ||
         item.quantity!==1 || item.price?.id!==local.price || objectId(item.price.product)!==catalog.product ||
         item.price.livemode!==true || item.price.currency!=='aud' || until!==local.until)return;
      if(!/^in_\w+$/.test(invoice?.id) || invoice.livemode!==true || invoice.status!=='paid' ||
         objectId(invoice.customer)!==local.customer || invoiceSub(invoice)!==local.id ||
         invoice.currency!=='aud' || !Number.isSafeInteger(invoice.amount_paid) || invoice.amount_paid<=0 ||
         invoice.disputed || invoice.charge?.disputed ||
         ![invoice.number,invoice.receipt_number].some(value=>normalize(value)===ref))return;
      for(const metadata of [sub.metadata,invoice.metadata,invoice.parent.subscription_details.metadata]){
        if(metadata?.account!==undefined && metadata.account!==owner)return;
        if(metadata?.plan!==undefined && metadata.plan!==local.price)return;
      }
      const {created,customer_email:email}=invoice;
      const {finalized_at:finalized,paid_at:paid}=invoice.status_transitions||{};
      if(![created,finalized,paid].every(t=>Number.isSafeInteger(t) && t>0 && t*1000<cutoffMs) ||
         created>finalized || finalized>paid || typeof email!=='string' || email.length>254 ||
         /[\x00-\x1f\x7f]/.test(email) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return;
      // Recheck after the GET in case of renewal, cancellation or dispute.
      const current=receiptCandidate(owner,invoice.id);
      if(current?.id===local.id && current.customer===local.customer &&
         current.price===local.price && current.until===local.until)return email;
    }catch{
      // Lookup failures are indistinguishable from an ineligible receipt.
      return undefined;
    }
  }
  async function flagForReview(event,obj){
    let intent=objectId(obj.payment_intent);
    const charge=event.type==='charge.refunded'?obj.id:objectId(obj.charge);
    if(!intent && /^ch_\w+$/.test(charge))
      intent=objectId((await stripe('charges/'+charge)).payment_intent);
    if(!/^pi_\w+$/.test(intent))return;
    const rows=new Map();
    let cursor;
    do{
      const query=new URLSearchParams({'payment[type]':'payment_intent','payment[payment_intent]':intent,
        status:'paid',limit:'100','expand[]':'data.invoice',...(cursor?{starting_after:cursor}:{})});
      const page=await stripe('invoice_payments?'+query);
      for(const entry of page.data){
        let invoice=entry.invoice;
        if(typeof invoice==='string' && /^in_\w+$/.test(invoice))invoice=await stripe('invoices/'+invoice);
        const id=invoiceSub(invoice);
        if(!/^sub_\w+$/.test(id)||invoice.livemode!==live)continue;
        const owned=db.prepare('SELECT 1 FROM customers WHERE customer=? AND mode=?').get(objectId(invoice.customer),mode);
        if(owned)rows.set(invoice.id,{id,customer:objectId(invoice.customer)});
      }
      const next=page.data.at(-1)?.id;
      if(page.has_more && (!next || next===cursor))fail(502,'Incomplete billing history.');
      cursor=page.has_more?next:null;
    }while(cursor);
    db.exec('BEGIN IMMEDIATE');
    try{
      db.exec(`CREATE TABLE IF NOT EXISTS stripe_reviews(event TEXT,invoice TEXT,subscription TEXT,
        reason TEXT,created INTEGER,PRIMARY KEY(event,invoice),
        FOREIGN KEY(subscription) REFERENCES subscriptions(id) ON DELETE CASCADE)`);
      for(const [invoice,{id:sub,customer}] of rows){
        const local=db.prepare('SELECT customer FROM subscriptions WHERE id=?').get(sub);
        if(!local)
          fail(503,'Subscription sync pending.');
        if(local.customer!==customer)continue;
        db.prepare('INSERT OR IGNORE INTO stripe_reviews VALUES(?,?,?,?,?)').run(event.id,invoice,sub,event.type,event.created);
      }
      db.prepare('INSERT OR IGNORE INTO stripe_events VALUES(?,?)').run(event.id,event.created);
      db.exec('COMMIT');
    }catch(error){db.exec('ROLLBACK');throw error;}
    if(rows.size)console.warn('Stripe payment needs review',event.type,event.id);
  }
  async function webhook(req){
    if(mode==='preview')fail(404,'Billing is disabled.');
    if(!validKey || !secret)fail(503,'Billing is temporarily unavailable.');
    const chunks=[];let n=0;
    for await (const part of req){n+=part.length;if(n>512000)fail(413,'Event too large.');chunks.push(part);}
    const event=signedEvent(Buffer.concat(chunks),req.headers['stripe-signature'],secret);
    if(event?.livemode!==live||!event.id||!Number.isInteger(event.created))fail(400,'Unexpected Stripe event.');
    if(db.prepare('SELECT 1 FROM stripe_events WHERE id=?').get(event.id))return;
    const obj=event.data?.object;
    if(!obj)return;
    if(['charge.refunded','charge.dispute.created','radar.early_fraud_warning.created'].includes(event.type))
      return flagForReview(event,obj);
    let id;
    if(['checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed'].includes(event.type)){
      if(obj.mode!=='subscription')return;
      if(event.type!=='checkout.session.async_payment_failed' && !['paid','no_payment_required'].includes(obj.payment_status))return;
      id=objectId(obj.subscription);
    }else if(['invoice.paid','invoice.payment_failed'].includes(event.type))id=invoiceSub(obj);
    else if(['customer.subscription.created','customer.subscription.updated','customer.subscription.deleted',
      'customer.subscription.paused','customer.subscription.resumed'].includes(event.type))id=obj.id;
    if(!id || !/^sub_\w+$/.test(id))return;
    const owner=db.prepare('SELECT owner FROM customers WHERE customer=? AND mode=?').get(obj.customer,mode)?.owner;
    if(!owner)return;
    // Re-read Stripe's current state so delayed or out-of-order events cannot re-enable a cancelled plan.
    const sub=await stripe('subscriptions/'+id+'?expand[]=latest_invoice');
    if(sub.customer!==obj.customer || sub.id!==id || sub.livemode!==live || sub.metadata?.account!==owner)return;
    const item=sub.items?.data?.find(item=>acceptedPrices.has(item.price?.id));
    const paid=sub.status==='trialing' || sub.latest_invoice?.status==='paid';
    const until=paid?Number(item?.current_period_end??sub.current_period_end??0):0;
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
  return {membership,payment:(owner,kind,plan)=>exclusive(owner,()=>payment(owner,kind,plan)),webhook,removeAccount,receiptEmail};
}
