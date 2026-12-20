// Software world layers. Expensive atmosphere, cities and celestial lighting
// are rasterised once per viewport. Only nearby scenery moves each frame.
const TAU=2*Math.PI;
export const tint={
  tokyo:['#25dfff','#ff339d','#ee70ab','#412656','#10102a'],
  solar:['#ff653e','#ffc451','#fff5a3','#7e3132','#250f25'],
  europa:['#39baff','#81ffdd','#ebffff','#396e96','#051633'],
  void:['#8765ff','#f851ff','#e1a8ff','#432b76','#120d29']
};
function disk(c,x,y,r,ink){
  c.fillStyle=ink;c.beginPath();c.arc(x,y,r,0,TAU);c.fill();
}
function halo(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+'cc');g.addColorStop(.38,color+'55');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function line(c,ink,weight,...p){
  c.strokeStyle=ink;c.lineWidth=weight;c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.stroke();
}
function skyline(c,w,h,world){
  let seed=41;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const pal=tint[world],sky=c.createLinearGradient(0,0,0,h);
  const colors={
    tokyo:['#060935','#352563','#f4609c','#18163e','#060520'],
    solar:['#1f062e','#921837','#ff862f','#721126','#0b071c'],
    europa:['#031632','#336e9c','#d9fff9','#235084','#071332'],
    void:['#020319','#130c33','#442980','#100b2d','#040413']
  }[world];
  [0,.26,.436,.51,1].forEach((n,i)=>sky.addColorStop(n,colors[i]));
  c.fillStyle=sky;c.fillRect(0,0,w,h);
  const mid=w*.5,unit=Math.min(h,w),r=unit*.163;
  const space=world!=='tokyo';
  for(let i=0;i<(space?480:80);i++){
    const x=w*rand(),y=h*rand(),s=.5+rand()*1.4;
    c.fillStyle=i%7?'#e8eaff88':'#ffeec1';c.fillRect(x,y,s,s);
    if(i%25===0)halo(c,x,y,s*5,'#ccdeff');
  }
  if(world==='tokyo'){
    halo(c,mid,h*.37,unit*.58,'#ff4589');
    disk(c,mid,h*.38,r*.67,'#ffbfac');
    for(let i=0;i<12;i++){
      const y=(i-6)*.094;
      const b=Math.sqrt(.44-y*y)*r;
      c.fillStyle='#ff448a';c.fillRect(mid-b,h*.38+y*r,2*b,r*(.008+i*.004));
    }
    for(let layer=0;layer<3;layer++){
      for(let x=0;x<w;){
        const size=unit*(.03+.05*rand())*(layer+1)*.8;
        const dx=Math.min(1,Math.abs(x+size/2-mid)/w*2.6);
        const y=h*(.41-dx*(.2+layer*.075)*(.28+rand()*.8));
        if(dx>.04+layer*.16){
          const edge=pal[rand()>.5?0:1];
          c.fillStyle=['#633677','#2a1e53','#0c112f'][layer];
          c.fillRect(x,y,size,h);
          c.fillStyle='#07103477';c.fillRect(x,y,size*.24,h);
          c.fillRect(x+size*.31,y-size*.15,size*.49,size*.15);
          line(c,edge,1,x+size*.18,y-size*.35,x+size*.18,y);
          for(let i=0;i<24;i++){
            c.fillStyle=rand()>.35?edge+'77':'#ffffd888';
            c.fillRect(x+size*.31,y+size*(.1+i*.1),size*(rand()>.48?.57:.25),Math.max(.5,size*.02));
          }
          if(layer===2){
            line(c,edge,2,x,y+size*3,x,y,x+size,y);
            const sx=x+size*.25,sy=y+size*.44;
            c.save();c.translate(sx,sy);c.rotate(Math.PI*.5);
            c.shadowColor=edge;c.shadowBlur=9;c.fillStyle=edge;
            c.fillRect(0,-size*.02,size*1.86,size*.42);
            c.shadowBlur=0;c.fillStyle='#190d31';c.textAlign='center';
            c.font='bold '+size*.30+'px sans-serif';
            c.fillText(rand()>.45?'CEREORA':'TOKYO 03',size*.93,size*.30,size*1.72);
            c.restore();
          }
        }
        x+=size+unit*.009;
      }
    }
  }else if(world==='solar'){
    const x=mid+r*.38,y=h*.34;
    halo(c,x,y,r*3,'#ff3918');
    halo(c,x,y,r*1.68,'#ffca42');
    for(let i=0;i<110;i++){
      const a=rand()*TAU,d=r*(1.01+rand()*.18);
      c.strokeStyle=i%3?'#ff920972':'#fff17481';c.lineWidth=1+rand()*1.5;
      c.beginPath();c.arc(x+Math.cos(a)*r*.94,y+Math.sin(a)*r*.94,d-r*.87,0,TAU);c.stroke();
    }
    const sun=c.createRadialGradient(x,y,0,x,y,r);
    for(const [k,v] of [[0,'#ffffdc'],[.67,'#ffec60'],[.92,'#ff9318'],[1,'#fffcca']])sun.addColorStop(k,v);
    disk(c,x,y,r,sun);
    for(let i=0;i<780;i++){
      const a=rand()*TAU,d=r*Math.sqrt(rand())*.96;
      disk(c,x+Math.cos(a)*d,y+Math.sin(a)*d,r*(.005+rand()*.05),i%3?'#fffada40':'#ff520525');
    }
  }else if(world==='europa'){
    const x=mid-r*.57,y=h*.33;
    halo(c,x,y,r*1.8,'#50d4ff');
    c.save();c.translate(x,y);c.rotate(.24);
    disk(c,0,0,r,'#cfe7fa');c.clip();
    for(let i=-55;i<55;i++){
      const v=i*r/55;
      c.fillStyle=['#f2e2d8','#5585af','#aeaecd','#ffbeab'][i*i%7%4]+'a9';
      c.fillRect(-r,v,r*2,rand()*r*.085);
    }
    const shade=c.createLinearGradient(-r,0,r,r*.7);
    shade.addColorStop(0,'#85f6ff14');shade.addColorStop(1,'#153065');
    disk(c,0,0,r,shade);c.restore();
    for(let layer=0;layer<3;layer++)for(let x=-unit*.2;x<w;x+=unit*.089){
      const size=unit*(.14+rand()*.22),v=h*(.46+layer*.1),peak=x+size*rand();
      const top=v-size*(.12+Math.min(.85,Math.abs(peak-mid)/w)*1.6*rand());
      c.fillStyle=['#99d3e4','#4888b1','#153e75'][layer];
      c.beginPath();c.moveTo(x,v);c.lineTo(peak,top);c.lineTo(x+size,v);c.lineTo(x+size,h);c.lineTo(x,h);c.fill();
      c.fillStyle='#dbffffa3';c.beginPath();c.moveTo(peak,top);
      c.lineTo(peak+(x+size-peak)*.7,top*.3+v*.7);c.lineTo(peak,v);c.fill();
    }
  }else{
    const x=mid,y=h*.295,b=r*.66;
    halo(c,x,y,r*2.8,'#7d44fc');
    c.save();c.translate(x,y);c.rotate(-.17);
    for(let i=0;i<162;i++){
      const u=rand(),d=b*(1+u*2.7);
      c.strokeStyle=['#e591ff66','#affeef66','#ff7b5654'][i%3];
      c.lineWidth=.4+rand()*1.5;
      c.beginPath();c.ellipse(0,0,d,b*(.19+.93*(1-u)**4),0,Math.PI,TAU);c.stroke();
      c.beginPath();c.ellipse(0,0,d,b*(.22+.4*(1-u)**3),0,0,Math.PI);c.stroke();
    }
    for(const [size,col] of [[1.09,'#ea85ff'],[1.05,'#ffffeb'],[1.01,'#641978'],[.98,'#020116']])disk(c,0,0,b*size,col);
    for(let i=0;i<52;i++){
      const t=rand();
      c.strokeStyle=i%2?'#ffe5b465':'#fd57f175';c.lineWidth=.35+rand();
      c.beginPath();c.ellipse(0,0,b*(1.4+t*2.37),b*(.12+.16*t),0,0,Math.PI);c.stroke();
    }
    c.restore();
  }
  const mist=c.createLinearGradient(0,h*.395,0,h*.69);
  mist.addColorStop(0,pal[2]+'00');mist.addColorStop(.25,pal[2]+'81');mist.addColorStop(1,pal[4]+'00');
  c.fillStyle=mist;c.fillRect(0,h*.395,w,h*.31);
}
export function background(){
  const back=document.createElement('canvas');
  let last='';
  return function draw(c,w,h,f,cam,still){
    const world=tint[f.world]?f.world:'tokyo';
    const t=still?0:f.time,p=still?0:f.progress;
    const pad=w*.05,full=w+pad*2,unit=Math.min(h,full);
    const key=world+'/'+w+'/'+h;
    if(key!==last){
      const ratio=Math.min(1.55,window.devicePixelRatio||1,Math.sqrt(1120000/(full*h)));
      back.width=Math.ceil(full*ratio);back.height=Math.ceil(h*ratio);
      const sky=back.getContext('2d',{alpha:false});
      sky.setTransform(ratio,0,0,ratio,0,0);skyline(sky,full,h,world);
      last=key;
    }
    const shift=still?0:-cam*pad*.75;
    c.drawImage(back,shift-pad,0,full,h);
    if(world==='tokyo'){
      for(let j=0;j<6;j++){
        const dir=j%2?1:-1,u=(t*(.075+j*.014)+j*.23)%1;
        const x=dir>0?w*u:w*(1-u),y=h*(.21+.031*j);
        const size=unit*(.015+j*.003);
        line(c,j%2?'#ff5db486':'#44f6ff96',1.5,x,y,x-dir*size*3.4,y);
        c.fillStyle='#101739';c.fillRect(x-size/2,y-size*.15,size,size*.27);
        c.fillStyle='#f1ffff';c.fillRect(x-size*.26,y-size*.2,size*.57,size*.09);
      }
      if(!still){
        c.strokeStyle='#c8f9ff52';c.beginPath();c.lineWidth=.75;
        for(let j=0;j<96;j++){
          const x=w*((j*.4129+t*.052)%1),y=h*((j*.637+t*(1.22+j%3*.22))%1);
          c.moveTo(x,y);c.lineTo(x+3,y+unit*.042);
        }
        c.stroke();
      }
    }else if(world==='europa'){
      // Receding crystalline ribs leave a broad sightline across hairpins.
      for(let i=4;i>=0;i--){
        const depth=(i+1-(p*.42)%1),r=unit*.71/(.43+depth*.6);
        const x=w*.5+shift,y=h*.44;
        for(const s of [-1,1]){
          c.save();c.translate(x,y);c.scale(r*s,r);
          c.fillStyle='#133c6e8f';c.beginPath();
          c.moveTo(.9,1);c.lineTo(.78,-.28);c.lineTo(.38,-.64);c.lineTo(.15,-.57);
          c.lineTo(.59,-.23);c.lineTo(.72,.87);c.fill();
          line(c,'#6fe7ff',.021,.72,.68,.59,-.23,.15,-.57);
          line(c,'#dcffff',.006,.72,.68,.59,-.23,.15,-.57);
          line(c,'#a1cdff',.008,.15,-.57,.38,-.64,.78,-.28,.9,.87);
          line(c,'#7ce9ff',.006,.59,-.23,.78,-.28,.72,.68);
          c.restore();
        }
      }
    }else if(world==='solar'){
      if(!still)for(let i=0;i<67;i++){
        const u=((i*.826+t*(.12+i%5*.02))%1);
        const x=w*((i*.618+t*.012)%1),y=h*(.8-u*.69);
        line(c,i%3?'#ffbc4d94':'#fff388',.8+i%3*.52,x,y,x-3,y+unit*.018);
      }
    }else{
      for(let i=0;i<68;i++){
        const d=1-((i*.23+t*.064)%1),a=i*2.46+t*(1.62-d);
        const x=w*.5+shift+unit*(.12+.69*d)*Math.cos(a);
        const y=h*.295+unit*(.108+.4*d)*Math.sin(a);
        c.save();c.translate(x,y);c.rotate(a+t);c.scale(.3+d*1.6,.3+d*1.6);
        c.fillStyle=i%2?'#3f3273':'#190d3a';c.fillRect(-3,-2,6,4);
        line(c,i%2?'#ff8ce4':'#9cbeff',.8,-3,2,-3,-2,3,-2);
        c.restore();
      }
    }
  };
}
