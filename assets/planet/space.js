import * as T from "../hangar/three.js";
import {buildShip} from "../hangar/ship.js";
import {makeSurface} from "./surface.js";
import {makeCities} from "./cities.js";

function orbitPoint(t,r,slope,tilt){
  const a=Math.cos(t)*r,b=Math.sin(t)*r;
  return new T.Vector3(a*Math.cos(slope)-b*tilt*Math.sin(slope),
    a*Math.sin(slope)+b*tilt*Math.cos(slope),b*Math.sqrt(1-tilt*tilt));
}

// Two small sky billboards behind the terrain. The moon's rugged surface
// reuses the relief atlas and follows the planet's day/night light source.
function makeSky(scene,relief){
  const uniforms={rock:{value:relief},star:{value:new T.Vector3()},phase:{value:0},
    moon:{value:new T.Vector4()},dawn:{value:new T.Vector4()}};
  const quad=new T.BufferGeometry();
  const plane=z=>[-1,-1,z,1,-1,z,1,1,z,-1,1,z];
  quad.setAttribute("position",new T.Float32BufferAttribute([...plane(1),...plane(0)],3));
  quad.setIndex([0,1,2,0,2,3,4,5,6,4,6,7]);
  const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,toneMapped:false,
    vertexShader:`
      uniform vec4 moon,dawn;
      varying vec2 p;
      varying float satellite;
      void main(){
        p=position.xy;
        satellite=position.z;
        vec4 box=mix(dawn,moon,satellite);
        gl_Position=vec4(box.xy+box.zw*p,.999,1.);
      }`,
    fragmentShader:`
      uniform vec3 star;
      uniform float phase;
      uniform sampler2D rock;
      varying vec2 p;
      varying float satellite;
      void main(){
        float r=length(p);
        if(r>1.)discard;
        if(satellite>.5){
          vec3 n=vec3(p,sqrt(max(0.,1.-r*r)));
          vec2 uv=vec2(.37+phase,.48)+p*.152;
          float ridge=texture2D(rock,uv).r-texture2D(rock,uv+vec2(.006,.003)).r;
          float albedo=.7+.31*texture2D(rock,uv*3.).r+.58*ridge;
          float light=smoothstep(-.012,.95,dot(n,normalize(vec3(star.xy,-.29))));
          vec3 lit=vec3(.94,.87,.79)*albedo*sqrt(light);
          vec3 rim=vec3(.45,.65,1.)*pow(r,10.)*(.28+.5*light);
          gl_FragColor=vec4(vec3(.035,.066,.136)+lit+rim,1.-smoothstep(.92,1.,r));
        }else{
          float core=exp(-r*19.),halo=exp(-r*4.);
          float streak=exp(-abs(p.y)*130.)*exp(-abs(p.x)*3.8);
          vec3 warm=mix(vec3(.98,.49,.27),vec3(1.,.96,.84),min(1.,3.*core+streak));
          float strength=smoothstep(-.53,.2,star.z)*(1.-smoothstep(.7,1.,r));
          gl_FragColor=vec4(warm,strength*min(1.,.75*halo+core+streak));
        }
      }`
  });
  const sky=new T.Mesh(quad,mat);
  sky.frustumCulled=false;sky.renderOrder=-10;
  scene.add(sky);
  return {
    update(w,h,cy,radius,sun,time,lon){
      const unit=Math.min(w,h)*.396;
      const set=(box,x,y,r)=>box.value.set(2*x/w,1-2*y/h,2*r/w,2*r/h);
      set(uniforms.moon,unit*(-.93+.07*Math.sin(lon*.01745+time*.029)),h*.15,unit*.134);
      const dx=Math.min(1,Math.max(-1,sun.x*2))*Math.min(unit*.91,radius*.84);
      set(uniforms.dawn,dx,cy-Math.sqrt(radius*radius-dx*dx)-unit*.015,unit*.65);
      uniforms.star.value.copy(sun);
      uniforms.phase.value=time*.002;
    },
    dispose(){quad.dispose();mat.dispose()}
  };
}

function relay(color){
  const root=new T.Group();
  function part(x,y,z,width,height,depth,paint){
    const g=new T.BoxGeometry(width,height,depth);
    const m=new T.MeshStandardMaterial({color:paint,metalness:.25,roughness:.6});
    const o=new T.Mesh(g,m);o.position.set(x,y,z);root.add(o);
  }
  part(0,0,0,.038,.042,.039,0xf7cf85);
  part(0,0,0,.16,.006,.005,0xb2cff2);
  for(const side of [-1,1]){
    part(.063*side,0,0,.064,.031,.004,0x5084cb);
    for(let k=0;k<4;k++)part((.032+.021*k)*side,0,.003,.002,.032,.001,0xa5cdff);
  }
  const light=new T.Mesh(new T.SphereGeometry(.012,10,6),new T.MeshBasicMaterial({color}));
  light.position.set(0,.025,0);root.add(light);
  return root;
}
export function makeSpace(canvas,{terrain,weather,relief,regions,loadout,levels,satellites,trail}){
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setClearColor(0,0);
  renderer.debug.onShaderError=()=>{throw new Error("Planet shader unavailable")};
  const camera=new T.PerspectiveCamera(34,1,.08,16);
  const scene=new T.Scene(), globe=new T.Group();
  const sun=new T.Vector3();
  const textures=[terrain,weather,relief].map(img=>{
    const t=new T.Texture(img);
    t.wrapS=T.RepeatWrapping;t.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());
    t.needsUpdate=true;
    return t;
  });
  const surface=makeSurface(T,{terrain:textures[0],weather:textures[1],relief:textures[2]});
  const sky=makeSky(scene,textures[2]);
  let cities=makeCities(T,regions);
  let tiers=regions.map(r=>r.level);
  scene.add(globe);globe.add(surface.group,cities.group);
  const sunLight=new T.DirectionalLight(0xffe4cf,2.6);
  const fill=new T.DirectionalLight(0x8bc4ff,1.65);fill.position.set(-2,.4,2);
  scene.add(new T.HemisphereLight(0xe0edff,0x6598e1,1.85),sunLight,fill);
  const fleet=new T.Group(),ship=buildShip(T,{...loadout,levels});
  fleet.add(ship);
  const R=1.26, slope=.28, tilt=-.44;
  const track=t=>orbitPoint(t,R,slope,tilt);
  function strand(points,ink,opacity){
    const g=new T.BufferGeometry().setFromPoints(points);
    const m=new T.LineBasicMaterial({color:ink,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending});
    const l=new T.Line(g,m);fleet.add(l);return l;
  }
  const trackColor=trail||"#9eccff";
  strand(Array.from({length:193},(_,i)=>track(i*Math.PI/96)),trackColor,.32);
  const exhaust=strand(Array.from({length:17},()=>new T.Vector3()),trackColor,.94);
  exhaust.frustumCulled=false;
  const relays=satellites.map(({tint},i)=>{
    const s=relay(tint);
    if(!i)strand(Array.from({length:161},(_,j)=>orbitPoint(j*Math.PI/80,1.14,-.76,.55)),tint,.23);
    fleet.add(s);
    return s;
  });
  scene.add(fleet);
  let width=0,height=0;
  function render({w,h,cx=w/2,cy=h/2,radius,lon,lat,distance,sun:source,time,motion,selected,arrival,orbitTime}){
    const dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(1390000/(w*h)));
    const widthPx=Math.round(w*dpr),heightPx=Math.round(h*dpr);
    if(widthPx!==width||heightPx!==height){
      renderer.setSize(width=widthPx,height=heightPx,false);
    }
    camera.aspect=w/h;
    camera.fov=2*Math.atan(h/(2*radius*Math.sqrt(distance*distance-1)))*180/Math.PI;
    camera.position.z=distance;
    camera.setViewOffset(w,h,w/2-cx,h/2-cy,w,h);
    globe.rotation.set(lat*Math.PI/180,-Math.PI/2-lon*Math.PI/180,0,"XYZ");
    sun.copy(source);sunLight.position.copy(sun);
    sky.update(w,h,cy,radius,sun,time,lon);
    surface.update({time,sun,levels:tiers,motion,approach:Math.max(0,(2.4-distance)/1.1)});
    cities.update({time,selected,motion,arrival});
    // The ship's orbit is above the city camera. It would cross the lens.
    fleet.visible=distance>1.66;
    const t=orbitTime,spot=track(t);
    ship.position.copy(spot);
    ship.lookAt(track(t+.04));ship.rotateZ(-.37+.2*Math.sin(t));
    ship.scale.setScalar(.048);
    ship.userData.tick(time);
    const a=exhaust.geometry.attributes.position;
    for(let j=0;j<a.count;j++){
      const point=track(t-.096-j*.013);a.setXYZ(j,point.x,point.y,point.z);
    }
    a.needsUpdate=true;
    relays.forEach((s,i)=>{
      const theta=i*2*Math.PI/relays.length+time*.067+.7;
      s.position.copy(orbitPoint(theta,1.14,-.76,.55));
      s.rotation.set(.4,Math.cos(theta)*.5,.2+theta);
    });
    renderer.render(scene,camera);
  }
  function setRegions(next){
    const latest=next.map(z=>z.level);
    if(latest.every((v,i)=>v===tiers[i]))return;
    globe.remove(cities.group);cities.dispose();
    cities=makeCities(T,next);globe.add(cities.group);
    tiers=latest;
  }
  return {render,setRegions,dispose(){
    cities.dispose();surface.dispose();sky.dispose();textures.forEach(t=>t.dispose());
    fleet.traverse(o=>{o.geometry?.dispose();o.material?.dispose()});
    renderer.dispose();renderer.forceContextLoss?.();
  }};
}
