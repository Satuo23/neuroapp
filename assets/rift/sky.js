// The sky is an independent canvas. It never handles clicks or advances the match.
const TAU=2*Math.PI, colors=["#66f6ff","#ff9348"];
function jewel(c,r,t){
  // Two faceted antiprisms, rotated and projected into the orrery.
  const points=[[0,-.69,0],[0,.69,0]], faces=[];
  for(const y of [-.2,.2])for(let i=0;i<6;i++){
    const a=t+i*TAU/6+y;
    points.push([Math.cos(a)*.39,y,Math.sin(a)*.39]);
  }
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    faces.push([0,i+2,j+2],[i+2,i+8,j+2],[j+2,i+8,j+8],[1,j+8,i+8]);
  }
  const depth=f=>f.reduce((sum,i)=>sum+points[i][2],0);
  c.save();c.scale(r,r);c.lineWidth=.01;
  for(const f of faces.sort((a,b)=>depth(a)-depth(b))){
    c.beginPath();
    for(const i of f){
      const [x,y,z]=points[i];
      c.lineTo(x/(1-z*.38),y/(1-z*.38));
    }
    c.closePath();
    const side=f.reduce((sum,i)=>sum+points[i][0],0);
    const light=54+26*Math.sin(t*2+f[1]*5.2+f[2])+(f[0]===0?13:0);
    c.fillStyle=`hsl(${side<0?193-side*32:274+side*98} 94% ${light}%)`;
    c.fill();c.strokeStyle="#efffffac";c.stroke();
  }
  c.restore();
}
export function ignite(canvas,reduced){
  const c=canvas.getContext("2d");
  if(!c)return {stop(){},power(){},pulse(){}};
  let w,h,r,frame,last=0,charge=[0,0],win=-1,until=0,sparks=[];
  const stars=Array.from({length:88},(_,i)=>[Math.random(),Math.random(),.5+Math.random()*1.4,i*3.8]);
  function resize(){
    w=canvas.clientWidth;h=canvas.clientHeight;
    const d=Math.min(2,window.devicePixelRatio||1);
    canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
    r=Math.min(w*.109,h*.3);
    c.setTransform(d,0,0,d,w*d/2,h*d*.48);
    draw(reduced?0:performance.now());
  }
  function glow(x,y,size,color,alpha){
    const g=c.createRadialGradient(x,y,0,x,y,size);
    g.addColorStop(0,color);g.addColorStop(1,color+"00");
    c.globalAlpha=alpha;c.fillStyle=g;c.fillRect(x-size,y-size,2*size,2*size);c.globalAlpha=1;
  }
  function arc(rad,start,end,color,width){
    c.beginPath();c.arc(0,0,rad,start,end);
    c.strokeStyle=color;c.lineWidth=width;c.stroke();
  }
  function stream(side,t){
    const dir=side?1:-1,start=w*(side?.184:.205)*dir,tip=dir*r*.79,heat=charge[side];
    const color=colors[side];
    c.save();
    const grad=c.createLinearGradient(start,0,tip,0);
    grad.addColorStop(0,color+"00");grad.addColorStop(.38,color);grad.addColorStop(1,"#ffffff");
    for(let i=0;i<4;i++){
      c.beginPath();
      for(let j=0;j<=36;j++){
        const f=j/36;
        c.lineTo(start+(tip-start)*f,h*.05*(1-f)+Math.sin(Math.PI*f)*r*(.115*Math.sin(t*4-i+f*8)+.06*(i-1.5)));
      }
      c.strokeStyle=grad;
      c.lineWidth=i===0?r*(.07+heat*.08):Math.max(1,r*(.009+heat*.018));
      c.globalAlpha=i===0?.15+heat*.15:.26+heat*.65;c.stroke();
    }
    for(let i=0;i<7;i++){
      const f=(i/7+t*.65)%1;
      glow(start+(tip-start)*f,h*.05*(1-f)+Math.sin(Math.PI*f)*r*.115*Math.sin(t*4+f*8),r*.065,color,.45+heat*.45);
    }
    c.restore();
  }
  function draw(ms){
    if(!r)return;
    const t=ms/1000,dt=Math.min(.05,(ms-last)/1000),burst=Math.max(0,(until-ms)/1000);
    last=ms;c.clearRect(-w,-h,w*2,h*2);
    c.save();c.globalCompositeOperation="lighter";
    for(const [x,y,s,p] of stars){
      c.fillStyle=x<.5?"#9cedff":"#ffbf97";c.globalAlpha=.5+.38*Math.sin(p+t*2);
      c.fillRect((x-.5)*w,((y+t*.03)%1-.48)*h,s,s*1.5);
    }
    for(const i of [0,1]){
      glow(w*(i?.238:-.237),-.072*h,.085*h,colors[i],.32+charge[i]*.25);
      stream(i,t);
    }
    glow(0,0,r*1.75,"#7152ff",.4);
    if(burst&&win>=0)glow(0,0,r*(1.35+burst),colors[win],burst*.6);
    c.restore();
    c.fillStyle="#060920ea";c.beginPath();c.arc(0,0,r*.78,0,TAU);c.fill();
    for(let i=0;i<2;i++){
      const a=i?-.5*Math.PI:.5*Math.PI;
      c.shadowColor=colors[i];c.shadowBlur=9;
      arc(r*.79,a+.03,a+Math.PI-.03,colors[i],1.4+charge[i]*2);
      arc(r*.9,a+.08,a+Math.PI-.08,colors[i]+"aa",1);
      c.shadowBlur=0;
    }
    arc(r*1.04,0,TAU,"#efcc8972",1);
    c.save();c.rotate(t*.15);
    for(let i=0;i<60;i++){
      c.rotate(TAU/60);c.fillStyle=i%5?"#ffedb391":"#fff3cc";
      c.fillRect(-.8,r*.94,1.6,r*(i%5?.03:.09));
    }
    c.restore();
    for(let i=0;i<6;i++){
      const a=i*TAU/6-t*.23;
      c.save();c.translate(Math.cos(a)*r*1.04,Math.sin(a)*r*1.04);c.rotate(a+Math.PI/4);
      c.fillStyle="#ffdc91";c.fillRect(-r*.04,-r*.04,.08*r,.08*r);c.restore();
    }
    glow(0,0,r*.92,"#7768fa",.46);
    jewel(c,r,t*.86);
    glow(0,-r*.69,r*.18,"#ffffff",.84);
    // The crystal takes on the leading spirit's hue as the gap grows.
    const lead=charge[0]-charge[1];
    if(lead){
      c.save();c.globalCompositeOperation="lighter";
      glow(0,0,r*.87,colors[lead>0?0:1],Math.abs(lead)*.64);
      c.restore();
    }
    for(const p of sparks){
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*h*.35;p.life-=dt;
      if(p.life<=0)continue;
      c.globalAlpha=Math.min(1,p.life*3);c.strokeStyle=p.color;c.lineWidth=p.size;
      c.beginPath();c.moveTo(p.x,p.y);c.lineTo(p.x-p.vx*.028,p.y-p.vy*.028);c.stroke();
    }
    sparks=sparks.filter(p=>p.life>0);c.globalAlpha=1;
  }
  function loop(ms){
    if(ms-last>=31)draw(ms);
    frame=requestAnimationFrame(loop);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);resize();
  if(!reduced)frame=requestAnimationFrame(loop);
  return {
    power(levels){charge=levels;if(reduced)draw(0);},
    pulse(side,won=false){
      if(reduced)return;
      if(won){win=side;until=performance.now()+1000;}
      for(let n=0;n<(won?78:10);n++){
        const a=Math.random()*TAU,v=h*(.15+Math.random()*(won?1.3:.4));
        sparks.push({x:won?0:(side?1:-1)*r*.85,y:0,vx:v*Math.cos(a),vy:v*Math.sin(a),
          size:.9+Math.random()*2,life:(won?.42:.19)+Math.random()*.42,color:n%4?colors[side]:"#ffedb8"});
      }
    },
    stop(){cancelAnimationFrame(frame);observer.disconnect();}
  };
}
