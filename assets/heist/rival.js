import {wheelPlan,threadPlan,mirrorPlan} from "./locks.js";
import {command,view,flow,turn,BONUS,VAULT} from "./rules.js";

// The solo thief plans from the same view as a visitor. It can remember
// flashes but can't inspect the other player's real position or objectives.
export function rival(level){
  let getaway,choice,decision,next=2200,seen,recall=[],bluff=11500,wrongAt=-1,plan=[],planId=-1,photos;
  const pace=[1.44,1,.65][level];
  return s=>{
    if(s.phase!=="play"||s.t<next||s.paused)return;
    const me=view(s,1),p=me.players[1],them=me.players[0],time=s.until-s.t;
    if(p.exit){
      const r=me.run;
      if(!r||r.done){next=Infinity;return;}
      if(r.memory)getaway=r.memory;
      if(r.next>s.t){next=r.next;return;}
      if(decision!==r.step){
        decision=r.step;
        choice=[r.cue,getaway?.[r.step],r.faces?.indexOf(r.cue)][r.route]??0;
        if(Math.random()<[.39,.21,.07][level])choice=(choice+1)%[3,9,6][r.route];
        delay([550,680,1040][r.route]);return;
      }
      command(s,1,{op:"stride",n:choice,seq:me.ack+1,epoch:r.step});
      return;
    }
    const act=(op,n=0)=>command(s,1,{op,n,seq:me.ack+1,epoch:me.epoch});
    const delay=(ms)=>{next=s.t+ms*pace*(.78+Math.random()*.44);};
    if(p.score&&(time<2100||(!them.exit&&s.t>65000&&p.score-them.score>=600&&Math.random()<.28)||
      (them.exit&&p.score>them.score))){act("escape",Math.floor(Math.random()*3));return;}
    const available=me.cases.flatMap((c,n)=>c.owner<0?[n]:[]);
    const has=k=>me.kit.includes(k)&&!me.used.includes(k);
    const use=k=>act("power",me.kit.indexOf(k));
    if(!them.exit){
      if(has("inside")){use("inside");delay(460);return;}
      if(has("monocle")&&s.t>14000){use("monocle");delay(540);return;}
      if(has("blackout")&&!me.fake&&s.t>9000&&me.target<0){use("blackout");delay(500);return;}
      if(has("counterfeit")&&me.target>=0&&me.target!==VAULT){use("counterfeit");delay(350);return;}
    }
    if(me.target<0){
      let best=-1,id;
      for(const n of available){
        const c=me.cases[n],near=them.trail?.n===n;
        const value=(c.value+(me.marks.includes(n)?BONUS:0))/(c.tier-me.keys[n]);
        const priority=value+Math.random()*180+(me.intel?.includes(n)?90:0)-(near?175:0)-(time<12000?100*c.tier:0);
        if(priority>best||id===undefined){id=n;best=priority;}
      }
      act("go",id);delay(1400);return;
    }
    if(s.t>bluff&&has("phantom")&&me.dark<=s.t&&!me.fake&&available.length>1&&!them.exit){
      const options=available.filter(n=>n!==me.target);
      act("fake",options.includes(them.trail?.n)?them.trail.n:options[Math.floor(Math.random()*options.length)]);
      bluff=s.t+23000;delay(460);return;
    }
    const lock=me.puzzle;
    if(has("master")&&me.target!==VAULT&&me.cases[me.target].tier>1){
      use("master");delay(1050);return;
    }
    if(lock.kind==="palace"&&lock.stage==="study")photos=lock.grid;
    if(lock.kind==="echo"&&lock.pattern){seen=me.epoch;recall=lock.pattern;}
    if(s.t<me.wait){next=Math.min(me.wait+340,s.t+235);return;}
    let n;
    if(lock.kind==="palace"){
      n=photos?lock.grid.findIndex((x,j)=>x!==photos[j]):0;photos=null;
      if(n<0)n=0;
    }else if(["crystal","clock","mirror","threads"].includes(lock.kind)){
      if(planId!==me.epoch){
        planId=me.epoch;
        plan=lock.kind==="mirror"?mirrorPlan(lock.grid):lock.kind==="threads"?threadPlan(lock.grid):wheelPlan(lock);
      }
      n=plan.shift();
    }else if(lock.kind==="track"){
      const {lit}=flow(lock.grid);
      // Look for a shortest sequence of turns with a connected inlet.
      // A three-by-three board has only a handful of simple paths.
      const turns=planTrack(lock.grid);
      n=turns.find(k=>lit.includes(k))??turns[0];
    }else if(lock.kind==="sigil")n=lock.grid.indexOf(lock.pattern[lock.index]);
    else if(seen===me.epoch)n=recall[lock.index];
    else{act("replay");delay(600);return;}
    if(["sigil","echo","palace"].includes(lock.kind)&&wrongAt!==me.target&&Math.random()<[.09,.046,.016][level]){
      wrongAt=me.target;n=(n+1)%lock.grid.length;
    }
    act("key",n);
    const after=view(s,1);
    delay(after.target<0?2350:after.epoch!==me.epoch?1340:lock.kind==="track"?800:lock.kind==="echo"?610:720);
  };
}

export function planTrack(grid){
  let best;
  function search(n,entry,steps,visited){
    if(visited.includes(n)||best&&steps.length>=best.length)return;
    let tile=grid[n];
    for(let k=0;k<4;k++,tile=turn(tile)){
      if(!(tile&entry))continue;
      const next=[...steps,...Array(k).fill(n)],exit=tile^entry;
      if(n===8&&exit===2){
        if(!best||next.length<best.length)best=next;
        continue;
      }
      const d=Math.log2(exit),j=n+[-3,1,3,-1][d];
      if(j>=0&&j<=8&&Math.abs(j%3-n%3)<=1)search(j,1<<((d+2)%4),next,[...visited,n]);
    }
  }
  search(0,8,[],[]);
  return best;
}
