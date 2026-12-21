// A specimen is a five-bit vector. A literal is one of two values for a trait.
export const traits=["shape","colour","size","motion","charge"];
export const labels=["Orb","Cube","Amber","Blue","Small","Large","Still","Drifting","Negative","Positive"];
export const objects=Array.from({length:32},(_,i)=>i);
export const levels=[
 ["First Contact","One trait decides. Change one property at a time and watch how Sora reacts."],
 ["Hidden Laws","Two traits matter. Sora wants both of them, or either one."],
 ["Evolution","One trait must match the previous specimen or change from it. Even a refusal counts."],
 ["Intelligence","Sora chose a law using a trait you rarely changed. It can test the shortcuts in your predictions."],
 ["The Architect","Create a secret rule. Sora will conduct experiments on you and try to discover it."]
];
const literal=(n,a)=>((n>>(a>>1))&1)===(a&1);
const pairName=(op,a,b)=>op==="xor"?"Exactly one of "+labels[a]+" and "+labels[b]:labels[a]+" "+op+" "+labels[b];
export const laws=labels.map((name,a)=>({name,a,test:n=>literal(n,a)}));
for(const op of ["and","or","xor"])for(let a=0;a<10;a++)for(let b=a+1;b<10;b++){
  if((a>>1)===(b>>1)||op==="xor"&&a%2)continue;
  const name=pairName(op,a,b);
  laws.push({a,b,op,name,test:n=>op==="and"?literal(n,a)&&literal(n,b):op==="or"?literal(n,a)||literal(n,b):literal(n,a)!==literal(n,b)});
}
export const teachCount=laws.length;
export function teachingLaw(op,first,second){
  if(op==="single")return first;
  let a=Math.min(first,second),b=Math.max(first,second);
  if(op==="xor"&&a%2){a^=1;b^=1}
  return laws.findIndex(l=>l.a===a&&l.b===b&&l.op===op);
}
// The first chosen literal preserves order and disambiguates equivalent XOR pairs.
export function ruleName(law,first){
  const {name,op,a,b}=laws[law];
  if(!op||first===undefined)return name;
  const [left,right]=(first>>1)===(b>>1)?[b,a]:[a,b];
  if(first===left)return pairName(op,left,right);
  if(op==="xor"&&first===(left^1))return pairName(op,first,right^1);
  return name;
}
for(const [i,name] of traits.entries())for(const change of [0,1]){
  laws.push({name:(change?"Change ":"Keep ")+name,test:(n,p)=>(((n^p)>>i)&1)===change});
}
export function domain(level){
  return laws.map((_,i)=>i).filter(i=>level===1?i<10:level===2?i>=10&&i<90:level===3?i>=teachCount:level===4?i>=10&&i<teachCount:i<teachCount);
}
export const previous=r=>r.log.at(-1)?.[0]??(r.seed&31);
export function candidates(r){
  return domain(r.level).filter(i=>r.log.every(([n,result],j)=>+laws[i].test(n,j?r.log[j-1][0]:r.seed&31)===result));
}
const variation=r=>traits.map((_,i)=>r.log.reduce((s,[n,,call],j)=>s+Number(call===2&&!!j&&!!((n^r.log[j-1][0])&(1<<i))),0));
export function begin(save,level,seed,id,custom=0,first){
  if(level>5||level<1||level>save.cleared+1)return null;
  let pool=domain(level);
  if(level===4){
    const weakest=save.changes.indexOf(Math.min(...save.changes));
    pool=pool.filter(i=>[laws[i].a>>1,laws[i].b>>1].includes(weakest));
  }
  const run={level,id,seed,law:level===5?custom:pool[(seed>>>5)%pool.length],log:[]};
  if(level===5&&first!==undefined)run.first=first;
  return run;
}
export function streak(r){
  let n=0;
  for(const [,truth,call] of r.log)if(call!==2)n=truth===call?n+1:0;
  return n;
}
// Choose experiments by splitting the remaining theories. Sora's teacher
// routine receives only observed examples, never the player's rule.
export function probe({level,seed,log},predict=false){
  const history={level,seed,log},p=previous(history),pool=candidates(history);
  let shortcut=null;
  if(level===4&&predict){
    const guesses=log.filter(e=>e[2]!==2);
    const fit=laws.slice(0,10).map(l=>guesses.filter(([n,,call])=>+l.test(n)===call).length);
    if(guesses.length)shortcut=fit.indexOf(Math.max(...fit));
  }
  const calls=log.filter(e=>e[2]!==2);
  const score=n=>{
    const yes=pool.filter(i=>laws[i].test(n,p)).length;
    const split=Math.min(yes,pool.length-yes);
    const contrast=shortcut==null?0:+(laws[shortcut].test(n)!==(yes*2>=pool.length));
    const repeat=log.filter(e=>e[0]===n).length;
    const dist=(n^p).toString(2).split("1").length-1;
    // Include both outcomes when a solved law is put to the test.
    const varied=predict&&pool.length===1&&calls.length>=2&&calls.at(-1)[1]===calls.at(-2)[1]&&yes!==calls.at(-1)[1];
    return split*100+contrast*14+Number(varied)*45-repeat*(predict?25:2)-(predict?0:dist)+((n*17+seed+log.length*3)%32)/64;
  };
  return objects.slice().sort((a,b)=>score(b)-score(a))[0];
}
export function answer(r,n,call){
  const truth=+laws[r.law].test(n,previous(r));
  const ok=truth===call;
  if(r.level===5&&!ok)return {ok,retry:true,r};
  const next={...r,log:[...r.log,[n,truth,call]]};
  const won=r.level===5?candidates(next).length===1:streak(next)>=3;
  return {r:next,truth,ok,won};
}
export function cleared(save,r){
  const counts=variation(r);
  return {...save,run:null,cleared:Math.max(save.cleared,r.level),
    changes:save.changes.map((v,i)=>Math.min(1e6,v+counts[i]))};
}
