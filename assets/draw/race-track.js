import * as T from "../hangar/three.js";

export const stride=12,scale=12;
export const clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));
export const reflections={
  tokyo:[1,.16,.54],solar:[1,.48,.07],europa:[.18,.93,1],void:[.56,.35,1]
};
const mix=(a,b,f)=>a+(b-a)*f;

// Slightly round the joins between samples. At knots the visible and scored
// centreline always coincide exactly, including the centre of boost gates.
export function axis(f,p){
  const a=f.road,n=Math.min(f.built,a.length-1);
  if(!n)return (a[0]||0)*scale;
  const m=clamp(p,0,n),i=Math.max(0,Math.min(n-1,Math.floor(m)));
  const t=m-i,l=a[Math.max(0,i-1)],x=a[i],y=a[i+1],r=a[Math.min(n,i+2)];
  const tangent=.5*t*(1-t)*((y-l-2*(y-x))*(1-t)-(r-x-2*(y-x))*t);
  return scale*(mix(x,y,t)+.65*tangent);
}
export const hill=(p,still)=>still?0:Math.sin(p*.39)*1.85+Math.sin(p*.85)*.34;
export function bank(f,p,still){
  if(still)return 0;
  return clamp((2*axis(f,p)-axis(f,p-.86)-axis(f,p+.86))*.037,-.105,.105);
}
export function lift(f,p,x,still){
  const dx=clamp(x-axis(f,p),-4.15,4.15);
  return hill(p,still)+bank(f,p,still)*dx;
}

const vertex=`
  attribute vec3 surface;
  attribute vec2 guide;
  varying vec2 racing;
  varying vec3 v;
  varying vec3 space;
  varying float depth;
  void main(){
    vec4 point=modelViewMatrix*vec4(position,1.);
    depth=-point.z;
    gl_Position=projectionMatrix*point;
    space=position;
    v=surface;
    racing=guide;
  }`;
const fragment=`
  uniform vec3 hood;
  uniform vec3 atmosphere;
  uniform vec3 physics;
  uniform float cut;
  uniform vec3 body;
  uniform vec3 limits;
  uniform float boost;
  uniform float clock;
  uniform float danger;
  uniform vec2 reward;
  varying vec2 racing;
  varying vec3 v;
  varying vec3 space;
  varying float depth;
  float hash(vec2 p){
    vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float band(float a,float r,float aa){
    aa=max(aa,.0001);
    return 1.-smoothstep(r-aa,r+aa,abs(a));
  }
  void main(){
    float u=v.x,L=v.y,x=abs(u),layer=v.z;
    float aa=min(.09,fwidth(u)*.58+.0001);
    float da=min(3.,fwidth(L));
    float endDist=limits.y-L;
    if(L>limits.y)discard;
    // Fracture at the advancing edge. Stagger adjoining tiles backwards
    // from the actual elimination line, never in front of the driver.
    float fracture=L-cut+hash(vec2(floor(u*8.),floor(L*1.6)))*1.6;
    if(fracture<0.)discard;
    vec3 side=mix(vec3(.08,.76,1.),vec3(1.,.12,.54),step(0.,u));
    side=mix(side,atmosphere,.29);
    vec3 amber=vec3(1.,.51,.075);
    float corner=smoothstep(.22,.94,abs(racing.y));
    float inside=corner*step(.0,u*racing.y);
    vec3 edge=mix(side,amber,inside*.83+reward.y*.13);
    edge=mix(edge,vec3(1.,.11,.08),danger*.92);
    vec3 ink;
    if(layer<.25){
      // Lacquered tarmac, projected glazing and narrow satin streaks.
      float d=abs(u-.08);
      float sky=.77/(1.+d*d*7.);
      float tile=hash(floor(vec2(u*67.,L*.105)));
      float grit=hash(floor(vec2(u*257.,L*26.)));
      ink=vec3(.035,.046,.107)+vec3(.075,.095,.18)*(.23+tile*.34+.65*sky);
      vec3 sunset=atmosphere*.84;
      ink+=sunset*sky*(.045+.33*smoothstep(6.,55.,depth))*(.62+grit*.55);
      ink+=side*(.034+.146*pow(x,4.))*(.65+.6*tile);
      ink+=vec3(.08)*(grit-.5)*(1.-smoothstep(18.,52.,depth));
      // Broken light reflected in the two polished wheel paths. Fade fine
      // detail with distance so it does not sparkle on a small screen.
      float nearDetail=1.-smoothstep(.065,.53,da);
      float glass=band(x-.218,.071,aa+.054);
      float ripple=(grit-.5)*nearDetail;
      float glint=abs(u-.075+.064*ripple+.12*racing.y);
      float vapor=.62+.38*sin(L*1.71+tile*1.12)*nearDetail;
      ink*=1.-glass*.21;
      ink+=atmosphere*vapor*(.045+.14*glass)/(1.+glint*glint*27.);
      float streak=abs(x-.755+ripple*.046);
      ink+=edge*(.12+.14*tile+.09*glass)*vapor/(1.+streak*streak*88.);
      // Repeated panel joints, pressure strips and fasteners.
      float join=abs(fract((L+1.8)/6.)-.5)*6.;
      ink*=1.-.45*band(join,.013,.5*da);
      ink*=1.-.38*band(x-.69,.004,aa);
      float dash=band(fract((L+.75)/7.)-.5,.235,.08*da);
      ink+=vec3(.43,.49,.63)*band(x-.347,.012,aa)*dash*.79;
      ink+=edge*.76*band(x-.86,.009,aa);
      ink+=edge*band(x-.805,.003,aa)*.56;
      float slots=smoothstep(.27,.38,fract(L*.42-.4*x));
      ink+=edge*.55*slots*band(x-.928,.064,aa);
      ink+=vec3(1.,.92,.75)*inside*(1.-slots)*band(x-.902,.083,aa);
      ink+=edge*.13*band(x-.928,.064,aa);
      ink+=edge*.11/(1.+pow((1.-x)*5.,2.));
      float sheen=exp(-abs(x-.763)*20.)+.38*exp(-abs(x-.646)*9.);
      ink+=edge*sheen*(.165+.107*sin(L*.36-clock*2.1))*(.64+grit*.7);
      float stud=band(join,.085,.47*da)*band(x-.732,.011,aa);
      ink+=vec3(.36,.40,.5)*stud*(1.-smoothstep(.07,.36,da));
      // The line follows the scored centre between knots, so it passes
      // through every ring even where the rendered road rounds a corner.
      float gate=limits.x-L;
      float lineX=abs(u-racing.x);
      float guideFade=smoothstep(6.5,11.,depth)*(1.-smoothstep(45.,77.,depth));
      float gold=smoothstep(-1.,1.,gate)*(1.-smoothstep(6.,23.,gate));
      vec3 cue=mix(vec3(.06,.88,1.),amber,gold);
      float laneGlow=1./(1.+lineX*lineX*98.);
      float marker=band(fract((L+lineX*3.8)/4.)-.5,.044,.12*da)*band(lineX,.145,aa);
      float dashLine=band(lineX,.013,aa)*band(fract(L/4.)-.5,.31,.11*da);
      ink+=cue*guideFade*(laneGlow*(.105+.08*corner+.08*reward.x)+
        (marker*(.64+.33*corner)+dashLine*.42)*(1.-gold*.78));
      // Bronze lane and a triplet of chevrons before each timing arch.
      if(gate>-.8&&gate<10.){
        float fade=smoothstep(-.8,.05,gate)*(1.-smoothstep(5.7,9.8,gate));
        float route=band(lineX,.455,aa);
        float cut=band(fract((gate-lineX*3.5)*.56)-.5,.145,da*.21);
        ink+=amber*fade*(route*(.15+.52*cut)+.85*band(lineX-.486,.011,aa));
      }
      if(limits.z-L>0.&&limits.z-L<3.){
        float check=mod(floor(u*6.)+floor((limits.z-L)*2.),2.);
        ink=mix(ink,vec3(.9,.94,1.),check*.88);
      }
      // Under-body light and contact shadow. Space is local to the driver.
      vec2 rel=space.xz-hood.xz;
      rel=mat2(cos(hood.y),-sin(hood.y),sin(hood.y),cos(hood.y))*rel;
      vec2 q=max(abs(rel)-vec2(.74,1.53),0.);
      float tyre=length(q);
      float contact=exp(-physics.x*1.75);
      ink*=1.-(.23+.68*contact)*exp(-tyre*(1.7+2.1*contact));
      ink+=body*contact*(.18+boost*.21)*exp(-abs(tyre-.28)*4.)*smoothstep(.03,.27,tyre);
      float tail=max(0.,rel.y-1.85);
      float rays=exp(-abs(abs(rel.x)-.59)*5.);
      float thermal=exp(-abs(abs(rel.x)-.82)*8.4)*exp(-abs(rel.y-1.3)*1.36);
      ink+=thermal*vec3(1.,.4,.095)*physics.y;
      ink+=vec3(.18,.9,1.)*physics.z*sheen*.48;
      ink+=vec3(1.,.017,.07)*contact*rays*smoothstep(1.42,2.,rel.y)*exp(-tail*.72)*(.51+grit*.29);
      ink+=edge*boost*.22*(1.-band(x,.84,aa));
      ink+=vec3(.27,.83,1.)*reward.y*sheen*.5;
    }else if(layer<1.7){
      float tick=band(fract(L*.22)-.5,.015,.25*da);
      float segments=1.-.36*tick;
      float light=.82+.18*sin(L*.58-clock*3.);
      ink=mix(vec3(.075,.09,.17),edge*.62+vec3(.09),smoothstep(.28,.53,layer))*segments;
      ink+=(edge+vec3(.38))*light*band(layer-.68,.09,aa*2.);
      ink+=vec3(.44,.46,.53)*band(layer-.985,.025,aa);
      ink+=edge*.22*band(layer-.05,.02,aa)*step(.75,fract(L*.3));
    }else{
      float seam=step(.96,fract(L*.12));
      ink=vec3(.035,.052,.117)+edge*(seam*.15+.14*step(.8,fract(layer*2.)));
    }
    // Assemble the moving front of the road in luminous strips.
    float width=1.1+1.7*hash(vec2(floor((u+1.)*20.),floor(clock*9.)));
    if(endDist<width)discard;
    float front=max(0.,endDist-width);
    ink+=(vec3(.35,1.,1.)+vec3(.55)*exp(-front*2.4))*exp(-front*.55);
    ink+=vec3(1.,.12,.03)*(1.8*exp(-fracture*2.)+.69*exp(-fracture*.19));
    ink=mix(ink,atmosphere,.38*smoothstep(66.,233.,depth));
    gl_FragColor=vec4(ink,1.);
  }`;

const postVertex=`
 varying vec2 v;
 void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
const postFragment=`
 varying vec2 v;
 uniform float clock;
 uniform float alpha;
 void main(){
   vec2 p=(v-.5)*2.75;
   float l=length(p);
   float d=abs(l-.9);
   float a=atan(p.y,p.x);
   float gap=step(.102,fract(a*2.54648));
   float uv=abs(fract(a*1.90986+.25*clock)-.5);
   vec3 c=vec3(.95,.43,.055);
   float opacity=(1.-smoothstep(.067,.073,d))*.96;
   c=mix(c,vec3(1.,.98,.73),1.-smoothstep(.027,.04,d));
   c=mix(c,vec3(.17,.09,.13),smoothstep(.052,.07,d));
   c=mix(c,vec3(.91,.38,.065),gap*step(.062,d));
   opacity+=gap*(1.-smoothstep(.082,.088,d))*.86;
   float line=step(l,1.092)*step(1.065,l)*step(uv,.29);
   c=mix(c,vec3(1.,.78,.29),line);
   opacity+=line;
   float blur=exp(-d*10.)*.58;
   if(d>.073)c=mix(vec3(1.,.34,.04),c,min(1.,opacity));
   opacity+=blur;
   // Portal includes a translucent field, open enough for the next corner.
   if(l<.79){c=vec3(1.,.56,.1);opacity+=.045+.10*pow(l/.8,5.);}
   gl_FragColor=vec4(c,alpha*min(opacity,1.));
 }`;

// A strip for each road panel and its raised glass rails.
const section=[
  [-1.01,-.89,2.86],[-1.01,-.03,2.03],
  [-1.01,-.03,.27],[-1.01,.28,.98],[-.98,.28,.87],[-.98,0,.25],
  [-.98,0,0],[.98,0,0],
  [.98,0,.25],[.98,.28,.87],[1.01,.28,.98],[1.01,-.03,.27],
  [1.01,-.03,2.03],[1.01,-.89,2.86]
];
const edges=[0,2,3,4,6,8,9,10,12];
const steps=112;
export function asphalt(scene){
  const rows=section.length;
  const position=new T.BufferAttribute(new Float32Array((steps+1)*rows*3),3);
  const surface=new T.BufferAttribute(new Float32Array((steps+1)*rows*3),3);
  const guide=new T.BufferAttribute(new Float32Array((steps+1)*rows*2),2);
  guide.setUsage(T.DynamicDrawUsage);
  position.setUsage(T.DynamicDrawUsage);surface.setUsage(T.DynamicDrawUsage);
  const g=new T.BufferGeometry(),idx=[];
  for(let i=0;i<steps;i++)for(const e of edges){
    const a=i*rows+e;idx.push(a,a+1,a+rows,a+1,a+rows+1,a+rows);
  }
  g.setIndex(idx);g.setAttribute("position",position);g.setAttribute("surface",surface);
  g.setAttribute("guide",guide);
  const uniforms={hood:{value:new T.Vector3()},body:{value:new T.Color()},limits:{value:new T.Vector3()},clock:{value:0},boost:{value:0},danger:{value:0}};
  uniforms.reward={value:new T.Vector2()};
  uniforms.atmosphere={value:new T.Vector3()};
  uniforms.physics={value:new T.Vector3()};
  uniforms.cut={value:-100};
  const mat=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader:fragment,
    side:T.DoubleSide,extensions:{derivatives:true}});
  const deck=new T.Mesh(g,mat);deck.frustumCulled=false;scene.add(deck);
  const portals=Array.from({length:6},()=>{
    const config={clock:{value:0},alpha:{value:0}};
    const m=new T.ShaderMaterial({uniforms:config,transparent:true,depthWrite:false,vertexShader:postVertex,fragmentShader:postFragment});
    const ring=new T.Mesh(new T.PlaneGeometry(5.4,5.4),m);
    ring.renderOrder=3;scene.add(ring);return ring;
  });
  return function update(f,angle,still){
    const p=f.progress,width=f.half*scale;
    const from=Math.floor(p)-2;
    const finish=f.phase==="race"||f.phase==="end";
    // Keep the last gate anchored to the track during a live build.
    const end=finish?f.built+8:f.front;
    const time=still?0:f.time;
    const gates=f.gates.filter(k=>k>=p-.32&&k<=f.built&&k-p<17).slice(0,portals.length);
    uniforms.hood.value.set(f.x*scale,angle,0);
    uniforms.body.value.set(f.players[f.side].color);
    uniforms.clock.value=time;
    const driver=f.players[f.side],cut=Math.max(-100,(f.collapse??-100)*stride);
    uniforms.atmosphere.value.fromArray(reflections[f.world]||reflections.tokyo);
    uniforms.physics.value.set(f.air||0,Math.abs(driver.slide||0),driver.draft||0);
    uniforms.cut.value=cut;
    uniforms.boost.value=f.boost||0;uniforms.danger.value=f.off?1:0;
    uniforms.reward.value.set(clamp((f.chain||0)/4,0,1),still?0:clamp(f.perfect||0,0,1));
    uniforms.limits.value.set((gates[0]??-8)*stride,end*stride,finish?f.built*stride:-8);
    for(let i=0;i<portals.length;i++){
      const gate=portals[i],k=gates[i];
      gate.visible=k!==undefined;
      if(!gate.visible)continue;
      gate.position.set(axis(f,k),hill(k,still)+.83,(p-k)*stride);
      gate.rotation.z=bank(f,k,still);
      gate.material.uniforms.clock.value=time;
      gate.material.uniforms.alpha.value=clamp((k-p+.32)*3.4,0,1);
    }
    const count=Math.min(steps,Math.max(0,Math.ceil((end-from)*4)));
    for(let i=0;i<=count;i++){
      const k=from+i*.25,ct=axis(f,k),h=hill(k,still),a=bank(f,k,still);
      const t=clamp(k,0,f.built),n=Math.floor(t);
      const line=mix(f.road[n],f.road[n+1]??f.road[n],t-n)*scale;
      const turn=clamp((axis(f,k+1.1)+axis(f,k-1.1)-2*ct)*.29,-1,1);
      for(let j=0;j<rows;j++){
        const [u,v,layer]=section[j];
        const fall=clamp(cut-k*stride,0,12);
        position.setXYZ(i*rows+j,ct+u*(width+fall*.08),h+v+u*width*a-fall*fall*.087,(p-k)*stride);
        surface.setXYZ(i*rows+j,u,k*stride,layer);
        guide.setXY(i*rows+j,(line-ct)/width,turn);
      }
    }
    g.setDrawRange(0,count*edges.length*6);
    guide.needsUpdate=position.needsUpdate=surface.needsUpdate=true;
  };
}
