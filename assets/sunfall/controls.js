import {apply} from "./rules.js";

// The client renders local inputs before the round trip. Rebuild on
// acknowledgement and replay only commands still in flight.
export function predictor(side){
  let base,queue=[],shown;
  function sync(state){
    const p=state.players[side];
    if(base&&state.match===base.match&&(state.t<base.t||p.ack<base.players[side].ack))return;
    if(base?.match!==state.match||state.phase!=="play")queue=[];
    base=state;
    queue=queue.filter(([seq])=>seq>p.ack);
    shown=structuredClone(base);
    for(const [,n,k] of queue)apply(shown,side,k,n);
  }
  function push(k){
    if(!shown||queue.length>=32)return false;
    const p=shown.players[side];
    const item=[base.players[side].ack+queue.length+1,p.n,k];
    if(!apply(shown,side,k,p.n))return false;
    queue.push(item);return true;
  }
  return {sync,push,batch:()=>queue.slice(0,16),current:()=>shown};
}

const keys={arrowleft:"left",a:"left",arrowright:"right",d:"right",arrowup:"spin",
  w:"spin",x:"spin",z:"reverse",arrowdown:"down",s:"down"," ":"drop",c:"swap",shift:"swap"};
export function controls(root,signal,enabled,play){
  let held,drag;
  const on=(el,name,fn)=>el.addEventListener(name,fn,{signal});
  function start(key,from){
    play(key);
    if(["left","right","down"].includes(key)){
      held={key,from,at:performance.now()+(key==="down"?57:148)};
    }
  }
  function clear(){held=drag=null;}
  function repeat(now){
    if(!enabled())return clear();
    if(held&&held.at<=now){
      play(held.key);held.at=now+(held.key==="down"?34:43);
    }
  }
  on(window,"keydown",e=>{
    if(!enabled()||e.metaKey||e.altKey||e.ctrlKey)return;
    const name=e.key.toLowerCase();
    if(!Object.hasOwn(keys,name))return;
    e.preventDefault();
    if(!e.repeat)start(keys[name],name);
  });
  on(window,"keyup",e=>{if(held?.from===e.key.toLowerCase())held=null;});
  on(root,"pointerdown",e=>{
    if(!enabled()||e.button!==0)return;
    const btn=e.target.closest("[data-key]");
    if(btn){
      e.preventDefault();btn.setPointerCapture(e.pointerId);
      start(btn.dataset.key,e.pointerId);
    }else if(e.target.matches(".sf-own canvas.sf-grid")&&!drag){
      e.preventDefault();e.target.setPointerCapture(e.pointerId);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,at:performance.now(),
        size:Math.max(22,e.target.clientWidth/8),steps:0,done:false};
    }
  });
  on(root,"pointermove",e=>{
    if(!drag||drag.id!==e.pointerId||drag.done||!enabled())return;
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(Math.abs(dy)>drag.size*1.32&&Math.abs(dy)>Math.abs(dx)*1.3){
      drag.done=true;play(dy>0?"drop":"swap");return;
    }
    const steps=Math.max(-6,Math.min(6,Math.round(dx/drag.size)));
    while(steps!==drag.steps){
      play(steps>drag.steps?"right":"left");drag.steps+=Math.sign(steps-drag.steps);
      drag.moved=true;
    }
  });
  function stop(e){
    if(held?.from===e.pointerId)held=null;
    if(drag?.id!==e.pointerId)return;
    if(enabled()&&e.type==="pointerup"&&!drag.done&&!drag.moved&&performance.now()-drag.at<460)play("spin");
    drag=null;
  }
  for(const ev of ["pointercancel","pointerup","lostpointercapture"])on(window,ev,stop);
  on(root,"click",e=>{
    const btn=e.target.closest("[data-key]");
    if(btn&&!e.detail&&enabled())play(btn.dataset.key);
  });
  on(root,"contextmenu",e=>{if(e.target.closest(".sf-grid,.sf-pad"))e.preventDefault();});
  on(window,"blur",clear);
  on(document,"visibilitychange",clear);
  return {repeat,clear};
}
