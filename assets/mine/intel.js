import {keyArt,loot,money} from "./views.js";
import {names,prizes,ROUNDS} from "./rules.js";
import {dealRounds,promiseFor} from "./deals.js";
import {rivalHigh} from "./keys.js";

export const keyCount=n=>n+" key"+(n===1?"":"s");
export function readout(s,i,reveal=false){
  if(reveal){
    const bid=s.last.bids[i];
    return s.last.picks[i]<0?"—":`<span aria-label="${keyCount(bid)} spent">${keyArt}${bid} bid</span>`;
  }
  const p=s.players[i],recent=s.trail.map(row=>row[i]);
  const title=keyCount(p.keys)+(recent.length?" · Last picks "+recent.map(n=>prizes[n]||"missed").join(", "):"");
  return `<span title="${title}" aria-label="${title}">${keyArt}${p.keys}${recent.map(n=>n<0?" ·":loot(n)).join("")}</span>`;
}
export function pickText(s,i,n,bid,practice){
  const cost=bid?" · "+keyCount(bid):"";
  const title=n<0?"Pick a treasure":prizes[n]+(bid?cost:" · Save keys");
  if(practice){
    return [n<0?"Try a key clash":title,n<0?"Rivals bid 1 and 0 on Diamond. Beat them with 2 or take Crown for free.":
      n===0?bid===2?"You’ll beat both bids. Tap Reveal.":"Bid 2 to win, or try your current bid.":"No rivals here. Choose Save, then Reveal."];
  }
  if(s.deal){
    const peer=i===s.deal.from?s.deal.to:s.deal.from,own=promiseFor(s.deal,i);
    return [n<0?"Make your pick":title,
      `You promised ${prizes[own]} · ${names[s.players[peer].hero]} promised ${prizes[promiseFor(s.deal,peer)]}`];
  }
  const me=s.players[i],signal=me.signal;
  if(signal>=0)return [title,"You’re telling everyone “"+prizes[signal]+"”."+(n<0?" Pick in secret.":"")];
  if(s.round===ROUNDS){
    const gap=Math.max(...s.players.map(p=>p.score))-me.score;
    const situation=gap?"You trail by "+money(gap)+".":"You’re in front.";
    return [n<0?"Final round · 2× loot":title,situation+(me.keys?" Keys expire this round.":" No keys left.")];
  }
  if(!me.keys)return [title,"No keys left. Aim for a prize nobody else wants."];
  if(n<0&&s.round===3)return [title,"Under each thief are their keys and last two picks."];
  if(bid)return [title,n<0?"Your "+keyCount(bid)+" bid needs a treasure.":"Secret bid. You spend it even if you lose."];
  return [title,n<0?"Highest key bid wins a clash. Tied bids crash.":"Add keys to beat rivals, or save them for later."];
}
export function forecastBand(s){
  const next=s.round+1;
  const text=next===ROUNDS?"Final · 2×":dealRounds.includes(next)?"Next · Deal":"Up next";
  return `<div class="mn-preview"><small>${text}</small>${s.preview.map((v,n)=>`<span class="${v>s.values[n]?"mn-higher":""}">${loot(n)}${money(v)}</span>`).join("")}</div>`;
}
export function outcome(s,i){
  const h=s.last,n=h.picks[i],gain=h.earnings[i],bid=h.bids[i];
  if(n<0)return ["Time’s up!","No treasure selected. You kept your keys."];
  const high=rivalHigh(h,i);
  if(high<0)return ["All yours! +"+money(gain),bid?`You jumped alone and spent ${keyCount(bid)}.`:
    "You took "+prizes[n]+" without spending a key."];
  if(gain)return ["Outbid them! +"+money(gain),`Your ${keyCount(bid)} beat ${high} on ${prizes[n]}.`];
  const winner=h.earnings.findIndex((v,j)=>v&&h.picks[j]===n);
  if(winner>=0)return ["Outbid! +0",`${names[s.players[winner].hero]} used ${keyCount(high)}. You used ${bid}.`];
  const top=Math.max(high,bid);
  return [top?"Tied bids! +0":"Crash! +0",top?
    `Top bids tied at ${top}. Nobody took ${prizes[n]}.`:
    "Nobody bid keys on "+prizes[n]+". You all crashed."];
}
