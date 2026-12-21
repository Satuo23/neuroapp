import {launchPricing as price,aud} from "./pricing.js";
import {icon} from "./icons.js";
import {esc} from "./data.js";

const appearance={
  theme:"night",
  variables:{
    colorPrimary:"#edce97",colorBackground:"#0e1014",colorText:"#faf6ec",
    colorTextSecondary:"#b4b8c0",colorDanger:"#ffaaa1",colorPrimaryText:"#191308",
    fontFamily:"system-ui, sans-serif",fontSizeBase:"16px",borderRadius:"11px",spacingUnit:"4px"
  },
  rules:{
    ".Input,.Tab":{border:"1px solid #393d45",boxShadow:"none"},
    ".Input:focus,.Tab--selected":{borderColor:"#edce97",boxShadow:"0 0 0 2px #edce9726"},
    ".Label":{color:"#dedfe3",fontSize:"14px",fontWeight:"500",marginBottom:"7px"}
  }
};
const unit=p=>p==="annual"?"year":"month";
export function checkoutView(plan,count,accounts){
  const amount=aud(price[plan]),year=plan==="annual",user=accounts.user;
  return `<div class="co" data-cereora-checkout="${plan}">
    <div class="co-top"><a href="#/membership">${icon("back",17)} Change plan</a><span>${icon("lock",15)} Secure checkout</span></div>
    <div class="co-layout">
      <section class="co-order" aria-label="Order summary">
        <div class="co-image"><div><span class="co-label"><img src="./assets/arcade/mark.svg" width="20" height="20" alt="">${year?"Yearly":"Monthly"} membership</span>
          <h1>Cereora <em>Pro</em></h1></div></div>
        <div class="co-summary">
          <div class="co-total"><span>Due today</span><strong>${amount}</strong></div>
          <p>Renews at ${amount} per ${unit(plan)}. Australian prices include GST.</p>
          ${year?`<p class="co-saving">Save ${aud(price.monthly*12-price.annual)} compared with 12 monthly payments.</p>`:""}
          <ul>${["All "+count+" games and unlimited ghost races","Personalised training plans","Advanced performance insights"].map(x=>`<li>${icon("check",16)}${x}</li>`).join("")}</ul>
          <p class="co-cancel">Cancel future renewals in Membership.</p>
        </div>
      </section>
      <section class="co-payment" aria-label="Secure checkout">
        <div class="co-progress"><span class="${user?"":"co-current"}">${user?icon("check",15):"1"} Account</span><i></i><span class="${user?"co-current":""}">2 Payment</span></div>
        ${user?`<h2>Payment details</h2>
          <p>Upgrading <b>${esc(user.name)}</b></p>
          <form data-pay-form novalidate>
            <div data-contact></div><div data-method></div>
            <div role="status" data-co-status>Loading secure payment fields…</div>
            <button class="co-action" type="submit" disabled>${icon("lock",16)} Subscribe for ${amount} / ${unit(plan)}</button>
            <p class="co-fine">By subscribing, you authorise Cereora to charge ${amount} today and every ${unit(plan)} until you cancel.</p>
          </form>`:accounts.view(esc,true)}
        <div class="co-stripe">${icon("lock",14)} Payments secured by Stripe</div>
      </section>
    </div></div>`;
}

let loading;
function loadStripe(){
  if(typeof window.Stripe==="function")return Promise.resolve(window.Stripe);
  if(!loading)loading=new Promise((resolve,reject)=>{
    const script=document.createElement("script");
    const fail=()=>{clearTimeout(timeout);script.remove();loading=null;reject(Error("Stripe could not load. Check your connection and try again."));};
    const timeout=setTimeout(fail,15000);
    script.src="https://js.stripe.com/endive/stripe.js";
    script.async=true;
    script.onload=()=>{clearTimeout(timeout);if(typeof window.Stripe==="function")resolve(window.Stripe);else fail();};
    script.onerror=fail;
    document.head.append(script);
  });
  return loading;
}

// This public browser identifier is intentionally separate from private server credentials.
async function publicConfig(){
  const r=await fetch(new URL("../other/stripe-publishable.txt",import.meta.url),{credentials:"omit",signal:AbortSignal.timeout(10000)});
  const pk=(await r.text()).trim();
  if(!r.ok||!/^pk_live_[a-zA-Z0-9_]{40,150}$/.test(pk))throw Error("Checkout settings are unavailable.");
  return pk;
}

export function matchesPlan(session,plan){
  const line=session.lineItems?.[0];
  return session.livemode===true && session.currency?.toLowerCase()==="aud" &&
    session.lineItems?.length===1 && line.quantity===1 && line.recurring?.interval===unit(plan) &&
    line.recurring.intervalCount===1 && session.total?.total?.minorUnitsAmount===price[plan];
}

// A return URL or successful client confirmation is never proof of Pro access.
export function waitForMembership(status,accounts,signal){
  const owner=accounts.user?.id;
  if(!owner){status.innerHTML='<a href="#/account">Sign in to check membership</a>';return;}
  let timer,attempts=0;
  const check=async()=>{
    if(!status.isConnected||signal.aborted)return;
    try{
      const state=await accounts.request("membership",{owner});
      if(!status.isConnected||signal.aborted)return;
      if(state.full&&state.mode==="live"){location.reload();return;}
    }catch{/* An interrupted response does not change access. */}
    if(++attempts<9)timer=setTimeout(check,2200);
    else status.innerHTML='Still awaiting confirmation. <a href="#/membership">Check membership</a> before trying another payment.';
  };
  signal.addEventListener("abort",()=>clearTimeout(timer),{once:true});
  void check();
}

export function connectCheckout(root,accounts,signal){
  if(!accounts.user){accounts.connect(root,true);return;}
  const plan=root.dataset.cereoraCheckout,owner=accounts.user.id;
  const form=root.querySelector("[data-pay-form]"),status=form.querySelector("[data-co-status]");
  const submit=form.querySelector("button"),label=submit.innerHTML;
  const alive=()=>!signal.aborted&&root.isConnected;
  let fields=[],busy=false,finished=false,watchdog;
  const teardown=()=>{
    clearTimeout(watchdog);
    form.onsubmit=null;
    for(const element of fields.splice(0))element.destroy();
  };
  signal.addEventListener("abort",teardown,{once:true});
  function complete(){
    if(!alive()||finished)return;
    finished=true;
    teardown();
    location.replace("#/membership/success");
  }
  function problem(message){
    if(!alive()||finished)return;
    finished=true;
    teardown();
    status.textContent=message;
    submit.type="button";submit.disabled=false;submit.textContent="Reload checkout";
    submit.onclick=()=>location.reload();
  }
  async function start(){
    const [Stripe,publicKey]=await Promise.all([loadStripe(),publicConfig()]);
    if(!alive())return;
    const {clientSecret}=await accounts.request("checkout",{owner,plan});
    if(!alive())return;
    if(!clientSecret)throw Error("Refresh Cereora to use the updated checkout.");
    const checkout=Stripe(publicKey).initCheckoutElementsSdk({
      clientSecret,elementsOptions:{appearance},adaptivePricing:{allowed:false}
    });
    const result=await checkout.loadActions();
    if(!alive()||finished)return;
    if(result.type!=="success")throw Error("We couldn’t open this checkout. Please reload it.");
    const {actions}=result;
    const session=actions.getSession();
    if(session.status.type==="complete")return complete();
    const valid=s=>s.status.type==="open"&&matchesPlan(s,plan);
    if(!valid(session))return problem("Your plan or total changed. Please check your selection.");
    const pending=new Set();
    function mount(element,target){
      fields.push(element);
      pending.add(element);
      element.on("ready",()=>{
        pending.delete(element);
        if(!pending.size&&alive()&&!finished){
          clearTimeout(watchdog);status.textContent="";submit.disabled=false;
        }
      });
      element.on("loaderror",()=>problem("The secure fields couldn’t load. Check your connection."));
      element.mount(form.querySelector(target));
    }
    watchdog=setTimeout(()=>problem("The secure fields took too long to load."),22000);
    if(!session.email)mount(checkout.createContactDetailsElement(),"[data-contact]");
    else form.querySelector("[data-contact]").textContent=session.email;
    mount(checkout.createPaymentElement({layout:"tabs"}),"[data-method]");
    checkout.on("change",s=>{
      if(!alive()||finished||busy)return;
      if(s.status.type==="complete")return complete();
      if(!valid(s))problem("This checkout has changed or expired. Please check your plan.");
    });
    form.onsubmit=async event=>{
      event.preventDefault();
      if(busy||finished||pending.size||!alive())return;
      if(!valid(actions.getSession()))return problem("Please recheck your plan before paying.");
      busy=true;submit.disabled=true;submit.textContent="Confirming payment…";status.textContent="";
      try{
        const confirmation=await actions.confirm({redirect:"if_required"});
        if(!alive()||finished)return;
        if(confirmation.type==="success")return complete();
        status.textContent=confirmation.error?.message||"Check your payment details and try again.";
        busy=false;submit.disabled=false;submit.innerHTML=label;
      }catch{
        // Don't invite a second payment when the first response is uncertain.
        complete();
      }
    };
  }
  start().catch(err=>problem(err.name==="TimeoutError"?"Connection timed out. Please try again.":
    err.name==="Error"&&err.message.length<160&&!/secret|_live_/i.test(err.message)?err.message:"Unable to load payment details. Please try again."));
}
