// The city is one strip of geometry, periodic down the length of the track.
// A tower wraps behind the camera as a whole, never one face at a time.
export function boulevard(T){
  let seed=237;
  const rand=()=>(seed=(seed*1664525+1013904223)>>>0)/4294967296;
  const positions=[],facades=[],data=[];
  const span=440;
  let origin=0;
  function quad(a,b,c,d,w,h,f,detail,tint,version){
    function put(v,x,y){
      positions.push(...v);facades.push(x,y,f,detail);
      data.push(origin,tint,version);
    }
    put(a,0,0);put(b,w,0);put(c,w,h);put(a,0,0);put(c,w,h);put(d,0,h);
  }
  function tower(x,z,w,d,b,h,tint,ver,kind=0){
    const top=b+h;
    const end=x>0?-1:1, wall=x+end*w*.5;
    const l=x-w*.5,r=x+w*.5,back=z-d*.5,front=z+d*.5;
    quad([l,b,front],[r,b,front],[r,top,front],[l,top,front],w,h,.38,kind,tint,ver);
    quad([wall,b,front],[wall,b,back],[wall,top,back],[wall,top,front],d,h,end===1?.92:.68,kind,tint,ver);
    if(top<10)quad([l,top,front],[r,top,front],[r,top,back],[l,top,back],w,d,1.2,kind===0?1:kind,tint,ver);
  }
  for(const side of [-1,1])for(let ring=0;ring<3;ring++){
    const step=[23,31,43][ring];
    for(let j=0;j<Math.floor(span/step);j++){
      origin=-(j*step+rand()*4);
      const w=6+rand()*5+ring*3,d=8+rand()*6+ring*3;
      const t=rand(),ver=rand()*30;
      const x=side*(24+rand()*7+ring*17), z=origin;
      const peak=[6,19,30][ring]+(rand()-.56)*(ring?67:39)+Math.cos(j*1.5)*8;
      const ratio=.45+rand()*.31;
      tower(x,z,w,d,-77,peak+77,t,ver);
      tower(x,z,w+.3,d+.3,peak-1.2,.9,t,ver,1);
      tower(x,z,w+.42,d+.42,peak-1.41,.17,t,ver,2);
      tower(x,z,w*ratio,d*ratio,peak,1+4*rand(),t,ver,1);
      if(j%3!==1){
        const a=x-.31*w*side, b=z+.46*d;
        tower(a,b,.29,.32,peak-1.3,6.2,t,ver,1);
        tower(a,b,.13,.14,peak+4.9,2.9,t,ver,1);
        tower(a,b,.26,.25,peak+7.8,.58,t,ver,2);
      }
      const off=x-side*w*.5;
      if(rand()<.84){
        tower(off,z+.49*d,.23,.29,peak-34,33,t,ver,2);
        if(j%2===0)tower(off,z-.48*d,.19,.22,peak-24,22.5,t,ver,2);
      }
      if(!ring&&j%3===0){
        tower(off-side*.24,z,.44,d*.71,peak-20,17,t,ver,3);
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(positions,3));
  g.setAttribute("facade",new T.Float32BufferAttribute(facades,4));
  g.setAttribute("data",new T.Float32BufferAttribute(data,3));
  const material=new T.ShaderMaterial({
    uniforms:{metres:{value:0},seconds:{value:0}},
    side:T.DoubleSide,transparent:true,depthWrite:true,forceSinglePass:true,extensions:{derivatives:true},
    vertexShader:`
    attribute vec4 facade;
    attribute vec3 data;
    uniform float metres;
    varying vec4 vF;
    varying vec3 vD;
    varying vec3 world;
    void main(){
      world=position;
      world.z+=metres-440.*floor((data.x+metres+399.)/440.);
      vF=facade;vD=data;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(world,1.);
    }`,
    fragmentShader:`
    varying vec4 vF;
    varying vec3 vD;
    varying vec3 world;
    uniform float seconds;
    float hash(vec2 p){
      vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
      q+=dot(q,q.yzx+33.33);
      return fract((q.x+q.y)*q.z);
    }
    void main(){
      float distanceZ=max(0.,-world.z);
      vec3 signs=mix(vec3(.18,.86,1.),vec3(1.,.24,.55),step(.5,vD.y));
      if(vD.y>.8)signs=vec3(1.,.55,.26);
      vec3 base=mix(vec3(.045,.04,.135),vec3(.17,.09,.26),vD.y);
      vec3 ink=mix(base*.67,base*1.27,vF.z);
      ink+=vF.z*smoothstep(-5.,40.,world.y)*vec3(.24,.14,.16);
      vec2 tiles=vF.xy*vec2(1.28, .84);
      if(mod(vD.z,3.)<1.)tiles.x*=.45;
      vec2 size=fwidth(tiles);
      vec2 panel=smoothstep(vec2(.26,.18)-size,vec2(.33,.2)+size,abs(fract(tiles)-.5));
      if(vF.w<.5){
        float bright=hash(floor(tiles)+floor(vD.z));
        float night=step(.73,bright);
        float reflection=hash(vec2(floor(tiles.x*.5),vD.z));
        ink+=vec3(.25,.19,.3)*(.24+.62*vF.z)*reflection*smoothstep(-58.,13.,world.y);
        vec3 lit=mix(signs,vec3(1.,.87,.68),step(.91,bright));
        ink+=lit*(1.-panel.x)*(1.-panel.y)*night*bright*.91;
        float band=hash(vec2(floor(tiles.y),floor(vD.z)));
        ink+=.06*signs*step(.71,band);
        if(band>.88)ink+=.32*signs*(1.-smoothstep(.03,.12+size.y,abs(fract(tiles.y)-.21)));
        vec3 glass=vec3(.44,.19,.16)*exp(-abs(world.y-7.)*.073);
        ink+=glass*vF.z*(.3+.7*reflection);
        ink*=.98-.25*smoothstep(.4,.48,abs(fract(tiles.x)-.5));
        ink+=.1*vec3(.1,.53,1.)*(1.-step(.32,fract(tiles.x*.24)));
      }else if(vF.w<1.5){
        ink*=.57+.14*step(.55,fract(tiles.x*.28));
      }else if(vF.w<2.5){
        ink=signs*.88+vec3(.24,.15,.18);
      }else{
        float u=vF.x/8.;
        float chevron=abs(fract((vF.y-5.*abs(u-.5))*.33-seconds*.27)-.5);
        ink=mix(signs*.28,signs*1.28+vec3(.14),smoothstep(.23,.29,chevron));
      }
      float mist=clamp((distanceZ-20.)/370.+max(0.,-world.y-16.)*.009,0.,1.);
      vec3 air=mix(vec3(.46,.17,.57),vec3(1.,.535,.46),smoothstep(-60.,12.,world.y));
      ink=mix(ink,air,.85*mist);
      float a=1.-smoothstep(54.,220.,distanceZ);
      if(a<.01)discard;
      gl_FragColor=vec4(ink,a);
    }`
  });
  const mesh=new T.Mesh(g,material);
  mesh.frustumCulled=false;mesh.renderOrder=-20;
  return {mesh,update(metres,time){material.uniforms.metres.value=metres;material.uniforms.seconds.value=time}};
}
