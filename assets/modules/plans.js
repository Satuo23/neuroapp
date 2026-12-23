import {games,activeGames,esc} from "./data.js";
import {coreGames} from "./entitlements.js";
import {access} from "./membership.js";
import {launchPricing as price,aud} from "./pricing.js";
import {icon} from "./icons.js";
import {pulse} from "./pulse.js";
import {checkoutView,connectCheckout,waitForMembership} from "./checkout.js";

const accounts=globalThis.NeuroforgeAccounts;
const onCereora=()=>globalThis.location?.hostname==="cereora.com";
const annualSavings=price.monthly*12-price.annual;
const choices=[
  ["annual","Yearly","year","About "+aud(Math.round(price.annual/12))+" a month, billed yearly. Save "+aud(annualSavings)+" over 12 monthly payments."],
  ["monthly","Monthly","month","One month at a time."]
];

function offers(a,preview){
  const annual=preview||a.annualAvailable;
  return `<section class="pilot-panel launch-offer">
    <h2>${preview?"Launch pricing":"Choose your plan"}</h2>
    <p>${preview?"Which plan would you consider? This is a poll. No sign-up or payment.":"Prices are in Australian dollars. Your subscription renews automatically at the interval you choose. Cancel future renewals in Membership."}</p>
    ${a.mode==='live'?'<small class="co-gst">Australian prices include GST.</small>':""}
    <div class="launch-options">${choices.filter(([plan])=>plan==="monthly"||annual).map(([plan,title,unit,detail])=>{
      const action=preview?`<button type="button" data-interest="${plan}" aria-pressed="false">I’d consider ${title.toLowerCase()}</button>`:
        a.mode==="live"&&onCereora()?`<a data-plan="${plan}" href="#/membership/${plan}">${accounts.user?"Continue with "+title.toLowerCase():"Sign in to upgrade"} ${icon("arrow",17)}</a>`:
        !accounts.user?'<a href="#/account">Sign in to upgrade</a>':
        `<button type="button" data-plan="${plan}" data-payment="checkout">Review ${title.toLowerCase()} on Stripe</button>`;
      return `<article><b>${title}</b>
        <div><strong>${aud(price[plan])}</strong> / ${unit}</div>
        <p>${detail}</p>${action}</article>`;
    }).join("")}</div>
    <small role="status" data-interest-status></small>
  </section>`;
}

export function plansView(part) {
  const a=access(),preview=a.mode==="preview",test=a.mode==="test";
  if(a.mode==="live"&&onCereora()&&!a.full&&!a.manage&&(part==="monthly"||(part==="annual"&&a.annualAvailable)))
    return checkoutView(part,activeGames.length,accounts);
  const headline=preview?"Explore Pro":a.full?"Your Pro plan":"Cereora Pro";
  const rows=[["Daily training","Included","Included"],["Games",coreGames.length+" core","All "+activeGames.length],
    ["Multiplayer","Included","Included"],["The Mimic","Level 1","All 5 levels"],
    ["The Other You","Original + Instinct","All three timelines + training"],["Ghost races","1 per day","Unlimited"],
    ["Performance","Basic","Advanced"],["Training plans","Manual","Personalised"],["Worlds","5","5 + Vault"],["Trails","5","5 + Eclipse"]];
  const open=preview||a.full;
  return `<div class="nf-plans"><section class="nf-mast">
    <div class="pilot-kicker">${icon("star",14)} ${preview?"Open preview":test?"Stripe test mode":"Membership"}</div>
    <h1>${headline}</h1><p>${preview?`Train three versions of your digital double. All ${activeGames.length} games and Pro features are free during this preview. No payment or subscription required.`:a.full?"Your full arcade, the Celestial Vault and personalised plans are open.":"Train your rivals, unlock the full arcade and build a personal programme."}</p>
    ${a.complimentary?`<p>Complimentary Pro ${a.complimentary.until===null?"has no expiry date":"ends "+esc(new Date(a.complimentary.until).toLocaleString())}. This grant has no charge and does not change any existing subscription.</p>`:""}
    ${test?"<p>Test payments only. No real charges.</p>":""}
    ${part==="success"&&!a.full?'<p role="status" data-check-confirmation>Checking your membership…</p>':part==="cancel"?'<p role="status">Checkout closed. Your plan is unchanged.</p>':""}
    <div class="row-actions">
      ${!preview&&a.manage?'<button class="btn primary" data-payment="portal">Manage subscription</button>':""}
      ${open?'<a class="btn primary" href="#/other/timelines">Train your rivals →</a><a class="btn secondary" href="#/universe/5">Enter the Vault</a>':'<a class="btn secondary" href="#/other">Play the free duel</a>'}
      <a class="btn secondary" href="#/home">Back to games</a>
    </div></section>
    ${preview||(!a.full&&!a.manage&&part!=="success")?offers(a,preview):""}
    <p role="status" data-pay-status></p>
    <section class="pilot-panel"><h2>${preview?"Access at launch":"Compare plans"}</h2><table><thead><tr><th>Features</th><th>Free</th><th>Pro</th></tr></thead>
    <tbody>${rows.map(row=>"<tr>"+row.map(v=>"<td>"+v+"</td>").join("")+"</tr>").join("")}</tbody></table>
    <details><summary>Which games are free?</summary><p>${coreGames.map(id=>esc(games[id-1].name)).join(" · ")}</p></details>
    <a href="#/account" class="pilot-more">Training account &amp; privacy ${icon("arrow",16)}</a></section></div>`;
}

export function connectPayment(root,signal){
  const checkout=root.querySelector("[data-cereora-checkout]");
  if(checkout)return connectCheckout(checkout,accounts,signal);
  const waiting=root.querySelector("[data-check-confirmation]");
  if(waiting)waitForMembership(waiting,accounts,signal);
  const choices=root.querySelectorAll("[data-interest]");
  for(const choice of choices)choice.onclick=()=>{
    for(const option of choices)option.setAttribute("aria-pressed",String(option===choice));
    pulse(choice.dataset.interest);
    root.querySelector("[data-interest-status]").textContent="Thanks for your feedback. No subscription has started.";
  };
  const buttons=root.querySelectorAll("[data-payment]");
  for(const btn of buttons)btn.onclick=async()=>{
    if(access().mode==="preview"||!accounts.user)return;
    for(const b of buttons)b.disabled=true;
    const status=root.querySelector("[data-pay-status]");
    status.textContent="Connecting to Stripe…";
    try{
      const {url}=await accounts.request(btn.dataset.payment,{owner:accounts.user.id,plan:btn.dataset.plan});
      if(!["https://checkout.stripe.com","https://billing.stripe.com"].includes(new URL(url).origin))throw Error("Invalid billing link.");
      if(btn.isConnected)location.assign(url);
    }catch(err){
      for(const b of buttons)b.disabled=false;
      status.textContent=err.message;
    }
  };
}
