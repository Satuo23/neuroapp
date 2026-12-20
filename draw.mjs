import {randomBytes, randomInt} from 'node:crypto';
import {worldId} from './assets/draw/circuit.js';
import {player, start, sprint, advance, takeOver, move, view} from './assets/draw/rules.js';

// A private invite identifies the room. Each browser keeps its own seat
// secret, which is never included in a game snapshot or a shared link.
const symbols='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode=()=>Array.from({length:6},()=>symbols[randomInt(symbols.length)]).join('');
const reject=(status,message)=>{throw Object.assign(Error(message),{status})};
const present=p=>!!p.secret&&!p.away;
const minFrame=100;

// A poll in another worker must also flush the final input in a burst,
// even when nobody makes a further move.
export function nextDrawFrame(r,now){
  const g=r.game;
  if(!g||g.phase==='end')return Infinity;
  const tick=Number.isFinite(g.wake)?g.wake:now+minFrame;
  return Math.min(g.deadline,tick,r.dirty?r.sent+minFrame:Infinity);
}

export function createDraw({clock=Date.now,capacity=80,storage}={}){
  const rooms=storage?.rooms??new Map(),visits=storage?.visits??new Map();
  function snapshot(r,i){
    return {now:clock(),code:r.code,version:r.version,side:i,public:r.quick,world:worldId(r.world),sprint:!!r.sprint,
      host:r.seats.findIndex(present),
      state:r.game?view(r.game,i):{phase:'lobby',players:r.seats.map((_,index)=>player(index))}};
  }
  function publish(r,now){
    r.dirty=false;
    r.sent=now;
    r.version++;
    r.seats.forEach((p,i)=>p.send?.(snapshot(r,i)));
  }
  function close(r){
    rooms.delete(r.code);
    for(const p of r.seats)p.send?.({closed:true});
  }
  function begin(r,size,now){
    // Seats can shift when a guest leaves the lobby. Freeze the order once
    // the countdown starts so a reconnect always restores the same racer.
    const pilots=r.seats.map((p,i)=>({...player(i),bot:!present(p)}));
    const match=(r.game?.match||0)+1;
    r.game=r.sprint?sprint(size,now,match,pilots,r.world):start(pilots,Math.max(size,pilots.length),now,match,r.world);
    r.active=now;
  }
  function update(r,now){
    if(now-r.active>480000)return close(r);
    let changed=false;
    for(let i=r.seats.length-1;i>=0;i--){
      const p=r.seats[i];
      if(!p.secret)continue;
      const elapsed=now-p.last;
      if(elapsed>(r.game?35000:25000)){
        p.send?.({closed:true});
        p.secret=null;
        if(r.game)takeOver(r.game,i,now);
        else r.seats.splice(i,1);
        changed=true;
      }else if(r.game&&elapsed>12000&&!p.away){
        p.away=true;takeOver(r.game,i,now);changed=true;
      }
    }
    if(!r.seats.some(p=>p.secret))return close(r);
    if(r.game){
      const g=r.game;
      if(g.phase!=='end' && (now>=g.deadline || !Number.isFinite(g.wake) || now>=g.wake)){
        if(advance(g,now))changed=true;
      }
      if(g.phase==='end'&&r.seats.some(present)&&r.seats.every((p,i)=>!present(p)||g.votes.includes(i))){
        begin(r,g.players.length,now);changed=true;
      }
    }
    if(changed || (r.dirty && now>=r.sent+minFrame))publish(r,now);
    r.seats.forEach((p,i)=>{if(p.send&&now>=p.due)p.send(snapshot(r,i))});
  }
  function tick(){
    const now=clock();
    for(const r of rooms.values())update(r,now);
    for(const [address,b] of visits)if(now>=b.until)visits.delete(address);
  }
  function enter(d,address,now){
    let count=visits.get(address);
    if(!count||count.until<=now)visits.set(address,count={n:0,until:now+60000});
    if(++count.n>90)reject(429,'Please wait a minute before opening another room.');
    let r;
    if(d.action==='join'){
      r=rooms.get(d.code);
      if(r&&!storage)update(r,now);
      if(!r||!rooms.has(d.code)||r.quick)reject(404,'Check the code or ask for a new invitation.');
      if(r.game)reject(409,'This race has already started.');
      if(r.seats.length>=6)reject(409,'All six seats are taken.');
    }else if(d.action==='quick'){
      r=[...rooms.values()].find(x=>x.quick&&!!x.sprint===(d.sprint===true)&&!x.game&&x.seats.length===1&&now-x.seats[0].last<8000);
    }
    if(!r){
      if(rooms.size>=capacity)reject(503,'All circuits are busy. Try again shortly.');
      let code;
      do{code=newCode()}while(rooms.has(code)||storage?.taken(code));
      r={code,world:worldId(d.world),quick:d.action==='quick',sprint:d.sprint===true,active:now,version:0,seats:[],game:null};
      rooms.set(code,r);
    }
    const p={secret:randomBytes(24).toString('hex'),last:now,bucket:32};
    const i=r.seats.push(p)-1;
    r.active=now;
    if(r.quick&&i===1)begin(r,2,now);
    publish(r,now);
    return {...snapshot(r,i),secret:p.secret};
  }
  function handle(d,address,res){
    const now=clock();
    if(['join','create','quick'].includes(d.action))return enter(d,address,now);
    const r=rooms.get(d.code);
    if(r&&!storage)update(r,now);
    if(!rooms.has(d.code)){
      if(d.action==='watch')return {closed:true};
      reject(410,'That race has ended.');
    }
    const i=r.seats.findIndex(p=>p.secret&&p.secret===d.secret);
    if(i<0)reject(403,'Your seat has expired.');
    const p=r.seats[i];
    p.bucket=Math.min(32,p.bucket+Math.max(0,now-p.last)*.035);
    if(p.bucket<1)reject(429,'Slow down for a second.');
    p.bucket--;p.last=now;
    if(d.action==='leave'){
      p.secret=null;
      p.send?.({closed:true});
      if(r.game)takeOver(r.game,i,now);
      else r.seats.splice(i,1);
      if(!r.seats.some(a=>a.secret))close(r);else publish(r,now);
      return {closed:true};
    }
    if(p.away){
      p.away=false;r.game.players[i].bot=false;publish(r,now);
    }
    if(d.action==='watch'&&d.version===r.version){
      if(storage)return storage.watch(p);
      p.send?.({superseded:true});
      return new Promise(resolve=>{
        const send=value=>{
          if(p.send===send)p.send=null;
          res?.removeListener('close',onClose);
          resolve(value);
        };
        const onClose=()=>send(null);
        if(res?.destroyed)return onClose();
        p.send=send;p.due=now+4000;res?.once('close',onClose);
      });
    }
    if(!r.game){
      if(d.action==='start'&&!r.quick&&i===0&&r.seats.length>=2){
        const size=Number.isInteger(d.size)&&d.size>=2&&d.size<=6?d.size:r.seats.length;
        if(typeof d.sprint==="boolean")r.sprint=d.sprint;
        begin(r,size,now);publish(r,now);
      }
    }else if(d.match===r.game.match){
      if(d.action==='move'){
        const phase=r.game.phase;
        const accepted=move(r.game,i,d,now);
        // A command may finish the race during the last simulation step,
        // even if that leaves no time for its steering input.
        if(phase!==r.game.phase)publish(r,now);
        else if(accepted){
          // Acknowledge each input immediately but batch public updates.
          if(now>=r.sent+minFrame)publish(r,now);
          else r.dirty=true;
        }
      }
      if(d.action==='again'&&r.game.phase==='end'&&!r.game.votes.includes(i)){
        r.game.votes.push(i);
        update(r,now);
        if(r.game.phase==='end')publish(r,now);
      }
    }
    return snapshot(r,i);
  }
  return storage?{handle,tick,snapshot}:{handle,tick};
}
