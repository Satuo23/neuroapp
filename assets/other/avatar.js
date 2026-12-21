// The Other • a portrait constructed from meridians, luminous fibres and stellar dust.
import * as T from "../hangar/three.js";
const {PI,sin,cos,sqrt,pow,abs,exp,min,max}=Math,TAU=PI*2;
const sat=x=>max(0,min(1,x));
const G=(x,y=0)=>exp(-x*x-y*y);
// Height, half-width, forward plane, rear plane. Monotonic latitude rings
// follow the skull, mandibular angle and chin, then the gorget and shoulders.
const head=[
  [-.045,.012,.368,.35],[.002,.275,.568,.12],[.116,.441,.68,-.26],[.25,.597,.678,-.535],
  [.46,.678,.68,-.766],[.705,.744,.704,-.87],[.884,.742,.72,-.91],
  [1.085,.754,.749,-.932],[1.31,.79,.741,-.914],[1.56,.76,.668,-.84],
  [1.775,.671,.548,-.72],[1.94,.507,.377,-.572],[2.037,.289,.171,-.384],[2.085,.003,-.094,-.1]
];
const body=[
  [-2.94,1.54,.556,-.48],[-2.2,1.81,.72,-.54],[-1.69,1.97,.786,-.58],
  [-1.31,2.007,.738,-.664],[-1.078,1.902,.658,-.711],[-.916,1.715,.539,-.634],
  [-.788,1.35,.423,-.57],[-.649,.966,.32,-.53],[-.515,.659,.278,-.48],
  [-.353,.484,.258,-.449],[-.139,.414,.242,-.487],[.22,.446,.22,-.594],[.59,.57,.27,-.61]
];
function sample(arr,y){
  let i=0;while(i<arr.length-2&&y>arr[i+1][0])i++;
  const a=arr[max(0,i-1)],b=arr[i],c=arr[i+1],d=arr[min(arr.length-1,i+2)];
  const len=c[0]-b[0],q=sat((y-b[0])/len),v=q*q*(3-2*q);
  return [1,2,3].map(k=>b[k]*(1-v)+c[k]*v+len*q*(1-q)*
    ((1-q)*(c[k]-a[k])/(c[0]-a[0])-q*(d[k]-b[k])/(d[0]-b[0])));
}
function profile(x,y){
  const u=abs(x),a=u-.31,eye=y-.913-.099*a;
  const line=y-.309-.013*G((u-.051)/.04)+.014*G(u/.034)-.016*G((u-.234)/.062);
  // Orbits, orbital ridges, temples and cheekbones
  return -.106*G(a/.258,eye/.143)+.07*G(a/.138,eye/.084)
    +.059*G(a/.231,(eye-.126+.81*a*a)/.065)
    -.032*G((u-.617)/.15,(y-1.03)/.198)
    +.076*G((u-.42)/.25,(y-.729-.28*a)/.112)
    -.043*G((u-.514)/.147,(y-.446)/.145)
    // Nasal bridge, dome, alae, philtrum
    +.104*G(u/.107,(y-.887)/.258)+.173*G(u/.098,(y-.684)/.216)
    +.184*G(u/.114,(y-.569)/.086)
    +.088*G((u-.119)/.05,(y-.532)/.066)
    -.046*G((u-.085)/.04,(y-.493)/.027)
    -.029*G(u/.034,(y-.425)/.052)
    // Upper and lower lip, labial fold, chin
    +.052*G(u/.292,(y-.331)/.166)
    +.068*G(u/.168,(line-.032)/.032)
    -.018*G(u/.182,line/.01)
    +.064*G(u/.159,(line+.041)/.039)
    -.035*G(u/.132,(y-.21)/.033)
    +.065*G(u/.202,(y-.131)/.083);
}
function surface(face){
  const table=face?head:body,rows=face?170:78,cols=face?198:124;
  const xyz=[],indices=[];
  for(let i=0;i<=rows;i++){
    const y=table[0][0]+(table.at(-1)[0]-table[0][0])*i/rows;
    const [width,front,back]=sample(table,y);
    for(let j=0;j<cols;j++){
      const a=TAU*j/cols,x=width*sin(a),k=cos(a),u=abs(x);
      let z=.5*(front+back)+.5*(front-back)*k;
      if(k>0){
        const fold=face?profile(x,y)+.054*G((y-.81)/.53)*sin(a)**2:
          .048*G((u-.24+.24*y)/.079,(y+.44)/.48)+.085*G((y+.933-.133*u)/.054,u/1.15)
          +.06*G((u-1.53)/.2,(y+1.25)/.34);
        z+=sat(k*2)*fold;
      }
      xyz.push(x,y,z);
      if(i===rows)continue;
      const p=i*cols+j,q=i*cols+(j+1)%cols;
      indices.push(p,q,p+cols,q,q+cols,p+cols);
    }
  }
  return geometry(xyz,indices);
}
function geometry(xyz,indices,extra){
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  if(indices){g.setIndex(indices);g.computeVertexNormals()}
  if(extra)g.setAttribute("info",new T.Float32BufferAttribute(extra,4));
  return g;
}
const shared=`
  uniform float t,tx,blink,brain,talk,duel,fusion,pulse,ascend,pixel,region;
  uniform float weight[7];
  uniform vec2 gaze;
  uniform vec3 accent;
  const vec3 frost=vec3(.21,.925,1.);
  const vec3 indigo=vec3(.33,.196,1.);
  const vec3 lilac=vec3(.82,.49,1.);
  const vec3 sun=vec3(1.,.64,.21);
  float sq(float x){return x*x;}
  float sat(float x){return clamp(x,0.,1.);}
  float glow(float x,float w){return 1./(1.+sq(x/w));}
  float line(float x,float w){return 1.-smoothstep(0.,w+fwidth(x)*.87,abs(x));}
  float bell(vec2 p){return exp(-dot(p,p));}
  float hash(vec2 p){
    vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  vec3 tint(vec3 rgb){
    vec3 h=pulse<0.?vec3(.92,.15,.33):accent;
    return mix(rgb,h*(.13+.83*length(rgb)),.52*abs(pulse));
  }`;
const skinV=`
  varying vec3 p,n,v;
  uniform float talk,t;
  void main(){
    p=position;
    vec3 q=p;
    #ifdef FACE
      float mouth=exp(-27.*p.x*p.x-49.*(p.y-.22)*(p.y-.22));
      q.y-=mouth*talk*(.012+.012*sin(16.*t));
    #endif
    vec4 m=modelViewMatrix*vec4(q,1.);
    v=-m.xyz;n=normalMatrix*normal;
    gl_Position=projectionMatrix*m;
  }`;
const skinF=shared+`
  varying vec3 p,n,v;
  vec3 eye(vec2 q,float side){
    vec2 z=q-.023*vec2(gaze.x*side,gaze.y);
    float d=length(z),a=atan(z.y,z.x+.00001);
    float pupil=.025+.002*sin(2.*t);
    float spokes=.78+.22*cos(a*45.+2.*sin(a*9.)+36.*d);
    vec3 color=mix(frost,sun,.31+duel*.67);
    vec3 base=mix(vec3(.027,.07,.16),color,.44*glow(z.y,.042));
    vec3 ring=mix(color,vec3(1.),.26+.69*glow(d-.037,.027))*spokes;
    base=mix(base,ring,smoothstep(pupil-.003,pupil+.002,d)*(1.-smoothstep(.066,.076,d)));
    base+=sun*.79*glow(d-pupil,.0032)+color*1.1*glow(d-.069,.0035);
    base*=.11+.89*smoothstep(pupil-.01,pupil,d);
    base+=vec3(1.)*1.7*glow(length(z-vec2(-.019*side,.015)),.0084);
    base+=frost*.47*glow(z.y-.032+.92*q.x*q.x,.005);
    return base;
  }
  void main(){
    vec3 N=normalize(n),V=normalize(v);
    float x=abs(p.x),y=p.y,view=sat(dot(N,V)),edge=pow(1.-view,2.3);
    float diff=sat(dot(N,normalize(vec3(-.65,.85,.44))));
    float spec=pow(sat(dot(N,normalize(vec3(-.44,.78,1.)))),27.);
    float fill=sat(dot(N,normalize(vec3(.93,.34,.11))));
    float shine=pow(sat(dot(N,normalize(vec3(.81,.26,.65)))),16.);
    float phase=sin(2.2*t-9.*y+3.*p.x);
    vec3 key=mix(vec3(.34,.75,1.),accent,.22);
    vec3 bounce=mix(vec3(.74,.42,1.),sun,ascend*.74+fusion*.28);
    vec3 c=vec3(.016,.023,.094)+key*(.42*diff+.23*spec)+bounce*(.34*fill+.34*shine);
    c+=mix(frost,lilac,smoothstep(-.46,.46,p.x))*edge*.93;
    c+=indigo*(.073+.12*sat(-N.y));
    float opacity=1.;
    float cells=hash(floor(p.xy*222.));
    float track=x+.042*sin(5.*y)+.15*(1.-view);
    float nodes=pow(sat(cells),24.);
    float wire=sat(cos(46.*track-5.*y));
    c+=key*(.3*nodes+.1*pow(wire,8.))*(.68+.32*phase);
    #ifdef FACE
      // Palette cuts around each of the paired orbits.
      float a=x-.31,b=y-.913-.099*a;
      float eyeY=b+.56*a*a;
      float u=a/.182;
      float aperture=pow(max(0.,1.-u*u),.79);
      float lid=(.065-.058*blink+.007*duel)*aperture;
      float l=eyeY+.009*blink;
      float socket=bell(vec2(a/.202,b/.086));
      float brow=b-.135+1.18*a*a;
      c*=1.-.82*socket;
      c*=1.-.84*glow(brow,.024)*(1.-smoothstep(.172,.258,abs(a)));
      c+=key*(.35*line(brow+.025,.006)+.26*glow(brow-.034,.031))*(1.-smoothstep(.15,.274,abs(a)));
      c+=mix(frost,sun,duel*.77)*(.39+.19*sin(1.1*t))*bell(vec2(a/.192,b/.073));
      c+=key*.82*line(abs(l)-lid,.006)*aperture;
      if(abs(l)<lid)c=eye(vec2(a,b),sign(p.x));
      float nose=y-.498-.123*x;
      c*=1.-.85*bell(vec2((x-.097)/.044,nose/.014));
      c+=key*.29*glow(x,.022)*glow(y-.655,.141);
      float mouth=y-.309-.013*exp(-sq((x-.051)/.04))+.014*exp(-sq(x/.034))-.016*exp(-sq((x-.234)/.062));
      float lips=1.-smoothstep(.13,.235,x);
      c=mix(c,lilac*.45,.39*lips*glow(mouth,.056));
      c*=1.-.91*lips*line(mouth,.014+.009*talk);
      c+=key*.56*glow(mouth+.031,.008)*lips;
      c+=frost*talk*glow(mouth,.026)*lips*.89;
      float temple=smoothstep(.33,.62,x);
      float flow=y-.695-.27*(x-.28)-.049*sin(9.*x);
      c+=key*temple*(.37*line(flow,.006)+.66*glow(flow+.06,.008));
      c+=sun*line(flow-.052,.005)*temple;
      c+=frost*temple*pow(sat(cos(58.*flow)),7.)*.19;
      float cheek=x-.205-.66*(y-.116);
      c+=frost*glow(cheek,.007)*glow(y-.47,.26);
      c+=bounce*glow(cheek-.064,.008)*glow(y-.45,.29);
      float seam=abs(y-1.192-.32*sq(x)-.018*cos(x*15.));
      c+=key*(.78*glow(seam,.007)+.29*glow(seam,.032));
      float glass=smoothstep(1.134,1.376,y-.28*x*x);
      opacity=mix(.984,.078+.55*edge,glass)*(1.-brain*.87);
      c+=pow(sat(cos(147.*y)),17.)*key*.058;
    #else
      float bib=-y-.839-.51*x+.24*x*x;
      float seam=-y-.938+.131*x;
      float channel=x-.247+.24*y;
      float filigree=cos(79.*channel+sin(y*12.));
      c+=key*glow(channel,.015)*.56;
      c+=key*.77*glow(seam,.007);
      c+=bounce*.56*glow(seam-.07,.009);
      c+=sun*glow(seam-.025,.006)*(.27+.21*cos(68.*x));
      c+=indigo*(.2+.21*filigree)*glow(bib,.085);
      c+=frost*glow(bib,.012)*.64;
      c+=key*pow(sat(cos(75.*bib)),7.)*.22;
      float neck=1.-smoothstep(.65,1.3,-y);
      opacity=(.21+.56*edge+.51*neck+.18*wire)*(1.-smoothstep(1.84,2.73,-y));
    #endif
    gl_FragColor=vec4(tint(c),opacity);
  }`;
function cortex(){
  const arr=[],idx=[];
  for(const side of [-1,1]){
    const base=arr.length/3;
    for(let i=0;i<=80;i++){
      const a=PI*(i/80-.5);
      for(let j=0;j<130;j++){
        const b=TAU*j/130;
        const x=sin(b)*cos(a),y=sin(a),z=cos(b)*cos(a);
        const u=10*x+2.7*sin(5*y+z),v=10*y+2.3*cos(6*x+z);
        const fold=1-.092*pow(abs(cos(u+2*sin(v*.8))*sin(v)+.25*cos(9*z)),3);
        arr.push(side*(.343+.331*x*fold),1.59+.396*y*fold,.055+.588*z*fold-.109*y);
        const l=base+i*130+j,r=base+i*130+(j+1)%130;
        if(i<80)idx.push(l,r,l+130,r,r+130,l+130);
      }
    }
  }
  return geometry(arr,idx);
}
const cortexF=shared+`
  varying vec3 p,n,v;
  void main(){
    vec2 q=vec2(p.x,p.y-1.59);
    float spin=mod(floor(atan(q.x,q.y+.00001)*.95493+.5)+6.,6.);
    float id=length(q*vec2(.77,1.))<.136?6.:spin;
    float k=weight[int(id)],hot=1.-step(.5,abs(id-region));
    float ridge=abs(dot(normalize(n),normalize(v)));
    float wave=sin(q.x*16.+q.y*28.-3.*t);
    float s=sin(q.x*35.+3.6*sin(q.y*20.+2.*sin(q.x*9.)));
    vec3 light=mix(lilac,frost,sat(.55+.42*sin(2.2*id)));
    light=mix(light,mix(sun,accent,.38),hot*(.49+.45*brain));
    float gain=.49+.33*k+.3*hot+.14*wave;
    vec3 c=light*(.12+.65*ridge*ridge+.33*glow(s,.16))*gain;
    c+=light*glow(ridge,.17)*.7;
    c+=sun*pow(sat(hash(floor(q*151.))),29.);
    c*=1.-.54*brain*(1.-hot);
    c+=hot*brain*(.24+.82*glow(s,.084))*light;
    gl_FragColor=vec4(tint(c),1.);
  }`;
const fieldV=`
  uniform float t,pixel,brain,fusion,ascend;
  attribute vec4 info;
  varying vec4 v;
  void main(){
    vec3 p=position;
    if(info.w<.5){
      float a=t*(.066+.035*fusion);
      p.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*p.xz;
      p.y+=.29*p.z+.168*p.x-1.48;
    }
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(pixel*info.x/(-mv.z),1.,87.);
    v=vec4(info.y,info.z,.7+.28*cos(t*2.+info.z),info.w);
  }`;
const fieldF=shared+`
  varying vec4 v;
  void main(){
    vec2 q=2.*gl_PointCoord-1.;
    float f=dot(q,q);
    vec3 col=mix(indigo,frost,v.x);
    if(v.w<.5)col=mix(col,sun,smoothstep(.7,.97,v.x));
    if(v.w>1.5)col=mix(col,accent,.41);
    float a=v.z*(1.-smoothstep(.02,1.,f))/(.038+f);
    gl_FragColor=vec4(col*.125*a,1.);
  }`;
function particles(){
  const xyz=[],attr=[],lines=[],linfo=[];
  let seed=2377;
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  for(let i=0;i<5500;i++){
    const radius=pow(rand(),.76)*1.287;
    const theta=i%3*TAU/3-4.24*sqrt(radius)+(rand()+rand()-1)*(.47+.25*radius);
    xyz.push(radius*cos(theta),(rand()+rand()-1)*(.084+.08*exp(-6*radius)),radius*sin(theta));
    attr.push(.009+.043*pow(rand(),3),sat(1.035-.78*radius+.28*(rand()-.5)),20*rand(),0);
  }
  for(let i=0;i<1150;i++){
    xyz.push((rand()-.5)*11,(rand()-.5)*8,-.8-4*rand());
    attr.push(.012+.067*pow(rand(),5),rand(),30*rand(),1);
  }
  for(const face of [true,false]){
    const table=face?head:body;
    for(let i=0;i<76;i++){
      let prev;
      const start=rand()*TAU;
      for(let j=0;j<=34;j++){
        const y=face?.08+j*.057:-2.23+j*.066;
        const [w,f,b]=sample(table,y),a=start+.125*sin(j*.31+i)+.033*sin(j*.78+i*3.2);
        const x=w*sin(a),k=cos(a);
        let z=(f+b)*.5+(f-b)*.5*k;
        if(k>0&&face){
          z+=profile(x,y)*sat(k*2);
          if(abs(x)<.51&&y<1.21){prev=null;continue}
        }
        const p=[x*1.013,y,z+.012];
        if(prev){
          lines.push(...prev,...p);
          linfo.push(i,j-1,y,0,i,j,y,0);
        }
        prev=p;
        if(rand()<.43){
          xyz.push(...p);attr.push(.023+rand()*.069,rand(),rand()*8,2);
        }
      }
    }
  }
  return [geometry(xyz,null,attr),geometry(lines,null,linfo)];
}
const linesV=`
  attribute vec4 info;
  varying vec2 a;
  void main(){a=info.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const linesF=shared+`
  varying vec2 a;
  void main(){
    float surge=pow(sat(cos(a.x*7.1+.34*a.y-2.36*t)),12.);
    vec3 col=mix(frost,accent,.51+.45*sin(a.x*2.2));
    gl_FragColor=vec4(col*(.094+.58*surge),1.);
  }`;
const coreV=`
 varying vec2 q;
 void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const coreF=shared+`
 varying vec2 q;
 void main(){
    vec2 p=vec2(q.x,q.y-.168*q.x);
    float r=length(q),d=length(p*vec2(1.,3.29));
    float a=atan(p.y*3.29,p.x+.0001);
    float w=cos(3.*(a+4.24*sqrt(d)-t*(.066+.035*fusion)));
    vec3 c=mix(lilac,frost,.53+.42*sin(d*5.))*glow(d,.55)*(.2+.39*pow(sat(w),2.));
    c+=sun*(.78*glow(d,.29)+1.2*glow(r,.122));
    c+=vec3(1.,.95,.76)*glow(r,.067)*1.75;
    c+=mix(sun,frost,.5)*(glow(q.y,.006)*glow(q.x,.422)+glow(q.x,.005)*glow(q.y,.245));
    c*=1.-smoothstep(.95,1.42,r);
    gl_FragColor=vec4(c*(.91+.11*sin(t*2.)+.48*fusion),1.);
  }`;
const skyV=`
  varying vec2 q;
  void main(){q=position.xy*vec2(1./projectionMatrix[0][0],1./projectionMatrix[1][1])*8.;gl_Position=vec4(position.xy,.9999,1.);}`;
const skyF=shared+`
  varying vec2 q;
  void main(){
    vec2 d=q-vec2(0.,.95-.93*brain);
    float r=length(d),a=atan(d.y,d.x+.00001);
    float rad=1.19-.32*brain;
    vec3 hue=mix(indigo,frost,.52+.48*cos(a+t*.13));
    vec3 c=vec3(.016,.027,.078);
    float rays=.3+.12*sin(10.*a+sin(r*8.+t*.36))+.043*sin(45.*a+2.*sin(t+r*7.));
    c+=hue*rays*glow(r-.88,.52);
    c+=sun*glow(r-rad,.002)*.68+hue*glow(r-rad,.043)*.23;
    c+=sun*(.34*line(r-rad-.036,.002)+.52*line(cos(78.*a+t*.36),.07)*line(r-rad-.018,.016));
    c+=accent*glow(r-rad-.161,.003)*smoothstep(.16,.68,sin(7.*a+t*.3))*.38;
    c+=indigo*.16*glow(d.x+.26*sin(d.y*3.+t*.3),1.18);
    gl_FragColor=vec4(c,1.);
  }`;

export function create(canvas,{reduced=false,onError}={}){
  const opts={alpha:false,antialias:true,powerPreference:"high-performance"};
  const context=canvas.getContext("webgl2",opts);
  if(!context)throw Error("WebGL 2 is unavailable");
  const renderer=new T.WebGLRenderer({canvas,context,...opts});
  renderer.debug.onShaderError=()=>{throw Error("Portrait shader unavailable")};
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.1,30),root=new T.Group();
  camera.position.z=8;scene.add(root);
  const u={gaze:{value:new T.Vector2()},accent:{value:new T.Color()},weight:{value:new Float32Array(7)}};
  const flags=["brain","talk","duel","fusion","ascend"];
  for(const name of ["t","tx","pulse","blink","pixel","region",...flags])u[name]={value:0};
  function material(vertexShader,fragmentShader,options={}){
    return new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:u,...options});
  }
  const additive={transparent:true,blending:T.AdditiveBlending,depthWrite:false};
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),material(skyV,skyF,{depthTest:false,depthWrite:false}));
  sky.renderOrder=-8;sky.frustumCulled=false;scene.add(sky);
  const headMesh=new T.Mesh(surface(true),material(skinV,skinF,{transparent:true,defines:{FACE:1}}));
  const bust=new T.Mesh(surface(false),material(skinV,skinF,{transparent:true}));
  const mind=new T.Mesh(cortex(),material(skinV,cortexF,{side:T.DoubleSide}));
  const [field,fibres]=particles();
  const stars=new T.Points(field,material(fieldV,fieldF,additive));
  const network=new T.LineSegments(fibres,material(linesV,linesF,additive));
  const core=new T.Mesh(new T.PlaneGeometry(3.36,3.36),material(coreV,coreF,additive));
  core.position.set(0,-1.48,.11);
  // Depth is written by the cortex, mantle, then head, in that order. This
  // lets the transparent skull and chest catch and refract the light below.
  stars.renderOrder=1;core.renderOrder=2;bust.renderOrder=3;
  headMesh.renderOrder=4;network.renderOrder=5;
  root.add(headMesh,bust,mind,stars,network,core);
  let disposed=false,w=0,h=0,last=null,paint="";
  function lost(){if(!disposed)onError?.()}
  canvas.addEventListener("webglcontextlost",lost);
  function render({time=0,x=0,y=0,mode="idle",region=0,weights=[],accent="#74eaff",pulse=0}={}){
    if(disposed||!canvas.clientWidth||!canvas.clientHeight)return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const ratio=min(2,globalThis.devicePixelRatio||1,sqrt(990000/(width*height)));
    const rw=max(1,Math.round(width*ratio)),rh=max(1,Math.round(height*ratio));
    if(w!==rw||h!==rh){
      renderer.setSize(w=rw,h=rh,false);
      camera.aspect=width/height;
    }
    const t=reduced?0:time,alpha=last===null||reduced?1:1-exp(-max(0,t-last)*5.25);
    last=t;
    for(const name of flags){
      const target=Number(mode===name||(mode==="trial"&&name==="duel"));
      u[name].value+=(target-u[name].value)*alpha;
    }
    if(paint!==accent){
      u.accent.value.set(accent).convertLinearToSRGB();paint=accent;
    }
    const brain=u.brain.value,duel=u.duel.value;
    const focus=max(0,min(6,Math.round(region)||0));
    for(let j=0;j<7;j++)u.weight.value[j]=sat(weights[j]??.25);
    u.t.value=t;u.pulse.value=pulse;
    u.region.value=(mode==="fusion"||mode==="ascend")?Math.floor(t*1.55)%7:focus;
    u.blink.value=pow(max(0,cos((t-2.29)*TAU/5.4)),514.);
    const look=u.gaze.value;
    look.x+=((reduced?0:x*.86+.1*sin(.83*t))-look.x)*alpha;
    look.y+=((reduced?0:-y*.8+.1*sin(.97*t))-look.y)*alpha;
    const span0=max(2.333,1.685/camera.aspect);
    const span1=max(.713,.966/camera.aspect);
    const span=span0*(1-brain)+span1*brain;
    camera.fov=2*Math.atan(span/8)*180/PI;
    camera.updateProjectionMatrix();
    u.pixel.value=h*camera.projectionMatrix.elements[5]*.5;
    camera.position.y=-.054+1.612*brain;
    root.rotation.set(
      (-.019-.068*look.y+.017*sin(t*.7))*(1.-brain)-.03*brain,
      .047*sin(t*.61)+.118*look.x,
      .017*sin(t*.47)*(1-brain)
    );
    root.position.y=.018*sin(1.31*t)*(1.-brain);
    root.scale.setScalar(1+.002*sin(t*1.49)+.016*duel);
    renderer.render(scene,camera);
  }
  function dispose(){
    if(disposed)return;
    disposed=true;canvas.removeEventListener("webglcontextlost",lost);
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    renderer.dispose();renderer.forceContextLoss?.();
  }
  return {render,dispose};
}
