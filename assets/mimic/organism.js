// The Mimic. Build the folded cortex, dendrites, light paths and suspended
// spores once. All levels use the same five draw calls, with no texture loads.
import * as T from "../hangar/three.js";

const TAU=Math.PI*2, {sin,cos,sqrt,abs}=Math;
const colors=[
  [0x2df8ff,0x7049ff,0xffc779],
  [0x4fffb7,0x168aff,0xffe98b],
  [0xff67e1,0x5445ff,0x73ffff],
  [0xff725d,0xa51b80,0xffe290],
  [0xb7efff,0x942aff,0xffca94]
];
const head=`
  uniform vec3 lightA,lightB,gold;
  uniform float t,energy,pulse,level,alarm,focus,xray,mirror,scanning,pixel;
  uniform float gain[6];
  const float pi=3.14159265;
  float sat(float x){return clamp(x,0.,1.);}
  float sq(float x){return x*x;}
  float glow(float x,float w){return w/(w+x*x);}
  float sector(vec2 p){return mod(floor(atan(p.y,p.x+.00001)*.95493+6.5),6.);}
  float activity(float i){return gain[int(clamp(i,0.,5.))];}
  float selected(float i){return 1.-step(.45,abs(i-focus));}
  vec3 tint(vec3 rgb){
    vec3 hue=pulse<0.?vec3(1.,.17,.28):vec3(.27,1.,.77);
    return mix(rgb,hue,abs(pulse)*.57);
  }`;
const spaceV=`
  varying vec2 point;
  void main(){
    point=position.xy*vec2(1./projectionMatrix[0][0],1./projectionMatrix[1][1])*5.;
    gl_Position=vec4(position.xy,.99999,1.);
  }`;
const spaceF=head+`
  varying vec2 point;
  float hash(vec2 p){
    vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float mist(vec2 p){
    vec2 v=fract(p),a=floor(p);
    v=v*v*(3.-2.*v);
    return mix(mix(hash(a),hash(a+vec2(1.,0.)),v.x),
      mix(hash(a+vec2(0.,1.)),hash(a+1.),v.x),v.y);
  }
  void main(){
    vec2 p=point;
    float r=length(p);
    float air=mist(p*2.+.027*t);
    float dust=mist(p*7.+air)+.4*mist(p*18.+air);
    float gas=air*.53+.47*dust;
    float rim=glow(length(p*vec2(.83,1.))-.91,.147);
    float side=smoothstep(-1.2,1.1,p.x-.28*p.y+gas*.46);
    vec3 hue=mix(lightB,lightA,side);
    vec3 ink=vec3(.009,.021,.061);
    ink+=hue*(rim*(.072+.21*gas)+.044*glow(r,.97));
    ink+=lightB*glow(p.y+p.x*.48+.5*gas,.075)*gas*gas*.22;
    ink+=gold*glow(r-1.24,.012)*alarm*.048*gas;
    ink+=tint(hue)*glow(p.y+.09,.00095)*glow(r,1.4)*.2;
    ink+=.013*hash(gl_FragCoord.xy);
    gl_FragColor=vec4(ink,1.);
  }`;

// Slightly compress the inner face of each hemisphere into the central
// fissure. Both the shell and its surface filaments sample this same field.
function organ(x,y,z,s,layer=0){
  const q=x+s*.09*sin(5*y+.48)*cos(z*4);
  const a=5.1*q+2.7*y-3.1*z+1.43*sin(4*z+3*y)+.41*cos(8*y-5*x);
  const b=6.5*y+5.5*z+2*sin(4*x-1.4*z)+.57*sin(7*x+q*3-y*3);
  const ridge=Math.min(abs(sin(a+1.43*cos(b*.53))),.29+abs(sin(b)));
  const g=1-Math.exp(-ridge*ridge*6.4);
  const r=.879+.118*g+.018*sin(7*x+9*y-3*z)+layer;
  const u=.5+x*.5;
  return [
    s*(.025+1.15*r*u*(.33+.67*u)*(1+.08*y)+.011*sin(8*y+2*z)),
    .145+r*(.83*y-.07*x-.02*z+.055*z*z),
    r*(.82*z+.09*y+.024*cos(y*7)),g
  ];
}
function cortex(){
  const xyz=[],fold=[],idx=[],bands=75,steps=120;
  for(const side of [-1,1]){
    const base=fold.length;
    for(let i=0;i<=bands;i++){
      const a=Math.PI*i/bands;
      for(let j=0;j<steps;j++){
        const b=TAU*j/steps;
        const [x,y,z,v]=organ(cos(a),sin(a)*sin(b),sin(a)*cos(b),side);
        xyz.push(x,y,z);fold.push(v);
        if(i===bands)continue;
        const m=base+i*steps+j,n=base+i*steps+(j+1)%steps;
        if(side>0)idx.push(m,n,m+steps,n,n+steps,m+steps);
        else idx.push(m,m+steps,n,n,m+steps,n+steps);
      }
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("fold",new T.Float32BufferAttribute(fold,1));
  geo.setIndex(idx);geo.computeVertexNormals();
  return geo;
}
const motion=head+`
  vec3 bend(vec3 p){
    float id=sector(p.xy),w=activity(id);
    float b=sin(1.45*t+.84*p.y)*.013+abs(pulse)*.028;
    float a=atan(p.y,p.x);
    // Each species grows a different silhouette. Retain the roots of its
    // sensory filaments on the cortex when the membranes dilate.
    float l=level;
    float ripple=l<1.5?0.:l<2.5?.043*cos(4.*a-t*.34):
      l<3.5?.052*sin(5.*a+t*.42):l<4.5?.082*cos(8.*a-.43*t):
      .052*cos(6.*a)+.07*(w-.5);
    float size=1.+b+ripple*length(p.xy)*.85;
    p.xy*=size;
    p.z+=.027*sin(p.y*5.+t)*cos(p.x*4.);
    return p;
  }`;
const skinV=motion+`
  attribute float fold;
  varying float ridge;
  varying vec3 n,p;
  void main(){
    vec3 pos=bend(position);
    n=normalMatrix*normal;p=pos;ridge=fold;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`;
const skinF=head+`
  varying float ridge;
  varying vec3 n,p;
  void main(){
    vec3 N=normalize(n);
    float id=sector(p.xy),hit=selected(id),w=activity(id);
    vec3 key=normalize(vec3(-.72,.79,.56));
    float shine=sat(dot(N,key));
    float glossy=pow(sat(dot(N,normalize(key+vec3(0,0,1)))),24.);
    float fresnel=pow(1.-abs(N.z),2.);
    float irid=.5+.5*sin(6.*N.y+7.*N.z+5.*p.y+t*.46);
    float vein=sin(p.y*28.+cos(26.*p.z+sin(11.*p.x))*2.+6.*p.x);
    float edge=smoothstep(.74,1.02,length((p.xy-vec2(0.,.14))*vec2(.82,1.05)));
    vec3 diff=mix(lightB,lightA,sat(.44+.51*p.x+.16*irid-.19*p.y));
    vec3 tone=vec3(.009,.018,.057)+diff*(.035+.08*w+.14*shine)*(.2+.8*ridge);
    tone+=lightA*(.1+.085*irid)*glossy+vec3(.36,.44,.47)*glossy;
    tone+=mix(diff,lightA,irid*.42)*fresnel*(.18+.62*edge+.11*ridge);
    tone+=diff*glow(ridge-.165,.004)*(.19+.086*vein+.1*energy);
    tone+=gold*(.024+.062*alarm)*glow(ridge-.03,.004);
    tone+=diff*glow(vein+.26,.0035)*.16;
    tone+=mix(lightA,lightB,irid)*(.025+.084*ridge);
    tone+=lightA*glow(ridge-.62,.014)*(.054+.067*irid);
    float beam=glow(p.y-.95*sin(t*1.43),.0016)*scanning;
    tone+=lightA*beam*.32+gold*hit*.11;
    tone*=1.-.32*exp(-abs(p.x)*15.);
    gl_FragColor=vec4(tint(tone),1.);
  }`;

// Two batches share the same deformation and travelling electrical waves.
// The last attribute tags surface axons, tendrils, orbits, dust and X-ray.
function fibers(){
  const lines=[],lineCode=[],points=[],pointCode=[];
  let seed=202621;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function bead(p,r,hue,phase,tag){
    points.push(p[0],p[1],p[2]);pointCode.push(r,hue,phase,tag);
  }
  function strand(trace,steps,hue,phase,tag,spacing=0){
    let a=trace(0);
    for(let j=1;j<=steps;j++){
      const u=j/steps,b=trace(u);
      lines.push(...a.slice(0,3),...b.slice(0,3));
      lineCode.push((j-1)/steps,hue,phase,tag,u,hue,phase,tag);
      if(spacing&&j%spacing===0)bead(b,.042+.053*rand(),hue,phase+u,tag);
      a=b;
    }
  }
  for(const s of [-1,1]){
    const neurons=[];
    for(let k=0;k<330;k++){
      const x=rand()*2-1,a=rand()*TAU,r=sqrt(1-x*x);
      const v=new T.Vector3(x,r*sin(a),r*cos(a));
      const p=organ(v.x,v.y,v.z,s,.057);
      const h=rand(),phase=rand();
      bead(p,k%11?.048+.065*rand():.21,h,phase,0);
      neurons.push(v);
    }
    for(let i=0;i<neurons.length;i++){
      const a=neurons[i],links=[];
      for(let j=i+1;j<neurons.length;j++){
        const d=a.distanceToSquared(neurons[j]);
        if(d<.082)links.push({b:neurons[j],d});
      }
      for(const {b} of links.sort((p,q)=>p.d-q.d).slice(0,4)){
        const h=rand(),phase=rand();
        strand(u=>{
          const v=a.clone().lerp(b,u).normalize();
          return organ(v.x,v.y,v.z,s,.057+.062*sin(u*Math.PI));
        },4,h,phase,0);
      }
    }
    // Streaming golden axon bundles curl under the brain into the stem.
    for(let i=0;i<35;i++){
      const k=i/35,m=rand(),z=.48*rand(),phase=rand();
      strand(u=>[
        s*(.025+.5*k*(1-u)+.053*sin(8*u+3*k)+.26*sin(4*u+.3)*u*m),
        -.15-(.77+.22*m)*u+.155*k*k,
        .45+z*(1-u)-.59*u+.085*sin(u*7+5*k)
      ],40,rand(),phase,1,i%3?0:9);
    }
    // A fan of fine, swept sensory whiskers on each side.
    for(let j=0;j<22;j++){
      const k=j/21;
      strand(u=>[
        s*(.8+.53*u-.14*u*u+.21*sin(u*4.6+k)*u+.15*k),
        -.12+.47*k+(.15+.58*k)*sin(u*4.9-.4)*u-.31*u,
        -.23+.31*k+.39*cos(5.5*u)
      ],42,rand(),rand(),1,j%5?0:10);
    }
  }
  for(let i=0;i<6;i++){
    const a=i*TAU/6;
    const v=[.538*cos(a),.145+.548*sin(a),.78];
    bead(v,.29,.96,i*.143,5);
    for(let j=0;j<14;j++){
      const b=TAU*j/14,r=.09+.08*rand();
      strand(u=>[
        v[0]+u*r*cos(b)+.018*sin(10*u+b)*u,
        v[1]+u*r*sin(b)+.019*sin(13*u+3*b)*u,v[2]-.15*u
      ],8,rand(),rand(),0);
    }
  }
  for(let i=0;i<5;i++){
    const angle=(i%2?1:-1)*(.17+i*.151);
    const r=1.38+.046*i;
    strand(u=>{
      const a=TAU*u;
      return [r*(cos(a)*cos(angle)-.34*sin(a)*sin(angle)),r*(cos(a)*sin(angle)+.34*sin(a)*cos(angle)),r*.78*sin(a)];
    },168,rand(),rand(),2,7);
  }
  for(let i=0;i<1340;i++){
    const a=TAU*rand(),r=1.1+rand()**2*3;
    bead([r*cos(a),r*sin(a)*.82,(rand()-.5)*3.4],.008+rand()**3*.049,rand(),rand(),3);
  }
  // Dendritic trees are revealed when diving inside the shell. A fork keeps
  // its attachment point on the parent even when the cell flexes.
  function sprout(a,d,r,depth){
    const b=[a[0]+r*cos(d),a[1]+r*sin(d),a[2]+(rand()-.45)*.8*r];
    const amp=(rand()-.5)*r*.56;
    strand(u=>[
      a[0]+(b[0]-a[0])*u+amp*sin(u*TAU)*sin(d),
      a[1]+(b[1]-a[1])*u-amp*sin(u*TAU)*cos(d),a[2]+u*(b[2]-a[2])
    ],9,rand(),rand(),4,depth===0?3:6);
    bead(b,depth?.15:.08,rand(),rand(),4);
    if(depth){
      sprout(b,d+rand()*.72,r*.68,depth-1);
      sprout(b,d-rand()*.82,r*.74,depth-1);
    }
  }
  for(let i=0;i<20;i++)sprout([0,.03,.46],i/20*TAU,.39+.21*rand(),3);
  const build=(pos,code)=>{
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("signalData",new T.Float32BufferAttribute(code,4));
    return g;
  };
  return [build(lines,lineCode),build(points,pointCode)];
}

const fiberV=motion+`
  attribute vec4 signalData;
  varying vec4 light;
  void main(){
    float u=signalData.x,c=signalData.y,phase=signalData.z,tag=signalData.w;
    vec3 p=position;
    float id=sector(vec2(p.x,p.y-.145));
    float power=activity(id),chosen=selected(id);
    float alpha=1.;
    if(tag<1.5||tag>4.5){
      p=bend(p);
      if(tag>.5&&tag<1.5){
        float distanceFromRoot=smoothstep(.3,1.1,length(p.xy));
        p.x+=distanceFromRoot*.075*sin(1.7*t+6.*p.y+3.*p.x);
        p.y+=distanceFromRoot*.062*sin(t+6.*p.x-p.z);
        p.y-=distanceFromRoot*alarm*.073;
        alpha=.64+.47*alarm;
      }
      if(tag<.5)p.z+=smoothstep(.1,.48,p.z)*.077;
      if(tag>4.5)p.z+=.073+.034*sin(2.*t+phase*13.);
      alpha*=1.-.85*xray;
    }else if(tag<2.5){
      float a=.08*t*(.5+c);
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      alpha=.24+.32*alarm+.14*mirror;
    }else if(tag<3.5){
      float a=.02*t*(.7+phase);
      p.xy=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xy;
      p.z+=.2*sin(t*.7+44.*phase);
    }else{
      alpha=xray;
      p.xy+=.024*sin(6.*p.yx+t*1.06)*length(p.xy);
    }
    vec4 pos=modelViewMatrix*vec4(p,1.);
    float depth=smoothstep(-6.32,-4.26,pos.z);
    float tick=t*(.31+.24*c+.22*alarm)+phase;
    float sweep=glow(p.y-.95*sin(t*1.43),.002)*scanning;
    vec3 hue=mix(lightB,lightA,sat(.34+.41*p.x+.51*c));
    hue=mix(hue,gold,smoothstep(.79,.92,c));
    hue=mix(hue,gold,chosen*.84);
    #ifdef NODES
      float pulseWave=.5+.5*cos(tick*6.283);
      float flash=pow(pulseWave,5.);
      float size=u*(.85+.36*flash+.25*power+.46*chosen+alarm*.26);
      if(tag>4.5)size*=1.+.73*power;
      gl_PointSize=clamp(pixel*size/(-pos.z),1.2,128.);
      float photon=(.66+.84*flash+.5*power+chosen+.65*sweep);
      if(tag>2.5&&tag<3.5)photon*=.72+.5*c;
      light=vec4(tint(hue),photon*alpha*(.19+.89*depth));
    #else
      float burst=glow(fract(u-tick)-.5,.0035);
      float intensity=.32+.35*power+.45*chosen+.8*sweep+.82*burst;
      if(tag<.5)intensity*=.73;
      light=vec4(tint(mix(hue,vec3(1.,.82,.51),.42*burst)),
        alpha*intensity*(.14+.72*depth));
    #endif
    gl_Position=projectionMatrix*pos;
  }`;
const fiberF=`
  varying vec4 light;
  void main(){
    #ifdef NODES
      vec2 uv=gl_PointCoord*2.-1.;
      float r2=dot(uv,uv);
      float inner=exp(-r2*142.);
      float disc=exp(-r2*29.)+.26*exp(-r2*6.);
      float star=exp(-abs(uv.x*uv.y)*54.)*max(0.,.55-r2);
      gl_FragColor=vec4(mix(light.rgb,vec3(1.),inner),
        light.a*(inner+.64*disc+.28*star));
    #else
      gl_FragColor=light;
    #endif
  }`;

// The lens turns into a raised fingerprint whorl in the Mirror. Six stored
// scores pull its ridges, shifting the delta and the central bifurcation.
const lensV=head+`
  varying vec2 p;
  void main(){
    p=position.xy;
    float radius=mix(.202+.008*level+.059*alarm,.44,xray);
    radius=mix(radius,.705,mirror);
    vec3 center=vec3(0.,.065*(1.-mirror),.887+.03*alarm);
    vec4 pos=modelViewMatrix*vec4(center,1.);
    pos.xy+=p*radius*vec2(1.-.18*mirror,1.);
    gl_Position=projectionMatrix*pos;
  }`;
const lensF=head+`
  varying vec2 p;
  void main(){
    float r=length(p);
    if(r>1.685)discard;
    float angle=atan(p.y,p.x+.00001);
    r*=1.+xray*(.074*cos(6.*angle+t*.57)+.036*sin(12.*angle+t*1.28));
    float id=sector(p),weight=activity(id);
    float z=sqrt(max(0.,1.-r*r));
    float pupil=.31+.048*sin(1.55*t)-.076*alarm-.11*xray;
    float radial=sin(59.*angle+2.*sin(17.*angle+2.*r)+r*4.);
    float notch=sin(angle*103.+cos(33.*angle-4.*r));
    float iris=glow(r-.54,.045)*(.46+.26*radial+.16*notch);
    float heat=glow(r-pupil,.001);
    vec3 hue=mix(gold,lightA,smoothstep(.35,.78,r));
    vec3 ink=vec3(.006,.011,.033);
    ink+=hue*iris*smoothstep(pupil,pupil+.055,r);
    ink+=gold*heat*.87+gold*glow(r-.87,.00027);
    ink+=lightB*glow(r-.748,.00036)*(1.+.34*radial);
    ink+=lightA*glow(r-.99,.0005);
    ink+=xray*gold*glow(r-.52-.17*cos(7.*angle+.52*t),.002)*.76;
    ink+=xray*lightA*glow(r-.56-.21*sin(6.*angle-t*.8),.001);
    ink+=lightA*.42*glow(r-1.,.014);
    ink+=vec3(.97,.99,1.)*(.8*glow(length(p-vec2(-.254,.292)),.003)+
      .65*glow(length(p-vec2(-.34,.181)),.0007));
    if(mirror>.001){
      vec2 q=p+vec2(.18*(gain[0]-gain[3]),.22*(gain[1]-gain[4]));
      q.x+=.12*sin(5.*q.y+gain[2]*5.)+.09*sin(4.*q.x+gain[5]*4.);
      q.y-=.18*smoothstep(.28,.88,-q.y)*cos(5.*q.x+.37);
      float v=length(q*vec2(1.,.88));
      float a=atan(q.y,q.x);
      float field=82.*v+2.*a+2.2*sin(4.*a+v*2.)*v;
      float aa=clamp(fwidth(field)*.35,.02,1.);
      float ridge=smoothstep(.05-aa,.05+aa,cos(field))*(1.-smoothstep(.92,1.,r));
      float scan=glow(p.y-.82*sin(t*1.4),.023);
      vec3 pen=mix(lightA,gold,weight*.7+scan*.3);
      vec3 stamp=vec3(.013,.032,.085)+lightB*(.12+.22*z+.15*scan);
      stamp+=pen*(.54+.24*z+.49*scan)*ridge*smoothstep(.025,.12,v);
      stamp+=gold*glow(r-.982,.00022)+lightA*.56*glow(r-1.,.012);
      ink=mix(ink,stamp,mirror);
    }
    float opacity=(1.-smoothstep(.987,1.05,r))+.7*glow(r-1.,.039);
    gl_FragColor=vec4(tint(ink),sat(opacity));
  }`;

export function makeOrganism(canvas,{reduced=false,onError}={}){
  const opts={alpha:false,antialias:true,powerPreference:"high-performance"};
  const context=canvas.getContext("webgl2",opts);
  if(!context)throw Error("WebGL 2 is unavailable");
  const renderer=new T.WebGLRenderer({canvas,context,...opts});
  renderer.debug.onShaderError=()=>{throw Error("Neural display unavailable")};
  const scene=new T.Scene(),root=new T.Group(),camera=new T.PerspectiveCamera(33,1,.1,30);
  camera.position.z=5;scene.add(root);
  const u={};
  for(const id of ["t","energy","pulse","level","alarm","focus","xray","mirror","scanning","pixel"])u[id]={value:0};
  for(const id of ["lightA","lightB","gold"])u[id]={value:new T.Color()};
  u.gain={value:new Float32Array(6)};
  function material(vertexShader,fragmentShader,values={}){
    return new T.ShaderMaterial({uniforms:u,vertexShader,fragmentShader,...values});
  }
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),material(spaceV,spaceF,{depthTest:false,depthWrite:false}));
  sky.frustumCulled=false;sky.renderOrder=-10;scene.add(sky);
  const shell=new T.Mesh(cortex(),material(skinV,skinF));root.add(shell);
  const [paths,beads]=fibers();
  const additive={transparent:true,depthWrite:false,blending:T.AdditiveBlending};
  const axons=new T.LineSegments(paths,material(fiberV,fiberF,additive));
  const nodes=new T.Points(beads,material(fiberV,fiberF,{...additive,defines:{NODES:1}}));
  const lens=new T.Mesh(new T.PlaneGeometry(3.4,3.4),material(lensV,lensF,{transparent:true,depthWrite:false,depthTest:false}));
  axons.renderOrder=1;nodes.renderOrder=2;lens.renderOrder=3;
  root.add(axons,nodes,lens);
  let width=0,height=0,previous=-1,stage=0,gone=false;
  const lost=()=>{if(!gone)onError?.()};
  canvas.addEventListener("webglcontextlost",lost);
  function render(f){
    if(gone||!canvas.clientWidth||!canvas.clientHeight)return;
    const w=canvas.clientWidth,h=canvas.clientHeight;
    const ratio=Math.min(2,globalThis.devicePixelRatio||1,Math.sqrt(940000/(w*h)));
    const rw=Math.round(w*ratio),rh=Math.round(h*ratio);
    if(width!==rw||height!==rh){
      renderer.setSize(width=rw,height=rh,false);
      camera.aspect=w/h;
      const span=Math.max(1.36,1.56/camera.aspect);
      camera.fov=2*Math.atan(span/5)*180/Math.PI;
      camera.updateProjectionMatrix();
      u.pixel.value=rh*camera.projectionMatrix.elements[5]*.5;
    }
    const level=Math.min(5,Math.max(1,Math.round(f.level||1)));
    if(level!==stage){
      stage=level;
      ["lightA","lightB","gold"].forEach((id,i)=>{
        u[id].value.setHex(colors[level-1][i]).convertLinearToSRGB();
      });
      u.level.value=level;
    }
    const time=reduced?0:f.time||0;
    const mix=previous<0||reduced?1:1-Math.exp(-Math.max(0,time-previous)*6.5);
    previous=time;
    for(const [name,target] of [["alarm",f.mode==="boss"],["mirror",f.mode==="mirror"],["xray",f.mode==="xray"],["scanning",f.mode==="scan"]]){
      u[name].value+=(Number(target)-u[name].value)*mix;
    }
    u.t.value=time;
    u.pulse.value=f.pulse||0;
    u.energy.value=f.energy??.75;
    u.focus.value=f.focus??-1;
    for(let i=0;i<6;i++)u.gain.value[i]=f.weights?.[i]??.32;
    shell.visible=f.mode!=="xray";
    const x=u.xray.value,b=u.alarm.value;
    root.rotation.set(-.063+.063*sin(.42*time),(.206+.093*b)*sin(.37*time+.48),.029*sin(time*.54));
    root.scale.setScalar(1+x*.25);
    root.position.y=.016*sin(.82*time);
    renderer.render(scene,camera);
  }
  return {render,dispose(){
    if(gone)return;
    gone=true;
    canvas.removeEventListener("webglcontextlost",lost);
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    renderer.dispose();renderer.forceContextLoss?.();
  }};
}
