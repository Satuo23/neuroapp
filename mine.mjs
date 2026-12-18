import {randomBytes,randomInt} from "node:crypto";
import {player,character,start,advance,move,view} from "./assets/mine/rules.js";

// Group rooms use the arcade's long-poll protocol. Seat numbers stay stable
// once play begins. A missing player never stalls the other five.
const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const roomCode=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join("");
const fail=(status,message)=>{throw Object.assign(Error(message),{status});};
export function createMine({clock=Date.now,capacity=80,storage}={}){
  const rooms=storage?.rooms??new Map(),visits=storage?.visits??new Map();
  const present=p=>!!p.secret&&!p.away;
  function snapshot(r,i){
    return {now:clock(),code:r.code,version:r.version,side:i,public:r.quick,
      host:r.seats.findIndex(present),
      state:r.game?view(r.game,i):{phase:"lobby",players:r.seats.map(p=>p.look)}};
  }
  function publish(r){
    r.version++;
    r.seats.forEach((p,i)=>p.send?.(snapshot(r,i)));
  }
  function close(r){
    rooms.delete(r.code);
    for(const p of r.seats)p.send?.({closed:true});
  }
  function begin(r,size,now){
    r.game=start(r.seats.map(p=>({...p.look,bot:!present(p)})),size,now,(r.game?.match||0)+1);
    r.active=now;
  }
  function update(r,now){
    if(now-r.active>480000)return close(r);
    let changed=false;
    for(let i=r.seats.length-1;i>=0;i--){
      const p=r.seats[i];
      const elapsed=now-p.last;
      if(!p.secret)continue;
      if((!r.game&&elapsed>25000)||(r.game&&elapsed>35000)){
        p.send?.({closed:true});p.secret=null;
        if(!r.game)r.seats.splice(i,1);
        changed=true;
      }
      if(r.game&&elapsed>12000&&!p.away){
        p.away=true;r.game.players[i].bot=true;changed=true;
      }
    }
    if(!r.seats.some(p=>p.secret))return close(r);
    if(r.game){
      if(advance(r.game,now))changed=true;
      if(r.game.phase==="end"){
        const waiting=r.seats.filter(present);
        if(waiting.length&&r.seats.every((p,i)=>!present(p)||r.game.votes.includes(i))){
          begin(r,r.game.players.length,now);changed=true;
        }
      }
    }
    if(changed)publish(r);
    r.seats.forEach((p,i)=>{if(p.send&&now>=p.due)p.send(snapshot(r,i));});
  }
  function tick(){
    const now=clock();
    for(const r of rooms.values())update(r,now);
    for(const [address,b] of visits)if(now>=b.until)visits.delete(address);
  }
  function enter(d,address,now){
    let count=visits.get(address);
    if(!count||count.until<=now)visits.set(address,count={n:0,until:now+60000});
    if(++count.n>90)fail(429,"Please wait a minute before opening another room.");
    let r;
    if(d.action==="join"){
      r=rooms.get(d.code);
      if(!r||r.quick)fail(404,"Check the code or ask for a new invitation.");
      if(r.game)fail(409,"This crew has already started.");
      if(r.seats.length>=6)fail(409,"All six seats are taken.");
    }else if(d.action==="quick"){
      r=[...rooms.values()].find(x=>x.quick&&!x.game&&x.seats.length===1&&now-x.seats[0].last<8000);
    }
    if(!r){
      if(rooms.size>=capacity)fail(503,"All rooftops are full. Try again shortly.");
      let code;
      do{code=roomCode();}while(rooms.has(code)||storage?.taken(code));
      r={code,quick:d.action==="quick",active:now,version:0,seats:[],game:null};
      rooms.set(code,r);
    }
    const hero=character(d.hero,r.seats.map(p=>p.look));
    const p={look:player(hero,hero===d.hero&&d.gold),secret:randomBytes(24).toString("hex"),last:now,bucket:32};
    const i=r.seats.push(p)-1;
    r.active=now;
    if(r.quick&&i===1)begin(r,2,now);
    publish(r);
    return {...snapshot(r,i),secret:p.secret};
  }
  function handle(d,address,res){
    const now=clock();
    if(["join","create","quick"].includes(d.action))return enter(d,address,now);
    const r=rooms.get(d.code);
    if(r)update(r,now);
    if(!rooms.has(d.code)){
      if(d.action==="watch")return {closed:true};
      fail(410,"That crew has left the rooftop.");
    }
    const i=r.seats.findIndex(p=>p.secret&&p.secret===d.secret);
    if(i<0)fail(403,"Your seat has expired.");
    const p=r.seats[i];
    p.bucket=Math.min(32,p.bucket+(now-p.last)*.035);
    if(p.bucket<1)fail(429,"Slow down for a second.");
    p.bucket--;p.last=now;
    if(d.action==="leave"){
      p.secret=null;p.send?.({closed:true});
      if(r.game)r.game.players[i].bot=true;
      else r.seats.splice(i,1);
      if(!r.seats.some(a=>a.secret))close(r);else publish(r);
      return {closed:true};
    }
    if(p.away){p.away=false;r.game.players[i].bot=false;publish(r);}
    if(d.action==="watch"&&d.version===r.version){
      if(storage)return storage.watch(p);
      p.send?.({superseded:true});
      return new Promise(resolve=>{
        const send=value=>{
          if(p.send===send)p.send=null;
          res.removeListener("close",onClose);resolve(value);
        };
        const onClose=()=>send(null);
        p.send=send;p.due=now+4000;res.once("close",onClose);
      });
    }
    if(!r.game){
      if(d.action==="start"&&!r.quick&&i===0&&r.seats.length>=2){
        begin(r,Number.isInteger(d.size)&&d.size>=2&&d.size<=6?d.size:2,now);
        publish(r);
      }
    }else if(d.match===r.game.match){
      if(d.action==="move"&&move(r.game,i,d,now)){
        // Secret taps are acknowledged privately, without a timing tell.
        if(d.op!=="pick")publish(r);
      }
      if(d.action==="again"&&r.game.phase==="end"&&!r.game.votes.includes(i)){
        r.game.votes.push(i);publish(r);update(r,now);
      }
    }
    return snapshot(r,i);
  }
  return storage?{handle,tick,snapshot}:{handle,tick};
}
