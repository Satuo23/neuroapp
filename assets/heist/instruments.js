import {beam,crossings,paintings,paintingNames} from "./locks.js";

const labels={
  crystal:["Crystal Resonance","Turn each ring until all stars point up","Tap a ring or use 1–3, outside in"],
  clock:["The Clockmaker","Set all three hands to twelve","Adjacent hands turn in reverse"],
  threads:["Golden Threads","Untangle every crossing","Drag a jewel to swap, or tap a pair"],
  mirror:["Mirror Chamber","Guide the beam to the crystal","Tap a mirror to flip it"],
  palace:["Memory Palace","Remember the paintings","Pick the one that changes"]
};
export const instrumentName=k=>labels[k]?.[0];
const range=n=>Array.from({length:n},(_,j)=>j);
const point=(angle,r)=>[150+Math.sin(angle)*r,150-Math.cos(angle)*r].map(v=>+v.toFixed(2));
const polar=(n,total,r)=>point(n*Math.PI*2/total,r);
const starPath="M0-15 4-5 14-4 6 3 9 13 0 7 -9 13 -6 3 -14-4 -4-5Z";
const svg=(draw,spec="0 0 300 300")=>`<svg viewBox="${spec}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">${draw}</svg>`;
const gradients=`<defs>
  <linearGradient id="mh-brass" x2=".8" y2="1">
   <stop stop-color="#fff0ae"/><stop offset=".24" stop-color="#ad6528"/><stop offset=".46" stop-color="#f8cd7b"/>
   <stop offset=".63" stop-color="#fff1c9"/><stop offset=".79" stop-color="#9b4d1f"/><stop offset="1" stop-color="#ffda94"/>
  </linearGradient>
  <radialGradient id="mh-enamel"><stop stop-color="#317775"/><stop offset=".6" stop-color="#0a343e"/><stop offset="1" stop-color="#010c14"/></radialGradient>
  <radialGradient id="mh-glass"><stop stop-color="#fffbef"/><stop offset=".38" stop-color="#fed38c"/><stop offset=".68" stop-color="#bc7638"/><stop offset="1" stop-color="#683915"/></radialGradient>
</defs>`;
const graduations=(n,r,depth)=>range(n).map(k=>`<path stroke="currentColor" opacity="${k%3?.38:.95}" stroke-width="${k%3?1:2}" d="M${polar(k,n,r)} L${polar(k,n,r-(k%3?depth/2:depth))}"/>`).join("");
const key=(k,html,label,cls="")=>`<button type="button" class="mh-piece ${cls}" data-mh="key-${k}" aria-label="${k+1} · ${label}">${html}</button>`;

function crystal(){
  return svg(gradients+`<circle cx="150" cy="150" r="142" stroke="url(#mh-brass)" stroke-width="3" fill="url(#mh-enamel)"/>
    <path d="M140 2H160L150 17Z" fill="#fff1b0"/>
    ${[118,79,40].map((r,n)=>`<g class="mh-rotor" data-band="${n}">
      <circle cx="150" cy="150" r="${r}" fill="none" stroke="${["#16394c","#171f40","#352450"][n]}" stroke-width="37"/>
      <circle cx="150" cy="150" r="${r+19}" stroke="url(#mh-brass)" stroke-width="1.5"/>
      ${graduations(48,r+16,5)}
      <path d="M${range(8).map(k=>polar(k,8,r)).join(" L")}Z" stroke="#93cdf9" opacity=".38"/>
      ${range(8).map(k=>`<circle cx="${polar(k,8,r)[0]}" cy="${polar(k,8,r)[1]}" r="${k%2?3:4}" fill="#a9dbff" stroke="#40689f" stroke-width="2"/>`).join("")}
      <g transform="translate(150,${150-r})"><circle r="17" fill="#0a0e1a" stroke="url(#mh-brass)"/>
      <path class="mh-star" d="${starPath}" fill="#fed37c" stroke="#fff5d3"/></g></g>`).join("")}
    <circle cx="150" cy="150" r="16" fill="url(#mh-glass)"/><path d="M150 139 159 150 150 161 141 150Z" fill="#122f43"/>`)+
    [118,79,40].map((r,n)=>key(n,`<b>${n+1}</b>`,["Outer ring","Middle ring","Inner ring"][n],"mh-band")).join("");
}
function gear(){
  return svg(gradients.replaceAll("mh-","mh-cog-")+`<g class="mh-teeth" fill="url(#mh-cog-brass)">
    ${range(16).map(k=>`<path transform="rotate(${22.5*k} 150 150)" d="M132 28 138 6H162L168 28Z"/>`).join("")}
    <circle cx="150" cy="150" r="128" stroke="#542811" stroke-width="4"/></g>
    <circle cx="150" cy="150" r="113" fill="url(#mh-cog-enamel)" stroke="#734426" stroke-width="6"/>
    <circle cx="150" cy="150" r="70" stroke="url(#mh-cog-brass)" stroke-width="3"/>
    ${graduations(36,104,19)}
    <g class="mh-rotor"><path d="M150 197L134 154 150 43 166 154Z" fill="url(#mh-cog-brass)" stroke="#ffe9aa" stroke-width="2"/>
    <path class="mh-hand" d="M150 76L156 142H144Z" fill="#a53313"/></g>
    <circle cx="150" cy="150" r="18" fill="url(#mh-cog-glass)"/>`);
}
function clock(){
  const face=gear();
  // Shared gradients are declared once across the three faces.
  return [0,1,2].map(n=>key(n,`<i></i>${n?face.replace(/<defs>[\s\S]*?<\/defs>/,""):face}<b>${n+1}</b>`,"Clock "+(n+1),"mh-cog")).join("");
}
function mirror(grid){
  return svg(`<path class="mh-path" stroke="#17e2d1" stroke-width=".11"/><path class="mh-path" stroke="#e4fffd" stroke-width=".033"/>
    <circle cx="-.18" cy=".5" r=".095" fill="#a1fff3" stroke="#ffe2a0" stroke-width=".03"/>
    <path d="M3.18 2.3 3.32 2.45 3.18 2.7 3.04 2.45Z" fill="#ce81ff" stroke="#f7e1ff" stroke-width=".035"/>`,"-.35 -.35 3.7 3.7")+
    '<div class="mh-mirror-grid">'+grid.map((v,k)=>v?key(k,`<i></i><b>${k+1}</b>`,"Mirror "+(k+1),"mh-mirror"):`<span class="mh-empty"></span>`).join("")+"</div>";
}
function threads(grid){
  const p=grid.map((_,j)=>polar(j,grid.length,115));
  return svg(gradients+`<circle cx="150" cy="150" r="132" stroke="url(#mh-brass)" opacity=".5"/>
    <circle cx="150" cy="150" r="105" stroke="#91d2cf" stroke-dasharray="2 9" opacity=".5"/>
    ${graduations(72,144,9)}<g class="mh-links"></g>`)+p.map(([x,y],n)=>
      `<button type="button" class="mh-piece mh-bead" style="left:${x/3}%;top:${y/3}%" data-mh="key-${n}" aria-label="Jewel ${n+1}"><b>${n+1}</b></button>`).join("");
}
export function instrument(lock){
  const {kind,grid}=lock,[,task,help]=labels[kind];
  let board;
  if(kind==="threads")board=threads(grid);
  if(kind==="crystal")board=crystal();
  if(kind==="clock")board=clock();
  if(kind==="mirror")board=mirror(grid);
  if(kind==="palace")board=grid.map((_,n)=>key(n,`<img alt="" draggable="false"><b>${n+1}</b>`,"Painting "+(n+1),"mh-print")).join("");
  return `<p class="mh-task" aria-live="polite">${task}</p>
    <div class="mh-instrument mh-i-${kind}" data-count="${grid.length}">${board}</div>
    <div class="mh-replay"><span>${help}</span></div>`;
}
function spin(el,v,mod){
  if(el.angle===undefined)el.angle=v;
  else el.angle+=((v-el.angle)%mod+1.5*mod)%mod-mod/2;
  el.style.transform=`rotate(${el.angle*360/mod}deg)`;
}
export function paintInstrument(root,lock){
  const {kind,grid}=lock;
  const board=root.querySelector(".mh-instrument");
  const buttons=[...board.querySelectorAll("button")];
  board.dataset.state=grid.join(",");
  if(kind==="palace"){
    const asking=lock.stage==="pick";
    root.querySelector(".mh-task").textContent=asking?"Which painting changed?":lock.stage==="veil"?"The lights fade…":"Remember the paintings";
    board.dataset.phase=lock.stage;
    buttons.forEach((b,k)=>{
      const n=grid[k];b.disabled=!asking;
      if(n<0)return;
      const img=b.firstElementChild;
      img.src="./assets/"+paintings[n]+".webp";
      b.setAttribute("aria-label",(k+1)+" · "+paintingNames[n]);
    });
  }
  if(kind==="crystal"||kind==="clock"){
    const mod=kind==="clock"?4:8;
    board.querySelectorAll(".mh-rotor").forEach((el,k)=>{
      spin(el,grid[k],mod);
      if(kind==="clock")buttons[k].querySelector(".mh-teeth").style.transform="rotate("+el.angle*90+"deg)";
      el.classList.toggle("mh-aligned",!grid[k]);
      buttons[k].classList.toggle("mh-aligned",!grid[k]);
      if(kind==="crystal")buttons[k].classList.toggle("mh-clear-star",grid[k]===2);
      buttons[k].setAttribute("aria-label",`${k+1} · ${kind==="clock"?"Hand":"Star"} at ${grid[k]*360/mod} degrees clockwise from top`);
    });
  }
  if(kind==="mirror"){
    const {path}=beam(grid);
    board.querySelectorAll(".mh-path").forEach(line=>line.setAttribute("d","M"+path.map(([x,y])=>[Math.max(-.18,Math.min(3.18,x)),y]).join("L")));
    buttons.forEach(b=>{
      const k=+b.dataset.mh.at(-1);
      const el=b.firstElementChild;
      if(el.slant!==grid[k]){
        el.slant=grid[k];el.deg=el.deg===undefined?grid[k]===1?45:-45:el.deg+90;
        el.style.transform="rotate("+el.deg+"deg)";
      }
      b.classList.toggle("mh-lit",path.some(([x,y])=>x===k%3+.5&&y===Math.floor(k/3)+.5));
      b.setAttribute("aria-label",(k+1)+(grid[k]===1?" · backslash mirror":" · slash mirror"));
    });
  }
  if(kind==="threads"){
    const {edges,red}=crossings(grid);
    const p=grid.map((_,j)=>polar(j,grid.length,115));
    board.querySelector(".mh-links").innerHTML=edges.map(([a,b],i)=>`<path data-a="${a}" data-b="${b}" d="M${p[a]}L${p[b]}" stroke="${red.has(i)?"#ff8a7e":"#ffdb89"}" stroke-width="3.3" stroke-dasharray="${red.has(i)?"8 4":"none"}"/>`).join("");
    buttons.forEach((b,n)=>{
      b.style.setProperty("--hue",grid[n]*46+"deg");
      b.setAttribute("aria-pressed",String(lock.index===n));
    });
    root.querySelector(".mh-replay span").textContent="Swap jewels to clear dashed threads";
  }
}

// Pointer capture keeps a drag continuous outside the original socket.
// Only the two endpoint indices cross the network, never pointer samples.
export function attachThreads(board,tap){
  let drag;
  board.onpointerdown=e=>{
    const b=e.target.closest(".mh-bead");
    if(!b||drag||!e.isPrimary||e.button!==0)return;
    const index=+b.dataset.mh.at(-1),size=+board.dataset.count;
    const edges=[...board.querySelectorAll(".mh-links path")].filter(l=>+l.dataset.a===index||+l.dataset.b===index)
      .map(l=>({l,end:polar(+l.dataset.a===index?+l.dataset.b:+l.dataset.a,size,115),path:l.getAttribute("d")}));
    drag={b,x:e.clientX,y:e.clientY,id:e.pointerId,edges,start:polar(index,size,115),scale:300/board.clientWidth};
    b.setPointerCapture(e.pointerId);
  };
  board.onpointermove=e=>{
    if(drag?.id!==e.pointerId)return;
    const {x,y,b}=drag;
    if(!drag.moved&&Math.hypot(x-e.clientX,y-e.clientY)<7)return;
    drag.moved=true;b.style.zIndex=4;
    const p=[drag.start[0]+(e.clientX-x)*drag.scale,drag.start[1]+(e.clientY-y)*drag.scale];
    for(const {l,end} of drag.edges)l.setAttribute("d",`M${p}L${end}`);
    b.style.transform=`translate(${e.clientX-x}px,${e.clientY-y}px) scale(1.12)`;
  };
  const finish=e=>{
    if(drag?.id!==e.pointerId)return;
    const {b,moved,edges}=drag;drag=null;
    for(const {l,path} of edges)l.setAttribute("d",path);
    b.style.zIndex="";b.style.transform="";
    if(!moved)return;
    board.blockClick=true;
    setTimeout(()=>board.blockClick=false,0);
    if(e.type!=="pointerup")return;
    const other=document.elementFromPoint(e.clientX,e.clientY)?.closest(".mh-bead");
    if(!other||other===b||!board.contains(other))return;
    const selected=board.querySelector('[aria-pressed="true"]');
    if(selected&&selected!==b)tap(selected);
    if(selected!==b)tap(b);
    tap(other);
  };
  board.onpointerup=board.onpointercancel=finish;
  board.addEventListener("click",e=>{if(board.blockClick)e.stopPropagation();},true);
}
