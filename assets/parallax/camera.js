import {crosses, names, order, symbols} from "./rules.js";
import {suits} from "./art.js";
const xy=([x,y])=>x.toFixed(2)+" "+y.toFixed(2);
const move=(el,p)=>el.setAttribute("transform","translate("+xy(p)+")");
const line=(p,q)=>"M"+xy(p)+"L"+xy(q);
const label=(p,word,c)=>`<g transform="translate(${xy(p)})"><rect x="-41" y="-15" width="82" height="30" rx="13" fill="#071027" stroke="${c}" stroke-width="1.8"/><text y="6.5" font-size="20" font-weight="720" fill="${c}" text-anchor="middle">${word}</text></g>`;

function projector(angle){
  const a=angle*Math.PI/180, c=Math.cos(a),s=Math.sin(a);
  return ([x,y])=>[x*c-y*s,.75*(x*s+y*c)];
}
function shield(node,[a,b]){
  const [base,glow,face,ridge,l,r]=node.children;
  const lift=([x,y])=>[x,y-19];
  const floor=line(a,b),top=line(lift(a),lift(b));
  base.setAttribute("d",floor);
  glow.setAttribute("d",top);
  face.setAttribute("d",floor+"L"+xy(lift(b))+"L"+xy(lift(a))+"Z");
  ridge.setAttribute("d",top);
  move(l,lift(a));
  move(r,lift(b));
}

export function camera(root,b){
  const map=root.querySelector(".px-map");
  const get=s=>map.querySelector(s);
  const dial=get(".px-dial"),walls=[...map.querySelectorAll(".px-walls>g")];
  const pins=[...map.querySelectorAll(".px-gate")], bots=[...map.querySelectorAll(".px-bot")];
  const guides=get(".px-guides"), notes=get(".px-annotations"),light=get(".px-light");
  let current=b.angle,selected=-1,spark=-1;
  function draw(angle){
    current=angle;
    const project=projector(angle);
    const gates=b.gates.map(project);
    const eyes=b.eyes.map(project);
    dial.setAttribute("transform","rotate("+angle+")");
    walls.forEach((node,i)=>shield(node,b.walls[i].map(project)));
    const marked=selected>=0;
    pins.forEach((node,i)=>{
      move(node,gates[i]);
      node.classList.toggle("px-right",marked&&i===b.answer);
      node.classList.toggle("px-wrong",marked&&i===selected&&selected!==b.answer);
    });
    let overlays="", traces="";
    for(const node of bots){
      const index=+node.dataset.scout,here=eyes[index],isFocus=index===b.who;
      move(node,here);
      const [x,y]=here;
      const name=node.querySelector(".px-name");
      move(name,y< -90?[x>0?-78:78,-40]:[0,26]);
      if(b.kind!==2){
        const dir=angle+(index?180:0);
        const active=isFocus||b.ask==="both";
        const c=suits[index];
        traces+=`<g transform="scale(1 .75) rotate(${dir})" fill="${c}" opacity="${active?1:.55}">
          <path d="M-33 214L-158 6H158L33 214Z" opacity=".07"/>
          <path d="M-13 195L0 176L13 195L0 189Z" stroke="#08112c" stroke-width="2"/>
          <path d="M-11 206L0 200L11 206" stroke="${c}" stroke-width="3" fill="none"/>
        </g>`;
      }
      if(!marked||b.kind===2||(!isFocus && b.kind===1))continue;
      gates.forEach((point,i)=>{
        const obstruction=b.walls.find(w=>crosses(b.eyes[index],b.gates[i],w));
        // Each generated wall bisects one lane at its central point.
        const endpoint=obstruction?project(obstruction[0].map((v,j)=>(v+obstruction[1][j])/2)):point;
        const colour=obstruction?"#ff8b9d":suits[index];
        const trail=line(here,endpoint);
        traces+=`<path d="${trail}" stroke="${colour}" stroke-width="12" opacity=".23"/><path class="px-ray" d="${trail}" fill="none" stroke="${colour}" stroke-width="4.5" stroke-linecap="round" stroke-dasharray="8 9"/>`;
        if(obstruction)overlays+=`<g transform="translate(${xy(endpoint)})"><circle r="13" fill="#8a1839" stroke="#ff8b9d" stroke-width="2"/><path d="M-6-6L6 6M6-6L-6 6" stroke="white" stroke-width="4"/></g>`;
      });
    }
    if(marked && b.kind===1){
      const view=order(b,b.who);
      view.forEach((i,n)=>{const [x,y]=gates[i];overlays+=label([x,y+47],n===0?"Left":n===view.length-1?"Right":"Middle","#effbff");});
    }
    guides.innerHTML=traces;
    notes.innerHTML=overlays;
    if(spark>=0)spot(gates[spark]);
  }
  function spot([x,y]){move(light,[x,y-77]);}
  function landing(step){
    const event=b.events[step];
    const to=projector(current)(b.gates[event.gate]);
    const from=spark<0?to:projector(current)(b.gates[spark]);
    spark=event.gate;
    light.setAttribute("opacity","1");
    for(const bot of bots)bot.classList.toggle("px-sleep",!event.awake[+bot.dataset.scout]);
    pins.forEach((g,i)=>g.classList.toggle("px-lit",i===spark));
    return f=>spot([from[0]+(to[0]-from[0])*f,from[1]+(to[1]-from[1])*f-Math.sin(f*Math.PI)*42]);
  }
  function solve(i){
    selected=i;
    pins.forEach(p=>p.classList.remove("px-lit"));
    // Freeze the memory at the last landing the chosen scout witnessed.
    if(b.kind===2){
      spark=b.answer;
      for(const bot of bots)bot.classList.remove("px-sleep");
    }
    draw(current);
  }
  function alt(){
    const p=projector(current);
    const at=v=>p(v).map((n,j)=>Math.round(n+(j?276:320))).join(", ");
    return "Map coordinates increase right and down. "+names.map((name,i)=>b.pair||i===b.who?name+" at "+at(b.eyes[i])+" facing centre. ":"").join("")+
      symbols.map((name,i)=>name+" at "+at(b.gates[i])+". ").join("")+
      b.walls.map(([a,c])=>"Wall from "+at(a)+" to "+at(c)+". ").join("");
  }
  draw(current);
  return {draw,solve,landing,alt,angle:()=>current};
}
