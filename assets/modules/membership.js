import { activeGames, games,esc,dayKey,write } from "./data.js";
import { icon } from "./icons.js";
import { coreGames,inPlan,dailyRaces } from "./entitlements.js";
const accounts=globalThis.NeuroforgeAccounts;
export const access=()=>accounts?.membership||{mode:"preview",full:true};
export const canPlay=id=>inPlan(id,access().full);
export const canRace=(id,sessions)=>canPlay(id)&&(access().full ||
 sessions.filter(s=>s.ghostId && s.completed===true && globalThis.NeuroforgeProgress.sessionDay(s)===dayKey()).length<dailyRaces);

export function tailoredPlan(player,focus="mix",size=3) {
  const priority=[2,16,29,24,40,6,32,19,4,18,30,42];
  const recent=new Set(player.runs.slice(-3).map(s=>s.game));
  const seenToday=new Set(player.runs.filter(s=>globalThis.NeuroforgeProgress.sessionDay(s)===dayKey()).map(s=>s.game));
  const candidates=activeGames.filter(g=>canPlay(g.id) && !g.audio && ![9,11,31,39].includes(g.id)).map(g=>{
    const last=player.runs.findLast(s=>s.game===g.id && !s.ghostId);
    const score=last?globalThis.NeuroforgeProgress.grade(last):null;
    const learn=score===null?25:Math.max(0,100-score);
    const weight=(focus===String(g.lab)?100:0)+learn+(priority.includes(g.id)?14-priority.indexOf(g.id):0)-
      (recent.has(g.id)?15:0)-(seenToday.has(g.id)?160:0);
    const reason=score===null?(last?"A familiar exercise":"Try a new exercise"):score<85?"Build accuracy · "+Math.round(score)+"% last time":"Repeat a strong run · "+Math.round(score)+"%";
    return {g,weight,reason};
  });
  const result=[];
  while(result.length<size && candidates.length) {
    const rank=v=>v.weight-result.filter(r=>r.g.lab===v.g.lab).length*65;
    candidates.sort((a,b)=>rank(b)-rank(a)||a.g.id-b.g.id);
    result.push(candidates.shift());
  }
  return result;
}
export function coachPanel() {
  return `<section class="pilot-panel nf-coach">
    <div class="pilot-kicker">${icon("atom",15)} Personal training · Pro</div><h2>Build a session</h2>
    ${!access().full?'<a href="#/membership" class="pilot-more">Explore personalised plans →</a>':`<p>Use your recent accuracy and training history to mix review with new exercises. Your saved sequence only changes when you apply the plan.</p>
    <div class="nf-picks"><label>Focus<select data-focus>${["Balanced","Attention","Speed","Language","Flexibility","Mindfulness"].map((name,i)=>`<option value="${i?i-1:"mix"}">${name}</option>`).join("")}</select></label>
    <label>Length<select data-count><option value="3">3 games</option><option value="2">2 games</option><option value="5">5 games</option></select></label></div>
    <div data-recommend></div><button type="button" class="btn primary" data-apply>Use this programme</button>`}</section>`;
}
export function connectCoach(root,player,refresh,toast){
  const holder=root.querySelector("[data-recommend]");
  if(!holder)return;
  const focus=root.querySelector("[data-focus]"),count=root.querySelector("[data-count]");
  let plan;
  function suggest(){
    plan=tailoredPlan(player,focus.value,+count.value);
    holder.innerHTML=plan.map(({g,reason})=>`<a href="#/exercise/${g.id}"><b>${esc(g.name)}</b><span>${reason} · ${g.minutes} min</span></a>`).join("");
  }
  focus.onchange=count.onchange=suggest;
  suggest();
  root.querySelector("[data-apply]").onclick=()=>{
    if(!access().full)return;
    if(!write("plan",plan.map(r=>r.g.id))&&!accounts.user)return toast("Could not save your plan.");
    refresh();window.scrollTo(0,0);toast("New daily programme saved.");
  };
}
export function plansView(part) {
  const a=access(),preview=a.mode==="preview",test=a.mode==="test";
  const headline=preview?"Explore Pro":a.full?"Your Pro plan":"NeuroForge Pro";
  const items=[["Daily training","Included","Included"],["Games",coreGames.length+" core","All "+activeGames.length],["Ghost races","1 per day","Unlimited"],["Performance","Basic","Advanced"],["Training plans","Manual","Personalised"],["Worlds","5","5 + Vault"],["Trails","5","5 + Eclipse"]];
  return `<div class="nf-plans"><section class="nf-mast">
    <div class="pilot-kicker">${icon("star",14)} ${preview?"Open preview":test?"Stripe test mode":"Membership"}</div>
    <h1>${headline}</h1><p>${preview?`All ${activeGames.length} games and Pro features are open during this preview. No payment or subscription is required.`:a.full?"Your full arcade, the Celestial Vault and personalised plans are open.":"Train for free, or unlock the full arcade and the Celestial Vault. Review the recurring price and renewal terms in Stripe before paying."}</p>
    ${test?"<p>Test payments only. No real charges.</p>":""}
    ${part==="success"&&!a.full?'<p role="status">Awaiting confirmation from Stripe. Refresh after your payment is confirmed.</p>':part==="cancel"?'<p>Checkout closed. Your plan is unchanged.</p>':""}
    <div class="row-actions">${preview?'<a class="btn primary" href="#/universe/5">Enter the Celestial Vault</a>':!accounts.user?'<a class="btn primary" href="#/account">Sign in to upgrade</a>':
    a.manage?'<button class="btn primary" data-payment="portal">Manage subscription</button>':'<button class="btn primary" data-payment="checkout">Review plan on Stripe</button>'}
    <a class="btn secondary" href="#/programme">Daily programme</a></div><small role="status" data-pay-status></small>
    </section>
    <section class="pilot-panel"><h2>${preview?"Planned access":"Compare plans"}</h2><table><thead><tr><th>Features</th><th>Free</th><th>Pro</th></tr></thead>
    <tbody>${items.map(row=>"<tr>"+row.map(v=>"<td>"+v+"</td>").join("")+"</tr>").join("")}</tbody></table>
    <details><summary>Which games are free?</summary><p>${coreGames.map(id=>esc(games[id-1].name)).join(" · ")}</p></details>
    <a href="#/account" class="pilot-more">Training account &amp; privacy ${icon("arrow",16)}</a></section></div>`;
}
export function connectPayment(root){
  const btn=root.querySelector("[data-payment]");
  if(!btn)return;
  btn.onclick=async()=>{
    btn.disabled=true;
    try{
      const {url}=await accounts.request(btn.dataset.payment,{owner:accounts.user.id});
      if(!["https://checkout.stripe.com","https://billing.stripe.com"].includes(new URL(url).origin))throw Error("Invalid billing link.");
      location.assign(url);
    }catch(err){btn.disabled=false;root.querySelector("[data-pay-status]").textContent=err.message;}
  };
}
