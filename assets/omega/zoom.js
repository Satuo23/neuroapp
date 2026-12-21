import {threshold,hits} from "./records.js";
export {create} from "./zoom-art.js";

export const mission = {
  title:"Infinite Universe",
  accent:"#85edff",
  intro:"How far can you dive? Read patterns within patterns, from the arms of a galaxy to a single atom.",
  help:"A big symbol is made of repeated tiny symbols. For Whole, step back and read the outline. For Tiny, read one piece. An arrow can point up even when every piece points left. Follow each new cue. A dive turns one piece into the next big symbol. Take your time.",
  levels:[
    {name:"Spiral galaxy",story:"Find the planet. For Whole, choose the big letter. For Tiny, choose one of the little letters that draw it.",rounds:6},
    {name:"Sky city",story:"Dive into the city. Follow the direction of the big arrow or just one tiny arrow, as the cue asks.",rounds:6},
    {name:"The cortex",story:"Cross the folds of a brain. Read the same pattern twice, switching between Whole and Tiny. Get both calls right.",rounds:5},
    {name:"One neuron",story:"Follow a pulse. Read the cue, then dive into a single piece. Look for the new tiny symbols inside it.",rounds:5},
    {name:"The atom",story:"Inside the atom, make three calls. Read the first outline, then find the tiny symbols after each dive.",rounds:5}
  ],
  ending:"The centre of the atom opens into the galaxy you left. In the lights of a distant city, you see yourself looking in.",
  audio:false,withStyles:true
};

const masks={
  H:["10001","10001","11111","10001","10001"],
  E:["11111","10000","11110","10000","11111"],
  S:["11111","10000","11111","00001","11111"],
  T:["11111","00100","00100","00100","00100"],
  L:["10000","10000","10000","10000","11111"],
  A:["01110","10001","11111","10001","10001"],
  Up:["00100","01110","10101","00100","00100"],
  Down:["00100","00100","10101","01110","00100"],
  Left:["00100","01000","11111","01000","00100"],
  Right:["00100","00010","11111","00010","00100"]
};
const paths={
  H:"M3 2V18M17 2V18M3 10H17",E:"M17 2H3V18H17M3 10H14",
  S:"M17 2H3V10H17V18H3",T:"M2 2H18M10 2V18",L:"M3 2V18H17",
  A:"M3 18V5L6 2H14L17 5V18M3 11H17",
  Up:"M2 10L10 2L18 10M10 2V18",Down:"M2 10L10 18L18 10M10 18V2",
  Left:"M10 2L2 10L10 18M2 10H18",Right:"M10 2L18 10L10 18M18 10H2"
};
const letters=Object.keys(masks).slice(0,6),arrows=Object.keys(masks).slice(6);
const shuffled=(items,rnd)=>{
  const a=[...items];
  for(let i=a.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
};

// Each dive magnifies one of the previous layer's constituent marks.
// The competing interpretation is always available as an answer.
export function puzzle(level,index,random){
  const pool=level===1?shuffled(letters,random).slice(0,3):level===2?shuffled(arrows,random):
    shuffled([...shuffled(letters,random).slice(0,2),...shuffled(arrows,random).slice(0,2)],random);
  const [a,b,c,d]=shuffled(pool,random);
  const tiny=level===1?[false,true,true,false,true,false][index]:
    level===2?[true,false,false,true,false,true][index]:random()<.5;
  const single=(big,small,local,depth)=>({
    big,small,local,depth,answer:local?small:big,options:pool
  });
  if(level<=2)return [single(a,index===2?a:b,tiny,0)];
  if(level===3)return [single(a,b,tiny,0),single(a,b,!tiny,0)];
  if(level===4)return [single(a,b,tiny,0),single(b,c,true,1)];
  return [single(a,b,false,0),single(b,c,true,1),single(c,d,true,2)];
}

function mosaic({big,small},dive){
  const rows=masks[big];
  const description=rows.map((row,i)=>'Row '+(i+1)+' in columns '+[...row].flatMap((v,j)=>v==='1'?[j+1]:[]).join(', ')).join('. ');
  const ink=rows.map((row,i)=>[...row].map((v,j)=>v==="1"?
    '<path transform="translate('+(j*28+4)+' '+(i*28+4)+')" d="'+paths[small]+'"/>':"").join("")).join("");
  return `<div class="zoom-scope"><svg class="zoom-map${dive?' zoom-dive':''}" role="img" aria-label="Five by five grid of ${small} symbols. ${description}" viewBox="0 0 140 140" stroke="currentColor" fill="none" stroke-width="3.35" stroke-linecap="round" stroke-linejoin="round">${ink}</svg></div>`;
}
const option=(name,i)=>`<button type="button" data-zoom="${i}" aria-label="${name}" title="${name}">
  <svg aria-hidden="true" viewBox="-3 -3 26 26"><path d="${paths[name]}"/></svg>
</button>`;
const magnifier='<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6M10 7v6"/></svg>';
const brackets='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M9 3H3v6M15 3h6v6M9 21H3v-6M15 21h6v-6"/><circle cx="12" cy="12" r="3"/></svg>';

export function round({level,index,total,prior=[],random,host,scene,finish,signal,reduced}){
  const steps=puzzle(level,index,random),choices=[];
  const start=performance.now();
  let done=false;
  function present(){
    const i=choices.length,step=steps[i],tiny=step.local;
    scene({depth:step.depth,local:tiny});
    const dive=step.depth>0&&!reduced;
    host.innerHTML=`<div class="zoom-goal" aria-live="polite" data-tiny="${tiny}">
      ${tiny?magnifier:brackets}<div><strong>${tiny?"Tiny":"Whole"}</strong>
      <span>${tiny?"Read one little symbol":"Read the big outline"}</span></div>
      ${steps.length>1?`<small>Tap ${i+1} / ${steps.length}</small>`:""}
    </div>
    ${mosaic(step,dive)}
    <div class="zoom-answers" role="group" aria-label="Choose the ${tiny?'tiny':'whole'} symbol">${step.options.map(option).join("")}</div>`;
    const group=host.querySelector(".zoom-answers");
    group.addEventListener("click",event=>{
      const el=event.target.closest("[data-zoom]");
      if(!el||done||signal.aborted||i!==choices.length)return;
      const answer=step.options[Number(el.dataset.zoom)];
      if(!answer)return;
      choices.push(answer);
      if(choices.length<steps.length){
        present();
        if(event.detail===0)host.querySelector("[data-zoom]").focus({preventScroll:true});
        return;
      }
      done=true;
      const correct=steps.every((s,j)=>choices[j]===s.answer);
      if(level===5&&index+1===total&&hits(prior)+Number(correct)>=threshold(total))scene({reveal:true});
      const answers=steps.map(s=>(s.local?"Tiny ":"Whole ")+s.answer).join(" → ");
      const detail=steps.length===1?
        `The big ${step.big} was made of tiny ${step.small} symbols. ${answers} was the target.`:
        `The route was ${answers}. You chose ${choices.join(" → ")}.`;
      finish({correct,detail,tag:steps.length>1?(level===3?"Scale switch":"Nested dive "+steps.length):
        (tiny?"Local":"Global")+(step.big===step.small?" · Aligned":" · Conflict"),
        choice:choices.join(" → "),rt:Math.round(performance.now()-start)});
    },{signal});
  }
  present();
}
