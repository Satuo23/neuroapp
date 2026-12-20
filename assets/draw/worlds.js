// Motion in metres is pinned to the course. The sky follows the orientation
// and focal length of the chase camera without inheriting its translation.
import {boulevard} from "./race-city.js";
import {stride} from "./race-track.js";

const skyVertex=`
  varying vec3 ray;
  void main(){
    vec3 eye=vec3(position.x/projectionMatrix[0][0],position.y/projectionMatrix[1][1],-1.);
    ray=(vec4(eye,0.)*viewMatrix).xyz;
    gl_Position=vec4(position.xy,.999999,1.);
  }`;
const skyFragment=`
  varying vec3 ray;
  uniform float seconds;
  uniform int realm;
  float hash(vec2 v){
    vec3 p=fract(v.xyx*vec3(.1031,.11369,.13787));
    p+=dot(p,p.yzx+19.19);
    return fract((p.x+p.y)*p.z);
  }
  float grain(vec2 v){
    vec2 i=floor(v),f=fract(v); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }
  float dust(vec2 v){
    mat2 m=mat2(1.63,1.39,-1.39,1.63);
    return .56*grain(v)+.29*grain(m*v)+.15*grain(m*m*v);
  }
  float stars(vec2 v){
    vec2 cell=floor(v),r=fract(v)-.5;
    float s=hash(cell);
    return smoothstep(.967,1.,s)*(1.-smoothstep(.01,.21,length(r)));
  }
  vec3 tokyo(vec2 p){
    float y=p.y,cloud=dust(p*vec2(4.,22.)+seconds*.05);
    float glow=exp(-abs(y-.027)*6.);
    vec3 col=vec3(.043,.039,.197)+vec3(.46,.055,.39)*glow*(.25+cloud);
    col+=vec3(.73,.22,.26)*glow*glow;
    vec2 q=p-vec2(.019,.082);
    float d=length(q);
    col+=vec3(.72,.11,.11)*exp(-5.*d);
    float bar=smoothstep(.74,.78,fract(y*88.))*(1.-smoothstep(.045,.137,y));
    col=mix(col,mix(vec3(1.,.22,.39),vec3(1.,.9,.51),smoothstep(.01,.19,y)),
      (1.-bar)*(1.-smoothstep(.127,.128,d)));
    col+=vec3(.3,.18,.38)*smoothstep(.61,.77,cloud);
    // Far skyline and its reflection far beneath the freeway.
    vec2 grid=vec2(p.x*65.,abs(y)*41.);
    float top=.62+1.35*hash(vec2(floor(grid.x),2.))+.72*grain(vec2(p.x*16.,.4));
    if(grid.y<top){
      col*=.39;
      col+=vec3(.35,.52,.85)*step(.74,hash(floor(grid*vec2(5.,6.))))*.37;
    }
    return col;
  }
  vec3 solar(vec2 p,vec3 sky){
    vec2 q=(p-vec2(-.037,.116))/.202;
    float d=length(q),t=seconds*.087;
    vec2 n=q/max(.001,d);
    float flare=dust(n*17.+vec2(t,d*2.));
    float plume=grain(n*109.+t);
    float r=max(0.,d-1.);
    vec3 col=sky+vec3(.79,.19,.015)*exp(-r*1.67);
    col+=vec3(1.,.46,.09)*exp(-r*(14.-10.*flare))*(.41+plume);
    col+=vec3(.99,.18,.015)*exp(-abs(r-.32*flare*flare)*41.);
    if(d<1.){
      float z=sqrt(max(0.,1.-d*d));
      vec2 uv=q/(z+1.1);
      float hot=dust(uv*14.+t);
      float lava=grain(uv*58.+hot*3.-t)+grain(uv*159.+t)*.44;
      float f=smoothstep(.08,1.42,lava*.55+hot);
      col=mix(vec3(.82,.135,.054),vec3(1.12,.94,.47),f);
      col+=vec3(.45,.53,.31)*exp((d-1.)*39.);
    }
    return col;
  }
  vec3 europa(vec2 p,vec3 sky){
    vec2 q=(p-vec2(.122,.146))/.205;
    q=mat2(.968,.25,-.25,.968)*q;
    float d=length(q);
    vec3 col=sky+vec3(.09,.26,.45)*exp(-abs(d-1.)*3.1);
    if(d<1.){
      float z=sqrt(max(0.,1.-d*d));
      float flow=q.y*28.+1.6*dust(q*vec2(4.,19.)-seconds*.02);
      float jet=sin(flow)*.22+grain(vec2(flow,19.))*.61+.16*grain(q*vec2(8.,138.));
      float light=max(.08,dot(vec3(q,z),vec3(-.75,.32,.5)));
      col=mix(vec3(.114,.19,.33),vec3(1.,.76,.6),jet)*light+vec3(.04,.106,.22);
      col+=vec3(.45,.88,1.)*exp((d-1.)*43.);
    }
    float wave=.137+.042*sin(9.*p.x+seconds*.22)+.093*grain(vec2(p.x*6.,seconds*.13));
    float curtain=p.y-wave;
    float ripple=grain(vec2(p.x*91.,seconds*.17));
    col+=vec3(.037,.79,.55)*(.22+.78*ripple)*exp(-abs(curtain)*(curtain>0.?10.:62.));
    col=mix(col,vec3(.67,.91,1.),.85*exp(-abs(p.y)*12.));
    float ridge=dust(vec2(p.x*11.,3.))*.155;
    if(p.y<ridge)col=mix(vec3(.025,.127,.35),vec3(.64,.89,1.),exp((p.y-ridge)*9.));
    return col;
  }
  vec3 singularity(vec2 p,vec3 sky){
    vec2 q=(p-vec2(.0,.174))/.116;
    q=mat2(.977,-.213,.213,.977)*q;
    float d=length(q);
    // A thin accretion disc bends into a second image above and below
    // the shadow. Its nearer half crosses in front of the event horizon.
    float bend=exp(-q.x*q.x*.47);
    float y=abs(q.y+q.x*.048);
    float ring=length(vec2(q.x,(y-bend*1.16)*4.6));
    float disc=length(vec2(q.x,(q.y+.31*bend)*6.));
    float r=min(disc,ring+.24);
    float swirl=grain(vec2(r*22.-seconds*.61,2.+.18*q.x));
    float threads=grain(vec2(r*55.+seconds*.57,q.y*2.));
    float stream=(.52+swirl*.44+threads*.37)*exp(-r*.46);
    stream*=.92+.38*clamp(-q.x,-1.,1.);
    vec3 ink=mix(vec3(1.,.275,.083),vec3(.63,.23,1.),smoothstep(-2.,2.,q.x));
    vec3 col=sky+ink*exp(-abs(d-1.)*2.)*.35;
    float hole=1.-smoothstep(.975,1.,d);
    col=mix(col,vec3(.008,.003,.028),hole);
    float band=exp(-abs(q.y+.31*bend)*10.);
    col+=ink*stream*(1.35+band)*(1.-hole+hole*band);
    col+=vec3(1.,.81,.52)*(exp(-abs(d-1.02)*38.)+.73*band);
    col+=ink*.65*exp(-abs(d-1.12)*12.);
    return col;
  }
  void main(){
    vec2 p=ray.xy/max(.19,-ray.z);
    if(realm==0){gl_FragColor=vec4(tokyo(p),1.);return;}
    vec2 v=p;
    if(realm==3){
      vec2 q=p-vec2(0.,.174);
      v-=q*.0134/max(.008,dot(q,q));
    }
    float cloud=dust(v*vec2(4.,7.));
    vec3 sky=vec3(.017,.014,.072)+vec3(.36,.086,.48)*cloud*cloud*cloud;
    sky+=vec3(.74,.84,1.)*(stars(v*106.)+.54*stars(v*179.));
    vec3 col=realm==1?solar(p,sky):realm==2?europa(p,sky):singularity(p,sky);
    gl_FragColor=vec4(col,1.);
  }`;

// Batch the foreground in one buffer per world. Wrap whole objects (rather
// than individual vertices) behind the camera to keep the silhouettes intact.
function scenery(T,scene,realm,uniforms){
  let seed=924;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  const coords=[],colors=[],model=[];
  let z=0,speed=0;
  const shade=(rgb,a)=>rgb.map(c=>a*c);
  function tri(a,b,c,ink,end=ink){
    coords.push(...a,...b,...c);colors.push(...ink,...ink,...end);
    for(let i=0;i<3;i++)model.push(z,speed);
  }
  function quad(a,b,c,d,ink,end=ink){
    tri(a,b,c,ink,end);tri(c,d,a,end,ink);
  }
  function panel(x,y,w,h,color,d=0){
    quad([x,y,d],[x+w,y,d],[x+w,y+h,d],[x,y+h,d],color);
  }
  if(realm===0){
    // Three vertical lightboxes spelling ネオン, with a moving traffic lane
    // above the road and a second one visible between the piers below.
    for(let i=0;i<11;i++){
      z=-i*32;
      const x=(i%2?1:-1)*(16+rand()*3),y=rand()*12-3;
      const cyan=[.17,1.,.97],rose=[1.,.08,.36];
      const ink=i%2?cyan:rose;
      panel(x-1.85,y-1,3.7,12,ink);
      panel(x-1.75,y-.9,3.5,11.8,shade(ink,.19),.02);
      const line=(a,b,c,d)=>{
        const r=.12/Math.hypot(a-c,b-d),u=(b-d)*r,v=(c-a)*r;
        const pt=(m,n,s)=>[x+m+s*u,y+n+s*v,.04];
        quad(pt(a,b,-1),pt(c,d,-1),pt(c,d,1),pt(a,b,1),[1.,.93,1.]);
      };
      line(-.28,10,.29,9.66);line(-1.1,9.18,.95,9.18);
      line(.95,9.18,-1.28,7.72);line(0,8.48,0,7.03);line(.49,8.25,1.29,7.73);
      line(-1.25,5.54,1.3,5.54);line(.48,6.4,.48,3.76);
      line(.48,3.76,-.06,3.94);line(.3,5.51,-1.21,4.12);
      line(-1.04,2.44,-.23,1.98);line(-1.01,.34,.39,1.07);line(.39,1.07,1.22,2.28);
    }
    for(let i=0;i<38;i++){
      z=-rand()*352;speed=(9+rand()*20)*(i%2?1:-1);
      const x=rand()*110-55,y=i%3?11+rand()*13:-9-rand()*8;
      const lamp=speed>0?[1.,.21,.17]:[.26,.84,1.];
      panel(x,y,3.9,.45,[.064,.054,.19]);panel(x+.81,y+.45,1.74,.24,[.28,.49,.67]);
      panel(x,y+.085,3.9,.088,lamp,.03);
      panel(x+(speed>0?.06:3.53),y+.05,.31,.28,[1.,.95,.87],.04);
      panel(x+(speed>0?-4:3.9),y+.08,4,.062,shade(lamp,.82));
    }
  }else{
    const ice=realm===2,solar=realm===1;
    // A double-ended, faceted crystal or a rocky fragment.
    function shard(x,y,r,h,lean){
      const ring=[],top=[x+lean,y+h,0],bottom=[x-lean,y-h,0];
      const base=ice?[.22,.75,1.]:solar?[1.,.34,.08]:[.68,.34,.94];
      for(let j=0;j<6;j++){
        const a=j*Math.PI/3;
        ring.push([x+r*Math.cos(a),y+(rand()-.5)*h*.5,r*Math.sin(a)]);
      }
      for(let j=0;j<6;j++){
        const a=ring[j],b=ring[(j+1)%6];
        const f=ice?.26+rand()*.76:.05+rand()*.24;
        tri(a,b,top,shade(base,f),ice?[.9,1.,1.]:shade(base,1.22));
        tri(a,b,bottom,shade(base,f*.78),[.043,.024,.136]);
      }
    }
    for(let i=0;i<(ice?128:191);i++){
      z=-rand()*352;
      const size=.42+rand()*(ice?6.2:3.4),side=i%2?-1:1;
      const x=side*(16+size+rand()*(ice?25:67));
      const y=ice?rand()*19-17:rand()*64-30;
      shard(x,y,size,ice?9+rand()*32:size*1.27,(rand()-.5)*size*1.6);
    }
    if(ice){
      // Ribbed roof, with openings for the aurora between each tunnel.
      for(let i=0;i<3;i++){
        z=-29-i*117;
        for(let j=0;j<16;j++){
          const arc=(k,t)=>[20*Math.cos(k*Math.PI/16),19*Math.sin(k*Math.PI/16)+1,t];
          const ink=[.19,.72,.92];
          quad(arc(j,0),arc(j+1,0),arc(j+1,-55),arc(j,-55),
            shade(ink,.45+rand()*.58),shade(ink,.22+rand()*.43));
          for(let m=0;m<6;m++){
            const a=[...arc(j,-m*10)],b=arc(j+1,-m*10);
            a[1]-=.08;b[1]-=.08;
            tri(a,b,[(a[0]+b[0])*.5,(a[1]+b[1])*.5-rand()*3.6,a[2]-5],
              [.56,.89,1.],[.08,.44,.67]);
          }
        }
        for(let j=0;j<38;j++){
          z=-29-i*117-rand()*55;
          shard((rand()-.5)*25,18+rand()*4,.5+rand(),2+rand()*4,rand()*1.5);
        }
      }
    }
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(coords,3));
  g.setAttribute("ink",new T.Float32BufferAttribute(colors,3));
  g.setAttribute("motion",new T.Float32BufferAttribute(model,2));
  const m=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,
    vertexShader:`
      attribute vec3 ink;
      attribute vec2 motion;
      uniform float seconds,metres;
      uniform int realm;
      varying vec3 shade;
      void main(){
        vec3 p=position;
        float z=mod(motion.x+metres+300.,352.)-300.;
        if(motion.y!=0.)p.x=mod(p.x+seconds*motion.y+55.,110.)-55.;
        if(realm==3){
          float turn=.27*seconds+motion.x;
          p.xy=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*p.xy;
          // Keep the flying rocks outside the playable lane, even as
          // they spiral toward the vanishing point of the accretion disc.
          p.xy*=1.-smoothstep(20.,280.,-z)*.81;
          p.x=sign(position.x)*(15.+.83*abs(p.x));
          p.y-=.174*z;
        }
        p.z+=z;
        vec3 fog=realm==0?vec3(.44,.13,.39):realm==1?vec3(.88,.23,.074):
          realm==2?vec3(.37,.82,.99):vec3(.24,.094,.34);
        shade=mix(ink,fog,.78*smoothstep(25.,270.,-z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec3 shade;
      void main(){gl_FragColor=vec4(shade,1.);}`
  });
  const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;scene.add(mesh);
  return mesh;
}

// Rain is in world space. The sun emits loops of plasma, and the black
// hole pulls fragments toward the disc instead of scrolling star trails.
function weather(T,scene,uniforms){
  const xyz=[],seeds=[];
  let seed=484;
  const rand=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
  for(let i=0;i<700;i++){
    const s=[rand(),rand(),rand()];
    for(let j=0;j<2;j++){xyz.push(j,0,0);seeds.push(...s)}
  }
  const g=new T.BufferGeometry();
  g.setAttribute("position",new T.Float32BufferAttribute(xyz,3));
  g.setAttribute("seed",new T.Float32BufferAttribute(seeds,3));
  const m=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float seconds,metres;
      uniform int realm;
      attribute vec3 seed;
      varying vec4 tint;
      void main(){
        float head=position.x;
        float z=mod(seed.z*58.+metres,58.)-48.;
        vec3 p=vec3((seed.x-.5)*38.,0.,z);
        float alpha=.12+.47*seed.z;
        if(realm==0){
          p.y=mod(seed.y*27.-23.*seconds,27.)-8.+head*1.48;
          p.x-=head*.26;
          tint=vec4(.53,.71,1.,.52*alpha*(1.-.84*head));
        }else if(realm==2){
          p.y=mod(seed.y*27.-2.5*seconds,27.)-8.+head*.064;
          p.x+=sin(seconds+seed.z*12.);
          tint=vec4(.79,.93,1.,alpha);
        }else if(realm==1){
          // Tangent streaks circulating through a braided magnetic arch.
          float a=(seed.y+.17*seconds+head*.018)*6.283;
          float r=20.+seed.x*7.+sin(a*8.+seconds*2.);
          p=vec3(cos(a)*r,sin(a)*r*.88,mod(ceil(seed.z*4.)*87.+metres,348.)-303.+seed.x*17.);
          tint=vec4(1.,.66,.23,(1.-head)*.9);
        }else{
          float w=fract(seed.z+seconds*(.085+.12*seed.x));
          float a=seed.y*6.283+2.*w+head*.05;
          float r=(34.+seed.x*41.)*(1.-.92*w-head*.015);
          p.z=1.-w*239.-head*6.;
          p.xy=r*vec2(cos(a),sin(a))-vec2(0.,p.z*.174);
          tint=vec4(1.,.64,.9,.85*(1.-head)*sin(w*3.14159));
        }
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      varying vec4 tint;
      void main(){gl_FragColor=tint;}`
  });
  const streaks=new T.LineSegments(g,m);
  streaks.frustumCulled=false;streaks.renderOrder=1;scene.add(streaks);
  return streaks;
}

export function worlds(T,scene){
  const uniforms={realm:{value:0},seconds:{value:0},metres:{value:0}};
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,depthWrite:false,vertexShader:skyVertex,fragmentShader:skyFragment
  }));
  sky.frustumCulled=false;sky.renderOrder=20;scene.add(sky);
  const streaks=weather(T,scene,uniforms),layers=[];
  let city,active=-1;
  return function update(f,still){
    const next=f.world==="solar"?1:f.world==="europa"?2:f.world==="void"?3:0;
    if(active!==next){
      if(active>=0)layers[active].visible=false;
      layers[next]??=scenery(T,scene,next,uniforms);
      layers[next].visible=true;
      if(!next&&!city){city=boulevard(T);scene.add(city.mesh)}
      if(city)city.mesh.visible=!next;
      active=uniforms.realm.value=next;
    }
    const time=still?0:f.time,metres=f.progress*stride;
    uniforms.seconds.value=time;uniforms.metres.value=metres;
    streaks.visible=!still;
    if(!active)city.update(metres,time);
  };
}
