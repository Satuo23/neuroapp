import {DEAL,splitFor,promiseFor} from "./deals.js";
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
  function paint(s,time,choice){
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
      seats.forEach((seat,i)=>{
        const gained=reveal?s.last.earnings[i]:0;
        seat.querySelector(".mn-name strong").textContent=money(s.players[i].score-gained);
        seat.querySelector(".mn-result").innerHTML="";
        seat.classList.remove("mn-won","mn-lost");seat.dataset.said="";
      });
      balance.textContent=money(s.players[side].score-(reveal?s.last.earnings[side]:0));
      if(s.phase==="intro"){
        const bots=s.players.filter(p=>p.bot).length;
        prompt("Pick it alone to win","Same pick = zero. "+(bots?bots+" computer "+(bots===1?"rival":"rivals")+".":""));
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
      slot.querySelector(".mn-label").textContent=selected?"Your pick":"";
      slot.querySelector(".mn-bluff").setAttribute("aria-pressed",String(pick&&mine.signal===n));
    });
    if(pick){
      if(practice)prompt("Tap a treasure","Both rivals want the diamond. Try the crown!");
      else if(s.deal){
        const peer=side===s.deal.from?s.deal.to:s.deal.from,own=promiseFor(s.deal,side);
        prompt(choice<0?"Make your pick":(choice===own?"Keeping":"Breaking")+" your word",
          "You promised "+prizes[own]+" · "+names[s.players[peer].hero]+" promised "+prizes[promiseFor(s.deal,peer)]);
      }
      else if(choice<0)prompt(s.round===ROUNDS?"Final round · 2× loot":"Tap a treasure",mine.signal<0?
        "Only you see your pick. Everyone sees a bluff.":"You say "+prizes[mine.signal]+". Now make a secret pick.");
      else prompt((choice!==s.choice?"Picking ":"You picked ")+prizes[choice],
        mine.signal<0?"Only you can see it. Tap to switch.":"You’re telling everyone “"+prizes[mine.signal]+"”");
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
      const count=h.counts[j];
      slot.classList.toggle("mn-bust",count>1);slot.classList.toggle("mn-scored",count===1);
      slot.querySelector(".mn-outcome").textContent=count>1?"Crash ×"+count:count?
        h.picks.indexOf(j)===side?"Yours!":names[s.players[h.picks.indexOf(j)].hero]:s.round===ROUNDS?"Missed":"Grows next";
    });
    seats.forEach((seat,i)=>{
      seat.querySelector(".mn-name strong").textContent=money(s.players[i].score);
      seat.querySelector(".mn-result").innerHTML=h.picks[i]<0?"No pick":loot(h.picks[i])+(h.earnings[i]?"+"+money(h.earnings[i]):"Crash");
      seat.classList.add(h.earnings[i]?"mn-won":"mn-lost");
    });
    const rivals=s.players.filter((p,i)=>i!==side&&h.picks[i]===n).map(p=>names[p.hero]);
    prompt(n<0?"Time’s up!":gain?"All yours! +"+money(gain):"Crash! +0",
      n<0?"Tap before the timer runs out.":gain?"You were the only one to pick "+prizes[n]+".":
      rivals.length>2?rivals.length+" other thieves picked "+prizes[n]+" too.":rivals.join(" and ")+" picked "+prizes[n]+" too.");
    strip.innerHTML=receipt(s,side);
    if(strip.querySelector(".mn-torn"))audio.play("busted");
    else if(gain)audio.play("win");else if(n>=0)audio.play("lose");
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
