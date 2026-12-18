// All positions are in the plane of the observatory. Camera rotation never
// changes the puzzle. Only the scouts and gates contribute to the answer.
export const names = ["Lux","Pip"];
export const symbols = ["Sun","Moon","Bloom"];
export const conditions = ["Sightlines","Orientation","Last seen"];
const ids = [0,1,2];
const mix = (a,b,f) => a.map((v,i)=>v+(b[i]-v)*f);
const side = ([x,y],[u,v],[a,b]) => (u-x)*(b-y)-(v-y)*(a-x);
export function crosses(a,b,[c,d]){
  return side(a,b,c)*side(a,b,d)<0 && side(c,d,a)*side(c,d,b)<0;
}
export function sees(board, scout, gate){
  return !board.walls.some(w=>crosses(board.eyes[scout],board.gates[gate],w));
}
// Bearing relative to a scout looking at the centre. Positive means right.
export function bearing([x,y],[u,v]){
  return Math.atan2(y*u-x*v,x*x+y*y-x*u-y*v);
}
export function order(board, scout){
  const angle=i=>bearing(board.eyes[scout],board.gates[i]);
  return ids.filter(i=>sees(board,scout,i)).sort((i,j)=>angle(i)-angle(j));
}
export function solve(board){
  const {kind,who,ask,events}=board;
  if(kind===2)return events.findLast(e=>e.awake[who]).gate;
  const view=order(board,who);
  if(kind===1)return view[ask==="left"?0:ask==="right"?view.length-1:1];
  const answers=ids.filter(i=>{
    const mine=view.includes(i), other=sees(board,1-who,i);
    return ask==="clear"?mine:ask==="hidden"?!mine:ask==="both"?mine&&other:mine&&!other;
  });
  if(answers.length!==1)throw Error("Ambiguous sightline");
  return answers[0];
}
function shield(eye,gate){
  const [x,y]=mix(eye,gate,.52);
  const dx=eye[0]-gate[0], dy=eye[1]-gate[1], k=33/Math.hypot(dx,dy);
  return [[x+k*dy,y-k*dx],[x-k*dy,y+k*dx]];
}
function describe(b){
  const {who,kind,ask,answer,events}=b;
  const hero=names[who],rival=names[1-who],goal=symbols[answer];
  const view=order(b,who).map(i=>symbols[i]);
  if(kind===0) {
    if(ask==="clear")return ["Which gate can "+hero+" see?", "Red walls block sight. Tap the gate with a clear, straight path from "+hero+".", goal+" has a clear path. The other two paths hit a wall."];
    if(ask==="hidden")return ["Which gate is hidden from "+hero+"?", "Look for the one path that hits a red wall.", "A wall cuts the path to "+goal+". "+hero+" can see "+view.join(" and ")+"."];
    if(ask==="both")return ["Which gate can both scouts see?", "Look for two clear paths to the same gate.", "Both scouts see "+goal+". Each of the other gates is hidden from one scout."];
    return ["Which gate can only "+hero+" see?", "Find a clear path for "+hero+" and a blocked path for "+rival+".",hero+" has a clear path to "+goal+". A wall blocks "+rival+"’s view of it."];
  }
  if(kind===1){
    const place=ask==="middle"?"in the middle":"furthest "+ask;
    return ["Which gate is "+place+" for "+hero+"?",hero+" faces the centre. "+(b.walls.length?"Ignore any gate behind a red wall.":"Drag to rotate the board until "+hero+" is at the bottom."),hero+" sees "+view.join(" → ")+" from left to right."+(b.walls.length?" The other gate is blocked.":"")];
  }
  const seen=events.findLastIndex(e=>e.awake[who]);
  const last=symbols[events.at(-1).gate];
  return ["Where will "+hero+" look for the spark?", "Pick the last landing "+hero+" saw. Sleeping scouts miss a landing.",
    hero+" last saw "+goal+" on landing "+(seen+1)+". "+(seen===events.length-1?"Both the spark and "+hero+"’s memory end there.":hero+" slept through the move"+(seen===events.length-2?"":"s")+" to "+last+".")];
}

function shuffled(list,rng){
  const a=list.slice();
  for(let i=a.length-1;i>0;i--){
    const j=Math.floor(rng()*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
function buildWave(wave,kind,level,practice,rng){
  const pick=a=>a[Math.floor(rng()*a.length)];
  const who=practice?0:Math.floor(rng()*2);
  const positions=shuffled(ids,rng);
  // Keep separate clear lanes for the three symbols. Each shield is
  // perpendicular to one lane, well away from every other centre line.
  const spread=wave===0||kind===2?0:Math.min(38,18+4*level);
  const gates=positions.map(slot=>[(slot-1)*133,spread*pick([-1,0,1])]);
  const eyes=[[0,242],[0,-242]];
  const b={who,kind,wave,gates,eyes,walls:[],events:[],pair:false};
  // Camera starts at a different compass bearing; on the first sightline
  // the chosen scout starts below the symbols to teach the path rule.
  b.angle=(who?180:0)+(practice?[0,180,0][kind]:
    kind===2?pick([0,180]):wave===0&&kind===0?pick([-24,24]):
    kind===1&&wave===0?180:pick([45,70,110,135,205,245,290,320]));
  const [a,c,d]=shuffled(ids,rng);
  const put=(s,i)=>b.walls.push(shield(eyes[s],gates[i]));
  if(kind===0){
    b.ask=["clear","hidden","both","only"][wave];
    if(wave<=1){
      put(who,a);
      if(!wave)put(who,c);
    }else{
      b.pair=true;
      put(who,a);put(1-who,c);
      if(wave===3 && level>=3)put(who,d);
    }
  }else if(kind===1){
    b.ask=wave===2?"middle":pick(["left","right"]);
    if(wave===3 || (wave===1 && level>=3))put(who,pick([positions.indexOf(0),positions.indexOf(2)]));
    b.pair=wave>=1;
  }else{
    b.pair=!practice;
    const n=practice?3:Math.min(6,3+wave+(level>=5?1:0));
    const end=practice?n-2:n-1-pick(wave===0?[0,1,1]:[0,1,1,2]);
    // Explicit landings. Each scout's belief is that scout's most recent
    // observation. At the end they disagree, even after a return trip.
    let site=a;
    for(let i=0;i<n;i++){
      if(i>0)site=pick(ids.filter(k=>k!==site && (i!==n-1 || k!==b.events[end]?.gate)));
      const awake=[];
      awake[who]=i===0||i===end||i<end&&rng()>.48;
      awake[1-who]=i===0||(i===n-1?end<n-1:i===n-2||!awake[who]||rng()>.5);
      b.events.push({gate:site,awake});
    }
  }
  b.answer=solve(b);
  return b;
}

export function parallaxTrial(context,rng=Math.random){
  const {index=0,level=1,practice=false,memory={}}=context;
  const wave=practice?0:Math.min(3,Math.floor(index/3));
  // A stored board makes resume identical, including the full landing log.
  const deck=memory.parallax??=[];
  const b=deck[index]??=buildWave(wave,index%3,level,practice,rng);
  const [prompt,hint,explanation]=describe(b);
  return {board:b,condition:conditions[b.kind],prompt,hint,choices:symbols.slice(),
    answer:b.answer,explanation,recap:prompt+" "+explanation,manualContinue:true};
}
