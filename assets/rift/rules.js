// The same match runs on one device or on the server. Times are milliseconds.
export const WINDOW = 8000, PHOTO = 100, GOAL = 5;
export const spirits = ["Frost", "Ember"];
export const reactions = ["Hello!", "Good luck!", "Nice one!", "So close!", "Wow!", "Good game!"];
export const symbols = ["Moon", "Sun", "Crystal", "Bolt"];
const empty = () => [0, 0];
export function match() {
  return {phase:"lobby", round:0, match:0, turn:0, score:empty(), wins:empty(),
    progress:empty(), ready:[false,false], best:empty(), hits:empty(), errors:empty(),
    seen:empty(), until:0, winner:-1, idle:0, tiles:[], reverse:false, skip:-1};
}
export function challenge(round, rand=Math.random) {
  const reverse = round===3 || round===4 || (round>=7 && round%2===1);
  const length = round<=2 ? 3 : round<=6 ? 4 : 5;
  const skip = round>=5 ? 1+Math.floor(rand()*(length-1)) : -1;
  const tiles=[];
  for(let i=0;i<length+Number(skip>=0);i++){
    const choices=[0,1,2,3].filter(x=>x!==tiles.at(-1) && !(i===skip+1 && x===tiles.at(-2)));
    tiles.push(choices[Math.floor(rand()*choices.length)]);
  }
  return {reverse,skip,tiles};
}
export function route(s){
  const order=s.tiles.map((_,i)=>i).filter(i=>i!==s.skip);
  return s.reverse?order.reverse():order;
}
export function rule(s){
  return (s.reverse?"Right to left":"Left to right")+(s.skip>=0?" · Skip the X":"");
}
export function ready(s,side,now){
  if(!["lobby","over"].includes(s.phase)||s.ready[side])return false;
  s.ready[side]=true;
  if(s.ready.every(Boolean)){
    Object.assign(s,match(),{wins:s.wins,match:s.match+1,turn:s.turn,round:1});
    prepare(s,now,3000);
  }
  return true;
}
function prepare(s,now,delay){
  const {reverse,skip}=challenge(s.round,()=>0);
  Object.assign(s,{phase:"count",until:now+delay,turn:s.turn+1,tiles:[],reverse,skip,
    progress:empty(),seen:empty(),finish:empty(),winner:-1,opened:0,decision:""});
}
export function pause(s){
  if(s.phase!=="live" && s.phase!=="count")return;
  s.phase="away";s.until=0;s.tiles=[];
}
export function resume(s,now){
  if(s.phase==="away")prepare(s,now,3000);
}
// Inputs in a packet are the growing prefix for one player in one round.
// Ignore retries and out-of-order packets, even across rematches.
export function press(s,side,key){
  const order=route(s);
  if(s.progress[side]>=order.length)return false;
  const ok=key===s.tiles[order[s.progress[side]]];
  s.progress[side]=ok?s.progress[side]+1:Math.max(0,s.progress[side]-1);
  s.seen[side]++;
  if(ok)s.hits[side]++;else s.errors[side]++;
  return ok;
}
export function play(s,side,turn,keys,now){
  if(s.phase!=="live"||s.turn!==turn||now>=s.until||now<s.opened||s.finish[side]||
     typeof keys!=="string"||keys.length<=s.seen[side]||!/^[0-3]{1,96}$/.test(keys))return false;
  const length=route(s).length;
  for(const key of keys.slice(s.seen[side])){
    press(s,side,+key);
    if(s.progress[side]===length){
      s.finish[side]=Math.max(1,now-s.opened);
      s.until=Math.min(s.until,now+PHOTO);
      break;
    }
  }
  return true;
}
function resolve(s,now){
  const [a,b]=s.progress;
  s.winner=a===b?-1:a>b?0:1;
  s.decision=s.winner<0?(s.finish[0]?"Photo tie":"Level"):s.finish[s.winner]?"Complete":"Time";
  for(const [i,t] of s.finish.entries())if(t)s.best[i]=Math.min(s.best[i]||Infinity,t);
  s.idle=s.seen.some(Boolean)?0:s.idle+1;
  if(s.winner>=0)s.score[s.winner]++;
  s.phase="result";
  s.until=now+1650;
}
export function advance(s,now,rand=Math.random){
  if(!s.until||now<s.until)return false;
  if(s.phase==="count"){
    Object.assign(s,challenge(s.round,rand),{phase:"live",opened:now,until:now+WINDOW});
  }else if(s.phase==="live"){
    resolve(s,now);
  }else if(s.phase==="result"){
    if(s.score.includes(GOAL)){
      s.phase="over";s.until=0;s.wins[s.winner]++;s.ready=[false,false];
    }else if(s.idle>=2){
      s.phase="lobby";s.until=0;s.ready=[false,false];
    }else{
      if(s.winner!==-1)s.round++;
      prepare(s,now,1450);
    }
  }else return false;
  return true;
}
