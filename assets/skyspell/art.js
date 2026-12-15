// The wind and sparks are decorative. Scores and hit targets live in the DOM.
export const crown='<svg viewBox="0 0 40 31" fill="currentColor" aria-hidden="true"><path d="M4 25 1 7l11 8 8-13 8 13L39 7l-3 18zm1 2h30v3H5z"/><path fill="#fff9" d="m20 5 3 11-3 5-3-5z"/></svg>';
export const compass=`<svg class="ss-compass" viewBox="0 0 220 220" fill="none" stroke="currentColor" aria-hidden="true">
<circle cx="110" cy="110" r="96" stroke-dasharray="1.1 3.9265" stroke-width="7"/>
<circle cx="110" cy="110" r="101"/><circle cx="110" cy="110" r="89"/><circle cx="110" cy="110" r="67" stroke-dasharray="3 6"/>
${Array.from({length:8},(_,i)=>`<g transform="rotate(${45*i} 110 110)"><path d="M110 2 116 33 110 48 104 33Z" fill="#523422"/><path d="M110 2V48L104 33Z" fill="currentColor"/></g>`).join("")}
</svg>`;
export const wing=`<svg viewBox="0 0 120 43" aria-hidden="true" fill="currentColor">
<path d="M1 2C32 13 90-12 116 34L94 22C57 12 19 25 1 2M21 20C49 25 86 10 111 39 79 20 43 42 21 20M53 35Q80 26 101 42Q77 37 53 35"/>
</svg>`;
export function wind(canvas,reduced){
  const backdrop=canvas.getContext("2d"),overlay=canvas.nextElementSibling.getContext("2d");
  let c=backdrop;
  if(!c||reduced)return {stop(){},burst(){}};
  const motes=Array.from({length:85},()=>[Math.random(),Math.random(),Math.random(),Math.random()]);
  let w,h,frame,last=0,sparks=[];
  function resize(){
    const d=Math.min(1.6,devicePixelRatio);
    w=canvas.clientWidth;h=canvas.clientHeight;
    for(const ctx of [backdrop,overlay]){
      ctx.canvas.width=Math.round(w*d);ctx.canvas.height=Math.round(h*d);
      ctx.setTransform(d,0,0,d,0,0);
    }
  }
  function draw(ms){
    frame=requestAnimationFrame(draw);
    if(ms-last<32)return;
    const dt=Math.min(.06,(ms-last)/1000),t=ms/1000;
    last=ms;
    c=backdrop;c.clearRect(0,0,w,h);
    for(const [x,y,a,p] of motes){
      const u=(x+t*(.006+a*.018))%1*w,v=((y+1-t*.013)%1+1)%1*h+Math.sin(p*9+t*.8)*13;
      c.globalAlpha=.48+.4*Math.sin(t*2+p*7);
      c.fillStyle=a<.5?"#fff7b9":"#fff";
      c.beginPath();c.ellipse(u,v,.6+a*1.6,.6+a*1.6,0,0,7);c.fill();
      if(p>.9)c.fillRect(u-6,v-.4,12,.9);
    }
    c=overlay;c.clearRect(0,0,w,h);
    for(const b of sparks){
      b.age+=dt;b.x+=b.vx*dt;b.y+=b.vy*dt;b.vy+=360*dt;
      c.globalAlpha=Math.max(0,1-b.age/b.life);c.fillStyle=b.color;
      c.save();c.translate(b.x,b.y);c.rotate(b.age*5);
      c.fillRect(-b.r,-b.r,b.r*2,b.r*2);c.restore();
    }
    sparks=sparks.filter(b=>b.age<b.life);
    c.globalAlpha=1;
  }
  resize();
  const observer=new ResizeObserver(resize);observer.observe(canvas);
  frame=requestAnimationFrame(draw);
  return {
    burst(el,side,big=false){
      const bounds=el.getBoundingClientRect(),origin=canvas.getBoundingClientRect();
      for(let i=0;i<(big?70:9);i++){
        const angle=Math.random()*Math.PI*2, speed=(big?320:118)*(.3+Math.random());
        sparks.push({x:bounds.left+bounds.width/2-origin.left,y:bounds.top+bounds.height/2-origin.top,
          vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-72,age:0,life:.45+Math.random()*.34,r:1.2+Math.random()*2,
          color:i%3?side?"#ff855e":"#44efff":"#ffdb69"});
      }
    },
    stop(){observer.disconnect();cancelAnimationFrame(frame);}
  };
}
