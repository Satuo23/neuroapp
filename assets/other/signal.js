// The search is an adventure in its own right. Never write the player's
// training history, the double's traces or the star map's mission flags here.
import {adventure,validAdventure} from "../modules/frontier-state.js";
import {read,write} from "../modules/data.js";

const destinations=["Helios","Meridian","Lyra","Atlas","Prism","Haven"];
export const cityName=s=>destinations[s.city];
export const clues=[
  "Many lights blink at once. I hid where you keep your eyes on just one.",
  "I crossed the finish line before my shadow. Where do you train to move faster?",
  "I left the message between two words. Find the city that gives them meaning.",
  "The screen went dark. I still knew the order. Where do you hold a pattern in mind?",
  "The rules changed halfway through. Find the region where you learn to switch with them.",
  "I stopped chasing the lights and watched them drift. Where would you sit and simply observe?"
];
export const routeFor=s=>["other/signal","universe/search","universe/signal","universe/signal",
  "universe/signal","other/signal","other/signal","other/signal"][s.step];
export const missionLabel=s=>["Find your double","Search Aurelia","Trace the signal","Trace the signal",
  "Trace the signal","Face your double","Choose a home","Visit your double"][s.step];
export const collected=s=>destinations.filter((_,i)=>s.marks&(1<<i)).length;

// A route is frozen at departure. New games or switching timelines mid-search
// must never move the destination or invalidate a previously decoded clue.
export function depart(s,origin,seed){
  if(s.step!==0&&s.step!==7)return s;
  const options=destinations.map((_,i)=>(i+origin)%6);
  const city=options.find(i=>!(s.marks&(1<<i)))??(s.city+1+seed%5)%6;
  return {...s,city,seed,step:1,home:0};
}
function shuffled(seed){
  const a=[0,1,2,3,4,5];
  for(let i=a.length-1;i>0;i--){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    const j=Math.floor((seed/4294967296)*(i+1));
    [a[i],a[j]]=[a[j],a[i]];
  }
  return a;
}
export const stops=s=>shuffled(s.seed).slice(0,3);
export const symbols=s=>shuffled(s.seed^0x64738a71);
export function scan(s,i){
  if(s.step===1&&s.city===i)return {...s,step:2};
  if(s.step>=2&&s.step<=4&&stops(s)[s.step-2]===i)return {...s,step:s.step+1};
  return s;
}
export function house(s,home){
  if(s.step!==6||![1,2].includes(home))return s;
  return {...s,step:7,home,marks:s.marks|(1<<s.city)};
}

// Guess before seeing the next gate. Prioritise the player's transitions
// after this gate, then overall frequency, then the expedition's tie-break.
export function predict(s,moves){
  const count=[0,0,0],next=[0,0,0];
  for(const [i,g] of moves.entries()){
    count[g]++;
    if(i&&moves[i-1]===moves.at(-1))next[g]++;
  }
  const first=(s.seed+s.city+moves.length)%3;
  const order=[first,(first+1)%3,(first+2)%3];
  return order.sort((a,b)=>next[b]-next[a]||count[b]-count[a])[0];
}
export function verdict(s,moves){
  if(s.step!==5||moves.length!==5||!moves.every(i=>[0,1,2].includes(i)))return s;
  const wins=moves.filter((g,i)=>predict(s,moves.slice(0,i))!==g).length;
  return {...s,best:Math.max(s.best,wins),step:wins>=3?6:5};
}

// Preserve the current adventure through hash navigation even in a guest tab
// with blocked storage. Signed-in writes use the normal account queue.
let temporary;
const guest=()=>!globalThis.NeuroforgeAccounts.user;
export function checkpoint(){
  if(guest()&&temporary)return temporary;
  return adventure(read,"signal");
}
export function commit(next){
  const saved={...next,at:Date.now()};
  if(!validAdventure("signal",saved))throw Error("Invalid search checkpoint");
  const ok=write("signal",saved);
  if(guest())temporary=ok?null:saved;
  return ok;
}
