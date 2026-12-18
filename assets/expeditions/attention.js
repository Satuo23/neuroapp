// Peripheral Intelligence and Attention Recovery. The engine owns every timed phase.
const sectors=["Upper left","Upper right","Lower left","Lower right"];
const contacts={
  diamond:"M12 2 22 12 12 22 2 12Z",
  circle:"M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  plus:"M12 2v20M2 12h20",
  square:"M3 3h18v18H3Z",
  triangle:"M12 2 22 21H2Z"
};
const sonarDial=`<svg class="sn-dial" viewBox="-150 -150 300 300" aria-hidden="true">
  <g fill="none" stroke="currentColor">
    <circle r="141" opacity=".48"/><circle r="134" stroke-width="7" stroke-dasharray=".6 2.4" pathLength="360"/>
    <circle r="123" stroke-width="2" pathLength="360" stroke-dasharray="25 5"/>
    <circle r="90" opacity=".38"/><circle r="50" opacity=".38"/>
    <path d="M-99-99 99 99M-99 99 99-99" opacity=".25" stroke-dasharray="3 5"/>
  </g>
</svg>`;

export function sonarTrial({level,mode},{ri,shuffle,pick}){
  const q=ri(0,3);
  const duration=[1350,1050,800,640,510,400,320][level-1];
  const radius=20+level*2, count=1+Math.floor(level/2);
  const signals=[];
  for(let quadrant=0;quadrant<4;quadrant++){
    const offsets=shuffle([[-6,-7],[6,-7],[-6,7],[6,7]]);
    for(let k=0;k<count;k++){
      const x=50+(quadrant%2?1:-1)*radius+offsets[k][0];
      const y=50+(quadrant>=2?1:-1)*radius+offsets[k][1];
      const symbol=quadrant===q&&k===0 ? "diamond" : pick(level<3?["circle","plus"]:["circle","square","triangle"]);
      signals.push(`<svg viewBox="0 0 24 24" class="sn-blip" data-echo="${symbol}" style="left:${x}%;top:${y}%" aria-hidden="true"><path d="${contacts[symbol]}"/></svg>`);
    }
  }
  const cued=mode==="Spatial cueing";
  const cue=cued?(q<2?"↑":"↓"):"+";
  // Keep the view and its hit areas still during fixation, exposure and recall.
  const stim=`<div class="sn-instrument" data-phase="fix">
    <div class="sn-panel">
      ${sonarDial}
      <span class="sn-fix" aria-live="polite">${cue}</span>
      <div class="sn-contacts"></div>
      <div class="sn-sectors">${sectors.map((name,i)=>`<button type="button" aria-label="${name}" data-quadrant="${i}" tabindex="-1" disabled></button>`).join("")}</div>
    </div>
  </div>`;
  return {
    prompt:cued?"Cue shows the half. Find the diamond.":"Watch the cross. Find the diamond.",
    stim,choices:sectors,answer:q,location:sectors[q],size:radius+"% offset",
    showControlsBeforeSignal:true,exposure:duration,
    setup(v){
      const board=v.area.querySelector(".sn-instrument");
      const layer=board.querySelector(".sn-contacts");
      const fix=board.querySelector(".sn-fix");
      const zones=board.querySelectorAll("[data-quadrant]");
      v.later(550,()=>{
        board.dataset.phase="scan";
        fix.textContent="+";
        layer.innerHTML=signals.join("");
        zones.forEach((button,i)=>{
          button.disabled=false;
          button.onclick=()=>v.choose(i);
        });
        v.prompt("Tap the diamond’s quadrant");
        v.ready();
        v.later(duration,()=>{
          board.dataset.phase="recall";
          layer.replaceChildren();
          v.prompt("Where was the diamond?");
        });
      });
    },
    reveal(el,rec){
      const board=el.querySelector(".sn-instrument");
      board.dataset.phase="resolved";
      board.querySelector(".sn-contacts").innerHTML=signals.join("");
      board.querySelectorAll("[data-quadrant]").forEach((button,i)=>{
        button.disabled=true;
        if(i===q)button.classList.add("sn-hit");
      });
      return rec.correct ? "Located · "+sectors[q]+" · "+rec.rt+" ms" : "Diamond was "+sectors[q].toLowerCase();
    }
  };
}

const range=[9,17,29,49,69,89,99];
const exposure=[0,0,2300,1850,1480,1150,900];

function numberBoard(digits,state){
  return `<div class="rt-box" data-rail="${state}">
    <div class="rt-plate"><i></i><span>${state==="hold"?"Recall channel":"Signal channel"}</span><i></i></div>
    <div class="rt-number" aria-label="${digits}">${[...digits].map(x=>`<span aria-hidden="true">${x}</span>`).join("")}</div>
    <div class="rt-lamps" aria-hidden="true"><i></i><i></i><i></i></div>
  </div>`;
}

function switchboard(ports,sequence){
  return `<div class="rt-box" data-rail="disconnected">
    <div class="rt-plate"><i></i><span>Reconnect in order</span><i></i></div>
    <div class="rt-sequence">${sequence.map(letter=>`<b>${letter}</b>`).join("<span>→</span>")}</div>
    <div class="rt-sockets">${ports.map(letter=>`<button type="button" aria-keyshortcuts="${letter}" data-port="${letter}">${letter}</button>`).join("")}</div>
    <div class="rt-next" role="status">Tap or press ${sequence[0]}</div>
  </div>`;
}

export function railTrial({index,level},{ri,shuffle}){
  const num=ri(level>=4?10:1,range[level-1]);
  const interrupted=index%(level<4?3:2)===1;
  const digits=String(num).padStart(2,"0");
  const display=numberBoard(digits,"live");
  const prompt="Is the channel odd or even?";
  return {
    prompt,stim:interrupted?"":display,choices:["Odd","Even"],answer:num%2?0:1,
    condition:interrupted?"Resumption":"Ongoing",
    setup(v){
      function resume(){
        if(interrupted)v.stim(display);
        v.ready();
        if(exposure[level-1])v.later(exposure[level-1],()=>v.stim(numberBoard("••","hold")));
      }
      if(!interrupted){resume();return;}
      const ports=shuffle(["A","B","C","D"]).slice(0,level<3?2:level<6?3:4);
      const sequence=shuffle(ports).slice(0,level<4?1:level<7?2:3);
      let step=0;
      v.stim(switchboard(ports,sequence));
      const hint=v.area.querySelector(".rt-next");
      const route=v.area.querySelectorAll(".rt-sequence b");
      const buttons=[...v.area.querySelectorAll("[data-port]")];
      function connect(button){
        if(!v.alive()||button.disabled)return;
        if(button.dataset.port!==sequence[step]){
          hint.textContent="Try port "+sequence[step];
          hint.dataset.retry="true";
          return;
        }
        button.disabled=true;
        route[step].classList.add("rt-lit");
        if(++step===sequence.length){
          document.removeEventListener("keydown",onKey);
          resume();
          return;
        }
        hint.removeAttribute("data-retry");
        hint.textContent="Next port · "+sequence[step];
      }
      function onKey(event){
        if(event.repeat||event.ctrlKey||event.altKey||event.metaKey||event.isComposing)return;
        const button=buttons.find(b=>b.dataset.port===event.key.toUpperCase());
        if(button){event.preventDefault();connect(button);}
      }
      for(const button of buttons)button.onclick=()=>connect(button);
      document.addEventListener("keydown",onKey,{signal:v.signal});
    },
    reveal(el,rec){
      el.innerHTML=display;
      const outcome=rec.correct?(interrupted?"Recovered":"Confirmed"):rec.rt===null?"Time expired":"Review";
      return outcome+" · "+digits+" is "+(num%2?"odd":"even");
    }
  };
}
