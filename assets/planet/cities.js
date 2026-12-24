// Everything is in planet space. Each district uses an east / north / up
// coordinate frame in thousandths of the planet radius. Batch all buildings,
// all transport ribbons and all optical glows, keeping the draw count fixed.
const tau=Math.PI*2, rad=tau/360;
const {sin,cos}=Math;
const mix=(a,b,f)=>a.map((v,i)=>v+(b[i]-v)*f);
const light=(a,f)=>a.map(v=>v*f);
const white=[1,.99,.95],amber=[1,.73,.36],steel=[.18,.29,.41];
const tint=hex=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
const polar=(r,a,h)=>[r*cos(a),r*sin(a),h];

export function makeCities(T,regions){
  const group=new T.Group(), vec=(...args)=>new T.Vector3(...args);
  const uniforms={clock:{value:0},focusId:{value:-1},arrival:{value:0}};
  const mesh=(attributes,shaders,order)=>{
    const geometry=new T.BufferGeometry();
    for(const [key,[values,n]] of Object.entries(attributes))
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,n));
    const material=new T.ShaderMaterial({
      uniforms,side:T.DoubleSide,toneMapped:false,transparent:!!order,depthWrite:!order,
      forceSinglePass:true,...shaders
    });
    const object=new T.Mesh(geometry,material);
    object.renderOrder=order;
    group.add(object);
  };
  const places=regions.map(({lon,lat,color,level},id)=>{
    const a=lon*rad,b=lat*rad;
    const up=vec(cos(b)*cos(a),sin(b),-cos(b)*sin(a));
    const east=vec(-sin(a),0,-cos(a)),north=up.clone().cross(east);
    function world([x,y,z]){
      return up.clone().addScaledVector(east,.001*x).addScaledVector(north,.001*y)
        .setLength(1+z*.001);
    }
    return {id,up,east,north,world,col:tint(color),level};
  });

  const positions=[],paints=[],windows=[],ribbons=[],directions=[],edges=[],routes=[],hues=[];
  const lights=[],rays=[],tones=[];
  function bloom(point,col,radius,id,energy){
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,-1],[1,1],[-1,1]]){
      lights.push(point.x,point.y,point.z);
      rays.push(x,y,radius,id);
      tones.push(...col,energy);
    }
  }
  // A camera-facing ribbon with a soft outer glow. Its centreline is a
  // great-circle path, so the far side is hidden by the actual planet.
  function lane(curve,n,a,b,width,strength,loop=false){
    const points=Array.from({length:n+1},(_,i)=>curve(i/n));
    const seed=a.id*.526+b.id*.191;
    function write(i,edge){
      const point=points[i],l=points[i===0?(loop?n-1:0):i-1],r=points[i===n?(loop?1:n):i+1];
      ribbons.push(point.x,point.y,point.z);
      directions.push(r.x-l.x,r.y-l.y,r.z-l.z);
      edges.push(i/n,edge,width,strength);
      routes.push(a.id,b.id,seed);
      hues.push(...mix(a.col,b.col,i/n));
    }
    for(let i=0;i<n;i++){
      write(i,-1);write(i,1);write(i+1,1);
      write(i,-1);write(i+1,1);write(i+1,-1);
    }
  }

  for(const p of places){
    const {level:l,col,id,world}=p;
    const ice=mix(col,white,.56),glass=mix(steel,col,.22),dark=light(glass,.45);
    let seed=125+(id+1)*277;
    const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    function vertex(v,c,u=0,t=0){
      positions.push(v.x,v.y,v.z);paints.push(...c);windows.push(u,t);
    }
    function quad(a,b,c,d,paint,lit=0){
      const top=lit?light(paint,1.45):paint;
      vertex(a,paint);vertex(b,paint,1);vertex(c,top,1,lit);
      vertex(a,paint);vertex(c,top,1,lit);vertex(d,top,0,lit);
    }
    function prism(x,y,z,r,h,n,paint,taper=1,theta=0,lit=false){
      let first,last;
      for(let i=0;i<=n;i++){
        const a=theta+tau*i/n,dx=cos(a)*r,dy=sin(a)*r;
        const current=[world([x+dx,y+dy,z]),world([x+dx*taper,y+dy*taper,z+h])];
        if(i){
          const k=.54+.4*cos(a-.38-tau/(n*2));
          quad(last[0],current[0],current[1],last[1],light(paint,k),lit?h*.42:0);
          if(i>1 && i<n && taper){
            const roof=mix(paint,white,.2);
            vertex(last[1],roof);vertex(current[1],roof);vertex(first[1],roof);
          }
        }else first=current;
        last=current;
      }
    }
    function ring(x,y,z,r,w,paint,n=30,start=0,span=tau){
      let inner,outer;
      for(let i=0;i<=n;i++){
        const a=start+i/n*span;
        const v=world([x+r*cos(a),y+r*sin(a),z]);
        const u=world([x+(r-w)*cos(a),y+(r-w)*sin(a),z]);
        if(i)quad(inner,outer,v,u,paint);
        inner=u;outer=v;
      }
    }
    function road(x1,y1,x2,y2,z,w,paint){
      const len=Math.hypot(x2-x1,y2-y1);
      const dx=w*(y2-y1)/len,dy=w*(x1-x2)/len;
      quad(world([x1-dx,y1-dy,z]),world([x2-dx,y2-dy,z]),
        world([x2+dx,y2+dy,z]),world([x1+dx,y1+dy,z]),paint);
    }
    const range=l?20+l*14:32, height=34+l*10;
    p.range=range;
    // Unsettled ground gets a floating survey hologram. The buildings
    // and traffic remain tied to the player's actual training history.
    lane(t=>world(polar(range,t*tau,14)),48,p,p,.0065,.73,true);
    if(!l){
      ring(0,0,13,21,6,dark,48);
      ring(0,0,13.4,18,1.4,ice,48);
      for(let j=0;j<6;j++){
        const a=tau*(j/6+id/24),[x,y]=polar(26,a);
        ring(0,0,13.3,29,3,col,10,a+.06,tau/9);
        bloom(world([x,y,14]),ice,.013,id,.8);
      }
      // A faceted marker suspended between two scanning hoops.
      prism(0,0,15,.4,10,6,col,18);
      prism(0,0,25,7.2,11,6,ice,0);
      for(let j=0;j<2;j++){
        const a=id*.55+j*tau/4;
        lane(t=>world(polar(14*cos(t*tau),a,25+14*sin(t*tau))),36,p,p,.0026,.95,true);
      }
      bloom(world([0,0,25]),col,.057,id,.86);
      continue;
    }
    // Elevated rings carry trains in opposite directions. Separate entry
    // ramps connect each station to the existing, persistent street grid.
    const rail=range+8;
    prism(0,0,0,range-4,9,40,glass,1.05);
    ring(0,0,6,range-1,4,light(col,.65),40);
    ring(0,0,16,rail+2,4,dark,64);
    lane(t=>world(polar(rail,t*tau,16.4)),64,p,p,.003,1.25,true);
    if(l>=3)lane(t=>world(polar(rail-4,-t*tau,16.4)),64,p,p,.003,1,true);
    for(let j=0;j<6;j++){
      const angle=tau*j/6+.18*id,[x,y]=polar(rail,angle);
      prism(x,y,0,4,16,6,glass,.48,angle,true);
      ring(0,0,16.5,rail+3,6,ice,6,angle-.041,.082);
      road(x,y,(range-2)*cos(angle),(range-2)*sin(angle),16.5,.9,col);
    }
    // Concentric neighbourhoods use a repeatable seed. Levelling up adds
    // new blocks outside the established streets without moving the old ones.
    for(let band=0;band<l;band++){
      const r=28+14*band,n=12+band*6;
      ring(0,0,10,r+7,14.5,light(glass,.36+band*.07),n*2);
      ring(0,0,13,r+6,1.5,light(col,.82),n*2);
      for(let j=0;j<n;j++){
        const a=tau*j/n+band*.31,[x,y]=polar(r,a,13);
        const size=3.8+rng()*2.2,h=5+rng()**1.5*(21-3*band);
        prism(x,y,10,size,h,j%3?4:6,glass,.88,a+tau/8,true);
        const roof=j%4?col:amber;
        ring(x,y,10+h+.25,size*.70,.92,roof,5);
        if(j%3===0)bloom(world([x,y,10+h]),roof,.014,id,.52);
        if(j%(n/6)===0)
          road(cos(a)*(r-7),sin(a)*(r-7),cos(a+.31)*(r+7),sin(a+.31)*(r+7),13.4,.85,ice);
      }
    }
    // Central platform and distinctive district landmarks.
    prism(0,0,10,21,6,16,dark,.9);
    ring(0,0,16.3,18,1.6,col);
    if(id===0){ // Power grid with six induction coils
      prism(0,0,16,8,height-16,6,ice,.26,0,true);
      for(let i=0;i<6;i++){
        const a=tau*i/6,[x,y]=polar(16,a);
        prism(x,y,16,3.4,16,6,glass,.8);
        ring(x,y,32.5,3,2,ice,8);
        road(x,y,0,0,29,.95,col);
      }
      for(let i=0;i<3;i++)ring(0,0,height-i*5,7+4*i,1.6,ice);
    }else if(id===1){ // Elevated orbital launch platforms
      prism(0,0,16,9,height-16,8,glass,.35,0,true);
      for(let i=0;i<3;i++){
        const z=height-9*i,r=12+i*4;
        ring(0,0,z,r,5,col,36);
        ring(0,0,z+.5,r+1,1.4,ice,36);
        for(let j=0;j<3;j++){
          const a=tau*j/3+i;
          road(0,0,r*cos(a),r*sin(a),z,1.5,ice);
        }
      }
    }else if(id===2){ // Choir of rising spires wrapping a central helix
      for(let j=0;j<7;j++){
        const a=tau*j/7,[x,y]=polar(12,a);
        const h=(height-16)*(.45+.09*j);
        prism(x,y,16,4.9,h,5,mix(glass,col,j/8),.3,a,true);
        prism(x,y,16+h,2.4,6,5,ice,0);
      }
      lane(t=>world(polar(15,t*tau*1.8,19+(height-18)*t)),52,p,p,.003,.85);
    }else if(id===3){ // Stepped terraces around a suspended memory crystal
      const h=(height-25)/5;
      for(let i=0;i<5;i++){
        prism(0,0,16+h*i,21-i*2.6,h,4,glass,.92,.5+i*.12,true);
        ring(0,0,16.4+h*(i+1),21-i*2.6,2.8,col,4,.5+i*.12);
      }
      prism(0,0,height-8,1,6,4,col,6);
      prism(0,0,height-2,6,7,4,ice,0);
    }else if(id===4){ // Three faceted pylons and crystalline sky bridges
      for(let i=0;i<3;i++){
        const a=tau*i/3,[x,y]=polar(12,a);
        const h=(height-16)*(.72+i*.14);
        prism(x,y,16,4,h*.65,5,glass,1.8,a,true);
        prism(x,y,16+h*.65,7.2,h*.35,5,col,0,a);
        lane(t=>world(polar(12+24*t,a,15+(h*.5)*(1-t)+8*sin(t*Math.PI))),12,p,p,.004,1);
      }
    }else{ // Eight lotus petals around the sanctuary
      for(let j=0;j<8;j++){
        const a=tau*j/8,[x,y]=polar(13,a);
        prism(x,y,16,6,(height-16)*.53,5,col,.16,a);
      }
      prism(0,0,16,8,height-16,12,glass,.4,0,true);
      for(let i=0;i<4;i++){
        const z=height-3-5*i;
        prism(0,0,z,6+i*2,4,10,i%2?col:ice,.41);
      }
    }
    bloom(world([0,0,height+1]),col,.068,id,.84);
    bloom(world([0,0,18]),col,.14,id,.33);
  }

  const paths=[[0,1],[1,2],[0,3],[0,2],[1,3],[2,5],[0,4],[4,5],[3,5],[3,4],[2,3]];
  for(const [i,j] of paths){
    const a=places[i],b=places[j];
    const arc=a.up.angleTo(b.up),normal=vec().crossVectors(a.up,b.up).normalize();
    const start=a.range*.001,end=arc-b.range*.001;
    const growth=(a.level+b.level)/8;
    if(i===2&&j===3&&!growth)continue;
    const lift=Math.min(.16,arc*.095);
    lane(t=>a.up.clone().applyAxisAngle(normal,start+(end-start)*t)
      .multiplyScalar(1.014+sin(Math.PI*t)*lift),
      Math.ceil(arc*27),a,b,.013+growth*.004,.47+growth*.5);
  }

  // Palette values are supplied as display colours, independent of the
  // environment and the lights used to illuminate the orbiting ship.
  mesh({position:[positions,3],paint:[paints,3],pane:[windows,2]},{
    extensions:{derivatives:true},
    vertexShader:`
      attribute vec3 paint;
      attribute vec2 pane;
      varying vec3 pigment;
      varying vec2 uvGrid;
      void main(){
        pigment=paint;
        uvGrid=pane;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec3 pigment;
      varying vec2 uvGrid;
      void main(){
        vec2 window=abs(fract(uvGrid*vec2(3.,1.))-.5);
        float detail=1.-smoothstep(.34,1.16,fwidth(uvGrid.y));
        float glass=(1.-smoothstep(.14,.31,max(window.x,window.y)))*detail;
        float floorId=floor(uvGrid.y)+floor(uvGrid.x*3.)*9.;
        float occupied=smoothstep(-.62,.35,sin(floorId*4.73+pigment.b*19.+clock*.34));
        vec3 lights=mix(vec3(.46,.71,.92),vec3(1.,.76,.44),step(.5,fract(floorId*.37)));
        gl_FragColor=vec4(pigment+lights*glass*(.16+.79*occupied),1.);
      }`
  },0);
  mesh({position:[ribbons,3],direction:[directions,3],edge:[edges,4],route:[routes,3],hue:[hues,3]},{
    blending:T.AdditiveBlending,
    vertexShader:`
      uniform float focusId;
      attribute vec3 direction,route,hue;
      attribute vec4 edge;
      varying vec4 ribbon;
      varying vec3 glow;
      void main(){
        vec4 centre=modelViewMatrix*vec4(position,1.);
        vec3 d=mat3(modelViewMatrix)*direction;
        vec2 normal=vec2(-d.y,d.x);
        centre.xy+=normal/max(.000001,length(normal))*edge.z*edge.y;
        gl_Position=projectionMatrix*centre;
        float activeRoute=1.-step(.1,min(abs(focusId-route.x),abs(focusId-route.y)));
        float local=1.-step(.1,abs(route.x-route.y));
        float intensity=mix(.32+.48*local,1.,smoothstep(.55,1.8,-centre.z));
        ribbon=vec4(edge.x*(1.+local*2.),edge.y,(edge.w+.24*activeRoute)*intensity,route.z);
        glow=hue;
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec4 ribbon;
      varying vec3 glow;
      void main(){
        float d=abs(ribbon.y);
        float x=fract(ribbon.x-clock*.145+ribbon.w);
        float pulse=exp(-x*24.);
        float head=exp(-pow(min(x,1.-x)*95.,2.));
        float halo=exp(-d*d*4.5);
        float line=1.-smoothstep(.02,.26,d);
        float power=halo*(.15+.7*pulse+head)+line*(.75+pulse);
        gl_FragColor=vec4(glow+vec3((head+pulse*.3)*.52),power*ribbon.z);
      }`
  },6);
  mesh({position:[lights,3],ray:[rays,4],tone:[tones,4]},{
    blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,focusId,arrival;
      attribute vec4 ray,tone;
      varying vec2 offset;
      varying vec4 glow;
      varying float wave;
      void main(){
        vec4 centre=modelViewMatrix*vec4(position,1.);
        float chosen=1.-step(.1,abs(focusId-ray.w));
        wave=chosen*arrival;
        float radius=ray.z*(1.+chosen*.16);
        if(ray.z>.07)radius+=.16*sin(wave*3.14159);
        centre.xy+=ray.xy*radius;
        gl_Position=projectionMatrix*centre;
        offset=ray.xy;
        glow=vec4(tone.rgb,tone.a*mix(.24,1.,smoothstep(.55,1.8,-centre.z))*(.9+.1*sin(clock*2.+ray.w*3.)+chosen*.2));
      }`,
    fragmentShader:`
      varying vec2 offset;
      varying vec4 glow;
      varying float wave;
      void main(){
        float r=length(offset);
        float star=exp(-r*4.)*.88+exp(-r*r*122.);
        float ring=exp(-pow(abs(r-wave*.88)*53.,2.))*sin(wave*3.14159);
        gl_FragColor=vec4(glow.rgb+vec3(star*.21),glow.a*(star+ring)*smoothstep(0.,.27,1.-r));
      }`
  },7);
  return {
    group,
    update({time=0,selected=-1,motion=true,arrival=0}={}){
      if(motion)uniforms.clock.value=time;
      uniforms.focusId.value=selected;
      uniforms.arrival.value=motion?arrival:0;
    },
    dispose(){
      for(const item of group.children){
        item.geometry.dispose();item.material.dispose();
      }
      group.clear();
    }
  };
}
