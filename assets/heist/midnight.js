import {powers,VAULT} from "./rules.js";

const abilities={
  phantom:["Phantom","Send a double to another prize. Your route stays hidden for 9 seconds.","M4 26Q3 13 12 7 18 2 24 7 33 13 32 26L26 22 24 30 18 25 12 30 10 22ZM9 14Q18 18 27 14L24 21 18 18 12 21Z"],
  counterfeit:["Counterfeit","Leave a copy of your next ordinary prize. It fools a rival for one lock.","M6 16 12 8H28L34 16 20 30ZM6 16H34M20 8 14 16 20 30 26 16ZM2 11 8 3H23M1 16 14 30"],
  monocle:["Monocle","See through replicas and Phantoms for the rest of the heist.","M25 15A10 10 0 1 1 5 15 10 10 0 1 1 25 15M22 22 31 31 34 28 25 19M9 15Q15 6 21 15 15 23 9 15ZM15 14V16"],
  blackout:["Blackout","Disappear from the rival’s map for 8 seconds, even under a Monocle.","M27 25A13 13 0 1 1 14 5 13 13 0 0 0 27 25ZM25 3 27 9 33 11 27 13 25 19 23 13 17 11 23 9Z"],
  inside:["Inside Information","Mark your rival’s three private objectives in coral.","M4 9 14 5 23 9 32 5V27L23 31 14 27 4 31ZM14 6V13M14 23V27M23 10V13M23 23V30M8 18Q18 6 28 18 18 30 8 18ZM21 18A3 3 0 1 1 15 18 3 3 0 1 1 21 18"],
  master:["Master Key","Open the current ordinary lock instantly. The Diamond needs all three solves.","M19 12A8 8 0 1 1 14 5 8 8 0 0 1 19 12ZM10 10 13 7 16 10 13 13ZM15 20 27 32 33 26 30 23 28 25 25 22 27 20 22 15"]
};
export const nameOf=id=>abilities[id][0];
export const toolIcon=id=>`<svg viewBox="0 0 36 36" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${abilities[id][2]}"/></svg>`;
export function kitPanel(kit){
  return `<div class="mh-kit"><small>Choose two &nbsp; / &nbsp; One use each</small>
    <div class="mh-kit-list">${powers.map(id=>`<button data-mh="pick-${id}" aria-pressed="${kit.includes(id)}">
      ${toolIcon(id)}<b>${nameOf(id)}</b><span>${abilities[id][1]}</span></button>`).join("")}</div>
    <p class="mh-kithint" role="status">Tap a selected ability to replace it.</p></div>`;
}
export function powerButtons(kit){
  return kit.map((id,j)=>`<button data-mh="power-${j}" class="mh-glass mh-power" title="${nameOf(id)} · ${abilities[id][1]} (${j?"W":"Q"})" aria-label="${nameOf(id)} · ${abilities[id][1]}">
    ${toolIcon(id)}<span>${id==="inside"?"Intel":nameOf(id)}</span></button>`).join("");
}
export function paintPowers(s,side,buttons,arming,t){
  const me=s.players[side],other=s.players[1-side];
  buttons.forEach((b,j)=>{
    const id=s.kit[j],spent=s.used.includes(id);
    const armed=id==="phantom"&&arming;
    const busy=id==="phantom"&&s.dark>s.t||id==="blackout"&&s.fake;
    let label=id==="inside"?"Intel":nameOf(id);
    const left=id==="blackout"?s.dark:id==="phantom"?s.fake?.until:0;
    if(armed)label="Cancel";
    if(spent){
      if(left>t)label+=" "+Math.ceil((left-t)/1000)+"s";
      else if(id==="counterfeit"&&s.armed)label="Copy armed";
      else if(id==="monocle"||id==="inside")label+=" on";
      else label="Used";
    }
    if(label!==b.last){b.last=label;b.lastElementChild.textContent=label;}
    const off=me.exit||spent||!!busy||other.exit&&["counterfeit","phantom","blackout"].includes(id)
      ||id==="master"&&(s.target===VAULT||s.target<0)
      ||id==="counterfeit"&&!s.cases.slice(0,9).some(c=>c.owner<0)
      ||id==="phantom"&&!s.cases.some((c,k)=>k!==s.target&&c.owner<0);
    if(b.disabled!==off)b.disabled=off;
    if(b.armed!==armed){b.setAttribute("aria-pressed",String(armed));b.armed=armed;}
  });
}
export const stone=`<svg class="mh-stone" viewBox="0 0 90 80" aria-hidden="true">
  <path fill="#07081b" stroke="#ecdaff" stroke-width="2" d="M5 28 21 7H69L85 28 45 74Z"/>
  <path fill="#8576e0" d="M5 28 21 7 29 27 45 74ZM29 27 45 7 59 27M60 27 70 7 85 27Z"/>
  <path fill="#d3b3ff" d="M21 7H45L29 27ZM85 27 59 27 45 74 66 31M5 27 21 7 14 25Z"/>
  <path fill="none" stroke="#fff3d4" d="M45 74 29 27 21 7H69L59 27 45 74M5 27H85M29 27 45 7 59 27"/>
</svg>`;
export function gate(){
  return `<button class="mh-gate" data-mh="go-9" disabled>
      <svg class="mh-timepiece" viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="20" cy="20" r="18"/><circle cx="20" cy="20" r="14" stroke-dasharray="1 6.33" stroke-width="3"/><path d="M20 8V20L13 14"/><circle cx="20" cy="20" r="2"/></svg>
      ${stone}<span></span></button>
    <div class="mh-vault" hidden>
      <canvas width="640" height="640" aria-hidden="true"></canvas>
      <div class="mh-vault-title"><small>The midnight vault</small><strong>Black Diamond</strong>
        <span>1,200 credits</span><div class="mh-seals"></div></div>
      <button data-mh="back" class="mh-glass">‹ &nbsp; Gallery</button>
    </div>`;
}

// Orthographic projection of two staggered crowns, girdle and pavilion.
// Face depth is re-sorted at each angle. Highlights move with the facets.
function cut(ctx,t){
  const spin=t*.00052,count=10;
  const band=(r,h,offset)=>Array.from({length:count},(_,n)=>{
    const a=spin+(n+offset)*2*Math.PI/count;
    const z=r*Math.sin(a),tilt=.24+.09*Math.sin(t*.00095);
    return [r*Math.cos(a),h*Math.cos(tilt)+z*Math.sin(tilt),z*Math.cos(tilt)-h*Math.sin(tilt)];
  });
  const table=band(80,-94,.5),crown=band(145,-51,0),rim=band(154,-34,0),tip=band(0,142,0)[0];
  const faces=[];
  function facet(points,angle,lift){
    const z=points.reduce((sum,p)=>sum+p[2],0)/points.length;
    faces.push({points,z,angle,lift});
  }
  for(let i=0;i<count;i++){
    const j=(i+1)%count,a=spin+i*2*Math.PI/count;
    facet([table[i],crown[i],crown[j]],a+.35,22);
    facet([table[i],table[j],crown[j]],a+.5,1);
    facet([crown[i],rim[i],rim[j],crown[j]],a,28);
    const p=rim[i].map((v,k)=>.34*(v+rim[j][k])+.32*tip[k]);
    facet([rim[i],rim[j],p],a-.1,2);
    facet([rim[i],p,tip],a+.22,4);
    facet([rim[j],p,tip],a+.45,12);
  }
  facet(table,spin,8);
  faces.sort((a,b)=>a.z-b.z);
  for(const f of faces){
    const shine=Math.max(0,Math.cos(f.angle*3+1.8))**12;
    const value=Math.min(94,f.lift+2+shine*63);
    const grad=ctx.createLinearGradient(0,-94,0,140);
    grad.addColorStop(0,`hsl(245 62% ${Math.min(99,value*1.4)}%)`);
    grad.addColorStop(.55,`hsl(254 61% ${value*.53}%)`);
    grad.addColorStop(1,`hsl(281 86% ${Math.min(94,value+18)}%)`);
    ctx.fillStyle=grad;ctx.strokeStyle=`rgba(217,205,255,${.29+.62*shine})`;ctx.lineWidth=1.3;
    ctx.beginPath();for(const p of f.points)ctx.lineTo(p[0],p[1]);ctx.closePath();ctx.fill();ctx.stroke();
  }
  const k=rim.reduce((a,b)=>a[0]<b[0]?a:b);
  ctx.translate(k[0],k[1]);ctx.fillStyle="#fff5d2";
  const r=12+11*Math.sin(t*.004);
  ctx.beginPath();ctx.moveTo(-r,0);ctx.lineTo(-2,-2);ctx.lineTo(0,-r);ctx.lineTo(2,-2);
  ctx.lineTo(r,0);ctx.lineTo(2,2);ctx.lineTo(0,r);ctx.lineTo(-2,2);ctx.fill();
}
export function vaultFrame(canvas,time,still){
  if(still&&canvas.drawn||!still&&time-canvas.last<25)return;
  canvas.drawn=true;canvas.last=time;
  const t=still?800:time,ctx=canvas.getContext("2d");
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,640,640);ctx.translate(320,320);
  const light=ctx.createRadialGradient(0,0,42,0,0,249);
  light.addColorStop(0,"#f5aaffd9");light.addColorStop(.46,"#9958ff98");light.addColorStop(1,"#42119900");
  ctx.fillStyle=light;ctx.fillRect(-260,-260,520,520);
  for(let i=0;i<3;i++){
    ctx.save();ctx.rotate(t*(i===1?-.00015:.0001));ctx.strokeStyle=["#dbb86888","#ffe1a6c9","#ab99ff99"][i];
    ctx.setLineDash(i===1?[2,12]:[105,12]);ctx.lineWidth=i===1?5:1.25;
    ctx.beginPath();ctx.arc(0,0,200+i*14,0,Math.PI*2);ctx.stroke();ctx.restore();
  }
  for(let j=0;j<58;j++){
    const d=(t/3600+j*.137)%1;
    ctx.fillStyle=`rgba(255,219,129,${Math.sin(d*Math.PI)})`;
    ctx.beginPath();ctx.arc(170*Math.sin(j*53+d),320-d*520,1+j%3,0,Math.PI*2);ctx.fill();
  }
  ctx.translate(0,7*Math.sin(t*.002));cut(ctx,t);
}
