// Skyline Studio. The brief defines the required meaning and word order.
// Store only serialisable puzzle data so a resumed round has the same words.
const mix=(items,rng)=>{
  const a=items.slice();
  for(let i=a.length-1;i>0;i--){const n=Math.floor(rng()*(i+1));[a[i],a[n]]=[a[n],a[i]]}
  return a;
};
const first=s=>s[0].toUpperCase()+s.slice(1);
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const pick=(a,rng)=>a[Math.floor(rng()*a.length)];
const sentence=parts=>first(parts.join(" "))+".";
const joiners=[
  ["the pilot","landed","the tower","sent clearance"],
  ["the ferry","docked","the tide","turned"],
  ["the choir","sang","the crowd","applauded"],
  ["the bell","rang","the gates","opened"],
  ["the lights","faded","the projector","started"],
  ["the dancers","bowed","the curtain","fell"],
  ["the barge","passed","the bridge","rose"],
  ["the rain","stopped","the sun","appeared"],
  ["the engine","stalled","the alarm","sounded"],
  ["the train","departed","the clock","struck noon"],
  ["the orchestra","played","the conductor","nodded"],
  ["the fog","lifted","the harbour","reopened"]
];
const active=[
  ["the pilot","guided","the captain","at dusk"],
  ["the artist","sketched","the dancer","at the station"],
  ["the courier","met","the engineer","at sunrise"],
  ["the singer","called","the director","after lunch"],
  ["the coach","thanked","the referee","near the gate"],
  ["the pianist","followed","the violinist","on stage"],
  ["the doctor","helped","the teacher","at the crossing"],
  ["the gardener","greeted","the baker","outside the market"],
  ["the editor","interviewed","the poet","yesterday"],
  ["the sailor","joined","the diver","on the pier"],
  ["the architect","visited","the builder","last week"],
  ["the mechanic","photographed","the driver","in the garage"]
];
// subject, singular/plural, modifier, singular/plural, singular/plural verb, complement
const agreements=[
  ["lamp","lamps","above","door","doors","glows","glow","amber"],
  ["bicycle","bicycles","beside","post","posts","needs","need","oil"],
  ["house","houses","near","park","parks","faces","face","east"],
  ["cat","cats","beneath","awning","awnings","sleeps","sleep","soundly"],
  ["flight","flights","from","island","islands","arrives","arrive","early"],
  ["tunnel","tunnels","under","canal","canals","runs","run","north"],
  ["boat","boats","past","buoy","buoys","carries","carry","mail"],
  ["tram","trams","on","line","lines","stops","stop","here"],
  ["window","windows","above","shop","shops","reflects","reflect","sunlight"],
  ["key","keys","beside","drawer","drawers","opens","open","this gate"],
  ["passenger","passengers","by","exit","exits","waits","wait","inside"],
  ["crane","cranes","near","warehouse","warehouses","lifts","lift","steel"],
  ["painter","painters","on","roof","roofs","works","work","quietly"],
  ["violinist","violinists","behind","singer","singers","plays","play","softly"],
  ["bird","birds","above","tower","towers","flies","fly","south"],
  ["bus","buses","outside","school","schools","leaves","leave","soon"],
  ["driver","drivers","near","taxi","taxis","waves","wave","back"],
  ["sign","signs","along","road","roads","shows","show","distances"],
  ["timer","timers","under","counter","counters","ticks","tick","loudly"],
  ["actor","actors","behind","screen","screens","speaks","speak","first"]
];
const names=["Mina","Theo","Ada","Max","Jin","Noor","Kai","Tara","Omar","Ava","Li","Lea"];
const objects=["map","ticket","journal","parcel","camera","sketch","key","badge","letter","compass","watch","book"];
const times=["the concert","the parade","the race","the storm","the ceremony","the meeting","the tour","the festival","the rehearsal","the break","the show","the speech"];
const size=mode=>mode==="Reconstruction"?joiners.length+active.length:mode==="Grammar"?agreements.length:48;

function rebuild(index,rng){
  const reverse=rng()<.5;
  let parts,brief,rule;
  if(index<joiners.length){
    const [a,x,b,y]=joiners[index],after=rng()<.5;
    const [one,two]=reverse?[[b,y],[a,x]]:[[a,x],[b,y]];
    parts=after?[...two,"after",...one]:[...one,"before",...two];
    brief=first(one.join(" "))+". Then "+two.join(" ")+".";
    rule="Put the connecting word in the middle. Start with what happened "+(after?"last.":"first.");
  }else{
    const [a,verb,b,time]=active[index-joiners.length];
    const [who,whom]=reverse?[b,a]:[a,b];
    parts=[who,verb,whom,time];
    brief=first(whom)+" was "+verb+" by "+who+" "+time+".";
    rule="Use active voice. Begin with the person doing the action and finish with the time or place.";
  }
  const tiles=mix(parts,rng);
  if(tiles.join(" ")===parts.join(" "))tiles.push(tiles.shift());
  return {prompt:"Build the crossing",hint:"Tap the tiles in order. Tap a placed tile to take it back.",brief,rule,tiles,
    target:sentence(parts),explanation:sentence(parts),choices:["Check sentence"],answer:0,noShortcuts:true};
}
function grammar(deck,slot,rng){
  // Two independent decisions. The nearer noun is sometimes a lure, sometimes a match.
  const build=(id,i)=>{
    const row=agreements[id],plural=Math.floor(rng()*2),other=rng()<.7?1-plural:plural;
    const subject=row[plural];
    return {subject,phrase:(i?"the ":"The ")+subject+" "+row[2]+" the "+row[3+other],
      verbs:row.slice(5,7),answer:row[5+plural],end:row[7]};
  };
  const a=build(deck[slot],0),b=build(deck[(slot+10)%deck.length],1);
  const choices=mix(a.verbs.flatMap(x=>b.verbs.map(y=>x+" · "+y)),rng);
  const target=a.phrase+" "+a.answer+" "+a.end+" and "+b.phrase+" "+b.answer+" "+b.end+".";
  return {prompt:"Connect both verbs",hint:"Pick the pair that agrees with the two subjects, in order.",
    brief:a.phrase+" [1] "+a.end+" and "+b.phrase+" [2] "+b.end+".",rule:"Present tense",
    target,choices,answer:choices.indexOf(a.answer+" · "+b.answer),
    explanation:"Use “"+a.answer+"” for "+a.subject+" and “"+b.answer+"” for "+b.subject+".",pairs:[a,b]};
}

const spots=["pier","tower","park","tram","studio","harbour","dome","library","camp","cafe","station","river"];
function clarify(id,rng){
  const k=id%objects.length,who=pick(names,rng),other=pick(names.filter(n=>n!==who),rng),obj=objects[k],when=times[(k*5+1)%times.length];
  const pair=[who,other],before=rng()<.5,link=before?"before":"after";
  const relation=before?"earlier":"later";
  let line,brief,rule,why;
  if(id<12){
    brief=other+" received the "+obj+" from "+who+". This happened "+relation+" than "+when+".";
    rule="Write from the sender’s side.";why=who+" gave the "+obj+" away "+link+" "+when+".";
    line=(p,d)=>pair[p]+" gave "+pair[1-p]+" the "+obj+" "+d+" "+when+".";
  }else if(id<24){
    brief=who+" borrowed the "+obj+" from "+other+". "+first(when)+" came "+(before?"later.":"first.");
    rule="Write from the lender’s side.";why=other+" was the lender. The loan came "+link+" "+when+".";
    line=(p,d)=>pair[1-p]+" lent "+pair[p]+" the "+obj+" "+d+" "+when+".";
  }else if(id<36){
    const a=spots[k],b=spots[(k+5)%spots.length];
    brief="The "+b+" was "+who+"’s destination. The trip began at the "+a+" "+(before?"ahead of":"following")+" "+when+".";
    rule="Keep the departure time and direction.";
    line=(p,d)=>who+" set off from the "+(p?b:a)+" for the "+(p?a:b)+" "+d+" "+when+".";
    why="The starting point was the "+a+". Departure came "+link+" "+when+".";
  }else{
    brief=other+" finished second at the "+spots[k]+", right behind "+who+". Both finished "+(before?"earlier":"later")+" than the bell.";
    rule="State who crossed first and when.";
    line=(p,d)=>pair[p]+" beat "+pair[1-p]+" to the finish line "+d+" the bell.";
    why=who+" was first. They both crossed "+link+" the bell.";
  }
  const choices=mix([0,1].flatMap(i=>["before","after"].map(d=>line(i,d))),rng);
  const target=line(0,link);
  return {prompt:"Keep both facts intact",hint:"Match the roles and timing in the brief.",brief,rule,target,
    choices,answer:choices.indexOf(target),explanation:why};
}

function clarityDeck(rng){
  const stacks=[0,1,2,3].map(k=>mix(Array.from({length:12},(_,i)=>12*k+i),rng));
  return Array.from({length:12},(_,i)=>mix(stacks.map(stack=>stack[i]),rng)).flat();
}
export function trial(c,rng=Math.random){
  const {mode,index}=c;
  const archive=c.memory.skyline??={};
  // Interleave the four kinds of fact checks so a ten-round run sees all four.
  const section=archive[mode]??={deck:mode==="Clarity"?clarityDeck(rng):mix(Array.from({length:size(mode)},(_,i)=>i),rng),cards:[]};
  const slot=index%section.deck.length,id=section.deck[slot];
  const card=section.cards[index]??=(mode==="Grammar"?grammar(section.deck,slot,rng):mode==="Clarity"?clarify(id,rng):rebuild(id,rng));
  const t={...card,choices:card.choices.slice(),manualContinue:true,condition:mode,recap:card.brief};
  if(card.tiles){
    // Store only tile indices, never DOM nodes, handlers or a marked answer.
    t.resumeDraft=true;
    t.placed=card.placed??=[];
    t.onAnswer=()=>{delete card.placed};
    t.validate=()=>t.placed.length===t.tiles.length?"":"Place every tile before checking.";
    t.check=i=>{
      if(t.validate())return false;
      const built=sentence(t.placed.map(j=>t.tiles[j]));
      t.choices[0]=built;
      return i===0 && built===t.target;
    };
  }
  return t;
}

// A procedural sunset city. A light rail crosses the player's bridge only on success.
let serial=0;
const many=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join("");
function skyline(){
  const id="skyline"+(++serial);
  let r=1937;
  const rnd=n=>Math.floor(n*((r=(Math.imul(r,1664525)+1013904223)>>>0)/4294967296));
  const grad=(name,a,b,c)=>'<linearGradient id="'+id+name+'" x2="0" y2="1"><stop stop-color="'+a+'"/><stop offset=".62" stop-color="'+b+'"/><stop offset="1" stop-color="'+c+'"/></linearGradient>';
  const colour=name=>"url(#"+id+name+")";
  const tower=(x,y,w,palette)=>{
    const height=193-y;
    const lights=[[],[]];
    for(let j=0;j<height-10;j+=8)for(let k=3;k<w-4;k+=7){
      if(rnd(10)<5)lights[rnd(2)].push("M"+k+" "+(8+j)+"h3");
    }
    return '<g transform="translate('+x+' '+y+')"><path fill="'+palette+'" d="M0 0h'+w+'v'+height+'H0ZM4 0v-5h'+Math.round(w*.5)+'v5Z"/>'+
      '<path d="M0 0h'+w+'v'+height+'" fill="none" stroke="#ffb688" stroke-width="1.5"/>'+
      '<path d="'+(lights[0].join("")||"M0 0")+'" stroke="#a8eeff" stroke-width="2"/><path d="'+(lights[1].join("")||"M0 0")+'" stroke="#ffbd8d" stroke-width="2"/></g>';
  };
  const towers=many(34,i=>tower(i*26,108+Math.round(40*Math.sin(i*.094))-rnd(33),20+rnd(16),"#624581"))+
    many(21,i=>tower(i*41,55+Math.round(89*Math.sin(i*.16))-rnd(39),35+rnd(11),"#28284f"));
  const cables=many(23,i=>{
    const x=80+i*31;
    const y=Math.round(x<240?181-(x-80)*.80:x>600?53+(x-600)*.80:53+99*(1-Math.pow((x-420)/180,2)));
    return '<path d="M'+x+' 181V'+y+'" stroke="#193054" stroke-width="2"/><circle fill="#fff1ac" cx="'+x+'" cy="'+y+'" r="2.6"/>';
  });
  const suspension="M80 181L240 53Q420 251 600 53L760 181";
  return '<svg class="arc34-city" viewBox="0 0 840 260" preserveAspectRatio="xMidYMid slice" aria-hidden="true">'+
    '<defs>'+grad("sky","#331975","#f2779e","#ffbd70")+grad("water","#66295d","#262551","#09182e")+grad("sun","#fffde0","#ffc764","#ff9b77")+
    '<radialGradient id="'+id+'aura"><stop stop-color="#ffe194"/><stop offset="1" stop-color="#fa7496" stop-opacity="0"/></radialGradient></defs>'+
    '<path fill="'+colour("sky")+'" d="M0 0h840v200H0Z"/>'+
    '<ellipse cx="420" cy="127" rx="355" ry="210" fill="'+colour("aura")+'"/>'+
    many(38,i=>'<circle fill="#fff9cf" cx="'+rnd(840)+'" cy="'+rnd(102)+'" r="'+(rnd(12)+3)/10+'"/>')+
    '<circle cx="420" cy="112" r="80" fill="'+colour("sun")+'"/>'+
    '<path d="M200 81h160m70 34h220M27 54h96m293 72h95m-195-13h67" stroke="#ffc7a4" stroke-width="3"/>'+
    '<path d="M322 46q9-1 14 5q6-9 16-8m4-17q6 0 10 4q3-6 12-8M480 86q6 0 10 4q5-7 12-7" fill="none" stroke="#552d66" stroke-width="3" stroke-linecap="round"/>'+
    '<g id="'+id+'horizon">'+towers+'</g>'+
    '<rect y="193" width="840" height="67" fill="'+colour("water")+'"/>'+
    '<use href="#'+id+'horizon" transform="translate(0 318.45) scale(1 -.65)" opacity=".6"/>'+
    many(48,i=>'<path d="M'+rnd(840)+' '+(196+rnd(62))+'h'+(12+rnd(28))+'" stroke="'+(i%2?"#87d0ed":"#f485ae")+'" stroke-width="1.25" opacity=".6"/>')+
    '<g fill="none" stroke-linejoin="round"><path stroke="#151843" stroke-width="7" d="'+suspension+'"/><path stroke="#ffd9ae" stroke-width="1.8" d="'+suspension+'"/></g>'+cables+
    '<path d="M0 181H840V194H0Z" fill="#181f46"/><path d="M0 192H840" stroke="#ff79a2" stroke-width="3"/>'+
    '<path class="arc34-track" stroke="#73ffe6" stroke-width="5" d="M0 181H840"/>'+
    '<g class="arc34-train"><path fill="#fff3c2" d="M0 160h91q15 0 23 18H0Z"/><path d="M3 168h96" stroke="#1b3457" stroke-width="7" stroke-dasharray="11 3"/><path d="M1 176H110" stroke="#ff6a41" stroke-width="3"/></g>'+
    [240,600].map(x=>'<g transform="translate('+x+' 0)"><path d="M-4 42H4L11 218h-22Z" fill="#151f3f" stroke="#f69dac" stroke-width="2"/><path d="M0 54V175" stroke="#82f7e9" stroke-width="2"/><path d="M-15 221h30l-5-20h-20Z" fill="#17203d"/><circle cy="40" r="5" fill="#fffbd0"/><circle cy="40" r="11" fill="#fffbd0" opacity=".22"/></g>').join("")+'</svg>';
}
export function hero(){
  return '<div class="arc34-poster">'+skyline()+'</div>';
}

const action=(words,attrs,style="")=>'<button type="button" class="arc34-btn '+style+'" '+attrs+'>'+words+'</button>';
function answerMode(t){
  return '<div class="arc34-options '+(t.pairs?"arc34-pairs":"")+'">'+t.choices.map((text,i)=>
    action('<small>'+(i+1)+'</small><span>'+esc(text)+'</span>','data-choice="'+i+'"')).join("")+'</div>';
}
function strip(t){
  return t.placed.map((tile,i)=>action(esc(t.tiles[tile]),'data-drop="'+i+'" aria-label="Remove '+esc(t.tiles[tile])+'"',"arc34-placed")).join("")+
    many(t.tiles.length-t.placed.length,i=>'<span class="arc34-slot" aria-hidden="true">'+(i+1+t.placed.length)+'</span>');
}
function arrange(t){
  return '<div class="arc34-line" role="group" aria-label="Your sentence">'+strip(t)+'</div>'+
    '<div class="arc34-bank" role="group" aria-label="Phrase tiles">'+t.tiles.map((w,i)=>action('<small>'+(i+1)+'</small>'+esc(w),'data-piece="'+i+'" aria-keyshortcuts="'+(i+1)+'"')).join("")+'</div>'+
    '<div class="arc34-controls">'+action("Undo","data-undo disabled")+action("Reset","data-reset disabled")+
    action("Check sentence",'data-choice="0" disabled',"arc34-check")+'</div>';
}
export function board(s,t){
  const brief=esc(t.brief).replace(/\[(1|2)\]/g,'<b class="arc34-gap">$1</b>');
  return '<div class="arc34-wrap"><div class="arc34-view">'+skyline()+'</div>'+
    '<div class="arc34-brief"><strong>'+brief+'</strong><span>'+esc(t.rule)+'</span></div>'+
    (t.tiles?arrange(t):answerMode(t))+'</div>';
}

export function setup(v,t,s){
  const find=q=>v.area.querySelector(q),all=q=>v.area.querySelectorAll(q);
  if(t.tiles){
    const line=find(".arc34-line"),pieces=[...all("[data-piece]")],check=find(".arc34-check");
    const undo=find("[data-undo]"),reset=find("[data-reset]"),track=find(".arc34-track");
    function render(){
      const n=t.placed.length;
      line.innerHTML=strip(t);
      line.querySelectorAll("[data-drop]").forEach(b=>b.onclick=()=>{
        if(!v.alive())return;
        const [p]=t.placed.splice(+b.dataset.drop,1);render();pieces[p].focus({preventScroll:true});
      });
      pieces.forEach((b,i)=>{b.disabled=t.placed.includes(i)});
      undo.disabled=reset.disabled=!n;
      check.disabled=n<t.tiles.length;
      track.style.strokeDashoffset=String(840*(1-n/t.tiles.length));
    }
    pieces.forEach((b,i)=>b.onclick=()=>{
      if(!v.alive()||t.placed.includes(i))return;
      t.placed.push(i);
      render();
      if(!check.disabled)check.focus();
    });
    undo.onclick=()=>{if(v.alive()){t.placed.pop();render()}};
    reset.onclick=()=>{if(v.alive()){t.placed.length=0;render()}};
    document.addEventListener("keydown",e=>{
      if(!v.alive()||e.defaultPrevented||e.repeat||e.isComposing||e.ctrlKey||e.metaKey||e.altKey||
         e.target?.isContentEditable||/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName))return;
      const n=Number(e.key)-1;
      if(pieces[n]&&!pieces[n].disabled){e.preventDefault();pieces[n].click()}
      if(e.key==="Backspace"&&!undo.disabled){e.preventDefault();undo.click()}
    },{signal:v.signal});
    render();
  }
  v.ready();
}
export function feedback(area,t,rec,s){
  const root=area.querySelector(".arc34-wrap");
  root.classList.add(rec.correct?"arc34-complete":"arc34-repair");
  root.querySelectorAll("button").forEach(b=>{b.disabled=true});
  if(!t.tiles)root.querySelectorAll("[data-choice]").forEach(b=>{
    if(+b.dataset.choice===t.answer)b.classList.add("arc34-right");
    else if(t.choices[+b.dataset.choice]===rec.choice)b.classList.add("arc34-wrong");
  });
}
