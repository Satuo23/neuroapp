import {audit} from "./deals.js";

// Compute from public reveals only. Tied players share an award. A contested
// treasure counts once per pair per round regardless of how many jumped.
export function highlights(history){
  const seats=history[0].picks.map((_,i)=>i);
  const stats=seats.map(()=>({grab:0,lock:0,lie:0,crash:0,lucky:0,bluff:0}));
  const pairs=new Map();
  let best=-1,scene;
  for(const [index,h] of history.entries()){
    const liars=[],solo=[],crowds=h.counts.map((_,n)=>seats.filter(i=>h.picks[i]===n));
    for(const i of seats){
      const n=h.picks[i],bank=h.earnings[i],a=stats[i];
      if(n<0)continue;
      if(audit(h,i)?.result==="broken"){a.lie++;liars.push(i);}
      if(bank){
        a.grab++;
        if(h.counts[n]>1)a.lock++;else solo.push(i);
        a.lucky=Math.max(a.lucky,bank);
        if(h.signals[i]>=0&&h.signals[i]!==n)a.bluff++;
      }else if(!crowds[n].some(j=>h.earnings[j])){
        a.crash++;
        for(const j of crowds[n]){
          if(j<=i)continue;
          const key=i+"-"+j;
          if(!pairs.has(key))pairs.set(key,{ids:[i,j],count:0,missed:0});
          const pair=pairs.get(key);
          pair.count++;pair.missed+=h.values[n];
        }
      }
    }
    const largest=crowds.reduce((a,b)=>a.length>=b.length?a:b);
    const ambush=liars.some(i=>h.picks[i]===h.picks[audit(h,i).peer]);
    const biggest=Math.max(...h.earnings);
    const locksmith=largest.length>1?largest.find(i=>h.earnings[i]>0):undefined;
    const quality=(locksmith==null?0:4)+(ambush?9:liars.length?6:0)+Math.max(0,largest.length-1)*3+
      (solo.length===1?1:0)+biggest/10000;
    if(quality>best){
      best=quality;
      scene={index,locksmith,liars,crowd:largest.length>1?largest:[],solo,biggest};
    }
  }
  const awards=[];
  function give(kind,title){
    const value=Math.max(...stats.map(a=>a[kind]));
    if(value)awards.push({kind,title,value,ids:seats.filter(i=>stats[i][kind]===value)});
  }
  give("lock","The Locksmith");give("grab","The Mastermind");give("lie","The Snake");give("crash","The Disaster");
  const rivals=[...pairs.values()].sort((a,b)=>b.count-a.count||b.missed-a.missed);
  if(rivals.length)awards.push({kind:"rivals",title:"Worst Enemies",...rivals[0]});
  give("lucky","Lucky Thief");give("bluff","The Manipulator");
  return {scene,awards};
}
