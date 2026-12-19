// Positions belong to the fish, not the cue. Slots are numbered only at rest.
export const tasks = [
  ["Hold", "Follow the gold star", "Remember the marked koi as it swims. Tap it when the fish stop.", "Which koi had the star?"],
  ["Widen", "Watch the whole pond", "One koi makes two ripples. Find it after the swim.", "Which koi rippled twice?"],
  ["Switch", "Switch to the diamond", "Start with the star. When the diamond appears, follow its koi instead.", "Which koi had the diamond?"],
  ["Return", "Return to the star", "Remember the first koi. A diamond will try to draw you away.", "Which koi had the star first?"],
];
const ids=n=>Array.from({length:n},(_,i)=>i);
const pick=(n,rng)=>Math.floor(rng()*n);
function shuffle(a,rng){
  const order=a.slice();
  for(let i=order.length-1;i>0;i--){const j=pick(i+1,rng);[order[i],order[j]]=[order[j],order[i]];}
  return order;
}
const coord=(slot,cols)=>[slot%cols,Math.floor(slot/cols)];
function makeBoard(c,rng){
  const {index,level=1,practice}=c;
  const kind=index%4;
  const wave=practice?0:Math.floor(index/4);
  const n=wave>=2||wave===1&&level>=4?6:4;
  const cols=n/2;
  const school=ids(n);
  const [first,second]=shuffle(school,rng);
  const events=[];
  if(kind===1){
    // Shuffle the gap as well as the fish. The repeat need not be the last cue.
    const others=shuffle(school.filter(i=>i!==first),rng);
    const start=pick(n-1,rng);
    others.splice(start,0,first);
    others.splice(start+2+pick(n-start-1,rng),0,first);
    for(const fish of others)events.push({fish,mark:"ripple",at:0});
  }else{
    events.push({fish:first,mark:"star",at:0});
    if(kind>=2)events.push({fish:second,mark:"diamond",at:1});
  }
  const turns=(kind>=2?2:1)+Math.min(2,wave)+(wave>=1&&level>=5?1:0);
  let slots=school.slice();
  const moves=[];
  // Circular swaps and quarter-turns keep each body on a separate path.
  // A final sweep around the outside moves everyone, regardless of the target.
  const rim=[...ids(cols),...ids(cols).map(i=>n-1-i)];
  for(let j=0;j<turns;j++){
    const direction=pick(2,rng)?1:-1;
    let loop,arc;
    if(j===turns-1){
      loop=rim;arc="sweep";
    }else if(pick(2,rng)){
      const left=pick(cols-1,rng);
      loop=[left,left+1,left+1+cols,left+cols];arc="turn";
    }else{
      const i=pick(n,rng);
      loop=[rim[i],rim[(i+1)%n]];arc="swap";
    }
    const next=slots.map(s=>{
      const k=loop.indexOf(s);
      return k<0?s:loop[(k+loop.length+direction)%loop.length];
    });
    moves.push({arc,direction,from:slots,to:next});
    slots=next;
  }
  return {kind,n,wave,events,moves,slots,beatMs:practice?1600:Math.max(840,1480-60*(level-1)-85*wave),
    pulseMs:practice?850:Math.max(510,830-wave*50-(level-1)*26)};
}
export function pose(board,beat,t){
  const cols=board.n/2;
  const {from,to,arc,direction}=board.moves[beat];
  const p=t*t*(3-2*t);
  return from.map((slot,i)=>{
    const [x,y]=coord(slot,cols);
    if(t<=0||slot===to[i])return [x,y];
    const [u,v]=coord(to[i],cols);
    if(t>=1)return [u,v];
    const dx=u-x,dy=v-y;
    const curve=arc==="swap"?.34:arc==="turn"?.18:.075;
    const side=direction*curve*Math.sin(p*Math.PI);
    return [x+dx*p+dy*side,y+dy*p-dx*side];
  });
}
export function targetFish(board){
  const {kind,events}=board;
  if(kind===1)return events.find((e,i)=>events.slice(0,i).some(p=>p.fish===e.fish)).fish;
  return events[kind===2?1:0].fish;
}
export function observerTrial(c,rng=Math.random){
  const deck=c.memory.pond??=[];
  const board=deck[c.index]??=makeBoard(c,rng);
  const [condition,prompt,hint,question]=tasks[board.kind];
  const answer=board.slots[targetFish(board)];
  const lure=board.kind>=2?board.slots[board.events[board.kind===2?0:1].fish]:-1;
  const fact=["carried the gold star","made both ripples","took the diamond","had the first star"][board.kind];
  const explanation="Koi "+(answer+1)+" "+fact+"."+(lure<0?"":" Koi "+(lure+1)+(board.kind===2?" had the first mark.":" had the diamond."));
  return {board,condition,prompt,hint,question,answer,lure,explanation,recap:question+" "+explanation,
    choices:ids(board.n).map(i=>"Koi "+(i+1)),manualContinue:true};
}
