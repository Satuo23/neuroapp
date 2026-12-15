import bank from "./bank.js";
import {clues} from "./clues.js";

export const DURATION=60000, HUB=12;
export const ships=["Zephyr","Solstice"];
export const levels=["Cadet","Captain","Admiral"];
const words=new Set(bank), contracts=Object.keys(clues);
const cells=Array.from({length:25},(_,i)=>i);
export const near=cells.map(i=>cells.filter(j=>j!==i&&Math.abs(i%5-j%5)<=1&&Math.abs(Math.floor(i/5)-Math.floor(j/5))<=1));

function shuffle(list,random){
  for(let i=list.length-1;i>0;i--){
    const j=Math.floor(random()*(i+1));
    [list[i],list[j]]=[list[j],list[i]];
  }
  return list;
}
// Weave five disjoint strips, swapping neighbouring lanes between columns.
// Each strip is a legal path even when mirrored or transposed.
export function board(random=Math.random,previous=[]){
  const targets=shuffle(contracts.filter(w=>!previous.includes(w)),random).slice(0,5);
  const lanes=[0,1,2,3,4], letters=[], flip=random()<.5;
  const runs=targets.map(w=>random()<.5?w:[...w].reverse().join(""));
  for(let x=0;x<5;x++){
    for(const [i,y] of lanes.entries())letters[flip?x*5+y:y*5+x]=runs[i][x];
    for(let i=0;i<4;i++)if(random()<.42){
      // Swap positions, not path IDs. Earlier swaps can separate adjacent IDs.
      const a=lanes.indexOf(i),b=lanes.indexOf(i+1);
      lanes[a]=i+1;lanes[b]=i;
      i++;
    }
  }
  return {letters:letters.join(""),targets};
}

export function match(){
  return {phase:"lobby",match:0,turn:0,ready:[false,false],wins:[0,0],until:0,
    letters:"",targets:[],owner:cells.map(()=>-1),bank:[0,0],moves:[],last:[0,0],winner:-1};
}
export function ready(s,side,now){
  if(!["over","lobby"].includes(s.phase)||s.ready[side])return false;
  s.ready[side]=true;
  if(s.ready.every(Boolean)){
    const old=s.targets;
    Object.assign(s,match(),{phase:"count",match:s.match+1,turn:s.turn+1,
      wins:s.wins,until:now+3000,previous:old});
  }
  return true;
}
export function pause(s,now=Date.now()){
  if(!["count","live"].includes(s.phase))return;
  if(s.phase==="live")s.remaining=Math.max(1,s.until-now);
  s.phase="away";s.until=0;
}
export function resume(s,now){
  if(s.phase!=="away")return;
  s.phase="count";s.until=now+3000;s.turn++;
}
export function advance(s,now,random=Math.random){
  if(!s.until||now<s.until)return false;
  if(s.phase==="count"){
    if(!s.letters)Object.assign(s,board(random,s.previous));
    s.until=now+(s.remaining||DURATION);
    s.phase="live";s.opened=now;
    delete s.previous;delete s.remaining;
  }else if(s.phase==="live"){
    s.phase="over";s.until=0;
    const [a,b]=scores(s);
    s.winner=a.total===b.total?-1:Number(b.total>a.total);
    if(s.winner>=0)s.wins[s.winner]++;
  }else return false;
  return true;
}

export function scores(s){
  return [0,1].map(side=>{
    const owned=cells.filter(i=>s.owner[i]===side);
    const linked=new Set(owned.filter(i=>i%5===4*side));
    for(const i of linked)for(const j of near[i])if(s.owner[j]===side)linked.add(j);
    const bonus=linked.has(HUB)?5:0;
    return {linked,bonus,land:owned.length,total:owned.length+bonus+s.bank[side]};
  });
}
export const spell=(letters,path)=>path.map(i=>letters[i]).join("");
export const used=(s,word)=>s.moves.some(m=>m.word===word);
export const bounty=s=>s.targets.find(w=>!used(s,w));
export function examine(s,path){
  if(!Array.isArray(path)||path.length<3||path.length>9)return {error:"Use 3–9 letters"};
  const seen=new Set();
  for(const [n,i] of path.entries()){
    if(!Number.isInteger(i)||i<0||i>=25||seen.has(i)||n&&!near[path[n-1]].includes(i))
      return {error:"Link different touching tiles"};
    seen.add(i);
  }
  const word=spell(s.letters,path);
  if(!words.has(word))return {error:"Word outside this dictionary"};
  if(used(s,word))return {error:"Already found"};
  const prize=word===bounty(s);
  return {word,prize,points:word.length-2+(prize?5:0)};
}
export function play(s,side,turn,path,now){
  if(s.phase!=="live"||turn!==s.turn||now<s.opened||now>=s.until||
     (s.last[side]&&now-s.last[side]<230)||s.moves.length>=400)return false;
  const item=examine(s,path);
  if(item.error)return false;
  const stolen=path.filter(i=>s.owner[i]===1-side).length;
  s.moves.push({...item,side,stolen,path:[...path]});
  s.bank[side]+=item.points;
  s.last[side]=now;
  for(const i of path)s.owner[i]=side;
  return true;
}

// Prefix pruning keeps the full dictionary search off the input path.
// Build this index only when a bot or the end-of-match recap needs it.
let prefixes;
export function solutions(letters){
  if(!prefixes){
    prefixes=new Set();
    for(const w of words)for(let k=1;k<w.length;k++)prefixes.add(w.slice(0,k));
  }
  const paths=new Map(), path=[];
  function visit(i,word,mask){
    if(mask&(1<<i))return;
    word+=letters[i];
    path.push(i);
    if(words.has(word)&&!paths.has(word))paths.set(word,path.slice());
    if(prefixes.has(word))for(const j of near[i])visit(j,word,mask|(1<<i));
    path.pop();
  }
  for(const i of cells)visit(i,"",0);
  return paths;
}
export function findPath(letters,text){
  if(!text||text.length>9)return [];
  function walk(path,options){
    for(const i of options){
      if(path.includes(i)||letters[i]!==text[path.length])continue;
      const next=path.concat(i);
      if(next.length===text.length)return next;
      const route=walk(next,near[i]);
      if(route)return route;
    }
  }
  return walk([],cells)||[];
}
export function rivalMove(s,paths,level,random=Math.random){
  const options=[...paths].filter(([w])=>!used(s,w)&&w.length<=[4,5,7][level]&&
    (level===2||!s.targets.includes(w)));
  const sample=shuffle(options,random).slice(0,[1,4,16][level]);
  let best=-Infinity,chosen;
  for(const [word,path] of sample){
    const owner=s.owner.slice();
    for(const i of path)owner[i]=1;
    const [a,b]=scores({...s,owner});
    const value=b.total-a.total+word.length+(word===bounty(s)?5:0);
    if(value>best){best=value;chosen=path;}
  }
  return chosen;
}
