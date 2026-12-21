// Perspective hangar and articulated, light-sensitive survivor. The room stays
// in memory between frames, while the joints and signal field move independently.
const TAU=2*Math.PI,ice="#81fefa",pink="#ff8662";
const mix=(x,y,t)=>x+(y-x)*t;
function panel(c,fill,pts,stroke="",width=1){
  c.beginPath();for(const p of pts)c.lineTo(...p);c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=width;c.strokeStyle=stroke;c.stroke()}
}
function line(c,ink,width,...pts){
  c.beginPath();for(const p of pts)c.lineTo(...p);
  c.lineWidth=width;c.strokeStyle=ink;c.stroke();
}
function oval(c,x,y,w,h,fill,border="",width=1){
  c.beginPath();c.ellipse(x,y,w,h,0,0,TAU);
  if(fill){c.fillStyle=fill;c.fill()}
  if(border){c.strokeStyle=border;c.lineWidth=width;c.stroke()}
}
function stops(g,palette){
  palette.forEach((s,i)=>g.addColorStop(i/(palette.length-1),s));return g;
}
function shine(c,x,y,w,h,...palette){
  c.save();c.translate(x,y);c.scale(w,h);
  const g=stops(c.createRadialGradient(0,0,0,0,0,1),palette);
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function glow(c,x,y,w,h,ink){
  shine(c,x,y,w,h,ink+"aa",ink+"2b",ink+"00");
}
function plate(c,x,y,w,h,...palette){
  return stops(c.createLinearGradient(x,y,w,h),palette);
}
function machine(c,x,y,d,ink){
  glow(c,x,y,d*5,d*3,ink);
  oval(c,x,y,d,d,"#eaffff");
}
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
function blanket(c,w,h,color){
  c.fillStyle=color;c.fillRect(0,0,w,h);
}

function interior(c,W,H,U,cy,level){
  const rand=random(6711),cx=W/2;
  const pt=(x,y,d=1)=>[cx+x*U/d,cy+y*U/d];
  const roof=-.64,floor=.58;
  const light=level===5?"#a3a6ff":level===4?"#ffad7f":ice;
  c.lineJoin="round";
  blanket(c,W,H,plate(c,0,0,0,H,"#030817","#121d39","#07344a","#061020"));
  // View through the pressure windows. A blue planet fills the lower horizon.
  shine(c,cx,cy,.95*W,1.1*U,"#24749b","#19415c","#1f285313","#10102600");
  for(let i=0;i<420;i++){
    const x=rand()*W,y=rand()*(cy+U*.46);
    oval(c,x,y,.34+rand()*.95,.55,i%7?"#bcdbf8a8":"#fff");
    if(i%28===0)glow(c,x,y,6,3,ice);
  }
  const sunY=cy-U*.13;
  shine(c,cx,sunY,1.4*U,1.05*U,"#ffffff","#9adbf6cc","#535ba399","#1a254900");
  shine(c,cx,sunY,.64*U,.64*U,"#fff","#94ffea82","#3de8fa14","#57dfff00");
  oval(c,cx,sunY,.40*U,.40*U,plate(c,cx-U*.4,sunY-U*.4,cx+U*.38,sunY+U*.2,
    "#b3fcff","#24587a","#081733","#0b112a","#120d25"),"#93fcff",U*.003);
  c.save();c.clip();
  for(let i=0;i<180;i++){
    const y=(rand()-.5)*U,x=(rand()-.5)*U;
    line(c,"#9cadfb16",rand()*U*.015,[cx+x,sunY+y],[cx+x+U*rand()*.22,sunY+y-U*.04]);
  }
  c.restore();
  c.save();c.translate(cx,sunY);c.rotate(-.29);
  for(let i=0;i<12;i++)oval(c,0,0,(.81+i*.024)*U,(.05+i*.002)*U,"",i%4?"#66eef938":"#c8ebff7b",U*.004);
  c.restore();
  shine(c,cx,cy+U*.30,2.1*U,.44*U,"#c8fbff","#53dde962","#437ad917","#00000000");
  for(let j=0;j<105;j++){
    const x=rand()*W,y=cy+U*(.21+rand()*.36),w=U*(.02+rand()*.11);
    c.fillStyle="#122b48";c.fillRect(x,y,w,cy+.65*U-y);
    if(j%4===0){
      line(c,"#122b48",1,[x+w*.7,y],[x+w*.7,y-U*.1]);
      machine(c,x+w*.7,y-U*.1,1.2,pink);
    }
    for(let n=0;n<3;n++)line(c,"#60c9f477",.6,[x,y+U*.02*n],[x+w*.5,y+U*.02*n]);
  }

  // A brushed metal deck broken into panels that narrow at the vanishing point.
  const base=cy+U*floor,d0=U*floor/(H-base+U*floor);
  c.fillStyle=plate(c,0,base,0,H,"#284963","#101d32","#091221","#030816");c.fillRect(0,base,W,H);
  for(let i=1;i<16;i++){
    const z=1/(1+i*.104+i*i*.009);
    if(z<d0*.82)break;
    const y=pt(0,floor,z)[1];
    line(c,"#02050dbb",U*.012/z,[0,y],[W,y]);
    line(c,"#8bcee55e",U*.002/z,[0,y+U*.007/z],[W,y+U*.007/z]);
  }
  for(let i=-12;i<=12;i++){
    const a=i*.218;
    line(c,"#020917b8",U*.007,pt(a,floor),pt(a,floor,d0));
    line(c,"#9ee8ff22",U*.002,pt(a+.008,floor),pt(a+.008,floor,d0));
  }
  for(let k=-1;k<=1;k++){
    const center=k*.88;
    glow(c,...pt(center,floor),U*.44,U*.76,light);
    for(const s of [-1,1]){
      const r=center+.30*s;
      panel(c,"#0c1527",[pt(r,floor),pt(r+s*.09,floor),pt(r+s*.09,floor,d0),pt(r,floor,d0)]);
      line(c,"#5d9abe",U*.004,pt(r,floor),pt(r,floor,d0));
      for(let j=0;j<18;j++){
        const z=1/(1+j*.21);
        if(z<d0*.9)break;
        line(c,j%3===0?pink:"#79e9fb",U*.015/z,pt(r+.037*s,floor,z),pt(r+.037*s,floor,z*.948));
      }
    }
  }
  for(let n=0;n<360;n++){
    const x=rand()*W,y=mix(base,H,rand());
    line(c,"#aad7ff26",rand()*1.8,[x,y],[x+rand()*U*.038,y]);
  }
  // Portal frames are independent steel extrusions with inset conduits.
  for(const centre of [-.88,0,.88]){
    const hull=(x,w,h,z)=>[[x-w,floor],[x-w,h+.15],[x-w+.135,h],[x+w-.135,h],[x+w,h+.15],[x+w,floor]].map(([a,b])=>pt(a,b,z));
    const outer=hull(centre,.443,-.59,1),inner=hull(centre,.36,-.463,1),back=hull(centre,.36,-.463,1.094);
    for(let i=0;i<5;i++){
      panel(c,i%2?"#0d1b30":"#102840",[inner[i],inner[i+1],back[i+1],back[i]],"#48819d",.85);
      panel(c,plate(c,...inner[i],...outer[i],"#0a1e30","#325168","#0b1427"),
        [inner[i],inner[i+1],outer[i+1],outer[i]],"#010b1b",U*.008);
    }
    line(c,"#020816",U*.028,...inner);
    line(c,"#99efff",U*.006,...inner);
    line(c,"#2bffff42",U*.014,...back);
    for(const d of [-1,1]){
      const t=centre+d*.398;
      for(let i=0;i<6;i++){
        const y=-.23+i*.123;
        line(c,"#04111f",U*.043,pt(t,y),pt(t,y+.099));
        line(c,i===3?pink:"#7eeaf8",U*.011,pt(t,y+.016),pt(t,y+.078));
      }
      line(c,"#1a2e40",U*.085,pt(t,.45),pt(t,.58));
      machine(c,...pt(t,.445),U*.012,pink);
      glow(c,...pt(t,.06),U*.091,U*.51,light);
    }
    machine(c,...pt(centre,-.466),U*.011,ice);
    glow(c,...pt(centre,-.457),U*.31,U*.05,light);
  }
  // Successive projected ribs and beams, with bundled cables overhead.
  const section=[[-1.33,floor],[-1.33,-.33],[-1.06,roof],[1.06,roof],[1.33,-.33],[1.33,floor]];
  for(let j=0;j<5;j++){
    const a=section[j],b=section[j+1];
    panel(c,j%2?"#203a52":"#0a1627",[pt(...a),pt(...b),pt(...b,.085),pt(...a,.085)]);
    for(const t of [.08,.16,.3,.36,.55,.61,.8,.93]){
      const x=mix(a[0],b[0],t),y=mix(a[1],b[1],t);
      line(c,t===.16||t===.8?"#235372":"#040818",U*.018,pt(x,y),pt(x,y,.1));
    }
  }
  for(let j=0;j<10;j++){
    const z=1/(1+j*.22);
    const edge=section.map(([x,y])=>pt(x,y,z));
    line(c,"#040c18",U*.127/z,...edge);
    line(c,"#1b3049",U*.093/z,...edge);
    line(c,"#4c6180",U*.012/z,...edge);
    for(const sign of [-1,1]){
      line(c,"#0a1526",U*.068/z,pt(.29*sign,roof,z),pt(1.01*sign,roof,z));
      line(c,"#82e8ff",U*.017/z,pt(.36*sign,roof,z),pt(.84*sign,roof,z));
      line(c,"#7fc9ff72",U*.009/z,pt(1.32*sign,-.23,z),pt(1.32*sign,.31,z));
      machine(c,...pt(1.33*sign,-.32,z),.013*U/z,pink);
      machine(c,...pt(1.33*sign,.23,z),.014*U/z,j%2?light:pink);
      for(let n=0;n<4;n++)line(c,j%3?"#e39665":"#f5c699",U*.012/z,pt(1.33*sign,.39+n*.04,z),pt(1.33*sign,.41+n*.04,z));
    }
  }
  for(const sign of [-1,1])for(let i=0;i<4;i++){
    c.lineWidth=(i===0?.018:.007)*U;c.strokeStyle="#050f1b";c.beginPath();
    c.moveTo(...pt(.31*sign,roof,1));
    c.quadraticCurveTo(...pt(.91*sign,-.16-i*.067,1),...pt(1.44*sign,-.72,.79));c.stroke();
  }
  const edges=stops(c.createRadialGradient(cx,cy,U*.35,cx,cy,Math.max(W,H)*.64),
    ["#01061200","#03102421","#020916d9"]);
  blanket(c,W,H,edges);
}

function shell(c,d,paint,border,width=.003){
  const p=new Path2D(d);
  if(paint){c.fillStyle=paint;c.fill(p)}
  if(border){c.lineWidth=width;c.strokeStyle=border;c.stroke(p)}
}
// Carapace, sensory crown and bioluminescent eye, in body coordinates.
function armor(c,light){
  c.lineJoin="round";c.lineCap="round";
  glow(c,0,-.09,.49,.54,light);
  const bone=plate(c,-.33,-.38,.26,.22,"#ddfdff","#449ab3","#092539","#101129","#416393","#d1ebff");
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    for(let n=0;n<5;n++){
      c.save();c.rotate(.14*n);
      shell(c,"M.08-.01Q.19-.42 .57-.47Q.31-.36 .32-.03L.18.12Z",bone,"#1a203d",.012);
      shell(c,"M.12-.05Q.22-.39 .57-.47Q.33-.36 .25-.1","#0b172d",light,.003);
      shell(c,"M.16-.07 Q.26-.34 .40-.39 Q.29-.28 .27-.07","#314f6c");
      for(let i=1;i<=4;i++)oval(c,.207+i*.036,-.092-i*.064,.007,.007,light);
      c.restore();
    }
    c.restore();
  }
  shell(c,"M0-.30Q.35-.26 .26.09L.12.32L0 .39L-.12.32L-.26.09Q-.35-.26 0-.30","#050d1c","#658eb7",.007);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    for(let i=0;i<6;i++){
      c.save();c.translate(0,i*.057);c.scale(1-i*.086,.94);
      shell(c,"M.022-.08 Q.18-.14 .31-.07L.235.053L.058.119L.017.053Z",
        plate(c,0,.1,.14,-.075,"#020812","#293355","#80b2ce","#285174","#0c1324"),"#081325",.01);
      shell(c,"M.06.086L.204.017L.27-.054 Q.176-.022 .054-.01Z","#081522");
      shell(c,"M.055.083 Q.208.044 .249-.008",null,light,.0045);
      oval(c,.089,.048,.012,.004,"#f7f5ff");
      c.restore();
    }
    c.restore();
  }
  for(let i=0;i<5;i++)machine(c,0,.134+i*.048,.009,light);
  // Cutaway helmet and mandibles.
  shell(c,"M0-.46C.26-.465 .327-.24 .21-.069L.124.086L0 .173L-.124.086L-.21-.069C-.327-.24-.26-.465 0-.46",bone,"#050d17",.018);
  shell(c,"M0-.383Q.3-.375 .177-.086L0 .098L-.177-.086Q-.3-.375 0-.383","#040916",light,.005);
  for(const sign of [-1,1]){
    c.save();c.scale(sign,1);
    shell(c,"M.014-.386Q.12-.52 .29-.57L.214-.339L.253-.133L.149-.219L.049-.226Z",
      plate(c,.05,-.48,.254,-.24,"#e8fdff","#3e819f","#14324d","#081429","#9884c0"),"#08152e",.009);
    shell(c,"M.023-.379Q.104-.479 .29-.57L.111-.393L.051-.262Z","#42637e",light,.004);
    shell(c,"M.028-.377L.129-.409L.09-.331Z","#b3e4ff");
    shell(c,"M.227-.153Q.276.068 .067.228L.122.087L.106-.011Z",bone,"#061123",.01);
    shell(c,"M.223-.127L.164.071L.105.141L.135-.014Z","#0b162c");
    shell(c,"M.203-.091Q.185.012 .124.082",null,light,.004);
    for(let j=0;j<3;j++)machine(c,.159-j*.019,-.178+j*.034,.0073,light);
    c.restore();
  }
  shine(c,0,-.126,.185,.18,light+"e6",light+"70",light+"00");
  oval(c,0,-.126,.102,.099,"#061a29",light,.006);
  oval(c,0,-.126,.081,.079,null,light,.0025);
  for(let i=0;i<28;i++){
    const x=Math.cos(i*TAU/28),y=Math.sin(i*TAU/28);
    line(c,light,.004,[x*.058,y*.058-.126],[x*.077,y*.077-.126]);
  }
  oval(c,0,-.126,.055,.056,light);
  oval(c,0,-.126,.019,.052,"#00172a");
  oval(c,-.019,-.146,.014,.014,"#f4ffff");
}

function limb(c,from,to,r,light,claw=false){
  const dx=to[0]-from[0],dy=to[1]-from[1],d=Math.hypot(dx,dy);
  c.save();c.translate(...from);c.rotate(Math.atan2(dy,dx));
  const rim=plate(c,0,-r,0,r,"#ccffff","#437492","#1d2846","#060d1b","#333356");
  const tip=claw?0:r*.57;
  panel(c,rim,[[0,-r*.52],[d*.17,-r],[d*.63,-r*.72],[d,-tip],[d,tip],[d*.32,r],[0,r*.61]],"#040c1c",.011);
  panel(c,"#081827",[[.16*d,-r*.41],[d*.81,-tip*.66],[.38*d,r*.57],[d*.11,r*.25]]);
  line(c,light,.0042,[.12*d,-r*.55],[.4*d,-r*.53],[d*.8,-tip*.77]);
  for(let j=0;j<3;j++)line(c,"#688199",.007,[d*(.18+j*.066),r*.36],[d*(.26+j*.066),r*.9]);
  oval(c,0,0,r*.71,r*.71,"#172839","#77a8c6",.006);
  oval(c,0,0,r*.44,r*.44,"#030b1d",light,.0037);
  oval(c,0,0,r*.18,r*.18,light);
  c.restore();
}
function alien(c,armorLayer,size,x,y,t,light,yaw,show){
  c.save();c.translate(x,y);c.scale(size,size);
  const breathe=.018*Math.sin(2.3*t),chest=.013*Math.sin(1.4*t);
  shine(c,0,.58,.93,.101,"#030619","#050914b2","#07122a00");
  glow(c,0,.58,.6,.05,light);
  // Knees follow the moving thorax while claws stay planted on the deck.
  for(const s of [-1,1]){
    c.save();c.scale(s,1);
    for(let k=0;k<2;k++){
      const f=k===0;
      const a=[.137+s*chest,.10+breathe];
      const b=[(f?.57:.39)+.022*Math.sin(t*2+s+k),f?.039:.187];
      const d=[f?.70:.245,f?.41:.405];
      const foot=[f?.77:.39,f?.553:.579];
      limb(c,a,b,.074,light);limb(c,b,d,.066,light);limb(c,d,foot,.055,light,true);
      limb(c,d,[foot[0]-.073,foot[1]-.01],.034,light,true);
    }
    const shoulder=[.183+s*chest,-.11+breathe];
    const elbow=[.48+.035*Math.cos(t*1.7+s),-.32+.042*Math.sin(t*1.74+s)];
    const wrist=[.71+.015*Math.cos(t*2.1+s),.067+.052*Math.sin(t*2.4+s)];
    limb(c,shoulder,elbow,.084,light);limb(c,elbow,wrist,.068,light);
    limb(c,wrist,[wrist[0]-.17,wrist[1]+.18],.047,light,true);
    limb(c,wrist,[wrist[0]-.052,wrist[1]+.21],.028,light,true);
    c.restore();
  }
  c.translate(chest+yaw*.03,breathe);
  c.drawImage(armorLayer,-.75,-.75,1.5,1.5);
  glow(c,0,-.126,.38,.009+.006*Math.cos(3*t),light);
  if(show){
    c.save();c.globalCompositeOperation="lighter";
    for(let i=0;i<54;i++){
      const yy=(i/54-.5)*1.13;
      const width=(.16+.26*Math.cos(yy*3))*(.93+.1*Math.sin(t*4+i));
      line(c,i%4?"#3aeefa38":"#3aeefa7a",.003,[-width,yy],[width,yy]);
    }
    c.restore();
  }
  c.restore();
}

function texture(w,h,paint){
  const canvas=document.createElement("canvas");
  canvas.width=Math.ceil(w);canvas.height=Math.ceil(h);
  const c=canvas.getContext("2d");paint(c);return canvas;
}
export function create(canvas,{reduced=false}={}){
  const c=canvas.getContext("2d",{alpha:false}),rand=random(73);
  const dust=Array.from({length:133},()=>[rand(),rand(),rand(),rand()]);
  let W,H,sky,body,prev,U,cy,margin,light;
  function render({time,level,pulse,progress,x=0,y=0,playing,frame={}}){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!c||!w||!h)return;
    const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(1300000/(w*h)));
    const tw=Math.ceil(w*ratio),th=Math.ceil(h*ratio);
    if(tw!==W||th!==H||prev!==level){
      W=canvas.width=tw;H=canvas.height=th;prev=level;
      U=Math.min(W*.358,H*.68);cy=H*.454; margin=Math.ceil(U*.044);
      light=[ice,"#6cd8ff","#a88aff","#ffa481","#89ffdc"][level-1]||ice;
      sky=texture(W+margin*2,H+margin*2,k=>interior(k,W+margin*2,H+margin*2,U,cy+margin,level));
      const side=Math.ceil(Math.min(1100,Math.min(W*.553,H*.72)*1.7));
      body=texture(side,side,k=>{
        k.translate(side/2,side/2);k.scale(side/1.5,side/1.5);armor(k,light);
      });
    }
    const t=reduced?0:time,px=reduced?0:Math.sin(t*.43)*.36+x*.55,py=reduced?0:Math.cos(t*.61)*.25+y*.52;
    const cx=W/2+px*margin*.68,center=cy+py*margin*.68;
    c.drawImage(sky,Math.round(cx-W/2)-margin,Math.round(center-cy)-margin);
    const shown=frame.revealed,ambient=!playing&&!shown;
    const mult=ambient?Math.min(W*.536,H*.722):U;
    const lane=k=>cx+(k-1)*.88*U;
    const deck=center+U*.58;
    c.save();c.lineCap="round";c.lineJoin="round";
    // The listening state lights all three receivers in unison. Only after a
    // decision do any of the visible signals depend on the correct passage.
    for(let k=0;k<3;k++){
      const x0=lane(k),y0=deck-U*.056;
      const warn=shown&&level===5&&k!==frame.answer;
      const valid=shown&&k===frame.answer;
      const signal=valid?"#8dffd3":warn?pink:light;
      const hot=warn||valid;
      if(hot){
        glow(c,x0,deck-U*.24,U*.45,U*.97,signal);
        const mark=deck+.05*U;
        c.save();c.translate(x0,mark);
        for(let n=-1;n<=1;n+=2){
          line(c,signal,U*.018,[n*.16*U,-U*.04],[0,-U*.12]);
          if(warn)line(c,signal,U*.018,[n*.16*U,-U*.12],[0,-U*.04]);
        }
        c.restore();
      }
      if(!ambient){
        const radius=U*.219,osc=frame.listening?.41+.44*Math.pow(Math.cos(t*6),2):.36;
        shine(c,x0,y0,.36*U,.086*U,signal+"5f",signal+"18",signal+"00");
        oval(c,x0,y0,radius,.049*U,null,signal,U*.006);
        for(let n=0;n<3;n++){
          const phase=(t*.68+n/3)%1;
          c.globalAlpha=(1-phase)*(hot?.95:osc);
          oval(c,x0,y0,radius*(1+phase*.58),(.045+phase*.039)*U,null,signal,U*.009);
        }
        c.globalAlpha=1;
        if(!shown){
          const r=U*(.117+osc*.018),base=center+.071*U;
          glow(c,x0,base,r*1.9,r*1.9,signal);
          oval(c,x0,base,r,r,"#02121bcc",signal,U*.005);
          for(let n=0;n<16;n++){
            const phi=TAU*n/16+t*.42;
            line(c,signal,U*.005,[x0+Math.cos(phi)*r*.91,base+Math.sin(phi)*r*.91],
              [x0+Math.cos(phi)*r*.78,base+Math.sin(phi)*r*.78]);
          }
          for(let n=0;n<=k;n++){
            const x1=x0+(n-k/2)*r*.35;
            const dy=.29*r*(frame.listening?.9+.69*Math.sin(t*13+n):1);
            line(c,"#d4ffff",.106*r,[x1,base-dy],[x1,base+dy]);
          }
        }
      }
    }
    if(ambient||shown){
      const scale=ambient?mult:U*(frame.far?.41:frame.hunter===1?.815:.658);
      const laneX=ambient?cx+px*.043*U:lane(frame.hunter);
      const lift=ambient?center:deck-.58*scale;
      if(shown&&level===4){
        for(let n=0;n<2;n++){
          const prev=lane(frame.trail[n]),next=lane(frame.trail[n+1]);
          line(c,"#a4fff585",U*.008,[prev,deck+.025*U],[next,deck+.025*U]);
          machine(c,prev,deck+.025*U,U*.013,ice);
        }
      }
      alien(c,body,scale,laneX,lift,t,light,px,shown);
    }
    c.globalCompositeOperation="lighter";
    for(const [a,b,d,offset] of dust){
      c.globalAlpha=.16+.48*d;
      const dx=(a*W+Math.sin(t*.4+offset*8)*d*U*.092+px*U*.096*d+W)%W;
      const dy=(b*H+H-t*U*.024*(.15+d)%H+py*U*.026*d)%H;
      oval(c,dx,dy,(.0015+d*.0025)*U,(.0015+d*.0025)*U,a>.68?"#ffb983":light);
    }
    c.globalAlpha=.41;
    if(!ambient)glow(c,cx,deck+.053*U,W*.55,U*.165,light);
    if(pulse){
      c.globalAlpha=.49*Math.abs(pulse);
      glow(c,cx,deck,W*.55,H*.51,pulse>0?ice:pink);
    }
    c.restore();
    const edge=plate(c,0,0,0,H,"#040915c9","#04091500","#04091500","#04091500","#040915dc");
    blanket(c,W,H,edge);
  }
  return {render,dispose(){sky=body=null;prev=null}};
}
