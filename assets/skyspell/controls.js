import {near,findPath,spell,examine} from "./rules.js";
import {crown} from "./art.js";

export function panel(side){
  return `<section class="ss-hand ss-s${side}" data-hand="${side}">
    <div class="ss-mini"></div>
    <div class="ss-tray"><div class="ss-tiles" aria-label="Word board">
      ${near.map((_,i)=>`<button type="button" data-cell="${i}">${i===12?crown:""}<b></b></button>`).join("")}
      <svg class="ss-thread" viewBox="0 0 100 100" aria-hidden="true"><polyline/></svg>
    </div><div class="ss-count"></div></div>
    <div class="ss-input">
      <button type="button" data-op="clear" aria-label="Clear letters">×</button>
      <div role="status" class="ss-word"></div>
      <button type="button" data-op="cast">Cast</button>
    </div></section>`;
}
export function controls(root,signal,current,submit,pluck){
  const paths=[[],[]], pointers=new Map(), feedback=[null,null];
  const hand=i=>root.querySelector('[data-hand="'+i+'"]');
  const live=()=>current().phase==="live";
  function draw(i){
    const path=paths[i],box=hand(i);
    if(!box)return;
    const state=current(),word=spell(state.letters,path);
    const keys=box.querySelectorAll("[data-cell]");
    for(const [k,key] of keys.entries())key.classList.toggle("ss-on",path.includes(k));
    const points=path.map(k=>[10+20*(k%5),10+20*Math.floor(k/5)].join(",")).join(" ");
    box.querySelector("polyline").setAttribute("points",points);
    const readout=box.querySelector(".ss-word"),flash=feedback[i];
    const valid=path.length>=3&&!examine(state,path).error;
    readout.className="ss-word"+(flash?" ss-feedback"+(flash.bad?" ss-bad":""):word?" ss-spelling":"");
    readout.textContent=flash?.text||word||"Trace a word";
    box.querySelector('[data-op="cast"]').classList.toggle("ss-valid",valid);
  }
  function tell(i,text,bad=false){
    const item=feedback[i]={text,bad};
    draw(i);
    setTimeout(()=>{if(!signal.aborted&&feedback[i]===item){feedback[i]=null;draw(i);}},1350);
  }
  function clear(i){
    feedback[i]=null;paths[i]=[];draw(i);
  }
  function cast(i){
    if(!live())return;
    const path=paths[i];clear(i);
    const result=examine(current(),path);
    if(result.error){tell(i,result.error,true);pluck(i,-1);return;}
    submit(i,path,result);
  }
  function add(i,cell,first){
    const path=paths[i];
    if(path.at(-1)===cell){
      if(first&&path.length>=3)cast(i);
      else if(first)clear(i);
      return;
    }
    feedback[i]=null;
    if(path.includes(cell))path.length=path.indexOf(cell)+1;
    else if(path.length&&!near[path.at(-1)].includes(cell)){
      if(!first)return;
      paths[i]=[cell];
    }else if(path.length<9)path.push(cell);
    pluck(i,paths[i].length);draw(i);
  }
  root.addEventListener("pointerdown",e=>{
    const cell=e.target.closest("[data-cell]");
    if(!cell||!live()||e.button!==0)return;
    e.preventDefault();
    const i=+cell.closest("[data-hand]").dataset.hand;
    if([...pointers.values()].some(p=>p.i===i))return;
    const k=+cell.dataset.cell;
    pointers.set(e.pointerId,{i,start:k,moved:false});
    cell.setPointerCapture(e.pointerId);
    add(i,k,true);
  },{signal});
  root.addEventListener("pointermove",e=>{
    const touch=pointers.get(e.pointerId);
    if(!live()||!touch)return;
    const {i}=touch;
    const el=document.elementFromPoint(e.clientX,e.clientY)?.closest("[data-cell]");
    if(!el||!hand(i)?.contains(el))return;
    const k=+el.dataset.cell;
    if(k===paths[i].at(-1))return;
    const b=el.getBoundingClientRect();
    if(Math.hypot(e.clientX-b.x-b.width/2,e.clientY-b.y-b.height/2)>b.width*.48)return;
    const last=paths[i].at(-1);
    // A fast straight swipe may skip pointer samples over the middle tile.
    // Fill in only unambiguous straight lines, never guess a corner.
    if(last!==undefined&&!near[last].includes(k)&&!paths[i].includes(k)){
      const dx=k%5-last%5,dy=Math.floor(k/5)-Math.floor(last/5);
      if(dx&&dy&&Math.abs(dx)!==Math.abs(dy))return;
      const count=Math.max(Math.abs(dx),Math.abs(dy));
      const step=Math.sign(dx)+5*Math.sign(dy);
      if(paths[i].length+count>9)return;
      for(let n=1;n<count;n++)if(paths[i].includes(last+n*step))return;
      for(let n=1;n<count;n++)paths[i].push(last+n*step);
    }
    if(last!==undefined)touch.moved=true;
    add(i,k,false);
  },{signal});
  root.addEventListener("pointerup",e=>{
    const touch=pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if(touch?.moved&&paths[touch.i].length>=3)cast(touch.i);
  },{signal});
  root.addEventListener("pointercancel",e=>{
    const touch=pointers.get(e.pointerId);
    pointers.delete(e.pointerId);
    if(touch)clear(touch.i);
  },{signal});
  root.addEventListener("click",e=>{
    const el=e.target.closest("[data-hand]");
    if(!live()||!el)return;
    const i=+el.dataset.hand,cell=e.target.closest("[data-cell]");
    if(cell&&!e.detail)add(i,+cell.dataset.cell,true);
    const op=e.target.closest("button")?.dataset.op;
    if(op==="clear")clear(i);
    if(op==="cast")cast(i);
  },{signal});
  document.addEventListener("keydown",e=>{
    if(!live()||e.metaKey||e.ctrlKey||e.altKey||e.repeat)return;
    const i=+root.querySelector("[data-hand]").dataset.hand;
    if(e.key==="Enter"&&document.activeElement?.matches("button:focus-visible")&&!paths[i].length)return;
    if(!/^[a-z]$/i.test(e.key)&&!["Enter","Backspace","Escape"].includes(e.key))return;
    e.preventDefault();
    if(e.key==="Enter")return cast(i);
    if(e.key==="Escape")return clear(i);
    feedback[i]=null;
    if(e.key==="Backspace")paths[i].pop();
    else{
      const text=spell(current().letters,paths[i])+e.key.toUpperCase();
      const next=findPath(current().letters,text);
      if(!next.length){tell(i,"No path · "+text,true);return;}
      paths[i]=next;pluck(i,next.length);
    }
    draw(i);
  },{signal});
  return {tell,draw,reset(){pointers.clear();clear(0);clear(1);}};
}
