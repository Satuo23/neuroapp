import {randomBytes,randomInt} from "node:crypto";
import * as rift from "./assets/rift/rules.js";

const alphabet="ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeCode=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join("");
const seat=now=>({secret:randomBytes(24).toString("hex"),last:now,emote:-Infinity,bucket:30,at:now});
const fail=(status,message)=>{throw Object.assign(new Error(message),{status});};

// One ephemeral room per pair on a single Node instance. A long poll delivers
// changes immediately, with a four-second heartbeat for reconnect detection.
export function createArena({clock=Date.now,capacity=300,rules=rift,storage}={}){
  const {match,ready,play,advance,pause,resume}=rules;
  const {reactions}=rift;
  const rooms=storage?.rooms??new Map(), attempts=storage?.visits??new Map();
  const expired="That room has closed. Start another duel.";
  function admit(address,now){
    const b=attempts.get(address);
    if(b&&now<b.reset){
      if(++b.count>90)fail(429,"Too many room requests. Try again in a minute.");
    }else attempts.set(address,{count:1,reset:now+60000});
  }
  function snapshot(r,i){
    return {now:clock(),code:r.code,public:r.public,side:i,version:r.version,
      count:r.seats.length,away:r.away,state:rules.view?rules.view(r.state,i):r.state,signals:r.signals};
  }
  function notify(r){
    r.version++;
    r.seats.forEach((p,i)=>p.send?.(snapshot(r,i)));
  }
  function close(r){
    rooms.delete(r.code);
    for(const p of r.seats)p.send?.({closed:true});
  }
  function update(r,now){
    if(now-r.active>8*60000||r.seats.some(p=>now-p.last>35000)){close(r);return;}
    const away=r.seats.findIndex(p=>now-p.last>12000);
    let changed=away!==r.away;
    r.away=away;
    if(away<0){
      if(changed)resume(r.state,now);
      if(advance(r.state,now))changed=true;
    }else pause(r.state,now);
    if(changed)notify(r);
    r.seats.forEach((p,i)=>{if(p.send&&now>=p.due)p.send(snapshot(r,i));});
  }
  function tick(){
    const now=clock();
    for(const room of rooms.values())update(room,now);
    for(const [address,attempt] of attempts)if(attempt.reset<=now)attempts.delete(address);
  }
  function enter(d,address,now){
    admit(address,now);
    let r;
    if(d.action==="join"){
      r=rooms.get(d.code);
      if(!r||r.public)fail(404,"Room not found. Check the six characters or ask for a new invite.");
      if(r.seats.length>=2)fail(409,"This duel already has two players.");
    }else if(d.action==="quick"){
      r=[...rooms.values()].find(room=>room.public&&room.seats.length===1&&now-room.seats[0].last<8000);
    }
    if(!r){
      if(rooms.size>=capacity)fail(503,"All arenas are busy. Please try again soon.");
      let code;
      do{code=makeCode();}while(rooms.has(code)||storage?.taken(code));
      r={code,public:d.action==="quick",version:0,state:rules.createRoom?.(d)??match(),active:now,seats:[],signals:[null,null],away:-1};
      rooms.set(code,r);
    }
    const player=seat(now),i=r.seats.push(player)-1;
    r.active=now;notify(r);
    return {...snapshot(r,i),secret:player.secret};
  }
  function handle(d,address,res){
    const now=clock();
    if(["create","quick","join"].includes(d.action))return enter(d,address,now);
    const r=rooms.get(d.code);
    // A peer can leave in the gap between long polls. End that watch
    // exactly like a pending one, while stale resume attempts still expire.
    if(!r&&d.action==="watch"&&rules.view)return {closed:true};
    if(!r)fail(410,expired);
    const i=r.seats.findIndex(p=>p.secret===d.secret);
    if(i<0)fail(403,"Your seat has expired. Ask for another invite.");
    const p=r.seats[i];
    if(now-p.last>35000||now-r.active>8*60000){close(r);fail(410,expired);}
    p.bucket=Math.min(30,p.bucket+(now-p.at)*.04);
    p.at=now;
    if(p.bucket<1)fail(429,"Slow down for a moment.");
    p.bucket--;
    p.last=now;
    update(r,now);
    if(!rooms.has(d.code))fail(410,expired);
    if(d.action==="leave"){close(r);return {closed:true};}
    if(d.action==="watch"&&d.version===r.version){
      if(storage)return storage.watch(p);
      // A second tab may inherit sessionStorage. Hand control to the new
      // connection instead of letting two watchers displace each other.
      p.send?.({closed:true,superseded:true});
      return new Promise(resolve=>{
        const send=value=>{
          if(p.send===send)p.send=null;
          res.removeListener("close",onClose);resolve(value);
        };
        const onClose=()=>send(null);
        p.send=send;p.due=now+4000;
        res.once("close",onClose);
      });
    }
    let changed=false;
    if(d.action==="react"&&Number.isInteger(d.index)&&reactions[d.index]&&now-p.emote>=1200){
      p.emote=now;r.signals[i]={index:d.index,at:now};changed=true;
    }
    if(r.away<0){
      if(d.action==="exhibit"&&!r.public&&rules.exhibit)changed=rules.exhibit(r.state,i,d);
      if(d.action==="ready"&&d.match===r.state.match&&r.seats.length===2)changed=ready(r.state,i,now,d);
      if(rules===rift&&d.action==="keys"&&typeof d.keys==="string"&&d.keys.length<=1+Math.floor((now-r.state.opened)/35))
        changed=play(r.state,i,d.turn,d.keys,now);
      if(rules.command&&d.action==="move"&&d.match===r.state.match&&rules.command(r.state,i,d)){
        // Motion is visible on the regular simulation tick. An out-of-band
        // update per click would give the opponent a timing tell.
        r.active=now;
        changed=r.state.phase==="end";
      }
      if(rules!==rift&&!rules.command&&d.action==="word"&&Array.isArray(d.path))
        changed=play(r.state,i,d.turn,d.path,now);
    }
    if(changed){r.active=now;notify(r);}
    return snapshot(r,i);
  }
  // The database adapter completes one synchronous turn under a write lock.
  // In-memory callers keep the original promise-based interface.
  return storage?{handle,tick,snapshot}:{handle:async (...args)=>handle(...args),tick};
}
