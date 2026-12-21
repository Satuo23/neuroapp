import {games,history,esc} from "../modules/data.js";
import {icon} from "../modules/icons.js";
import {canPlay,gameMark} from "../modules/membership.js";
import {sequence} from "./records.js";

const hues=["#68f2ff","#6aabff","#71ffd9","#fa9fff","#ccb6ff","#ff9988","#ffd382"];
const icons=["bolt","waves","cube","layers","focus","network","book"];
const tau=Math.PI*2,{sin,cos}=Math;
const path=m=>m.id===25?"#/alien":"#/omega/"+m.id;
function portrait(canvas,memories,reduced,signal){
  const c=canvas.getContext("2d"),rand=sequence(710),selected=memories.map(m=>m.save.cleared/5);
  const dust=Array.from({length:520},()=>[rand()*1200-600,rand()*1200-600,rand()*1.7+.3,rand()*tau]);
  const deco=Array.from({length:92},()=>[rand()*158-79,rand()*158-79,rand()*10+3]);
  const grid=Array.from({length:7},(_,i)=>i*tau/7-1.35);
  let raf,focus=-1,pointer=0,unsealed=false,start=0,last=0;
  function radial(x,y,r,col,alpha=1){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+"00");
    c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);c.globalAlpha=1;
  }
  function line(points,col,w=1){
    c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.strokeStyle=col;c.lineWidth=w;c.stroke();
  }
  function face(a,b,d,t,n){
    const u=(b[0]-a[0])/180,v=(b[1]-a[1])/180,p=(d[0]-a[0])/180,q=(d[1]-a[1])/180;
    if(u*q-v*p<0.002)return;
    c.save();c.transform(u,v,p,q,a[0],a[1]);c.translate(90,90);
    const metal=c.createLinearGradient(-90,-90,82,114),col=n===4?"#fbcb83":"#79edff";
    for(const [stop,hue] of [[0,"#385778"],[.3,"#102439"],[.56,"#050c18"],[.85,"#17273f"],[1,"#5b7092"]])metal.addColorStop(stop,hue);
    c.fillStyle=metal;c.fillRect(-90,-90,180,180);
    for(const [pad,shade,w] of [[1,"#9cdfff",1],[5,"#020719",5],[11,"#6384ae",1],[18,"#07101c",3],[24,"#78bfff60",1]]){
      c.lineWidth=w;c.strokeStyle=shade;c.strokeRect(-90+pad,-90+pad,180-2*pad,180-2*pad);
    }
    for(const [x,y,r] of deco){
      if(Math.abs(x)<53&&Math.abs(y)<53)continue;
      c.fillStyle="#c3e0ff25";c.fillRect(x,y,r,1.2);
    }
    for(let i=0;i<4;i++){
      c.rotate(Math.PI/2);
      line([[-88,-50],[-88,-88],[-50,-88]],col,3);
      line([[-84,-84],[-57,-57],[-35,-57]],"#8faabc",1.5);
      c.fillStyle="#020b17";c.fillRect(-76,-28,10,56);
      for(let j=0;j<7;j++){
        c.fillStyle=selected[j]===1?hues[j]:"#48607a";c.fillRect(-74,j*7-23,5,4);
      }
    }
    radial(0,0,62,col,.29);
    c.shadowColor=col;c.shadowBlur=14;c.strokeStyle=col;c.lineWidth=2;
    for(const r of [43,48,53]){
      c.beginPath();c.arc(0,0,r,t*.35,t*.35+tau-(r===43?0:.58));c.stroke();
    }
    c.fillStyle="#ddfdff";c.font='bold 58px Geist, sans-serif';c.textAlign="center";c.fillText("Ω",0,20);c.restore();
  }
  function draw(now){
    if(signal.aborted)return;
    raf=requestAnimationFrame(draw);
    if(document.hidden||now-last<(reduced?210:34))return;
    last=now;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const d=Math.min(1.7,devicePixelRatio||1),s=Math.min(w/690,h/605)*d;
    if(canvas.width!==Math.round(w*d)||canvas.height!==Math.round(h*d)){
      canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    }
    c.setTransform(s,0,0,s,canvas.width*.52,canvas.height*.495);c.clearRect(-w*d/s,-h*d/s,2*w*d/s,2*h*d/s);
    const t=reduced?0:now*.001,k=unsealed?(reduced?1:Math.min(1,(now-start)/1900)):0;
    const col=focus<0?"#83eaff":hues[focus];
    radial(-85,24,389,"#174a83",.55);radial(142,-47,302,"#532a92",.36);
    for(const [x,y,r,z] of dust){
      c.fillStyle="rgba(202,232,255,"+(.5+.38*sin(t+z))+")";c.fillRect(x,y,r,r);
      if(r>1.94)radial(x,y,8,col,.42);
    }
    c.save();c.rotate(-.25);c.scale(1,.73);
    for(const r of [232,251,266,295,303,355,390]){
      c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=r===295?col+"85":"#91ceff2e";c.lineWidth=1.1;c.stroke();
    }
    for(let j=0;j<144;j++){
      const a=j*tau/144;
      line([[cos(a)*282,sin(a)*282],[cos(a)*292,sin(a)*292]],j%6===0?col:col+"42",j%6===0?2.4:1);
    }
    c.restore();
    for(const [i,a] of grid.entries()){
      const r=272+sin(i*8+t*.6)*8,x=cos(a)*r*1.07,y=sin(a)*r*.89;
      const hue=hues[i];
      line([[0,0],[x*.83,y*.83],[x,y]],hue+"55",.9);
      radial(x,y,focus===i?73:40,hue,focus===i?.9:.54);
      c.lineWidth=2;c.strokeStyle=hue;c.beginPath();c.arc(x,y,18,0,tau);c.stroke();
      c.fillStyle="#041228";c.fill();
      c.lineWidth=4;c.beginPath();c.arc(x,y,24,-1.57,-1.57+tau*selected[i]);c.stroke();
      c.fillStyle="#e4fbff";c.font="bold 14px monospace";c.textAlign="center";c.fillText(selected[i]===1?"✓":"0"+(i+1),x,y+5);
    }
    radial(0,0,230,col,.35);
    const a=.63+.18*sin(t*.33)+pointer,b=-.45+.13*cos(.54*t);
    const project=([x,y,z])=>{
      const u=x*cos(a)+z*sin(a),depth=z*cos(a)-x*sin(a);
      return [u*90,(y*cos(b)-depth*sin(b))*90+sin(t)*6];
    };
    const corners=Array.from({length:8},(_,i)=>project([i&1?1:-1,i&2?1:-1,i&4?1:-1]));
    if(k<.76){
      c.save();c.scale(1-k,1-k);
      for(const [j,indices] of [[4,[0,1,4]],[0,[4,5,6]],[1,[0,4,2]],[2,[1,0,3]],[3,[5,1,7]],[5,[6,7,2]]])
        face(...indices.map(i=>corners[i]),t,j);
      c.restore();
    }
    if(k>0){
      radial(0,0,350, "#bcf6ff",Math.max(0,1-Math.abs(k-.65)*3));
      // A point cloud portrait animated by the seven recovered records.
      c.save();c.scale(k,k);
      for(let i=0;i<65;i++){
        const v=i/64,y=v*337-168;
        const radius=118*Math.sqrt(Math.max(0,1-(2*v-1)**2))*(1-.38*Math.max(0,v-.58)*2);
        for(let j=0;j<66;j++){
          const t0=j/65*Math.PI-Math.PI/2;
          const x=sin(t0)*radius,z=cos(t0)*radius;
          const eye=Math.exp(-(((Math.abs(x)-47)/24)**2+(y/9)**2));
          const mouth=Math.exp(-((x/39)**2+((y-85)/5)**2));
          const nose=26*Math.exp(-((x/11)**2+((y-37)/34)**2));
          const u=x+(.18*sin(t*.4)+pointer)*(z+nose-50);
          const bright=sin(i*.19+t+cos(t0*4))*.15+.49+eye*.5+mouth*.36;
          c.fillStyle=eye>.43?"#fff":"rgba(111,232,255,"+bright+")";
          const size=1.85+eye*2+mouth+k*.24;
          c.fillRect(u,y+(z+nose-50)*.18,size,size);
        }
      }
      c.restore();
    }
  }
  const host=canvas.parentElement;
  host.addEventListener("pointermove",e=>{
    if(!reduced)pointer=(e.clientX-host.getBoundingClientRect().left)/host.clientWidth*.8-.4;
  },{signal});
  signal.addEventListener("abort",()=>cancelAnimationFrame(raf),{once:true});
  raf=requestAnimationFrame(draw);
  return {focus:i=>focus=i,reset:()=>{unsealed=false;focus=-1},reveal:()=>{unsealed=true;start=performance.now()}};
}
export function hub(el,memories,signal,reduced){
  document.title="The Omega Paradox · Cereora";
  el.dataset.page="hub";
  const panel=el.querySelector(".om-panel"),hud=el.querySelector(".om-hud");
  const scene=portrait(el.querySelector("canvas"),memories,reduced,signal);
  const done=memories.filter(m=>m.save.cleared===5).length;
  hud.textContent="Flight recorder  /  "+done+" of 7 memories";
  const rows=memories.map((m,i)=>{
    const n=m.save.cleared,playable=canPlay(m.id);
    return `<a class="om-tape" data-tape="${i}" href="${path(m)}" style="--tape:${hues[i]}">
      <span class="om-emblem">${icon(icons[i],19)}</span>
      <span class="om-name"><b>${m.title}</b><small>${games[m.id-1].name} ${playable?gameMark(m.id):""}</small></span>
      <span class="om-tally">${playable?n===5?"Restored":m.save.run?"Resume "+m.save.run.level:n+" / 5":gameMark(m.id)}</span>
      ${icon(n===5?"check":"chev",15)}</a>`;
  }).join("");
  const list=()=>{
    panel.innerHTML=`<div class="om-line">Black box &nbsp; / &nbsp; ${done} of 7 restored</div>
      <h1>The Omega <em>Paradox</em></h1>
      <p>${done===7?"The voice on the recording is ready to speak.":"The ship recorded seven memories before it vanished. Clear five levels in each to reveal the pilot."}</p>
      ${done===7?'<button class="om-primary" data-decode>Reconstruct the pilot</button>':""}
      <a class="om-secondary" href="#/other">Stage 2 · The Other You ${icon("arrow",16)}</a>
      <div class="om-tapes">${rows}</div>`;
    panel.scrollTop=0;
  };
  list();
  panel.addEventListener("pointerover",e=>scene.focus(+(e.target.closest("[data-tape]")?.dataset.tape??-1)),{signal});
  panel.addEventListener("pointerleave",()=>scene.focus(-1),{signal});
  panel.addEventListener("click",e=>{
    if(e.target.closest("[data-list]")){scene.reset();hud.textContent="Flight recorder  /  7 of 7 memories";list();return}
    if(done!==7||!e.target.closest("[data-decode]"))return;
    scene.reveal();
    const past=history(),scores=memories.filter(m=>m.id!==25).flatMap(m=>{
      const runs=past.filter(s=>s.completed&&s.mode===m.title&&s.game===m.id);
      const trials=runs.flatMap(r=>r.trials).filter(t=>typeof t.correct==="boolean");
      return trials.length?[{m,n:trials.length,correct:trials.filter(t=>t.correct).length}]:[];
    });
    scores.sort((a,b)=>a.correct/a.n-b.correct/b.n);
    const target=scores[0],m=target?.m||memories[0];
    hud.textContent="Pilot  /  Echo online";
    panel.innerHTML=`<div class="om-line">Pilot identified &nbsp; / &nbsp; You</div><h1>Meet your <em>echo</em></h1>
      <p>“You’ve been following my signal. I’m the pilot you were on the last flight.”</p>
      ${target?`<p class="om-note">Your lowest recorded accuracy across the six scored missions was in ${esc(m.title)}. You got ${target.correct} of ${target.n} rounds right.</p>`:""}
      <p>Replay any of the six scored missions. Compare each round with your best score on that level. New records update the echo.</p>
      <a href="${path(m)}" class="om-primary">Challenge your echo ${icon("arrow",18)}</a>
      <a class="om-secondary" href="#/other">Meet The Other You</a>
      <button class="om-secondary" data-list>All memories</button>`;
    panel.scrollTop=0;
  },{signal});
}
