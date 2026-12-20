// Dynamic side roads, jump panels and the gravity tunnel share a single draw.
// Absolute knots keep effects locked to the course as the chase camera moves.
import * as T from "../hangar/three.js";
import {axis,hill,bank,lift,clamp,stride,scale} from "./race-track.js";

const paint={
  split:[.11,1,.62],shortcut:[.16,1,.49],boost:[1,.59,.08],
  gravity:[.69,.34,1],bridge:[.1,.85,1],alternative:[1,.22,.63]
};
const vert=`
 attribute vec3 roadUV, hue;
 varying vec3 v, tint, space;
 void main(){
   v=roadUV;tint=hue;space=position;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`;
const frag=`
 varying vec3 v,tint,space;
 uniform float clock,cut;
 uniform vec3 body;
 void main(){
   float x=abs(v.x),z=v.y,kind=v.z;
   float aa=clamp(fwidth(x),.002,.17);
   float da=clamp(fwidth(z),.004,.3);
   float line=1.-smoothstep(.013,.013+aa,abs(x-.96));
   float edge=exp(-abs(x-.94)*12.);
   float sweep=fract(z*.16-clock*.8);
   float pulse=exp(-sweep*5.);
   vec3 ink=tint;
   // A bridge can keep the trailing car alive beyond the collapse.
   if(z<cut&&kind>.5)discard;
   if(kind>2.5){
     // The narrow ribs of a gravity field are visible over the road.
     float arc=step(.08,fract(v.x*7.));
     ink*=.34+.55*arc+.56*line;
     ink+=.52*exp(-x*13.);
     ink+=.48*arc*step(.6,fract(v.x*35.+clock*.5));
   }else{
     float stripes=abs(fract((z+1.8*x)*.28)-.5);
     float arrow=(1.-smoothstep(.073,.073+da*.24,stripes))*(1.-smoothstep(.61,.72,x));
     float grid=step(.95,fract(z*1.8))*step(.62,fract(x*5.));
     float wave=.64+.36*sin(z*1.5-clock*5.);
     float road=.14+.09*grid+.15*pow(x,4.);
     float shadowDistance=length(max(abs(space.xz-body.xy)-vec2(.81,1.62),0.));
     if(kind>1.5){
       // Cyan and white lift pads with comb edges.
       float comb=step(.52,fract(z*.9))*step(.78,x);
       road+=.12+.32*comb+.21*edge;
       ink=vec3(.06,.12,.19)+ink*(road+arrow*.72)+vec3(.65*arrow+.23*comb);
     }else{
       float panel=abs(fract(z*.2)-.5);
       road+=.14*step(.445,panel)*step(.72,x)+.095*pulse;
       float dash=step(.87,fract(z*.56))*step(.68,x);
       ink=vec3(.048,.061,.117)+ink*(road+dash*.38+arrow*(.51+pulse*.32));
     }
     ink+=tint*(.81*edge+line+.11*wave)+vec3(.81)*line;
     ink*=1.-.82*exp(-shadowDistance*3.8)*body.z;
   }
   ink+=vec3(1.,.19,.05)*exp(-abs(z-cut)*.65);
   gl_FragColor=vec4(ink,1.);
 }`;

export function ribbons(scene){
  const geometry=new T.BufferGeometry();
  const uniforms={clock:{value:0},cut:{value:-100},body:{value:new T.Vector3()}};
  const mat=new T.ShaderMaterial({uniforms,vertexShader:vert,fragmentShader:frag,side:T.DoubleSide});
  const mesh=new T.Mesh(geometry,mat);mesh.frustumCulled=false;scene.add(mesh);
  let positions,uv,hue,capacity=0,cursor,faces;
  function reserve(n){
    if(n<=capacity)return;
    capacity=2**Math.ceil(Math.log2(n));
    if(positions)geometry.dispose();
    const buffer=()=>new T.BufferAttribute(new Float32Array(capacity*3),3).setUsage(T.DynamicDrawUsage);
    positions=buffer();uv=buffer();hue=buffer();
    geometry.setAttribute("position",positions);geometry.setAttribute("roadUV",uv);
    geometry.setAttribute("hue",hue);
    geometry.setIndex(new T.BufferAttribute(new Uint16Array(capacity*3),1).setUsage(T.DynamicDrawUsage));
  }
  function connect(){
    const i=cursor-4,idx=geometry.index.array;
    idx[faces++]=i;idx[faces++]=i+1;idx[faces++]=i+2;
    idx[faces++]=i+1;idx[faces++]=i+3;idx[faces++]=i+2;
  }
  function put(x,y,z,u,k,kind,color){
    positions.setXYZ(cursor,x,y,z);
    uv.setXYZ(cursor,u,k*stride,kind);
    hue.setXYZ(cursor++,color[0],color[1],color[2]);
  }
  return (f,still)=>{
    const from=Math.floor(f.progress)-1,to=from+20;
    const paths=(f.paths||[]).filter(a=>a.start<to&&a.start+a.xs.length>from);
    const ramps=(f.ramps||[]).filter(k=>k>from&&k<to);
    mesh.visible=!!(paths.length||ramps.length);
    if(!mesh.visible)return;
    // Every visible path needs <=162 ribbon vertices and <=11 rings of 34.
    reserve(paths.length*540+ramps.length*16);
    cursor=faces=0;
    uniforms.clock.value=still?0:f.time;
    uniforms.cut.value=Math.max(-100,(f.collapse??-100)*stride);
    uniforms.body.value.set(f.x*scale,0,1-clamp(f.air||0,0,1));
    for(const [index,a] of paths.entries()){
      const first=Math.max(a.start,from),last=Math.min(to,a.start+a.xs.length-1);
      const color=paint[a.kind]||paint.split,half=(a.half||.17)*scale;
      for(let k=first;k<=last;k+=.25){
        const i=Math.floor(k)-a.start,w=k-Math.floor(k);
        const mid=(a.xs[i]*(1-w)+(a.xs[i+1]??a.xs[i])*w)*scale;
        const z=(f.progress-k)*stride;
        for(let sign=-1;sign<=1;sign+=2){
          const x=mid+sign*half;
          put(x,lift(f,k,x,still)+.054+index*.008,z,sign,k,a.kind==="bridge"?0:1,color);
        }
        if(k>first)connect();
        if(a.kind!=="gravity"||!Number.isInteger((k-a.start)*.5))continue;
        // Repeat the last pair after a rib so the next road join is contiguous.
        const prev=cursor-2,r=Math.max(half+.4,2.8);
        for(let j=0;j<=16;j++){
          const angle=j*Math.PI/16;
          for(let s=-1;s<=1;s+=2){
            const radius=r+s*.077;
            put(mid+radius*Math.cos(angle),lift(f,k,mid,still)+radius*Math.sin(angle),z,j/8-1,k,3,color);
          }
          if(j>0)connect();
        }
        for(let j=0;j<2;j++){
          for(const att of [positions,uv,hue])att.copyAt(cursor,att,prev+j);
          cursor++;
        }
      }
    }
    for(const end of ramps){
      for(let k=end-1;k<=end;k+=.25){
        const middle=axis(f,k),width=scale*f.half*.79;
        for(let s=-1;s<=1;s+=2){
          const x=middle+width*s;
          put(x,hill(k,still)+bank(f,k,still)*width*s+.092+.27*(k-end+1)**2,(f.progress-k)*stride,s,k,2,paint.bridge);
        }
        if(k>end-1)connect();
      }
    }
    geometry.setDrawRange(0,faces);
    geometry.index.needsUpdate=positions.needsUpdate=uv.needsUpdate=hue.needsUpdate=true;
  };
}

// A point sprite per puff rather than a transparent mesh per wheel. Emit at
// the rear contact patches and let the road carry old particles backwards.
export function skidSmoke(scene){
  const geo=new T.BufferGeometry(),n=48;
  const position=new T.BufferAttribute(new Float32Array(n*3),3).setUsage(T.DynamicDrawUsage);
  const grain=new T.BufferAttribute(new Float32Array(n*2),2).setUsage(T.DynamicDrawUsage);
  geo.setAttribute("position",position);geo.setAttribute("grain",grain);
  const uniforms={height:{value:640}};
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      attribute vec2 grain;
      varying vec2 smoke;
      uniform float height;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp((.27+grain.x*1.4)*height/max(2.,-p.z),1.,130.);
        smoke=grain;
      }`,
    fragmentShader:`
      varying vec2 smoke;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float noise=sin(17.*uv.x+8.*smoke.x)*cos(15.*uv.y+4.*smoke.x);
        float a=(1.-smoothstep(.05,.48,length(uv)+.038*noise))*smoke.y;
        gl_FragColor=vec4(mix(vec3(.33,.58,.87),vec3(.87,.85,.98),smoke.x),a);
      }`
  });
  const points=new T.Points(geo,mat);points.frustumCulled=false;points.renderOrder=5;scene.add(points);
  const samples=Array.from({length:n},()=>({born:-10}));
  let index=0,stamp=-1;
  return (f,car,angle,height)=>{
    const slide=Math.abs(car.slide);
    if(slide>.15&&car.air<.05&&f.speed&&f.time-stamp>=.018){
      stamp=f.time;
      for(let sign=-1;sign<=1;sign+=2){
        const x=f.x*scale+1.36*Math.sin(angle)+sign*.83*Math.cos(angle);
        const s=samples[index];index=(index+1)%n;
        Object.assign(s,{born:stamp,x,y:car.root.position.y+.1,k:f.progress,sign,slide});
      }
    }
    let visible=0;
    for(let i=0;i<n;i++){
      const s=samples[i],age=(f.time-s.born)/.53,z=(f.progress-s.k)*stride;
      if(age<0||age>1||z>9||z<-.3)continue;
      position.setXYZ(visible,s.x+age*s.sign*(1.3+.5*Math.sin(i)),s.y+age*(.61+.23*Math.sin(i*14)),z+1.42);
      grain.setXY(visible++,age,.47*s.slide*(1-age)**2);
    }
    points.visible=visible>0;
    if(!visible)return;
    uniforms.height.value=height;
    geo.setDrawRange(0,visible);
    grain.needsUpdate=position.needsUpdate=true;
  };
}
