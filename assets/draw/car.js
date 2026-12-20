// Original single-seat prototype. All coordinates in metres, nose down -Z.
// A single opaque mesh batches the hull, wheels, carbon and emissive trim.
export function makeCar(T,color="#ff6125"){
  const car=new T.Group(), pos=[], colors=[], params=[], glows=[], tints=[], boxes=[], jets=[];
  const body=new T.Color(color).convertLinearToSRGB().toArray();
  const pigment=(r,g,b,k=0)=>[r,g,b,k], paint=[...body,1],
    stripe=pigment(.935,.944,.982,1), black=pigment(.043,.054,.092),
    carbon=pigment(.078,.094,.142), steel=pigment(.18,.224,.312,.6),
    chrome=pigment(.56,.65,.71,1), glass=pigment(.022,.086,.182,2),
    tyre=pigment(.028,.031,.053,-1), red=pigment(.98,.028,.107,3),
    pink=pigment(1,.72,.76,3), ice=pigment(.29,.88,1,3),
    hot=pigment(.93,1,1,3), cyan=pigment(.03,.48,1,3);
  let side=1,wheel=0;
  function put(p,m){
    pos.push(p[0]*side,p[1],p[2]);
    colors.push(m[0],m[1],m[2]);params.push(m[3],wheel);
  }
  function face(m,a,b,c,d){
    put(a,m);put(b,m);put(c,m);
    if(d){put(a,m);put(c,m);put(d,m)}
  }
  function join(a,b,mats){
    for(let i=1;i<a.length;i++)face(mats[i-1]||mats[0],a[i-1],a[i],b[i],b[i-1]);
  }
  function box(m,x,y,z,w,h,d){
    const plane=z=>[[x-w,y-h,z],[x+w,y-h,z],[x+w,y+h,z],[x-w,y+h,z],[x-w,y-h,z]];
    const a=plane(z-d),b=plane(z+d);
    join(a,b,[m]);face(m,...a);face(m,...b);
  }
  function flare(x,y,z,w,h,rgb,strength,nozzle=0){
    for(const [u,v] of [[-1,1],[-1,-1],[1,-1],[-1,1],[1,-1],[1,1]]){
      glows.push(side*x,y,z);tints.push(...rgb,strength);
      boxes.push(u,v,w,h);jets.push(nozzle);
    }
  }
  for(side of [-1,1]){
    // Variable stations along the chassis, with raised blade fenders.
    const rows=[
      [-2.04,.69,.281,.30,.25],[-1.84,.875,.416,.46,.396],
      [-1.53,.936,.53,.633,.55],[-1.24,.98,.575,.772,.67],
      [-.89,.956,.626,.737,.614],[-.665,.896,.645,.662,.576],
      [-.16,.843,.618,.63,.495],[.39,.824,.607,.627,.528],
      [.845,.973,.727,.802,.654],[1.25,.995,.748,.823,.719],
      [1.56,.978,.689,.776,.672],[1.86,.921,.658,.717,.618]
    ];
    const deck=rows.map(([z,x,y,f,s])=>[
      [0,y,z],[.072,y,z],[.084,y,z],[.182,y-.009,z],
      [x*.596,y-.047,z],[x*.711,f-.035,z],[x*.906,f,z],
      [x,s,z],[x*.971,s-.083,z],[x*.716,.19,z],[0,.15,z]
    ]);
    for(let i=1;i<deck.length;i++)join(deck[i-1],deck[i],
      [carbon,stripe,paint,paint,black,paint,paint,steel,carbon,black]);
    face(carbon,[0,.16,-2.04],[.69,.16,-2.04],[.69,.258,-2.04],[0,.282,-2.04]);
    for(const row of [0,1]){
      const y=.178+row*.037;
      face(row?chrome:black,[0,y,-2.115],[.76,y,-2.108],[.942,y,-1.65],[0,y,-1.65]);
    }
    face(carbon,[0,.131,-2.109],[.757,.131,-2.108],[.773,.214,-2.108],[0,.214,-2.109]);
    face(black,[.757,.131,-2.108],[.938,.137,-1.651],[.942,.213,-1.65],[.773,.214,-2.108]);
    face(paint,[.688,.163,-2.077],[.688,.257,-2.04],[.873,.4,-1.842],[.922,.178,-1.703]);
    face(carbon,[.368,.354,-1.982],[.836,.411,-1.914],[.907,.607,-1.531],[.697,.462,-1.856]);
    face(carbon,[.368,.303,-1.982],[.836,.376,-1.914],[.843,.437,-1.907],[.38,.383,-1.971]);
    face(paint,[.836,.376,-1.914],[.912,.421,-1.663],[.895,.573,-1.62],[.843,.437,-1.907]);
    face(black,[.895,.573,-1.62],[.922,.417,-1.64],[.926,.541,-1.526],[.904,.59,-1.53]);
    face(ice,[.38,.383,-1.971],[.843,.437,-1.907],[.895,.573,-1.62],[.712,.455,-1.87]);
    face(hot,[.38,.384,-1.973],[.826,.423,-1.918],[.845,.444,-1.9],[.714,.436,-1.906]);
    for(let j=0;j<3;j++){
      const x=.452+j*.081;
      face(ice,[x,.344,-1.996],[x+.045,.35,-1.99],[x+.101,.375,-1.967],[x+.056,.37,-1.97]);
    }
    flare(.706,.449,-1.94,.231,.106,[.09,.65,1],.67,-1);
    box(carbon,.803,.183,0,.126,.073,.82);
    box(paint,.906,.173,0,.037,.04,.81);
    box(ice,.946,.169,0,.003,.007,.78);
    face(black,[.88,.201,-.798],[.907,.575,-.734],[.912,.526,.693],[.908,.196,.738]);
    face(paint,[.905,.376,-.731],[.905,.586,-.697],[.856,.496,.37],[.887,.403,.074]);
    face(paint,[.939,.241,-.758],[.923,.521,-.732],[.944,.299,-.341],[.943,.259,-.258]);
    face(stripe,[.95,.219,-.537],[.952,.262,-.605],[.962,.345,.206],[.956,.283,.156]);
    face(paint,[.948,.235,-.23],[.955,.338,.064],[.974,.637,.787],[.94,.242,.725]);
    face(steel,[.938,.245,.206],[.979,.543,.599],[.969,.555,.763],[.94,.241,.72]);
    face(black,[.961,.271,.272],[.983,.513,.629],[.97,.534,.722],[.96,.263,.681]);
    face(carbon,[.688,.649,-.336],[.744,.677,-.437],[.921,.727,-.494],[.957,.704,-.411]);
    box(carbon,.704,.694,-.426,.179,.019,.024);
    face(steel,[.671,.584,-.405],[.682,.584,-.504],[.779,.692,-.46],[.737,.696,-.38]);
    box(paint,.931,.732,-.451,.065,.037,.054);
    box(glass,.938,.727,-.392,.054,.024,.006);
    // Canopy, roof stripe and angular vents.
    const canopy=[[-.928,.642,.595,.456],[-.248,.998,.611,.628],
      [.11,1.047,.604,.636],[.484,1.022,.63,.618],[1.218,.756,.718,.627]];
    let last;
    for(const [j,[z,y,b,w]] of canopy.entries()){
      const pts=[[0,y,z],[.277,y-.007,z],[.397,y-.044,z],[w*.89,y*.49+b*.51,z],[w,b,z]];
      if(last)join(last,pts,j===1||j===4?[glass,glass,paint,glass]:[carbon,paint,carbon,glass]);
      last=pts;
    }
    face(paint,[.441,.973,.351],[.395,.976,.502],[.654,.719,1.248],[.646,.638,.786]);
    face(steel,[.462,.925,.33],[.496,.889,.277],[.639,.62,.363],[.648,.62,.456]);
    for(let k=0;k<6;k++){
      const z=.53+k*.115,y=1.036-(z-.487)*.364;
      box(carbon,.214,y,z,.214,.024,.021);
    }
    box(black,.33,.749,1.46,.232,.012,.192);
    for(let i=0;i<5;i++)box(steel,.329,.772,1.298+i*.08,.199,.014,.018);
    // Rear valance and split taillights.
    face(black,[0,.135,1.899],[.914,.177,1.899],[.925,.622,1.879],[0,.658,1.879]);
    face(paint,[0,.66,1.876],[.787,.72,1.87],[.938,.637,1.871],[0,.586,1.905]);
    face(paint,[.921,.65,1.884],[.98,.669,1.582],[.979,.244,1.659],[.858,.216,1.918]);
    face(carbon,[.858,.216,1.918],[.979,.244,1.659],[.958,.13,1.873],[.797,.114,1.934]);
    face(black,[0,.473,1.905],[.859,.498,1.905],[.941,.64,1.904],[0,.596,1.904]);
    const band=(m,y,h,z)=>{
      const shape=[[0,y,z],[.265,y,z],[.355,y+.053,z],[.914,y+.06,z]];
      join(shape,shape.map(([x,b,c])=>[x,b+h,c]),[m]);
    };
    band(red,.506,.073,1.913);band(pink,.538,.014,1.916);
    for(let k=0;k<3;k++){
      const x=.728+.063*k;
      face(red,[x,.51,1.918],[x+.04,.51,1.918],[x+.074,.555,1.918],[x+.034,.555,1.918]);
    }
    flare(.622,.596,1.934,.46,.105,[1,.01,.065],.72);
    box(carbon,.801,.333,1.89,.054,.166,.039);
    for(let i=0;i<7;i++)box(steel,.182,.252+i*.032,1.922,.165,.006,.009);
    face(carbon,[.771,.086,1.906],[.98,.086,1.877],[.962,.196,1.876],[.732,.273,1.905]);
    face(paint,[.734,.139,1.926],[.834,.157,1.931],[.921,.547,1.919],[.862,.54,1.92]);
    face(paint,[.359,.093,1.945],[.831,.101,1.94],[.847,.188,1.938],[.455,.126,1.94]);
    face(stripe,[.757,.205,1.939],[.811,.232,1.939],[.855,.383,1.937],[.801,.351,1.937]);
    box(carbon,.621,.1,1.922,.326,.032,.047);
    box(ice,.617,.111,1.97,.263,.006,.002);
    for(let i=0;i<4;i++)box(chrome,.437+.075*i,.506,1.926,.029,.009,.002);
    box(tyre,.051,.454,1.956,.06,.061,.003);
    face(ice,[0,.385,1.962],[.085,.491,1.962],[.045,.489,1.962],[0,.434,1.962]);
    box(black,.181,.106,1.84,.183,.048,.14);
    for(let i=0;i<3;i++)box(steel,.065+i*.13,.137,1.888,.012,.081,.101);
    for(const [r,r2,z,m] of [[.18,.165,1.942,steel],[.165,.149,1.946,chrome],
      [.149,.127,1.948,black],[.127,.101,1.95,cyan],[.101,.087,1.952,ice],[.087,0,1.954,hot]]){
      const p=(r,a)=>[.55+r*Math.cos(a),.31+r*.85*Math.sin(a),z];
      for(let i=0;i<12;i++){
        const a=i*Math.PI/6,b=a+Math.PI/6;
        face(m,p(r,a),p(r,b),p(r2,b),r2?p(r2,a):null);
      }
    }
    flare(.55,.31,1.966,.37,.25,[.05,.47,1],.74,1);
    // Carbon rear wing with swept ends and exposed brackets.
    face(carbon,[.547,.69,1.53],[.547,.686,1.673],[.547,.981,1.829],[.547,.982,1.733]);
    box(black,.537,.826,1.691,.027,.132,.037);
    face(carbon,[0,.936,1.638],[.959,.986,1.748],[.998,1.018,1.934],[0,.971,1.856]);
    face(steel,[0,.971,1.856],[.998,1.018,1.934],[.992,.958,1.928],[0,.922,1.855]);
    face(paint,[.54,.965,1.707],[.962,.991,1.749],[.993,1.022,1.937],[.542,1.001,1.904]);
    face(stripe,[.761,.958,1.918],[.834,.958,1.923],[.83,1.001,1.927],[.759,.999,1.922]);
    face(red,[0,.942,1.862],[.265,.954,1.887],[.267,.971,1.89],[0,.961,1.864]);
    face(paint,[.945,.886,1.739],[.943,1.047,1.67],[.987,1.079,1.995],[.98,.924,1.986]);
    // Carbon floor and the two insulated rails exposed by a barrel roll.
    box(carbon,.355,.131,.02,.36,.021,1.78);
    box(steel,.501,.103,.04,.082,.007,1.53);
    box(cyan,.503,.094,.04,.026,.004,1.44);
    for(let j=0;j<6;j++)box(black,.19,.102,.2+j*.135,.184,.011,.041);
    // Tyres, milled alloy rims and slotted spokes.
    for(const z of [-1.26,1.253]){
      wheel=z<0?side:side*4;
      const point=(u,r,a)=>[u,.344+r*Math.cos(a),z+r*Math.sin(a)];
      for(const [u,r,v,q,m] of [[.716,.316,.743,.344,tyre],[.743,.344,.96,.344,tyre],
        [.96,.344,.992,.316,black],[.992,.316,.999,.265,tyre],[.999,.265,1,.24,chrome],
        [1,.24,.991,.221,paint],[.991,.221,.965,.197,carbon],[.965,.197,.966,0,black]]){
        for(let i=0;i<24;i++){
          const a=i*Math.PI/12,b=a+Math.PI/12;
          face(m,point(u,r,a),point(u,r,b),point(v,q,b),q?point(v,q,a):null);
        }
      }
      wheel=z<0?side*2:side*3;
      for(let i=0;i<8;i++){
        const a=i*Math.PI/4;
        face(paint,point(.999,0,0),point(.999,.067,a),point(.999,.067,a+Math.PI/4));
        face(chrome,point(1,.05,a),point(1,.049,a+.65),point(1,.224,a+.45),point(1,.224,a+.22));
      }
      wheel=0;
    }
  }
  const uniforms={boost:{value:0},clock:{value:0},steer:{value:0},visibility:{value:1}};
  uniforms.weight={value:new T.Vector3()};
  uniforms.horizon={value:new T.Vector3(1,.16,.54)};
  uniforms.spin={value:0};
  function geometry(p,attributes){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    for(const [key,data,size] of attributes)g.setAttribute(key,new T.Float32BufferAttribute(data,size));
    return g;
  }
  const g=geometry(pos,[['pigment',colors,3],['finish',params,2]]);
  g.computeVertexNormals();
  const m=new T.ShaderMaterial({side:T.DoubleSide,uniforms,
    vertexShader:`
      uniform float steer,spin;
      uniform vec3 weight;
      attribute vec3 pigment;
      attribute vec2 finish;
      varying vec3 coat,n,v,local;
      varying float kind;
      void main(){
        vec3 p=position;
        // Wheels track the deck as the sprung mass pitches, rolls and
        // compresses. A single draw keeps the per-rival cost fixed.
        if(finish.y==0.)p.y+=dot(vec3(1.,p.x,p.z),weight);
        if(abs(finish.y)>1.5&&abs(finish.y)<3.5){
          float a=spin;
          vec2 hub=vec2(.344,abs(finish.y)>2.5?1.253:-1.26);
          p.yz=mat2(cos(a),-sin(a),sin(a),cos(a))*(p.yz-hub)+hub;
        }
        if(finish.y!=0.&&abs(finish.y)<2.5){
          float k=.21*steer;
          vec2 axle=vec2(.86*sign(finish.y),-1.26);
          p.xz=mat2(cos(k),-sin(k),sin(k),cos(k))*(p.xz-axle)+axle;
        }
        vec4 centre=modelViewMatrix*vec4(p,1.);
        v=-centre.xyz;n=normalMatrix*normal;
        coat=pigment;kind=finish.x;local=p;
        gl_Position=projectionMatrix*centre;
      }`,
    fragmentShader:`
      uniform float visibility;
      uniform vec3 horizon;
      uniform float clock;
      varying vec3 coat,n,v,local;
      varying float kind;
      void main(){
        // Screen-door fade for passing rivals keeps opaque depth testing.
        if(visibility<1.&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>=visibility)discard;
        vec3 eye=normalize(v),N=normalize(n);
        N=dot(eye,N)>0.?N:-N;
        vec3 R=reflect(-eye,N);
        float light=.43+.52*max(0.,dot(N,normalize(vec3(-.4,1.,.44))));
        light+=.13*smoothstep(-.3,.91,local.y);
        light+=.04*cos(local.z*5.2);
        R.y+=.103*local.y+.035*abs(local.x);
        float rim=pow(max(0.,1.-dot(N,eye)),2.);
        vec3 sky=mix(horizon,vec3(.24,.49,.96),smoothstep(-.15,.42,R.y));
        vec2 signUV=vec2(R.x*3.+R.z*1.7,R.y*3.-clock*1.36);
        float reflection=pow(max(0.,cos(signUV.y*3.+signUV.x)),6.);
        sky+=horizon*reflection*.39;
        float strip=exp(-abs(.16-R.y)*11.)+.6*exp(-abs(.52-R.y)*27.);
        vec3 spec=vec3(1.,.91,.77)*pow(max(0.,dot(R,normalize(vec3(.82,.96,-.365)))),24.);
        float dash=abs(fract(R.x*17.+local.z*.6)-.5);
        strip+=.4*smoothstep(.25,.42,dash)*exp(-abs(.095-R.y)*14.);
        vec3 body=coat*light+sky*(rim*.43+strip*.58)*(.25+.65*max(kind,0.));
        body+=spec*max(kind,0.)*.48+vec3(.047,.036,.069)*smoothstep(.55,1.04,local.y);
        if(kind>1.5){
          float film=pow(max(0.,R.y),2.);
          body=coat*.73+vec3(.15,.25,.46)*film+sky*(rim*.34+strip*.38)+spec*.41;
          body+=vec3(.025,.058,.108)*smoothstep(.77,.96,local.y);
        }
        if(kind>2.5)body=coat;
        gl_FragColor=vec4(body,1.);
      }`
  });
  car.add(new T.Mesh(g,m));
  const halo=geometry(glows,[['tint',tints,4],['beam',boxes,4],['jet',jets,1]]);
  const bloom=new T.ShaderMaterial({uniforms,transparent:true,blending:T.AdditiveBlending,depthWrite:false,
    vertexShader:`
      uniform float boost,clock,visibility;
      uniform vec3 weight;
      attribute vec4 beam,tint;
      attribute float jet;
      varying vec4 rgb;
      varying vec2 uvRay;
      void main(){
        vec3 p=position;
        p.y+=dot(vec3(1.,p.x,p.z),weight);
        float power=boost*max(jet,0.);
        p.z+=power*.68*(1.-beam.y)*(.91+.09*cos(clock*61.));
        vec4 centre=modelViewMatrix*vec4(p,1.);
        centre.xy+=beam.xy*beam.zw;
        gl_Position=projectionMatrix*centre;
        uvRay=beam.xy;rgb=tint*(1.+power*.8);
        float facing=(modelViewMatrix*vec4(0.,0.,1.,0.)).z;
        rgb.a*=visibility*smoothstep(-.12,.3,jet<-.5?-facing:facing);
      }`,
    fragmentShader:`
      varying vec4 rgb;
      varying vec2 uvRay;
      void main(){
        float d=dot(uvRay,uvRay);
        gl_FragColor=vec4(rgb.rgb,rgb.a*exp(-d*3.6));
      }`
  });
  const haloMesh=new T.Mesh(halo,bloom);haloMesh.renderOrder=4;car.add(haloMesh);
  car.userData.update=(time=0,boost=0,steer=0,alpha=1,travel=0,spring=0,roll=0,pitch=0,reflection)=>{
    uniforms.weight.value.set(spring,roll,pitch);
    uniforms.spin.value=travel/.344;
    if(reflection)uniforms.horizon.value.fromArray(reflection);
    uniforms.clock.value=time;
    uniforms.boost.value=Math.max(0,Math.min(1,boost));
    uniforms.steer.value=Math.max(-1,Math.min(1,steer));
    uniforms.visibility.value=Math.max(0,Math.min(1,alpha));
  };
  return car;
}
