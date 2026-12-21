// The Vesper terraces. Render the masonry in perspective only when a district
// changes, with separate planes for the sky, parallax, water and living lens.
const tau=Math.PI*2,cos=Math.cos,sin=Math.sin;
const limit=(v,a,b)=>Math.max(a,Math.min(b,v));
const rand=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
function path(c,pts,fill,stroke,lw=1){
  c.beginPath();for(const [x,y] of pts)c.lineTo(x,y);
  if(fill){c.closePath();c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
}
function rect(c,color,x,y,w,h){c.fillStyle=color;c.fillRect(x,y,w,h)}
function grad(g,stops){for(const [t,color] of stops)g.addColorStop(t,color);return g}
function glow(c,x,y,r,color,alpha=1){
  const g=grad(c.createRadialGradient(x,y,0,x,y,r),[[0,color],[.3,color+"86"],[1,color+"00"]]);
  c.save();c.globalAlpha*=alpha;c.globalCompositeOperation="lighter";rect(c,g,x-r,y-r,2*r,2*r);c.restore();
}
function oval(c,x,y,w,h,tilt,fill,stroke,lw=1,start=0,end=tau){
  c.beginPath();c.ellipse(x,y,w,h,tilt,start,end);
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=lw;c.strokeStyle=stroke;c.stroke()}
}
const gradient=(c,a,b,stops)=>grad(c.createLinearGradient(0,a,0,b),stops);
function sky(c,W,H,hue){
  const rng=rand(3795),l=-W/2-26,r=W/2+26,T=-H/2-24;
  rect(c,gradient(c,T,48,[[0,"#04091c"],[.39,"#112b53"],[.69,"#20657d"],[.9,"#d39579"],[1,"#ffd59b"]]),l,T,r-l,H+54);
  glow(c,30,-28,201,"#ef9964",.74);
  glow(c,-100,-114,210,hue,.15);
  for(let i=0;i<770;i++){
    const x=(rng()-.5)*(W+40),y=T*rng(),a=rng()**3;
    rect(c,"#e2ffff"+Math.floor(17+a*222).toString(16),x,y,.45+a*1.2,.6+a);
    if(i%65===0){rect(c,"#c1faff66",x-3,y,7,.66);rect(c,"#fef0d591",x,y-4,.6,10);glow(c,x,y,9,hue,.55)}
  }
  // The archivists kept their calendar by these two moons.
  const dx=-119,dy=Math.max(T+84,-168),rad=Math.min(100,H*.201);
  c.save();c.translate(dx,dy);c.rotate(-.29);
  glow(c,0,0,rad*1.54,"#5a81a2",.45);
  oval(c,0,0,rad*1.6,rad*.174,0,null,"#f3c7a77f",3);
  const sphere=grad(c.createRadialGradient(-rad*.33,-rad*.33,0,-rad*.28,-rad*.33,rad*1.5),[
    [0,"#09172b"],[.69,"#1f4562"],[.79,"#427083"],[.86,"#ffad76"],[1,"#b8e3dd"]]);
  oval(c,0,0,rad,rad,0,sphere,"#a6ffed66",1.2);
  c.save();c.clip();
  for(let j=0;j<114;j++){
    const v=rad*(rng()*2-1);
    rect(c,j%4?"#8ceaff0b":"#111f3512",-rad,v,2*rad,rng()*2);
  }
  c.restore();
  for(let i=0;i<16;i++){
    const t=1.33+rng()*.46;
    oval(c,0,0,rad*t,rad*t*.112,0,null,i%5?"#c69e9253":"#ffdaafba",rng()*1.28+.32,0,Math.PI);
  }
  c.restore();
  const cy=Math.max(T+58,-168);
  glow(c,147,cy,67,"#ffbd88",.33);
  oval(c,147,cy,17,17,0,gradient(c,cy-17,cy+17,[[0,"#4c627e"],[.7,"#da8a6b"],[1,"#fffacc"]]),"#fad5bb",.92);
  for(let i=0;i<38;i++)oval(c,(rng()-.5)*W,-rng()*82,21+rng()*112,rng()*3.4,-.049,"#fff5c616");
  for(let layer=0;layer<3;layer++){
    const pts=[[l,110]];
    for(let x=l;x<r+22;x+=8+rng()*14)pts.push([x,12+layer*12-(.5+.5*Math.sin(x*.049+layer))*29-rng()*15-Math.abs(x)*.11]);
    pts.push([r+22,110]);
    path(c,pts,["#7c6c7988","#65556e99","#26435cbc"][layer]);
  }
  for(let n=0;n<180;n++){
    const x=l+rng()*(r-l),h=10+rng()**2*55,w=3+rng()*16;
    const y=55-h-rng()*33;
    rect(c,n%2?"#153044a8":"#16313eb0",x,y,w,h+40);
    path(c,[[x,y],[x+w*.5,y-w*.85],[x+w,y]],"#22354eac");
    rect(c,"#ffbe7e89",x,y,w,.9);
    for(let j=0;j<7;j++)rect(c,"#ffe0938c",x+rng()*w,y+rng()*h,1.4,1);
  }
  rect(c,gradient(c,-63,67,[[0,"#f4956400"],[.68,"#faa27060"],[1,"#162c49"]]),l,-63,r-l,132);
  rect(c,gradient(c,65,H*.44,[[0,"#547081"],[.19,"#17657b"],[.49,"#0a4159"],[1,"#030f22"]]),l,65,r-l,H+65);
  for(let n=0;n<790;n++){
    const v=rng()**2,x=(rng()-.5)*(W+30),y=66+v*H*.47;
    rect(c,Math.abs(x)<rng()*133?"#ffd17e66":"#75ddd526",x,y,(.8+rng()*15)*(.5+v),.44+v*1.25);
  }
}
function city(c,F,level,frame,front){
  const rng=rand(front?610:721);
  const built=frame.built??3,damage=frame.lost||0;
  // y is altitude. The water is y=0 and all streets share one horizon.
  const p=(x,y,z)=>[x*F/(z+F),10+(116-y)*F/(z+F)];
  const poly=(v,color,rim,lw)=>path(c,v.map(q=>p(...q)),color,rim,lw);
  const line=(a,b,color,lw)=>path(c,[p(...a),p(...b)],null,color,lw);
  const ocean=level>=2||built>=1,leaf=level>=2&&built>=1;
  const hot="#ffc77d",halo="#ffdb9b",cold="#7be9da";
  function box(x,z,y,w,d,h,top="#9b7261",side="#1a3445",slope=0){
    const a=x-w/2,b=x+w/2,t=y+h,near=z-d/2,far=z+d/2;
    const e=slope;
    poly([[a,y,near],[b,y,near],[b-e,t,near+e],[a+e,t,near+e]],side);
    const s=x>0?a:b,k=x>0?e:-e;
    poly([[s,y,far],[s,y,near],[s+k,t,near+e],[s+k,t,far-e]],x>0?"#344053":"#0a1927");
    poly([[a+e,t,far-e],[b-e,t,far-e],[b-e,t,near+e],[a+e,t,near+e]],top);
    line([a+e,t,near+e],[b-e,t,near+e],"#ffc68c8a",.7);
    for(let i=1;i<Math.min(7,w/8);i++){
      const u=i/Math.min(7,w/8);
      line([a+u*w,y,near],[a+e+u*(w-2*e),t,near+e],"#000b1a77",.62);
    }
  }
  function tree(x,y,z,h){
    const [a,b]=p(x,y,z),s=F/(F+z);
    rect(c,"#200f1a",a-.55,b-h*s,1.2,h*s);
    for(let j=0;j<7;j++)oval(c,a+(rng()-.5)*h*s*.69,b-h*s*(.48+rng()*.53),h*s*.21,h*s*.24,0,["#113331","#175246","#357858","#679459"][j%4]);
  }
  function spire(x,z,y,w,h,lit,style=0){
    const d=w*.97;
    box(x,z,y,w,d,h*.19,"#b57756","#142238",w*.082);
    box(x,z,y+h*.19,w*.78,d*.79,h*.56,"#d2a372","#172b3d",w*.105);
    for(let j=0;j<3;j++){
      const l=y+h*(.21+j*.18);
      const a=.39-.033*j;
      line([x-w*a,l,z-d*a],[x+w*a,l,z-d*a],"#bc875c",1.1);
      for(let k=-2;k<=2;k++){
        const tx=x+k*w*.113;
        const color=lit?(rng()<.25?cold:hot):"#071321";
        line([tx,l+h*.047,z-d*a],[tx,l+h*(.065+rng()*.084),z-d*(a-.02)],color,Math.max(.75,w*.049));
      }
    }
    box(x,z,y+h*.75,w*.73,d*.72,h*.044,"#fdc98a","#3e424a");
    box(x,z,y+h*.8,w*.58,d*.58,h*.08,"#ffc791","#1f2433");
    const [a,b]=p(x,y+h*.88,z),s=F/(F+z),r=s*w*.31;
    if(style===1){
      const cap=grad(c.createLinearGradient(a-r,b,a+r,b),[[0,"#1f343d"],[.46,"#327883"],[.89,"#fcb766"],[1,"#fff2ae"]]);
      oval(c,a,b,r,r,0,cap,hot,.83,Math.PI,tau);
      oval(c,a,b,r,r*.12,0,"#7a523d",halo,.72);
    }else{
      const apex=p(x,y+h,z);
      path(c,[[a-r,b],[a+r,b],apex],"#e9a668");
      path(c,[[a-r,b],[a+r*.28,b],apex],"#56392d");
    }
    const peak=y+h+4;
    line([x,y+h*.89,z],[x,peak,z],"#ebb576",.8);
    if(lit){const [u,v]=p(x,peak,z);glow(c,u,v,9*s,hot,.78);rect(c,"#ffffff",u-1,v-1,2,2)}
  }
  function aqueduct(x,z,y,n){
    const step=29;
    for(let j=0;j<n;j++){
      const k=x+j*step;
      box(k,z,0,6,6,y,"#76524c","#121f2e");
      const [a,b]=p(k,y-16,z),[d]=p(k+step,y-16,z),w=d-a;
      c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(a+w/2,b-w*.84,d,b);
      c.lineTo(d,b-w*.55);c.lineTo(a,b-w*.55);c.closePath();c.fillStyle="#172938";c.fill();
      line([k,y,z],[k+step,y,z],hot,1.8);
      if(ocean)line([k,y+1,z],[k+step,y+1,z],cold,1.15);
    }
  }
  if(!front){
    for(let i=0;i<40;i++){
      const z=370-i*7.8,x=(rng()-.5)*1300;
      spire(x,z,0,12+rng()*27,59+rng()*102,Math.abs(x)>90&&i%4<=built,i%3);
    }
    aqueduct(-550,119,65,38);
    for(const sign of [-1,1]){
      const lit=sign<0?built>=1:built>=2;
      const x=sign*192;
      box(x,50,0,130,96,47);
      spire(x+sign*9,39,47,43,lit?153:98,lit,1);
      spire(x-sign*38,3,47,25,86,lit);
      spire(x+sign*53,19,47,24,53,lit);
      if(level>=3&&built>=1)aqueduct(sign===1?81:-197,0,78,4);
      for(let j=0;j<5;j++){
        const z=2-j*15;
        box(x+sign*24,z,j*7,105,24,21);
        if(leaf)for(let n=0;n<9;n++)tree(x+sign*24+(rng()-.5)*96,21+j*7,z,5+rng()*11);
      }
      if(level>=4&&built>=2){
        const [a,b]=p(x+sign*9,204,39);
        path(c,[[a,b],[0,-92]],null,"#7ffffac2",1.4);
        glow(c,a,b,25,cold,.66);
      }
    }
    // Stepped observatory and twin brass pylons behind the main stair.
    for(const sign of [-1,1]){
      const x=sign*93;
      spire(x,25,36,27,159,level>1||built>0);
      spire(x+sign*39,34,16,24,118,level>2||built>=2);
      line([x,202,25],[x,253,25],"#f9c58397",1);
    }
    for(let i=0;i<10;i++){
      const w=172-i*12;
      box(0,0,i*10,w,w*.83,10,"#926652","#152a39",2.65);
      for(const sign of [-1,1])line([sign*17,10+i*10,-w*.415+2.65],[sign*(w/2-4),10+i*10,-w*.415+2.65],i%3===0?cold:hot,1.25);
    }
    box(0,0,100,56,42,4,"#ffd38d","#734837");
    for(const s of [-1,1])spire(19*s,-6,104,11,36,true);
    for(let i=0;i<37;i++){
      const w=19-6*i/37,y=104*i/37,z=-86+1.98*i;
      poly([[-w,y,z],[w,y,z],[w,y,z+2],[-w,y,z+2]],"#c48d65");
      line([-w,y,z],[w,y,z],"#ffdf9a",.75);
    }
    for(const s of [-1,1]){
      line([19*s,0,-86],[13*s,104,-12],hot,1.6);
      if(ocean){
        line([26*s,0,-83],[23*s,71,-29],"#55e9ed",2.2);
        const [a,b]=p(26*s,0,-83);glow(c,a,b,18,cold,.41);
      }
    }
    for(let i=0;i<damage;i++){
      const x=(i%2?1:-1)*(164+i*29);
      for(let j=0;j<18;j++)oval(c,x+j*.8,57-j*4,6+j*.78,9+j*.7,0,"#22142518");
      glow(c,x,57,33,"#ff5b23",.64);
    }
    return;
  }
  // Parallax foreground. Keep the sightline to the heart unobstructed.
  for(const s of [-1,1]){
    for(let i=0;i<4;i++){
      const x=s*(219+30*i);
      box(x,-100-i*17,0,60,60,65+i*4);
      spire(x,-111-i*17,64,26,45+i*12,built>i,1);
    }
    for(let i=0;i<8;i++){
      const x=s*(137-i*8),z=-139-i*27;
      box(x,z,0,110,32,16+i*1.5,"#7b6761","#0b2032");
      if(leaf)for(let j=0;j<7;j++)tree(x+(rng()-.5)*79,16+i*1.5,z,4+16*rng());
      if(i%2===0)spire(x-s*33,z,16+i*1.5,15,22+6*i,true);
    }
  }
}
function orb(c,t,level,hue,pulse,focus){
  c.save();c.translate(0,-88+sin(t*.65)*3);
  const r=71+Math.min(5,level)*2;
  glow(c,0,0,132,hue,.43+Math.max(0,pulse)*.3);
  for(let j=0;j<3;j++)oval(c,0,0,r-j*5,r-j*5,0,null,["#fff0ba","#71472e","#fca760"][j],j?2.2:1.2);
  for(let j=0;j<100;j++){
    const a=t*.07+j*tau/100,u=cos(a),v=sin(a),l=j%5===0?9:4;
    path(c,[[u*(r-l),v*(r-l)],[u*(r-1),v*(r-1)]],null,j%5?"#1e2536":"#fff7c3",j%5?.9:2);
  }
  for(let j=0;j<3;j++){
    const a=t*.17+j*tau/3;
    const q=cos(t*.39+j*1.1)*.68;
    oval(c,0,0,62,1+Math.abs(q)*61,a,null,j===0?"#fff0b7":"#6dffffcc",1.45);
    const u=cos(t*.74+j*2)*62,v=sin(t*.74+j*2)*62*q,x=u*cos(a)-v*sin(a),y=u*sin(a)+v*cos(a);
    glow(c,x,y,10,hue,.82);rect(c,"#ffffff",x-1.4,y-1.4,2.8,2.8);
  }
  const spin=t*.48,pts=[];
  for(let i=0;i<6;i++){
    const a=i*tau/6+spin;
    pts.push([26*cos(a),6.5*sin(a),sin(a)]);
  }
  const faces=pts.map((v,i)=>[v,pts[(i+1)%6]]).sort((a,b)=>a[0][2]+a[1][2]-b[0][2]-b[1][2]);
  for(const [a,b] of faces){
    const g=gradient(c,-41,41,[[0,"#ffffe2"],[.44,a[0]<0?"#ffe295":hue],[1,"#125352"]]);
    path(c,[[0,-41],a,b],a[0]<0?"#135668":g,"#fff6bf",.9);
    path(c,[[0,41],a,b],a[0]<0?hue:"#064454","#bbfffb",.9);
  }
  glow(c,0,-4,44,hue,.55);
  glow(c,0,-41,21,"#fff1b7",.77);
  if(focus)oval(c,0,0,r+9,r+9,0,null,"#cfffff",2,-Math.PI/2,-Math.PI/2+focus*Math.PI);
  c.restore();
}
export function create(canvas,{reduced=false}={}){
  const c=canvas.getContext("2d");
  let W,H,u,w,h,layers=[],key="",last=-1,selected=-1;
  const rng=rand(41),dust=Array.from({length:66},()=>[rng(),rng(),rng()]);
  function build(draw){
    const plane=document.createElement("canvas");
    plane.width=w+Math.ceil(48*u);plane.height=h+Math.ceil(48*u);
    const d=plane.getContext("2d");
    d.translate(plane.width/2,plane.height/2);d.scale(u,u);
    draw(d);return plane;
  }
  return {render({time=0,level=1,pulse=0,x=0,y=0,frame={}}){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if(!width||!height)return;
    const ratio=Math.min(2,devicePixelRatio||1,Math.sqrt(990000/(width*height)));
    const rw=Math.round(width*ratio),rh=Math.round(height*ratio);
    const next=[rw,rh,level,frame.built,frame.lost].join("-");
    const hue=["#55fbe4","#9affbb","#65e8ff","#f5b8ff","#ffd78c"][level-1]||"#83fff0";
    const t=reduced?1.5:time;
    if(next!==key){
      key=next;
      if(w!==rw||h!==rh){canvas.width=w=rw;canvas.height=h=rh}
      u=Math.min(w/469,h/418);W=w/u;H=h/u;
      layers=[build(d=>sky(d,W,H,hue)),build(d=>city(d,542,level,frame,false)),build(d=>city(d,542,level,frame,true))];
    }else if((reduced&&selected===(frame.slots||0))||(!reduced&&time-last<.031&&time>=last))return;
    selected=frame.slots||0;last=time;
    const dx=reduced?0:limit(x,-1,1)*6+sin(t*.2)*3,dy=reduced?0:limit(y,-1,1)*3;
    const layer=(j,z)=>{
      const a=layers[j];
      c.drawImage(a,Math.round((w-a.width)/2+dx*z*u),Math.round((h-a.height)/2+dy*z*u));
    };
    layer(0,.21);
    c.save();c.translate(w/2,h/2);c.scale(u,u);
    for(let i=0;i<55;i++){
      const x=sin(i*8.17+t*.09)*135,y=71+((i*37+t*4)%151);
      rect(c,i%3?"#fbc98263":"#9ffdff78",x,y,2+i%9,.88);
    }
    c.restore();layer(1,.82);
    c.save();c.translate(w/2+dx*u*.82,h/2+dy*u*.82);c.scale(u,u);
    orb(c,t,level,pulse<-.1?"#ff7b58":hue,pulse,frame.slots||0);
    for(const [a,b,v] of dust){
      const x=(a-.5)*W+sin(t*.33+v*11)*9,y=H*(.5-((b+t*(.013+v*.023))%1));
      rect(c,v>.45?"#ffdc98bc":"#8bfffbaa",x,y,.9+v*1.6,.8+v*1.4);
    }
    for(let n=0;n<6;n++){
      const x=(t*11+n*6)%(W+150)-W/2-75,y=-36-n*3+sin(t+n)*4,b=3*sin(t*4+n);
      path(c,[[x-4,y+b],[x,y],[x+4,y+b]],null,"#132037",1.45);
    }
    c.restore();layer(2,1.8);
    const edge=grad(c.createRadialGradient(w*.5,h*.47,0,w*.5,h*.47,Math.hypot(w,h)*.53),[[0,"#04091500"],[.55,"#04091506"],[.81,"#0409158a"],[1,"#040915fb"]]);
    rect(c,edge,0,0,w,h);
    rect(c,gradient(c,0,h,[[0,"#040915a6"],[.18,"#04091500"],[.79,"#04091500"],[1,"#040915d7"]]),0,0,w,h);
  },dispose(){layers=[];key=""}};
}
