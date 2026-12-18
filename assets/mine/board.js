import {pickText,outcome,readout,forecastBand} from "./intel.js";
import {DEAL,splitFor} from "./deals.js";
import {dealDesk,receipt} from "./party.js";
import {names,quips,prizes,INTRO,PICK,SHOW,ROUNDS} from "./rules.js";
import {money,face,loot} from "./views.js";
import {scramble} from "./show.js";

export function board(stage,side,practice,still,audio){
  const $=q=>stage.querySelector(q),all=q=>[...stage.querySelectorAll(q)];
  const el=$(".mn-table"),round=$(".mn-round"),status=$(".mn-clock small"),seconds=$(".mn-clock strong");
  const header=$(".mn-prompt h2"),sub=$(".mn-prompt span"),bar=$(".mn-line i"),balance=$(".mn-balance");
  const slots=all(".mn-slot"),seats=all(".mn-seat"),faces=all(".mn-quip");
  const desk=$(".mn-bargain"),strip=$(".mn-receipt");
  const bids=all(".mn-bid"),ring=$(".mn-ring small"),resolve=$('[data-mn="resolve"]');
  let stamp,ticked,paid,split,ticket;
  function edit(s,key){
    if(s.deal)return;
    if(key==="swap")split.reverse();
    else split[+key.at(-1)]=3-split[0]-split[1];
    desk.innerHTML=dealDesk(s,side,split);
    desk.querySelector('[data-mn="'+key+'"]')?.focus({preventScroll:true});
    audio.play("tap");
  }
  function prompt(head,tip){
    if(header.textContent!==head)header.textContent=head;
    if(sub.textContent!==tip)sub.textContent=tip;
  }
  function signalFor(i,s){
    const p=s.players[i];
    seats[i].querySelector(".mn-voice").innerHTML=s.phase==="pick"&&p.signal>=0?`<span>${loot(p.signal)}<b>Mine!</b></span>`:"";
  }
  function paint(s,time,choice,bid){
    const pick=s.phase==="pick",reveal=s.phase==="reveal",id=s.phase+s.round;
    if(stamp!==id&&stamp?.startsWith("reveal")){
      // A backgrounded tab may return mid-animation. Never move live inputs.
      for(const a of el.getAnimations({subtree:true}))if(a.constructor===Animation)a.cancel();
      $(".mn-fx").replaceChildren();
      all(".mn-reaction").forEach(node=>node.remove());
    }
    desk.hidden=s.phase!=="deal";
    if(!desk.hidden){
      if(stamp!==id){
        split=splitFor(s.values);ticket=null;ticked=null;stamp=id;
        el.dataset.phase="deal";el.classList.remove("mn-settled");
        stage.classList.toggle("mn-final",s.round===ROUNDS);
        round.textContent=s.round+" / "+ROUNDS;status.textContent="Deal";
        balance.textContent=money(s.players[side].score);
        audio.play("deal");
      }
      const key=JSON.stringify(s.deal);
      if(key!==ticket){
        ticket=key;desk.innerHTML=dealDesk(s,side,split);
        if(s.deal)audio.play(s.deal.status==="sealed"?"gold":"tap");
      }
      return;
    }
    if(stamp!==id){
      desk.replaceChildren();strip.replaceChildren();
      stamp=id;ticked=null;paid=false;
      stage.classList.toggle("mn-final",s.round===ROUNDS);
      el.dataset.phase=s.phase;el.classList.remove("mn-settled");
      round.textContent=practice?"1 / 1":s.round+" / "+ROUNDS;
      status.textContent=practice?"Try it":pick?"Pick":reveal?"Reveal":"Ready";
      slots.forEach((slot,n)=>{
        const b=slot.querySelector(".mn-pick");
        b.disabled=!pick;b.setAttribute("aria-label",prizes[n]+" · "+money(s.values[n])+" credits");
        slot.querySelector(".mn-bluff").disabled=!pick||practice;
        slot.querySelector(".mn-value b").textContent=money(s.values[n]);
        slot.querySelector(".mn-outcome").textContent="";
        slot.classList.remove("mn-bust","mn-scored");
      });
      faces.forEach(b=>b.disabled=!pick||practice);
      bids.forEach((b,k)=>b.disabled=!pick||k>s.players[side].keys);
      seats.forEach((seat,i)=>{
        const gained=reveal?s.last.earnings[i]:0;
        seat.querySelector(".mn-name strong").textContent=money(s.players[i].score-gained);
        seat.querySelector(".mn-result").innerHTML="";
        seat.querySelector(".mn-read").innerHTML=reveal?"":readout(s,i);
        seat.classList.remove("mn-won","mn-lost");seat.dataset.said="";
      });
      balance.textContent=money(s.players[side].score-(reveal?s.last.earnings[side]:0));
      if(s.phase==="intro"){
        const bots=s.players.filter(p=>p.bot).length;
        prompt("Three keys · Seven rounds","Pick alone or outbid rivals. Tied bids crash."+(bots?" "+bots+" AI.":""));
      }
      if(pick)audio.play(s.round===ROUNDS?"gold":"go");
      if(reveal){
        prompt("Here we go!","Everyone jumps together");
        const late=SHOW-(s.deadline-time);
        if(late<670)audio.play("air");
        if(!still&&late<1740)scramble(el,s.last,late,s.players);
      }
    }
    const mine=s.players[side];
    slots.forEach((slot,n)=>{
      const selected=pick&&choice===n;
      slot.querySelector(".mn-pick").setAttribute("aria-pressed",String(selected));
      slot.querySelector(".mn-label").textContent=selected?(bid?"Bid · "+bid:"Your pick"):"";
      slot.querySelector(".mn-bluff").setAttribute("aria-pressed",String(pick&&mine.signal===n));
    });
    if(pick){
      if(practice)resolve.disabled=choice<0;
      ring.textContent=bid?`${bid} bid · ${mine.keys-bid} left`:`Keys · ${mine.keys} left`;
      bids.forEach((b,k)=>b.setAttribute("aria-pressed",String(k===bid)));
      prompt(...pickText(s,side,choice,bid,practice));
    }
    seats.forEach((seat,i)=>{
      const p=s.players[i],voice=seat.querySelector(".mn-voice");
      if(pick&&p.said&&p.said>time-1450&&String(p.said)!==seat.dataset.said){
        seat.dataset.said=p.said;
        voice.innerHTML=`<span>${face(p.quip)}${quips[p.quip]}</span>`;
        if(!still)seat.querySelector(".mn-animal").animate([
          {transform:"none"},{transform:["rotate(13deg)","rotate(-16deg)","translateY(-12px)","translateY(-20px) rotate(8deg)","rotate(7deg)"][p.quip]},
          {transform:"none"}],{duration:370,iterations:p.quip===0?2:1});
      }else if(!pick||!p.said||p.said<=time-1450)signalFor(i,s);
    });
  }
  function award(s){
    const h=s.last,gain=h.earnings[side],n=h.picks[side];
    paid=true;el.classList.add("mn-settled");
    balance.textContent=money(s.players[side].score);
    slots.forEach((slot,j)=>{
      const count=h.counts[j],winner=h.picks.findIndex((n,i)=>j===n&&h.earnings[i]>0);
      slot.classList.toggle("mn-bust",count>1&&winner<0);slot.classList.toggle("mn-scored",winner>=0);
      slot.querySelector(".mn-outcome").textContent=winner>=0?
        winner===side?"Yours!":names[s.players[winner].hero]:
        count>1?"Tied bids":s.round===ROUNDS?"Missed":"Grows next";
    });
    seats.forEach((seat,i)=>{
      seat.querySelector(".mn-name strong").textContent=money(s.players[i].score);
      seat.querySelector(".mn-read").innerHTML=readout(s,i,true);
      seat.querySelector(".mn-result").innerHTML=h.picks[i]<0?"No pick":loot(h.picks[i])+(h.earnings[i]?"+"+money(h.earnings[i]):h.earnings.some((v,k)=>v&&h.picks[k]===h.picks[i])?"Outbid":"Crash");
      seat.classList.add(h.earnings[i]?"mn-won":"mn-lost");
    });
    prompt(...outcome(s,side));
    strip.innerHTML=receipt(s,side)||(!practice&&s.preview?forecastBand(s):"");
    if(strip.querySelector(".mn-torn"))audio.play("busted");
    else if(gain)audio.play(h.counts[n]>1?"unlock":"win");else if(n>=0)audio.play("lose");
  }
  function frame(s,time){
    const left=Math.max(0,s.deadline-time),picking=s.phase==="pick",reveal=s.phase==="reveal";
    const duration=picking?PICK:reveal?SHOW:s.phase==="deal"?DEAL:INTRO;
    const label=left===Infinity?"∞":picking||s.phase==="deal"?(Math.ceil(left/100)/10).toFixed(1):String(Math.ceil(left/1000));
    if(seconds.textContent!==label)seconds.textContent=label;
    bar.style.transform="scaleX("+Math.min(1,left/duration)+")";
    if(!practice)audio.beat(duration-left,s.round);
    if(picking&&left<3000&&ticked!==Math.ceil(left/1000)){
      ticked=Math.ceil(left/1000);audio.play("tick");
    }
    if(reveal){
      if(left<SHOW-735&&!ticked){
        ticked=true;
        if(s.last.counts.some(x=>x>1))audio.play("crash");
      }
      if(!paid&&left<SHOW-(still?120:1740))award(s);
    }
    if(picking)seats.forEach((seat,i)=>{
      if(seat.dataset.said&&time-s.players[i].said>1450){seat.dataset.said="";signalFor(i,s);}
    });
  }
  return {paint,frame,edit,offer:()=>({mine:split[0],theirs:split[1]})};
}
