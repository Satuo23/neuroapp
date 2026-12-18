import {command,cells,view,flow,turn,BONUS} from "./rules.js";

// The solo thief plans from the same view as a visitor. It can remember
// flashes but can't inspect the other player's real position or objectives.
export function rival(level){
  let next=2200,seen,recall=[],bluff=11500,wrongAt=-1;
  const pace=[1.44,1,.65][level];
  return s=>{
    if(s.phase!=="play"||s.t<next||s.paused)return;
    const me=view(s,1),p=me.players[1],them=me.players[0],time=s.until-s.t;
    if(p.exit)return;
    const act=(op,n=0)=>command(s,1,{op,n,seq:me.ack+1,epoch:me.epoch});
    const delay=(ms)=>{next=s.t+ms*pace*(.78+Math.random()*.44);};
    if(p.score&&(time<2100||(!them.exit&&s.t>65000&&p.score-them.score>=600&&Math.random()<.28)||
      (them.exit&&p.score>them.score))){act("exit");return;}
    const available=cells.filter(n=>s.cases[n].owner<0);
    if(me.target<0){
      let best=-1,id;
      for(const n of available){
        const c=s.cases[n],near=them.trail?.n===n;
        const value=(c.value+(me.marks.includes(n)?BONUS:0))/(c.tier-me.keys[n]);
        const priority=value+Math.random()*180-(near?175:0)-(time<12000?100*c.tier:0);
        if(priority>best||id===undefined){id=n;best=priority;}
      }
      act("go",id);delay(1400);return;
    }
    if(s.t>bluff&&me.decoys&&available.length>1&&!them.exit){
      const options=available.filter(n=>n!==me.target);
      act("fake",options.includes(them.trail?.n)?them.trail.n:options[Math.floor(Math.random()*options.length)]);
      bluff=s.t+23000;delay(460);return;
    }
    const lock=me.puzzle;
    if(lock.kind==="echo"&&lock.pattern){seen=me.epoch;recall=lock.pattern;}
    if(s.t<me.wait){next=Math.min(me.wait+340,s.t+235);return;}
    let n;
    if(lock.kind==="track"){
      const {lit}=flow(lock.grid);
      // Look for a shortest sequence of turns with a connected inlet.
      // A three-by-three board has only a handful of simple paths.
      const turns=planTrack(lock.grid);
      n=turns.find(k=>lit.includes(k))??turns[0];
    }else if(lock.kind==="sigil")n=lock.grid.indexOf(lock.pattern[lock.index]);
    else if(seen===me.epoch)n=recall[lock.index];
    else{act("replay");delay(600);return;}
    if(lock.kind!=="track"&&wrongAt!==me.target&&Math.random()<[.09,.046,.016][level]){
      wrongAt=me.target;n=(n+1)%9;
    }
    act("key",n);
    delay(s.players[1].target<0?2350:s.players[1].epoch!==me.epoch?1340:lock.kind==="track"?800:lock.kind==="echo"?610:870);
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
