// The oracle. Skin, iris and inlays live in the sculpt's local coordinates,
// so markings stay on its surface as the creature turns and breathes.
import * as T from "../hangar/three.js";
const {sin,cos,sqrt,abs,exp,PI,pow}=Math;
const tau=2*PI;
function sculpt(){
  const g=new T.SphereGeometry(1,176,120),a=g.attributes.position;
  for(let i=0;i<a.count;i++){
    const sy=a.getY(i),sz=a.getZ(i);
    const x=a.getX(i)*(.681+.18*sy-.055*exp(-((sy+.48)**2)*14));
    const y=sy*.858+.055;
    const u=abs(x),v=y+.064-(u-.315)*.44;
    const r=Math.hypot((u-.315)/.231,v/.135);
    const bell=(p,q)=>exp(-p*p-q*q);
    let z=sz*(.57+.087*sy)+Math.max(sz,0)*(
      .083*bell(u/.105,(y+.16)/.37)          // bridge
      +.128*bell((u-.315)/.23,v/.145)        // eyes
      -.078*bell((r-1.17)/.34,0)            // sockets
      +.088*bell((u-.334)/.34,(v-.224)/.076) // brow
      +.071*bell((u-.307)/.16,(v+.246)/.118)
      +.066*bell(u/.24,(y+.53)/.185)
      +.025*cos(u*20-y*11)*bell(u/.55,(y-.55)/.41));
    z+=.25*pow(Math.max(-sy,0),2);
    a.setXYZ(i,x,y,z);
  }
  g.computeVertexNormals();return g;
}
const shared=`
  uniform float t,pulse,phase,progress,asking,blink,px;
  uniform vec3 jade,deep,amber;
  uniform vec2 gaze;
  float sat(float q){return clamp(q,0.,1.);}
  float sq(float q){return q*q;}
  float glow(float q,float w){return 1./(1.+sq(q/w));}
  float stroke(float q,float w){return 1.-smoothstep(0.,w+.85*fwidth(q),abs(q));}
  float noise1(vec2 p){
    vec3 v=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    v+=dot(v,v.yzx+33.33);
    return fract((v.x+v.y)*v.z);
  }
  vec3 respond(vec3 c){
    return mix(c,(pulse<0.?vec3(1.,.235,.18):vec3(.35,1.,.74))*(.35+.92*length(c)),abs(pulse)*.74);
  }`;
const headV=`
  varying vec3 vPos,vNormal,vEye;
  void main(){
    vPos=position;
    vNormal=normalMatrix*normal;
    vec4 mv=modelViewMatrix*vec4(position,1.);
    vEye=-mv.xyz;
    gl_Position=projectionMatrix*mv;
  }`;
const headF=shared+`
  varying vec3 vPos,vNormal,vEye;
  vec3 iris(vec2 p,float side){
    vec2 z=p-vec2(gaze.x*side,gaze.y)*.036;
    float r=length(z),a=atan(z.y,z.x+.000001);
    float pupil=.059+.006*sin(t*1.87)+.015*asking;
    float size=.108+.008*asking;
    float threads=.59+.21*cos(77.*a+sin(7.*a)+r*23.)+.12*cos(133.*a-r*58.)+.12*sin(49.*a+r*141.);
    vec3 c=vec3(.003,.009,.022)+deep*.12*glow(r-.136,.024);
    c+=jade*.093*glow(r,.087);
    vec3 ring=mix(amber,jade,smoothstep(.061,.108,r));
    float mask=smoothstep(pupil-.003,pupil+.003,r)*(1.-smoothstep(size-.006,size,r));
    c+=ring*threads*mask*1.26;
    c+=ring*(glow(r-pupil,.0026)+glow(r-size,.0025)*.73+.21*glow(r-size,.022));
    c+=vec3(.94,1.,.95)*glow(r-pupil,.0016)*.48;
    c+=jade*.22*glow(r-.127,.0018)*smoothstep(.05,.45,cos(a*24.));
    c+=vec3(.67,.98,1.)*.43*glow(p.y-.064+.83*sq(p.x),.012)*(1.-smoothstep(.02,.14,abs(p.x)));
    vec2 h=p-vec2(-side*.053,.054);
    c+=vec3(1.)*(1.55*glow(length(h),.016)+.85*glow(length(h+vec2(.033*side,.011)),.006));
    c+=jade*glow(length(p-vec2(side*.049,-.063)),.008);
    return c;
  }
  void main(){
    vec3 n=normalize(vNormal),view=normalize(vEye);
    float rim=pow(1.-sat(dot(n,view)),2.1);
    float key=sat(dot(n,normalize(vec3(-.48,.92,.58))));
    float light=sat(dot(n,normalize(vec3(.75,-.34,.56))));
    float spec=pow(sat(dot(n,normalize(vec3(-.32,.52,1.)))),24.);
    vec2 p=vec2(abs(vPos.x),vPos.y);
    float x=p.x,y=p.y;
    float v=y+.064-(x-.315)*.44;
    float d=x-.315;
    vec2 q=vec2(d,v);
    vec2 lens=q/vec2(.229,.136);
    float r=length(lens);
    float brow=v-.192+.53*d*d;
    float forehead=y-.11-.46*x;
    float stripe=x*14.+sin(y*6.+x*4.)*.7+sin(y*3.)*1.35;
    float pat=.5+.5*cos(stripe*3.);
    float cell=sin(64.*x+y*37.)*sin(60.*y-x*33.);
    float shine=.6+.26*sin(t*1.8+vPos.y*7.)+.14*pat;
    vec3 c=vec3(.009,.025,.055)+jade*(.043+.42*key*key+.055*pat+.016*cell)+deep*(.12+.42*light);
    c+=mix(jade,vec3(.94,1.,1.),.47)*spec*.62;
    c+=mix(deep,jade,sat(y+.43))*.52*rim;
    float crest=forehead-.35*x-.07*cos(y*9.);
    float veins=cos(56.*crest+sin(23.*x+4.*y)*1.2);
    float band=smoothstep(.066,.28,forehead);
    c*=1.-.36*band*(.5+.5*veins);
    c+=jade*band*pow(sat(veins),9.)*shine*.42;
    c+=amber*band*glow(cos(19.*crest),.064)*.39;
    // Branching marks around the brow and jaw, punctuated by photophores.
    c+=jade*(stroke(brow,.009)+glow(brow,.022)*.35)*smoothstep(.03,.23,x);
    c+=amber*stroke(brow-.035,.005)*smoothstep(.04,.3,x);
    float seam=x-.058-.94*sq(y+.133);
    float jaw=smoothstep(.13,.29,-y);
    c+=jade*jaw*(.49*glow(seam,.012)+.89*stroke(seam-.037,.004));
    c+=amber*jaw*stroke(seam-.087,.005);
    c+=jade*jaw*max(0.,.46+.44*sin(28.*seam))*glow(seam-.18,.043);
    float marks=v+.219-.22*d*d;
    float pip=length(vec2((fract(x*18.)-.5)/18.,marks));
    c+=mix(amber,jade,shine)*smoothstep(.065,.22,x)*glow(pip,.006)*1.63;
    float mouth=y+.469-.99*x*x;
    c=mix(c,vec3(.01,.02,.042),stroke(mouth,.014)*(1.-smoothstep(.065,.159,x)));
    c+=jade*stroke(mouth+.018,.004)*.81*(1.-smoothstep(.08,.16,x));
    c+=amber*stroke(x-.019,.006)*glow(y+.265,.052);
    // The third eye is an inset gold astrolabe.
    vec2 g=vec2(x,y-.456);
    float disk=length(g),kite=x+.56*abs(g.y);
    c*=1.-.76*(1.-smoothstep(.096,.109,kite));
    c+=amber*(stroke(kite-.092,.008)+.44*stroke(kite-.117,.004)+.39*glow(kite-.093,.023));
    c+=jade*(glow(disk,.035)*1.5+glow(disk-.061,.004)*(.4+asking*.6));
    c+=vec3(1.)*glow(disk,.014);
    c+=amber*stroke(x,.005)*smoothstep(.592,.77,y);
    c+=jade*glow(x,.012)*glow(y-.22,.035);
    // Blinking follows the curves of both eye sockets.
    float open=1.-blink*.987;
    float eyeR=length(vec2(lens.x,lens.y/open))+.12*abs(lens.x*lens.y);
    c*=1.-.67*glow(r-1.03,.24);
    c+=jade*(.22*glow(r-1.12,.19)+.73*stroke(r-1.12,.029));
    c+=amber*.82*stroke(eyeR-1.,.044);
    if(eyeR<1.&&vPos.z>.25)c=mix(c,iris(q,sign(vPos.x)),1.-smoothstep(.96,1.,eyeR));
    c+=mix(jade,amber,.26)*rim*.78;
    gl_FragColor=vec4(respond(c),1.);
  }`;

// The whole mane is a single indexed mesh of tapered, ribbed 3-D sails.
// Each control cage describes a spine. A second parameter bends the section
// back along each edge so neighbouring sails overlap like living armour.
function mane(){
  const xyz=[],meta=[],idx=[];
  const v=(x,y,z)=>new T.Vector3(x,y,z);
  const steps=45,sections=9;
  for(const side of [-1,1]){
    function sail(a,b,c,d,width,kind,phase,rank=1){
      const id=xyz.length/3;
      const spine=new T.CubicBezierCurve3(...[a,b,c,d].map(k=>v(...k)));
      for(let j=0;j<=steps;j++){
        const s=j/steps;
        const mid=spine.getPoint(s),tan=spine.getTangent(s);
        const n=v(-tan.y,tan.x,0).normalize();
        const helix=kind===3?1.7:kind===1?.34:.58;
        const turn=helix*sin(s*6.3+phase);
        const w=width*pow(Math.max(0,sin(s*PI)),kind===1?.52:.74)*(1.33-.69*s);
        for(let i=0;i<=sections;i++){
          const r=i/sections*2-1;
          const off=r*w*cos(turn);
          const z=mid.z+w*(r*sin(turn)-.66*r*r+.053*cos(16.*r+5.*s));
          xyz.push(side*(mid.x+n.x*off),mid.y+n.y*off,z);
          meta.push(s,r,kind+phase*.001,rank);
          const m=id+j*(sections+1)+i;
          if(i<sections&&j<steps)idx.push(m,m+1,m+sections+2,m,m+sections+2,m+sections+1);
        }
      }
    }
    // Branching crown. Secondary blades rise from the side of each horn.
    sail([.087,.59,.28],[.18,1.08,.29],[.66,.91,-.18],[.657,1.393,-.35],.151,1,1);
    sail([.325,.48,.11],[.7,.85,.19],[.953,.79,-.24],[.96,1.24,-.2],.124,1,3);
    sail([.09,.66,.07],[.02,.91,.05],[.34,1.27,-.19],[.154,1.443,-.41],.074,2,4,3);
    sail([.33,.53,.19],[.57,.74,.34],[.79,1.08,-.13],[.82,1.43,-.28],.043,2,5,4);
    sail([.34,.41,.195],[.94,.67,.17],[1.22,.88,-.19],[1.238,1.25,-.34],.054,0,6,5);
    for(let k=0;k<8;k++){
      const f=k/7,a=1.02-1.77*f;
      const h=1.13+.4*sin(f*3.44)+.077*cos(k*3.1);
      const x=.189+h*cos(a),y=h*sin(a)+.07;
      sail([.42,.47-.96*f,-.17],
        [.92,.61-1.3*f,.27-.22*sin(k*.66)],
        [x*.884,y*.61-.19,-.51+.20*cos(k)],
        [x,y,-.14-.44*cos(k*.93)],
        .12+.054*sin(f*PI),k%3===0?2:0,6.4+k,k===7?2:1);
      sail([.44,.5-.92*f,-.18],
        [1.04,.64-1.19*f,-.08],
        [x*.92,y*.8-.29,-.16],
        [x*1.13,y*1.12,-.39],.019,3,14+k,2+(k%4));
    }
    // Filigree hugging the brow and outer cheek.
    sail([.035,.174,.524],[.32,.4,.52],[.618,.35,.457],[1.065,.743,.032],.091,1,1.8);
    sail([.25,.66,.267],[.612,.59,.43],[.66,.23,.355],[1.23,.473,-.24],.093,2,2.53);
    sail([.406,-.297,.355],[.635,-.072,.435],[.751,-.127,.18],[1.203,.199,.096],.063,1,3.9);
    sail([.13,-.728,.397],[.36,-.545,.417],[.527,-.227,.371],[.906,-.219,-.157],.086,0,4);
    // Twin streams of luminous whiskers bend toward the player.
    for(let k=0;k<10;k++){
      const f=k/9,outer=k>5;
      sail([.26+.14*f,-.57+.245*f,outer?.156:.297],
        [.40+f*.57,-.69+.047*f,.13*cos(k)+.33],
        [.08+f*1.07,-1.27+.38*f,.08+.412*sin(k*2.36)],
        [.32+1.21*f+.152*cos(k),-1.36+.7*f+.088*sin(k*3.54),-.31+.62*cos(k*1.35)],
        k===2||k===7?.068:.008+.019*(1+sin(k*4))*.5,3,26+k,k<6?1:1+(k-5));
    }
    for(let k=0;k<3;k++){
      sail([.53,-.201+k*.18,.288],[1.06,.034+k*.19,.43],
        [1.09,.55+k*.07,.6],[1.71,.29+k*.14,-.24],.01+k*.008,3,37+k,k+1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute("meta",new T.Float32BufferAttribute(meta,4));
  geo.setIndex(idx);
  return geo;
}
const veilV=`
  attribute vec4 meta;
  varying vec4 m;
  varying vec3 vv;
  uniform float t,pulse,phase,progress,asking;
  void main(){
    vec3 p=position;
    float kind=floor(meta.z),seed=fract(meta.z)*1000.;
    float s=meta.x,h=float(kind>2.5);
    float growth=smoothstep(meta.w-1.,meta.w,phase+.56*progress);
    float arc=t*(.77+.074*sin(seed))+seed+s*4.2;
    float k=s*s*(.042+.078*h);
    p.y+=k*(cos(arc*1.21)+.52*sin(arc*1.47))+.081*s*asking;
    p.x+=sign(p.x)*k*sin(arc);
    p.z+=s*k*1.5*cos(arc*.89);
    p.xy*=1.+s*(.07*pulse+.03*progress+.015*sin(t*2.));
    p*=.54+.46*growth;
    m=vec4(meta.xy,kind,seed);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    vv=mv.xyz;
    gl_Position=projectionMatrix*mv;
    if(growth<.001)gl_Position=vec4(2.,2.,2.,1.);
  }`;
const veilF=shared+`
  varying vec4 m;
  varying vec3 vv;
  void main(){
    float s=m.x,r=m.y,k=floor(m.z+.5),seed=m.w;
    vec3 n=normalize(cross(dFdx(vv),dFdy(vv)));
    float light=abs(dot(n,normalize(vec3(-.41,.75,.53))));
    float spec=pow(abs(dot(n,normalize(vec3(.36,.58,.87)))),13.);
    float flake=abs(r);
    float heat=pow(sat(.52+.48*sin(12.*s-t*2.4+seed)),4.);
    float ridge=stroke(r,.095);
    float edge=stroke(1.-flake,.094);
    float pearl=glow(r,.34);
    float hook=s-.046*flake+.019*sin(5.*r+9.*s);
    float ribs=pow(max(0.,cos(hook*141.+seed)),5.);
    float fibre=pow(max(0.,cos(34.*r+sin(13.*s)*2.)),3.);
    vec3 lacquer=mix(deep*.84,jade*.86,.51+.43*cos(4.*s+seed));
    vec3 c=vec3(.009,.021,.053)+lacquer*(.085+.39*light+.13*ribs+.17*fibre);
    c+=.17*jade*pearl+spec*jade*.45;
    vec3 glint=mix(jade,amber,.2+.17*sin(seed));
    if(k==1.){
      c*=.67;
      glint=amber;
      c+=amber*(.22*ribs+.35*spec+.115*pearl);
    }else if(k==2.){
      c+=deep*.24*pearl;
      glint=mix(deep,jade,.39+.39*sin(seed));
    }else if(k==3.){
      c+=lacquer*(.15+.35*heat);
      glint=mix(amber,jade,.43+.39*cos(seed));
    }
    c+=glint*((.39+.75*heat)*ridge+.65*edge+.19*pearl*heat);
    c+=mix(jade,amber,.63)*glow(r-.61,.075)*(.51+.41*sin(128.*s));
    c*=.66+.53*smoothstep(0.,.35,s);
    gl_FragColor=vec4(respond(c),1.);
  }`;

// Atmospheric scattering and the rotating astrolabe behind the oracle.
const skyV=`
  varying vec2 p;
  void main(){
    p=position.xy*vec2(1./projectionMatrix[0][0],1./projectionMatrix[1][1])*6.;
    gl_Position=vec4(position.xy,.99999,1.);
  }`;
const skyF=shared+`
  varying vec2 p;
  void main(){
    float r=length(p),a=atan(p.y,p.x+.000001);
    float t1=t*.24;
    float rays=sin(10.*a+sin(7.*r+t1)+t1)*.45+.43*sin(27.*a+r*4.-t1);
    float gas=.55+.41*sin(2.*p.x+sin(2.6*p.y+t1)+t1)*cos(3.*p.y-t1+sin(1.2*p.x));
    vec3 sky=vec3(.0118,.0353,.0706);
    vec3 fog=mix(deep,jade,.51+.47*sin(2.*a+t1));
    float energy=glow(r-.74,.654)*(.21+.069*rays+.146*gas);
    sky+=fog*energy+deep*.084*glow(p.y-.6*sin(p.x*1.52+t1),.29);
    float boundary=r-1.176;
    float ring=stroke(boundary,.003)+.53*stroke(boundary-.055,.0015);
    float ornament=sin(a*89.+t*1.22);
    sky+=amber*(.12*glow(boundary,.013)+.31*ring+.22*stroke(ornament,.13)*stroke(boundary-.031,.026));
    float tick=pow(max(0.,cos(a*12.-t*.125)),92.);
    sky+=amber*tick*(.72*stroke(boundary-.027,.072)+.49*glow(boundary,.052));
    sky+=jade*(asking+progress*.66)*stroke(r-1.32,.003)*smoothstep(-.6,.6,cos(a*7.+t*.13));
    sky+=vec3(noise1(gl_FragCoord.xy)-.5)*.016;
    gl_FragColor=vec4(mix(vec3(.0118,.0353,.0706),sky,1.-smoothstep(1.32,2.51,r)),1.);
  }`;
const speckV=`
  uniform float t,px,phase;
  attribute vec2 prop;
  varying vec2 dust;
  void main(){
    vec3 p=position;
    float seed=prop.x,sz=prop.y;
    p.xy+=vec2(.115*cos(t*.27+seed),.136*sin(t*.43+seed));
    p.z+=.23*cos(t*.5+seed);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp(px*(sz+.038*sz*phase)/(-mv.z),1.,54.);
    dust=vec2(seed,.31+.48*sin(seed+t*.94)+.35*sz);
  }`;
const speckF=`
  uniform vec3 jade,amber;
  varying vec2 dust;
  void main(){
    vec2 q=2.*gl_PointCoord-1.;
    float r=length(q);
    float ins=(1.-smoothstep(.1,1.,r))/(.042+dot(q,q));
    vec3 c=mix(jade,amber,.46+.46*cos(dust.x));
    gl_FragColor=vec4(c*ins*.093,clamp(dust.y,0.,1.));
  }`;
function drift(){
  let seed=2759;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const xyz=[],prop=[];
  for(let j=0;j<1190;j++){
    const a=rand()*tau,r=.68+rand()*2.24,big=j<52;
    xyz.push(r*cos(a),r*sin(a),(r>1.1&&rand()<.15?.3:-1.2)-rand()*2);
    prop.push(rand()*tau,big?.11*rand()+.038:.009+.056*rand());
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  g.setAttribute("prop",new T.Float32BufferAttribute(prop,2));return g;
}

// Pigments and silhouette change independently as each new law takes form.
const pigments=[
  [0x55ffe0,0x7751ed,0xffc15d],
  [0x62ecff,0x3f69e8,0xffb263],
  [0xf091ff,0x5353e5,0x99ffcb],
  [0xffa356,0xa835bc,0x84fdff],
  [0xffd881,0x694cff,0x5effd4]
];
export function create(canvas,{reduced=false,onError}={}){
  const opts={alpha:false,antialias:true,powerPreference:"high-performance"};
  const context=canvas.getContext("webgl2",opts);
  if(!context)throw Error("A WebGL 2 context is required");
  const renderer=new T.WebGLRenderer({canvas,context,...opts});
  renderer.debug.onShaderError=()=>{throw Error("Oracle display unavailable")};
  const scene=new T.Scene(),root=new T.Group(),cam=new T.PerspectiveCamera(31,1,.2,24);
  scene.add(root);cam.position.z=6;
  const uniforms={gaze:{value:new T.Vector2()}};
  const cols=["jade","deep","amber"];
  for(const name of cols)uniforms[name]={value:new T.Color()};
  for(const name of ["t","phase","pulse","progress","asking","blink","px"])uniforms[name]={value:0};
  function shader(vertexShader,fragmentShader,options={}){
    return new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...options});
  }
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),shader(skyV,skyF,{depthTest:false,depthWrite:false}));
  sky.frustumCulled=false;
  sky.renderOrder=-1;
  const dust=new T.Points(drift(),shader(speckV,speckF,{transparent:true,depthWrite:false,blending:T.AdditiveBlending}));
  scene.add(sky,dust);
  const face=new T.Mesh(sculpt(),shader(headV,headF));
  const crown=new T.Mesh(mane(),shader(veilV,veilF,{side:T.DoubleSide,forceSinglePass:true}));
  root.add(face,crown);
  let gone=false,w=0,h=0,last=null,stage=0;
  function lost(){
    if(!gone)onError?.();
  }
  canvas.addEventListener("webglcontextlost",lost);
  function render({time=0,level=1,pulse=0,progress=0,x=0,y=0,asking=false}={}){
    if(gone||!canvas.clientWidth||!canvas.clientHeight)return;
    const width=canvas.clientWidth,height=canvas.clientHeight;
    const scale=Math.min(2,globalThis.devicePixelRatio||1,Math.sqrt(960000/(width*height)));
    const rw=Math.max(1,Math.round(width*scale)),rh=Math.max(1,Math.round(height*scale));
    if(w!==rw||h!==rh){
      renderer.setSize(w=rw,h=rh,false);
      cam.aspect=width/height;
      const span=Math.max(1.53,1.745/cam.aspect);
      cam.fov=2*Math.atan(span/6)*180/PI;
      cam.updateProjectionMatrix();
      uniforms.px.value=h*cam.projectionMatrix.elements[5]*.5;
    }
    let phase=Math.max(1,Math.min(5,Math.round(level)||1));
    if(phase!==stage){
      stage=phase;
      cols.forEach((id,i)=>uniforms[id].value.setHex(pigments[stage-1][i]).convertLinearToSRGB());
      uniforms.phase.value=stage;
    }
    const t=reduced?0:time;
    const alpha=last===null||reduced?1:1-exp(-Math.max(0,t-last)*6);
    last=t;
    const look=uniforms.gaze.value;
    look.x+=((reduced?0:x*.85+sin(t*.89)*.15)-look.x)*alpha;
    look.y+=((reduced?0:-y*.74+.1*sin(t*1.19))-look.y)*alpha;
    uniforms.t.value=t;
    uniforms.progress.value=Math.max(0,Math.min(1,progress));
    uniforms.pulse.value=pulse;
    uniforms.asking.value+=(Number(Boolean(asking))-uniforms.asking.value)*alpha;
    const curious=uniforms.asking.value;
    const close=Math.max(0,cos((t-3.35)*tau/6.07));
    uniforms.blink.value=pow(close,450);
    root.rotation.set(-.023-.096*look.y+.038*sin(t*.71),.135*look.x+.083*sin(t*.53),.023*sin(t*.63)+.062*curious);
    root.scale.setScalar(1+sin(t*1.65)*.008+(reduced?0:.035*pulse)+.036*curious);
    root.position.y=.049+.037*sin(t*1.12);
    renderer.render(scene,cam);
  }
  function dispose(){
    if(gone)return;
    gone=true;
    canvas.removeEventListener("webglcontextlost",lost);
    scene.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    renderer.dispose();
    renderer.forceContextLoss?.();
  }
  return {render,dispose};
}
