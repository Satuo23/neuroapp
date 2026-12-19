// Aircraft are lofted from sections along the keel, wings and fins. Geometry
// is batched by finish so a hull costs the same draws at every training tier.
const hulls = [
  // porcelain, secondary, livery, canopy, nacelle spacing, fin height
  [0xe2e8ee,0x8895a5,0xff6b0a,0x093864,1.06,1.08],
  [0xcbeaec,0x48768a,0x11dcc2,0x004359,1.36,.41],
  [0x5b507e,0x27253e,0xdb6bff,0x411a68,.93,1.27],
  [0xffdb83,0xc35420,0xff4824,0x371535,1.12,1.14],
  [0x399ab0,0x234562,0x74ffcc,0x0a3040,1.28,.74],
  [0xfff5dc,0x8b4950,0xff6644,0x541e46,1.11,1.36],
  [0x291d49,0x100d21,0xffb043,0x401573,1.39,.96]
];
// Each wing station specifies span, leading and trailing edges, rise and half thickness.
const planforms = [
  [[.36,1.56,-2.44,0,.23],[1.2,.6,-2.39,.02,.17],[2.65,-.98,-2.39,.08,.09],[3.16,-1.85,-2.53,.24,.04]],
  [[.46,1.74,-2.52,0,.27],[1.65,.9,-2.33,.08,.19],[2.63,.14,-2.36,.16,.14],[3.13,-.8,-2.54,.08,.08],[3.45,-1.58,-2.89,-.21,.03]],
  [[.22,1.92,-2.14,0,.18],[1.32,.18,-1.86,.06,.1],[2.39,-1.94,-2.87,.18,.065],[2.64,-2.84,-3.19,.49,.024]],
  [[.39,1.34,-2.37,0,.27],[1.72,.37,-2.12,.09,.15],[2.47,-.14,-2.2,.31,.09],[3.23,-.31,-.87,.91,.048]],
  [[.38,1.33,-2.21,0,.24],[1.63,.22,-2.02,.04,.14],[2.3,.34,-1.52,.13,.09],[3.07,1.37,.27,.26,.032]],
  [[.35,1.64,-2.22,0,.28],[1.72,.48,-1.65,.05,.15],[2.27,-.32,-1.66,.06,.12],[3.28,-2.27,-2.72,.12,.045]],
  [[.26,1.39,-1.79,0,.2],[1.33,-.12,-1.96,.04,.15],[1.84,-.7,-1.7,.25,.045]]
];
const tau=Math.PI*2;
const bevel=[[1,-.28],[1,.26],[.62,.86],[.29,1],[-.29,1],[-.62,.86],[-1,.26],[-1,-.28],[-.63,-.84],[-.32,-1],[.32,-1],[.63,-.84]];
const mix=(a,b,t)=>a+(b-a)*t;
const blend=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));

export function buildShip(T,{ship=0,engine=0,levels=[]}={}){
  const id=hulls[ship]?ship:0, omega=id===6;
  const [ivory,grey,mark,glass,spacing,fin]=hulls[id];
  const energy=omega?0xb779ff:[0x34eaff,0x37ffae,0xf469ff,0xff9e2a][engine]??0x34eaff;
  const group=new T.Group(), batches=new Map(), blooms=[];
  group.userData.mounts=[
    [spacing,.42,-2.52],[0,.71,-1.61],[.73,.2,1.24],
    [.59,.58,-1.58],[spacing+.38,-.34,-.79],[spacing-.36,.81,-2.48]
  ];
  const metal=(color,metalness=.53,roughness=.31,envMapIntensity=1)=>new T.MeshStandardMaterial({
    color,metalness,roughness,envMapIntensity,flatShading:true,side:T.DoubleSide
  });
  const lamp=color=>new T.MeshBasicMaterial({color,side:T.DoubleSide,toneMapped:false});
  const pearl=metal(ivory,.35,.25),alum=metal(grey),accent=metal(mark,.36,.22),
    dark=metal(0x192030,.76,.32),inset=metal(0x080d18,.48,.48),
    nickel=metal(0x8196aa,.87,.18), canopy=metal(glass,.61,.088,1.8),
    hot=lamp(energy),white=lamp(omega?0xf5d7ff:0xe2ffff),warning=lamp(0xff6224);
  canopy.emissive.setHex(glass).multiplyScalar(.28);
  const tri=(m,a,b,c)=>{
    if(!batches.has(m)) batches.set(m,[]);
    batches.get(m).push(...a,...b,...c);
  };
  const quad=(m,a,b,c,d)=>{tri(m,a,b,c);tri(m,a,c,d)};
  function join(m,a,b){
    for(let j=0;j<a.length;j++){
      const k=(j+1)%a.length;
      quad(Array.isArray(m)?m[j]??m[0]:m,a[j],a[k],b[k],b[j]);
    }
  }
  function lid(m,r){
    for(let i=1;i<r.length-1;i++)tri(m,r[0],r[i],r[i+1]);
  }
  // Central chassis, canopy, spars and segmented turbine housings.
  function loft(m,rows,shape=bevel){
    let last;
    for(const [z,x,y,w,h] of rows){
      const r=shape.map(([u,v])=>[x+w*u,y+h*v,z]);
      if(last) join(m,last,r);
      else lid(Array.isArray(m)?m[0]:m,r.slice().reverse());
      last=r;
    }
    lid(Array.isArray(m)?m[0]:m,last);
  }
  // Small rectangular gussets and emissive inlays, with a full local frame.
  function bar(m,a,b,w,h=w){
    const A=new T.Vector3(...a),B=new T.Vector3(...b),axis=B.clone().sub(A).normalize();
    const u=new T.Vector3(0,1,0);
    if(Math.abs(axis.y)>.95)u.set(0,0,1);
    u.cross(axis).normalize().multiplyScalar(w*.5);
    const v=axis.clone().cross(u).normalize().multiplyScalar(h*.5);
    const pts=p=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([i,j])=>p.clone().addScaledVector(u,i).addScaledVector(v,j).toArray());
    const a1=pts(A),b1=pts(B);join(m,a1,b1);lid(m,a1.reverse());lid(m,b1);
  }
  const circle=(n,phase=0)=>Array.from({length:n},(_,i)=>[Math.cos(i*tau/n+phase),Math.sin(i*tau/n+phase)]);
  function halo(x,y,z,r,color=energy){blooms.push({x,y,z,r,color})}
  const body=[[-2.86,0,0,.32,.175],[-2.39,0,0,.69,.34],[-1.21,0,.03,.88,.46],
    [.04,0,.01,.82,.47],[1.26,0,-.02,.57,.35],[2.41,0,-.09,.31,.23],[3.43,0,-.145,.046,.054]];
  loft(dark,body);
  const scale=([z,x,y,w,h],s)=>[z,x,y,w*s,h*s];
  // Gaps between individually fitted ceramic panels reveal a recessed keel.
  for(let i=0;i<body.length-1;i++) {
    let a=body[i],b=body[i+1];
    const top=i===0?alum:pearl;
    loft([dark,top,top,i===5?accent:top,top,top,dark,alum,dark,dark,dark,alum],
      [scale(blend(a,b,.018),1.044),scale(blend(a,b,.984),1.044)]);
  }
  loft(alum,[[-2.72,0,.18,.2,.07],[-1.23,0,.41,.33,.18],[-.66,0,.39,.51,.24]]);
  loft(inset,[[-1.15,0,.3,.42,.31],[-.33,0,.45,.57,.3],[.96,0,.28,.45,.18],[1.94,0,.23,.14,.047]]);
  const dome=[[-.87,0,.445,.4,.158],[-.45,0,.54,.488,.32],[.23,0,.49,.458,.341],
    [.95,0,.339,.36,.245],[1.78,0,.256,.081,.044]];
  loft(canopy,dome);
  loft(pearl,[[-1.21,0,.44,.32,.139],[-.84,0,.477,.476,.254],[-.536,0,.518,.49,.351]]);
  loft(nickel,[scale(blend(dome[1],dome[2],.03),1.018),scale(blend(dome[1],dome[2],.087),1.018)]);
  // Nose and forward sensor.
  loft(accent,[[3.07,0,-.123,.154,.126],[3.435,0,-.145,.052,.062]]);
  bar(inset,[0,.257,2],[0,.056,2.91],.083,.035);
  bar(hot,[0,.268,2.015],[0,.199,2.35],.025,.023);
  for(const side of [-1,1]){
    const p=(x,y,z)=>[side*x,y,z];
    const line=(m,a,b,w,h)=>bar(m,p(...a),p(...b),w,h);
    const pod=(m,rows,shape)=>loft(m,rows.map(([z,x,...r])=>[z,x*side,...r]),shape);
    pod(accent,[[1.12,.491,.189,.078,.052],[2.42,.268,.048,.051,.049],[3.13,.106,-.059,.033,.025]]);
    line(dark,[.288,.033,2.482],[.181,-.036,2.95],.038,.042);
    line(white,[.177,-.031,2.94],[.128,-.058,3.13],.026,.018);
    line(hot,[.509,.045,1.619],[.345,.016,2.341],.035,.033);
    line(nickel,[.474,.519,.034],[.102,.263,1.82],.052,.043);
    pod(alum,[[.21,.688,.0,.1,.146],[1.32,.563,-.098,.079,.128],[2.454,.297,-.132,.023,.056]]);
    line(inset,[.535,.018,1.611],[.335,-.039,2.342],.049,.102);
    line(inset,[.747,.174,.09],[.382,-.01,1.96],.069,.104);
    line(hot,[.649,.147,.626],[.402,.039,1.864],.029,.026);
    for(let k=0;k<5;k++){
      const z=1.29+.1*k;
      line(dark,[.234-.013*k,.331-.017*k,z],[.357-.016*k,.284-.016*k,z-.058],.043,.039);
    }

    // A layered planform, with chamfered leading edges and plated trailing flaps.
    const wing=planforms[id];
    function wingPoint(r,t,h){
      const [x,fore,aft,y,d]=r;
      return p(x,y+d*h,mix(fore,aft,t));
    }
    function skin(rows,a,b,top,m,bottom=.33){
      let prev;
      for(const r of rows){
        const ring=[[a,.1],[a+.028,top*.87],[a+.062,top],[b-.03,top*.78],[b,.12],[b-.056,-bottom],[a+.061,-bottom]]
          .map(([t,h])=>wingPoint(r,t,h));
        if(prev)join(m,prev,ring);else lid(m,ring);
        prev=ring;
      }
      lid(m,prev);
    }
    function paint(rows,a,b,h,m){
      for(let i=1;i<rows.length;i++){
        const p1=rows[i-1],p2=rows[i];
        quad(m,wingPoint(p1,a,h),wingPoint(p2,a,h),wingPoint(p2,b,h),wingPoint(p1,b,h));
      }
    }
    skin(wing,0,1,.63,dark,.99);
    for(let i=1;i<wing.length;i++){
      const x=wing[i-1],y=wing[i],rows=[blend(x,y,.023),blend(x,y,.985)];
      skin(rows,.017,.676,1.1,i===wing.length-1?accent:pearl);
      skin(rows,.703,.919,.91,i===1?alum:pearl);
      paint(rows,.093,.144,1.128,accent);
      paint(rows,.162,.184,1.12,dark);
      paint(rows,.801,.842,.934,alum);
      paint(rows,.688,.701,.71,hot);
      paint(rows,.631,.65,.92,dark);
      paint(rows,.962,.98,.64,hot);
      if(i===2){
        for(let k=0;k<3;k++){
          let t=.28+k*.105;
          const cut=[blend(x,y,t),blend(x,y,t+.063)];
          paint(cut,.312,.579,1.11,k===0?accent:inset);
        }
        const patch=[blend(x,y,.66),blend(x,y,.95)];
        paint(patch,.461,.586,1.107,dark);
        paint(patch,.482,.52,1.132,hot);
      }
    }
    const [reach,front,back,rise]=wing.at(-1);
    const edge=(r,m,h)=>wingPoint(r,m,h);
    const root=blend(wing[1],wing[2],.14),tip=blend(wing[1],wing[2],.928);
    bar(omega?accent:dark,edge(root,.038,.73),edge(tip,.038,.73),.094,.049);
    bar(hot,edge(root,.032,.84),edge(tip,.032,.84),.042,.032);
    for(let k=0;k<4;k++){
      let start=blend(wing[1],wing[2],.613+k*.067);
      let end=blend(wing[1],wing[2],.655+k*.067);
      paint([start,end],.241,.391,1.111,k===0?accent:alum);
    }
    pod(dark,[[back-.095,reach,rise,.038,.03],[back+.14,reach,rise,.078,.128],
      [front,reach,rise,.044,.052],[front+.29,reach,rise,.008,.008]]);
    line(hot,[reach+.057,rise+.055,back+.18],[reach+.037,rise+.042,front+.015],.033,.033);
    halo(side*reach,rise+.025,front,.33);

    // Twin ducted nacelles with layered ceramic cowls and vector nozzles.
    const d=spacing;
    const duct=[[-2.93,d,.113,.328,.298],[-2.02,d,.131,.478,.43],[-.93,d,.136,.466,.416],
      [-.11,d,.078,.323,.316],[.38,d-.012,.046,.231,.213]];
    pod(inset,duct);
    for(let i=1;i<duct.length;i++){
      const a=duct[i-1],b=duct[i];
      const c=i===1?alum:i===4?accent:pearl;
      pod([c,c,c,i===2?accent:c,c,c,c,dark,dark,alum,dark,dark],
        [scale(blend(a,b,.024),1.066),scale(blend(a,b,.961),1.066)]);
    }
    // Cool light recessed in each intake.
    const rim=circle(12,Math.PI/12);
    for(const [z,r,m] of [[.39,.235,nickel],[.398,.195,dark],[.405,.157,hot],[.414,.121,inset],[.423,.066,white]]){
      pod(m,[[z-.04,d-.013,.046,r,r*.87],[z,d-.013,.046,r,r*.87]],rim);
    }
    halo(side*(d-.013),.05,.54,.67);
    // Dorsal intake shutters follow the slope of each turbine.
    line(inset,[d,.551,-.823],[d,.439,-.206],.293,.058);
    for(let i=0;i<6;i++){
      const z=-.77+i*.092,r=.567-.0168*i;
      line(i===5?accent:dark,[d-.151,r,z],[d+.151,r+.01,z-.048],.065,.04);
      if(i===1||i===2)line(hot,[d-.097,r+.021,z-.013],[d+.097,r+.027,z-.04],.018,.015);
    }
    line(inset,[d+.294,.432,-.856],[d+.23,.294,-.161],.112,.086);
    for(let k=0;k<4;k++) {
      const z=-.764+.122*k,h=.486-.023*k,x=d+.282-.01*k;
      line(k===0?accent:nickel,[x-.04,h,z],[x+.06,h-.074,z-.039],.068,.029);
    }
    line(inset,[d+.471,.235,-1.96],[d+.454,.222,-.95],.097,.18);
    line(hot,[d+.524,.243,-1.94],[d+.511,.234,-.973],.026,.044);
    line(accent,[d+.508,.184,-1.84],[d+.495,.181,-1.46],.03,.036);
    line(white,[d+.52,.24,-1.267],[d+.52,.24,-.973],.034,.021);
    halo(side*(d+.56),.237,-1.123,.39);

    for(const [z,r,m] of [[-2.8,.416,dark],[-2.88,.413,hot],[-2.953,.399,nickel],[-3.01,.401,dark],
      [-3.093,.365,nickel],[-3.138,.368,inset],[-3.147,.29,hot],[-3.157,.206,white]]){
      pod(m,[[z,d,.128,r,r*.924],[z+.105,d,.128,r*.96,r*.89]],rim);
    }
    for(let i=0;i<12;i++){
      const x=Math.sin(i*tau/12),y=Math.cos(i*tau/12);
      line(i%3===0?accent:alum,[d+.39*x,.128+.358*y,-3.097],[d+.414*x,.128+.386*y,-2.94],.079,.056);
    }
    halo(side*d,.129,-3.32,1.59);
    halo(side*(d+.368),.245,-3.116,.68);
    // Split winglet and illuminated trim on the flanks.
    line(dark,[d+.382,.158,-.829],[d+.252,.087,-.055],.154,.13);
    line(accent,[d+.425,.192,-.835],[d+.272,.125,-.102],.125,.084);
    line(white,[d+.469,.245,-.801],[d+.365,.193,-.316],.023,.019);
    line(nickel,[d+.318,-.077,-.683],[d+.471,-.081,-1.797],.09,.074);
    for(let k=0;k<6;k++){
      const z=-1.81+.117*k;
      line(k===2?warning:inset,[d+.319,.498,z],[d+.417,.388,z+.059],.051,.051);
    }
    // Twin canted dorsal fins, titanium roots, split paint at the tips.
    function foil(rows,m){
      let last;
      for(const [h,z,l,w] of rows){
        const x=d+.066+h*(id===1?1.33:id===3?.78:.41),y=.365+h*fin;
        const q=[p(x-w,y,z),p(x+w,y,z),p(x+w*.63,y,z-l),p(x-w*.63,y,z-l)];
        if(last)join(m,last,q);else lid(m,q);
        last=q;
      }
      lid(m,last);
    }
    foil([[0,-1.231,1.495,.142],[.15,-1.506,1.15,.108],[.81,-2.466,.512,.055],[.982,-2.736,.307,.019]],dark);
    foil([[.123,-1.443,1.231,.128],[.275,-1.692,1.021,.112],[.696,-2.343,.559,.079]],pearl);
    foil([[.732,-2.363,.55,.072],[.866,-2.55,.419,.053]],accent);
    foil([[.893,-2.597,.393,.046],[.939,-2.668,.331,.034]],hot);

    // Fin trim and recessed ID bars.
    const insignia=(h,z)=>[d+.199+h*((id===1?1.33:id===3?.78:.41)-.056),.365+h*fin,z];
    for(let k=0;k<3;k++){
      const h=.339+.106*k;
      line(k===0?accent:dark,insignia(h,-2.247-k*.108),insignia(h,-2.611-k*.072),.043,.058);
    }
    line(alum,[d+.134,.489,-1.488],[d+.33,.618,-2.385],.087,.129);
    line(inset,[d+.156,.524,-1.503],[d+.353,.674,-2.32],.061,.039);
    // Ember fins on the Phoenix and forked forward chines on the Tempest.
    if(id===3||id===4||id===5){
      const x=id===4?.872:.671;
      const n=id===4?2.92:id===3?2.23:2.688;
      pod(dark,[[.11,x,.04,.173,.196],[1.17,x,.032,.174,.147],[n,x-.129,-.061,.016,.013]]);
      pod(id===5?accent:pearl,[[.16,x,.107,.151,.171],[1.452,x-.024,.055,.13,.108],[n-.047,x-.131,-.05,.024,.026]]);
      line(hot,[x+.133,.092,1.142],[x-.084,-.01,n-.17],.031,.043);
      halo(side*(x-.133),-.061,n,.39);
    }
    // Each subsystem grows visibly through three ranks.
    for(let k=0;k<(levels[0]||0);k++){
      const a=-2.662+.21*k,r=.395+.041*k;
      pod(dark,[[a,d,.135,r+.028,r],[a+.127,d,.135,r+.062,r+.015]],rim);
      pod(hot,[[a+.033,d,.135,r+.048,r+.008],[a+.086,d,.135,r+.06,r+.017]],rim);
    }
    for(let k=0;k<(levels[2]||0);k++){
      const h=.121+k*.04,z=1.15+k*.153;
      line(alum,[.49,h,z],[.76+k*.134,h+.069,z-.42],.136,.072);
      line(hot,[.621,h+.052,z-.083],[.78+k*.134,h+.111,z-.402],.044,.035);
    }
    for(let k=0;k<(levels[3]||0);k++){
      let x=.49+.129*k;
      line(nickel,[x,.481,-1.038],[x,.34,-2.22],.119,.154);
      line(warning,[x,.562,-1.152],[x,.463,-1.992],.042,.034);
    }
    for(let k=0;k<(levels[4]||0);k++){
      const h=-.18-k*.111;
      line(k===2?accent:alum,[d,-.17,.08],[d+.513+k*.267,h,-1.44],.23,.114);
      line(hot,[d+.25,-.119,-.315],[d+.608+k*.267,h+.066,-1.401],.041,.049);
    }
    for(let k=0;k<(levels[5]||0);k++){
      const x=d-.23-k*.177;
      line(nickel,[x,.336,-1.67],[x-.114,.82-k*.051,-2.536],.063,.074);
      line(hot,[x-.115,.821-k*.051,-2.54],[x-.139,.913-k*.051,-2.74],.036);
    }
    if(id===3||id===5||omega){
      // Floating outer vanes on Omega, divided feathers on Phoenix and Solstice.
      for(let k=0;k<3;k++){
        const x=omega?2.12+.455*k:1.74+.32*k,
          h=omega?.16+.16*k:id===3?.085+.039*k:-.132-.052*k,
          front=omega?1.61-.114*k:id===3?-.69:-.09-k*.42;
        const blade=[[x,front,-3.07+.143*k,h,.102],[x+.29,front-.38,-2.637+.17*k,h+.013,.091],
          [x+.423,front-.72,-2.194+.19*k,h+.125,.051]];
        skin(blade,0,1,1,k===1?alum:pearl,1);
        paint(blade,.164,.361,1.035,accent);
        paint(blade,.418,.454,1.032,hot);
      }
    }
  }
  // Spine-mounted reactor with stacked open rings.
  for(let k=0;k<(levels[1]||0)+(omega?1:0);k++){
    const r=.225+.049*k, y=.512+.123*k;
    const hoop=(size,h)=>circle(22).map(([u,v])=>[u*size,y+h,-1.61+v*size]);
    join(alum,hoop(r+.047,0),hoop(r+.047,.061));
    join(k===2?accent:nickel,hoop(r+.047,.061),hoop(r,.061));
    join(hot,hoop(r,0),hoop(r,.061));join(hot,hoop(r+.02,.063),hoop(r+.02,.093));
    if(!k)lid(white,hoop(r,.052));
    halo(0,y+.135,-1.61,.856);
  }
  // Omega's open gyroscope is held above the dark hull by six isolated
  // pylons. Only the interrupted inlay runs all the way around the core.
  if(omega){
    const point=(a,r,z)=>[r*Math.cos(a),.363+.83*r*Math.sin(a),z-.42*r*Math.sin(a)];
    for(let k=0;k<12;k++){
      const a=k*tau/12;
      const edge=(offset,w,z)=>point(a+offset*tau/12,w,z-1.73);
      const section=t=>[edge(t,1.29,-.062),edge(t,1.336,.003),edge(t,1.28,.069),edge(t,1.09,.061),edge(t,1.08,-.066)];
      const one=section(.027),two=section(.972);
      join([dark,accent,pearl,hot,inset],one,two);lid(accent,one);lid(accent,two);
      bar(hot,edge(.197,1.24,.082),edge(.835,1.24,.082),.042);
      if(k%2===0)bar(accent,edge(.223,1.063,.016),edge(.501,.894,.042),.056);
      halo(...edge(.01,1.199,.096),.53);
    }
  }
  for(const [material,coords] of batches){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    geo.computeVertexNormals();
    group.add(new T.Mesh(geo,material));
  }
  // Billboard glows share one draw. The depth test hides lights behind the hull.
  const points=[],offsets=[],colours=[];
  for(const {x,y,z,r,color} of blooms){
    const rgb=new T.Color(color);
    for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      points.push(x,y,z);offsets.push(u,v,r);colours.push(rgb.r,rgb.g,rgb.b);
    }
  }
  const lightGeo=new T.BufferGeometry();
  lightGeo.setAttribute('position',new T.Float32BufferAttribute(points,3));
  lightGeo.setAttribute('offset',new T.Float32BufferAttribute(offsets,3));
  lightGeo.setAttribute('hue',new T.Float32BufferAttribute(colours,3));
  const flare=new T.ShaderMaterial({
    uniforms:{pulse:{value:1}},transparent:true,blending:T.NormalBlending,depthWrite:false,
    vertexShader:`attribute vec3 offset,hue;
      varying vec2 uvGlow; varying vec3 tint;
      void main(){
        vec4 v=modelViewMatrix*vec4(position,1.);
        uvGlow=offset.xy;tint=hue;
        v.xy+=offset.xy*offset.z*length(modelViewMatrix[0].xyz)*.5;
        gl_Position=projectionMatrix*v;
      }`,
    fragmentShader:`uniform float pulse; varying vec2 uvGlow; varying vec3 tint;
      void main(){
        float r=length(uvGlow);
        gl_FragColor=vec4(tint,pulse*(exp(-r*5.)*.79+exp(-r*r*55.)*.59)*(1.-smoothstep(.72,1.,r)));
      }`
  });
  group.add(new T.Mesh(lightGeo,flare));
  group.userData.tick=seconds=>{flare.uniforms.pulse.value=.82+.14*Math.sin(seconds*5)+.04*Math.sin(seconds*14)};
  return group;
}
