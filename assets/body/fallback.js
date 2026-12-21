// Lightweight canvas scene for players without WebGL. Work at a fixed
// illustrated scale and cache the static sky, towers and bridge rails.
const tau=2*Math.PI, clamp=t=>Math.max(0,Math.min(1,t));
const dark="#09152d",joint="#283955",blue="#47ecff",gold="#ffb825",orange="#ff8320",red="#ff5442";
export function createScene(canvas,{reduced=false}={}){
  const front=canvas.getContext("2d",{alpha:false});
  const bg=document.createElement("canvas");
  let c=front,w,h,scale;
  function circle(x,y,r,color){
    c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill();
  }
  function line(x,y,a,b,width,color){
    c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
  }
  function glow(x,y,r,color){
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color+"b0");g.addColorStop(1,color+"00");circle(x,y,r,g);
  }
  function plate(x,y,a,b,color,angle=0,edge=4){
    c.save();c.translate(x,y);c.rotate(angle);
    x=a/2;y=b/2;
    const k=Math.min(18,x*.44,y*.44);
    c.beginPath();c.moveTo(k-x,-y);c.lineTo(x-k,-y);c.lineTo(x,k-y);c.lineTo(x,y-k);
    c.lineTo(x-k,y);c.lineTo(k-x,y);c.lineTo(-x,y-k);c.lineTo(-x,k-y);c.closePath();
    if(!color){
      color=c.createLinearGradient(-x,-y,x*.46,y);
      color.addColorStop(0,"#f6fbff");color.addColorStop(.57,"#c6d6ee");
      color.addColorStop(.58,"#8ea3c7");color.addColorStop(1,"#677da7");
    }
    c.fillStyle=color;c.fill();
    if(edge){c.strokeStyle=dark;c.lineWidth=edge;c.stroke();}
    c.restore();
  }
  function background(){
    const extent=w/scale/2,top=h/scale/2-360;
    bg.width=w;bg.height=h;c=bg.getContext("2d");
    c.setTransform(scale,0,0,scale,w/2,h/2-360*scale);
    const sky=c.createLinearGradient(0,-top,0,588);
    for(const [p,v] of [[0,"#020824"],[.4,"#073781"],[.72,"#2bcbff"],[.95,"#0c2251"]])sky.addColorStop(p,v);
    c.fillStyle=sky;c.fillRect(-extent,-top,2*extent,h/scale);
    let seed=23;
    const next=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    for(let i=0;i<600;i++)circle((next()*2-1)*extent,next()*(382+top)-top,next()*1.6,"#bfe6ff");
    glow(-46,178,316,"#11ccff");
    circle(-46,178,169,"#edffff");
    circle(-46,178,163,"#96d9ff");
    for(let i=0;i<245;i++){
      const a=next()*tau,r=Math.sqrt(next())*147;
      circle(Math.cos(a)*r-46,178+Math.sin(a)*r,next()*15,"#eefbff4a");
    }
    for(let layer=0;layer<3;layer++){
      for(let x=-extent;x<extent;){
        const size=14+next()*18+layer*22;
        const y=422+layer*50-next()*(82+Math.min(1,Math.abs(x)/420)*254);
        const light=next()>.78?"#ffa255":"#4ae0ff";
        c.fillStyle=["#2772aa","#104282","#081937"][layer];
        c.fillRect(x,y,size,720+top-y);c.fillRect(x+size*.3,y-11,size*.4,14);
        line(x+size*.5,y-28,x+size*.5,y-10,1,light);
        line(x,y,x+size,y,2,light);line(x+2,y,x+2,y+143,1,light);
        for(let j=0;j<80;j++){
          c.fillStyle=next()>.5?light:"#3479bd";
          c.fillRect(x+size*(.12+.14*Math.floor(next()*6)),y+9+Math.floor(next()*34)*9,3,4);
        }
        x+=size+4;
      }
    }
    c.beginPath();c.moveTo(0,420);
    for(const s of [1,-1])c.lineTo(s*(300+top)*1.42,721+top);
    c.fillStyle="#0d1c3a";c.fill();
    for(const s of [1,-1]){
      const hue=s>0?blue:orange;
      for(const [end,l,col] of [[1.42,25,dark],[1.42,5,blue],[1.19,11,hue],[1.12,2,"#efffff"],[.55,2,"#243f65"]]){
        line(0,420,(300+top)*s*end,721+top,l,col);
      }
    }
    c=front;
  }
  function draw(g,now){
    const W=canvas.clientWidth,H=canvas.clientHeight;
    if(!W||!H)return;
    const d=Math.min(1.8,window.devicePixelRatio||1,Math.sqrt(800000/(W*H)));
    if(w!==Math.round(W*d)||h!==Math.round(H*d)){
      w=canvas.width=Math.round(W*d);h=canvas.height=Math.round(H*d);
      scale=Math.min(w/576,h/720);background();
    }
    c.setTransform(1,0,0,1,0,0);c.drawImage(bg,0,0);
    c.setTransform(scale,0,0,scale,w/2,h/2-360*scale);
    const live=g?.phase==="play",t=reduced?0:now/1000;
    const f=live?clamp((now-g.since)/(g.deadline-g.since)):0;
    const progress=reduced ? .32 : live?g.beat+f:g.phase==="end"?g.beat+1:t*1.18;
    const swing=Math.sin(progress*Math.PI),lead=Math.cos(progress*Math.PI);
    const hit=!reduced&&g?.last?.damage?clamp(1-(now-g.last.at)/600):0;
    const pick=r=>live?g.picks[r]??(g.players.some(p=>p.role===r&&p.bot)?g.cue[r]:null):null;
    const power=reduced ? .68 : Math.sin(Math.PI*clamp((f-.18)/.82));
    const guard=pick(2)===0?power:0,punch=pick(2)===1?power:0;
    const zap=pick(3)===1?power:0,scan=pick(3)===0?power:0;
    for(let j=1;j<16;j++){
      const z=((j-progress%1)/12)**2*364;
      line(-1.12*z,420+z,1.12*z,420+z,2,"#294067");
    }
    const bob=swing*swing*12+hit*45;
    // Feet move through the same alternating cycle as the crew prompts.
    for(const s of [-1,1]){
      const i=s>0?0:1,x=s*60,hue=i?orange:blue,forward=-lead*s;
      const lift=Math.max(0,s*swing)**2*(pick(i)===1?93:55),base=623+forward*24;
      const y=base-lift;
      glow(x,base,82,hue);line(x,368+bob,x,y-15,63,dark);
      plate(x,432+bob-lift*.44,77,107,null,-s*.09);
      plate(x,y-89,91,118,null);plate(x,y-59,95,18,hue);
      plate(x,y-131,76,74,joint);plate(x,y-130,46,13,hue);
      plate(x,y-13,107+forward*7,60,null);plate(x,y+9,106,11,hue,0,0);
      glow(x,y+9,42,hue);
    }
    c.save();c.translate(swing*10,bob);c.translate(0,290);
    c.rotate(.069*swing+.115*hit);c.translate(0,-290);
    plate(0,308,146,144,joint);
    for(let j=0;j<3;j++)plate(0,330+16*j,111,16,dark);
    plate(0,408,84,36,dark);plate(0,384,163,44,joint);plate(0,384,53,14,gold);
    for(const s of [-1,1]){
      const p=s===1?guard:punch,x=148*s,hand=x+13*s*lead-27*s*p,y=371-31*s*lead-83*p;
      line(x,226,hand,y,66,dark);
      plate(x,221,109,93,null,s*.17);plate(x+27*s,224,24,83,gold,s*.17,0);
      plate(x-9*s,230,33,11,s===1?blue:orange);
      plate(hand,y-15,74,98,null,-s*.11);plate(hand,y-1,75,16,gold);
      plate(hand,y+28,82+30*p,63+31*p,joint);
      for(let j=-1;j<=1;j++)line(hand+j*15,y+12,hand+j*15,y+44,5,dark);
      plate(s*59,258,115,86,null,-.25*s);
      plate(s*72,257,28,11,blue,-.25*s);
    }
    circle(0,272,49,dark);circle(0,272,34,blue);circle(0,272,25,joint);
    circle(0,272,14,"white");glow(0,272,51,blue);
    c.save();c.translate(scan*15,139);c.rotate(.063*lead);
    for(const s of [-1,1]){
      line(s*66,-2,s*78,-64,10,dark);circle(s*78,-65,5,blue);
      circle(s*62,0,25,dark);circle(s*62,0,18,gold);
    }
    plate(0,0,140,111,null);plate(0,-41,27,28,gold,0,0);
    plate(0,5,125,55,dark);plate(0,5,103,25,orange);
    glow(0,5,74,orange);plate(0,5,82,11,"#ffffa8",0,0);
    for(let j=-2;j<=2;j++)line(j*7,40,j*7,48,4,dark);
    c.restore();c.restore();
    if(!live)return;
    const v=reduced ? .41:f;
    if(g.cue[g.beat%2]===1)plate(0,663-84*v,382,12,red);
    if(g.cue[2]===1){
      const x=-204-punch*41;
      plate(x,356,76,151,joint);
      for(let j=-2;j<=2;j++)plate(x,356+j*24,65,16,red,-.28);
      if(punch)glow(-160,331,109*punch,orange);
    }
    if(g.cue[2]===0){
      const x=240-76*v+45*guard;
      plate(x,276,79,28,red,-.2);glow(x+34,268,57,orange);
      if(guard){glow(159,314,113*guard,blue);c.strokeStyle=blue;c.lineWidth=5;c.stroke();}
    }
    if(g.cue[3]===1){
      plate(-196,123,100,41,dark);circle(-196,123,17,red);
      glow(-196,123,54,red);circle(-196,123,9,"white");
      if(zap)line(-196,123,0,145+bob,8*zap,gold);
    }
    if(g.cue[3]===0){
      for(const s of [-1,1])glow(320*s,278,425-236*scan,"#badcff");
      if(scan)line(-236,206,236,206,6*scan,blue);
    }
  }
  return {draw,dispose(){bg.width=bg.height=0;}};
}
