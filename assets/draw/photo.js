// The finish camera only reads the final simulation samples. Pin the nose of
// each car to its actual crossing time between the two 50 ms server ticks.
function sample(frames,id,finish,line,ms){
  let j=1;
  while(j<frames.length-1&&frames[j].ms<ms)j++;
  const a=frames[j-1],b=frames[j],p=a.cars[id],q=b.cars[id];
  const end=Math.min(finish,b.ms),to=b.ms>=finish?line:q[0];
  const t=Math.max(0,Math.min(1,(ms-a.ms)/Math.max(.001,end-a.ms)));
  return [ms>=finish?line:p[0]+(to-p[0])*t,p[1]+(q[1]-p[1])*t];
}

function racer(c,x,y,size,paint,distance){
  c.save();
  c.translate(x,y);
  c.scale(size,size);
  function shape(fill,...points){
    c.fillStyle=fill;c.beginPath();c.moveTo(points[0],points[1]);
    for(let j=2;j<points.length;j+=2)c.lineTo(points[j],points[j+1]);
    c.closePath();c.fill();
  }
  const streak=c.createLinearGradient(-320,0,-138,0);
  streak.addColorStop(0,paint+"00");streak.addColorStop(1,paint);
  shape(streak,-320,-17,-149,-23,-149,-12);
  shape(streak,-250,-4,-155,-10,-150,-5);
  c.fillStyle="#01040be0";c.beginPath();c.ellipse(-82,0,81,5,0,0,2*Math.PI);c.fill();
  c.shadowBlur=12;c.shadowColor=paint;c.fillStyle=paint;c.fillRect(-130,-4,101,2);
  c.shadowBlur=0;
  // Wing, diffuser, sculpted fenders and canopy.
  shape("#080f1e",-163,-33,-151,-33,-135,-19,-146,-20);
  shape(paint,-168,-36,-141,-36,-145,-32,-164,-32);
  shape("#050818",-157,-18,-14,-15,0,-6,-1,-3,-144,-3,-158,-8);
  const hull=c.createLinearGradient(0,-34,0,-4);
  hull.addColorStop(0,"white");hull.addColorStop(.35,paint);hull.addColorStop(1,"#0a142b");
  shape(hull,-158,-22,-136,-29,-113,-29,-91,-38,-75,-38,-50,-26,-25,-24,-4,-14,0,-7,-56,-11,-67,-7,-143,-7);
  shape("#0b162d",-113,-27,-92,-36,-74,-36,-53,-26);
  shape("#82eaff",-91,-36,-74,-36,-57,-28,-71,-30);
  shape("#030619",-100,-22,-69,-21,-87,-9,-95,-9);
  shape(paint,-99,-9,-58,-17,-66,-9,-109,-6);
  shape("#faffff",-89,-8,-59,-13,-66,-10,-99,-6);
  for(const hub of [-125,-35]){
    c.save();c.translate(hub,-12);c.rotate(distance/12);
    for(const [r,color] of [[15,"#050816"],[10,paint],[8,"#152944"],[3,"#c7f8ff"]]){
      c.fillStyle=color;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.fill();
    }
    c.fillStyle="#afeaff";
    for(let k=0;k<6;k++){c.rotate(Math.PI/3);c.fillRect(3,-.6,6,1.2)}
    c.restore();
  }
  c.shadowBlur=11;c.shadowColor="#fc284b";c.fillStyle="#ff3d5a";c.fillRect(-159,-21,12,3);
  c.shadowColor="#67faff";shape("#e0ffff",-23,-19,-6,-14,-4,-11,-16,-14);
  c.restore();
}

function camera(canvas,s,side,ids){
  const c=canvas.getContext("2d");
  if(!c)return;
  const [a,b]=ids.map(id=>s.players[id]),finish=a.finish;
  const ink=({tokyo:"#ff518e",solar:"#ff9d34",europa:"#57f4ff",void:"#ae7eff"})[s.world]||"#64edff";
  const at=(id,ms)=>sample(s.photo,id,s.players[id].finish,s.built,ms);
  const gap=s.built-at(ids[1],finish)[0];
  // Separate timing lanes keep both noses visible when cars overlap.
  const lanes=ids.slice().sort((i,j)=>at(i,finish)[1]-at(j,finish)[1]);
  return ms=>{
    const w=Math.max(360,canvas.clientWidth),h=286;
    const ratio=Math.min(2,window.devicePixelRatio||1),rw=Math.round(w*ratio),rh=Math.round(h*ratio);
    if(canvas.width!==rw||canvas.height!==rh){canvas.width=rw;canvas.height=rh}
    c.setTransform(rw/w,0,0,rh/h,0,0);
    const line=Math.round(w*.79),scale=w/Math.max(4.4,2.3+gap*1.9);
    const freeze=ms>=finish;
    const bg=c.createLinearGradient(0,0,0,h);
    bg.addColorStop(0,"#0a1024");bg.addColorStop(.39,ink+"42");bg.addColorStop(1,"#050918");
    c.fillStyle="#050b1c";c.fillRect(0,0,w,h);
    c.fillStyle=bg;c.fillRect(0,0,w,h);
    // Light fence, lane markers, and finish transponder.
    for(let x=0;x<w;x+=14){
      c.fillStyle=ink+"44";c.fillRect(x,0,2,50);c.fillRect(x+6,0,2,50);
    }
    c.fillStyle="#04101de0";c.fillRect(0,0,w,46);
    c.fillStyle=ink;c.fillRect(0,46,w,2);c.fillRect(0,260,w,2);
    c.fillStyle="#121f36";c.fillRect(0,53,w,200);
    for(let y=55;y<258;y+=3){
      c.fillStyle="#ffffff05";c.fillRect(0,y,w,1);
    }
    for(let x=line-45;x>-45;x-=45){
      c.fillStyle="#bfd9ff40";c.fillRect(x,154,26,1);
    }
    for(let k=0;k<26;k++)for(let j=0;j<3;j++){
      c.fillStyle=(k+j)%2?"#080c1a":"#e4faff8f";
      c.fillRect(line+j*8,50+k*8,8,8);
    }
    c.font="italic 900 19px system-ui";c.textAlign="left";c.fillStyle="#fff";
    c.fillText("PHOTO FINISH",13,30);
    c.font="bold 15px monospace";c.fillStyle="#c5faff";c.textAlign="right";
    c.fillText((ms/1000).toFixed(3)+" s",w-14,29);
    for(const [row,id] of lanes.entries()){
      const p=s.players[id],y=138+row*100,[z,lateral]=at(id,ms);
      const x=line-(s.built-z)*scale;
      racer(c,x,y+lateral*4,Math.min(1.42,w/424),p.color,z*scale);
      c.textAlign="left";c.font="800 15px system-ui";c.fillStyle=p.color;
      c.fillText(p.name+(id===side?" · You":""),12,y-59);
      if(freeze){
        c.textAlign="right";c.fillStyle="#fff";c.font="bold 15px monospace";
        c.fillText((p.finish/1000).toFixed(3)+" s",line-10,y-59);
      }
    }
    c.shadowBlur=12;c.shadowColor="#6cfaff";c.fillStyle="#f7ffff";c.fillRect(line-1,42,2,224);c.shadowBlur=0;
    c.font="bold 12px monospace";c.fillStyle="#bfecff";c.textAlign="left";
    c.fillText(freeze?"AT THE LINE":"SLOW MOTION",13,278);
    c.textAlign="right";c.fillStyle="#ffcd68";
    c.fillText(freeze?(a.finish===b.finish?"DEAD HEAT":(b.finish-a.finish)+" ms GAP"):"FINISH CAM",w-14,278);
  };
}

export function photoFinish(parent,s,side,reduced,signal){
  const frames=s.photo,ids=s.ranking?.slice(0,2),results=parent.querySelector(".dd-results");
  if(!results||!frames?.length||frames.length<2||ids?.length!==2||signal?.aborted)return;
  const [a,b]=ids.map(id=>s.players[id]),gap=b.finish-a.finish;
  if(!a.finish||!b.finish||gap<0||gap>400||frames[0].ms>=a.finish)return;
  const verdict=gap?`${a.name} by ${gap} ms`:"Dead heat";
  const replay=document.createElement("button");
  replay.type="button";
  replay.textContent=(reduced?"Photo finish":"Replay finish")+" · "+verdict;
  replay.style.color="var(--ice)";
  results.insertBefore(replay,results.querySelector("[data-dd=again]"));
  function show(){
    if(!replay.isConnected||signal?.aborted||document.querySelector("dialog[open]"))return;
    const dialog=document.createElement("dialog");
    dialog.setAttribute("aria-label","Photo finish. "+verdict);
    dialog.style.cssText="margin:auto;padding:0;width:min(94vw,840px);max-width:none;max-height:95dvh;border:1px solid #81e8ff8f;border-radius:18px;background:#050b1c;color:white;box-shadow:0 0 0 100vmax #01081acd,0 20px 64px #0009;";
    const canvas=document.createElement("canvas"),bar=document.createElement("div"),skip=document.createElement("button");
    canvas.style.cssText="display:block;width:100%;height:auto;max-height:calc(95dvh - 70px)";
    canvas.setAttribute("aria-hidden","true");
    bar.style.cssText="display:flex;align-items:center;justify-content:space-between;gap:6px;padding:10px 14px;font-weight:800;";
    skip.type="button";skip.textContent=reduced?"Done":"Skip";
    skip.style.cssText="color:#071127;background:#7eeaff;min-width:80px;";
    const message=document.createElement("span");
    bar.append(message,skip);dialog.append(canvas,bar);parent.append(dialog);
    const draw=camera(canvas,s,side,ids);
    if(!draw||!dialog.showModal){dialog.remove();return}
    let raf,closed=false;
    function close(){
      if(closed)return;
      closed=true;cancelAnimationFrame(raf);
      signal?.removeEventListener("abort",close);
      if(dialog.open)dialog.close();
      dialog.remove();
    }
    signal?.addEventListener("abort",close,{once:true});
    skip.addEventListener("click",close);dialog.addEventListener("close",close);
    dialog.showModal();
    const start=performance.now(),span=Math.min(600,a.finish-frames[0].ms);
    message.textContent=reduced?verdict:"Finish camera";
    if(reduced){draw(a.finish);return}
    function play(now){
      if(!dialog.isConnected||!dialog.open||now-start>3100){close();return}
      const progress=Math.min(1,Math.max(0,(now-start)/1840));
      draw(a.finish-span*(1-progress)*(1-progress*.65));
      if(progress===1&&skip.textContent==="Skip"){
        message.textContent=verdict;skip.textContent="Done";
      }
      raf=requestAnimationFrame(play);
    }
    play(start);
  }
  replay.addEventListener("click",show);
  if(!reduced)show();
}
