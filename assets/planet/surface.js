// Tiny, concentric shells give the clouds and upper atmosphere their own
// silhouettes. Lighting is in world space so the terminator moves over a
// rotating globe. The two data maps are packed, the colour atlas is sRGB.
const vertex = `
  varying vec3 vObject, vWorld, vEye, vEast;
  varying vec2 vUv;
  void main(){
    vec4 p = modelMatrix * vec4(position, 1.0);
    vObject = normal;
    vWorld = mat3(modelMatrix) * normal;
    vEye = cameraPosition - p.xyz;
    vEast = mat3(modelMatrix) * vec3(normal.z, 0., -normal.x);
    vUv = uv;
    gl_Position = projectionMatrix * viewMatrix * p;
  }
`;
const common = `
  uniform vec3 star;
  uniform float drift, approach;
  uniform sampler2D clouds;
  varying vec3 vObject, vWorld, vEye, vEast;
  varying vec2 vUv;
  float sat(float x){ return clamp(x,0.,1.); }
  vec2 cloudUV(){ return vUv + vec2(drift,0.); }
  // Both the surface colour and the scattering ramps use display values.
  vec3 atmosphere(float lit){
    return mix(vec3(.20,.27,.72),vec3(.27,.81,1.),lit);
  }
`;
const land = common + `
  uniform sampler2D atlas, features;
  uniform vec4 districts[6];
  uniform vec3 objectSun;
  uniform vec2 texel;
  void main(){
    vec3 N = normalize(vWorld), V = normalize(vEye);
    vec3 E = normalize(vEast + vec3(.00001,0.,0.));
    vec3 B = cross(N,E);
    float incidence = dot(N,star);
    float daylight = smoothstep(-.13,.23,incidence);
    float edge = 1. - sat(dot(N,V));
    vec3 H = normalize(V+star);
    vec2 basis = vec2(dot(E,star),dot(B,star));
    vec3 data = texture2D(features,vUv).rgb;
    float ocean = smoothstep(.14,.86,data.b);

    // Bump the continental relief with a finite difference. The low ocean
    // surface uses its unperturbed normal to carry a coherent glint.
    vec2 slope = vec2(
      texture2D(features,vUv+vec2(texel.x,0.)).r - texture2D(features,vUv-vec2(texel.x,0.)).r,
      texture2D(features,vUv+vec2(0.,texel.y)).r - texture2D(features,vUv-vec2(0.,texel.y)).r);
    vec3 terrainN = normalize(N-(E*slope.x+B*slope.y)*2.1*(1.-ocean));
    float light = sat(dot(terrainN,star));
    float cosine = sat(dot(N,H));

    // Clouds travel west, casting longer shadows toward the terminator.
    vec2 shift = basis * vec2(.00155,.0031)/max(.24,incidence);
    float shadow = texture2D(clouds,cloudUV()+shift).r;
    vec3 albedo = texture2D(atlas,vUv).rgb;
    // Use a second scale of the relief atlas at low altitude, where the
    // continent texture alone would stretch across many screen pixels.
    if(approach>0.){
      float crags=texture2D(features,vUv*11.).r;
      float surf=texture2D(clouds,vUv*19.+drift).r;
      albedo*=1.+approach*mix(.19*(crags-.35),.075*(surf-.28),ocean);
    }
    vec3 lit = albedo * (.54 + .64*sqrt(light)) * (1.-.54*shadow);
    lit *= mix(vec3(1.24,.86,.79),vec3(1.,1.,1.02),smoothstep(.0,.43,incidence));
    float glitter = (.35*pow(cosine,45.) + .57*pow(cosine,350.))*ocean;
    lit += vec3(1.,.90,.68)*glitter*(1.-shadow);
    vec3 night = vec3(.020,.038,.115) + albedo*vec3(.14,.22,.32);
    vec3 colour = mix(night,lit,daylight);
    // Scattering at twilight and the sunlit limb.
    float sunset = 1. - smoothstep(.0,.18,abs(incidence-.035));
    colour += vec3(.065,.024,.036)*sunset;
    colour += vec3(.026,.10,.22)*daylight*(.37+edge);
    colour += atmosphere(daylight)*edge*edge*(.13+.44*daylight);

    // The nearest districts are 36 degrees apart. A 32-degree falloff
    // avoids spilling light onto the next uninhabited city's centre.
    float activity = 0., occlusion=0.;
    vec3 objectN = normalize(vObject);
    for(int i=0;i<6;i++){
      vec4 district = districts[i];
      float nearby=dot(district.xyz,objectN);
      float litArea=smoothstep(.844,.995,nearby);
      // Keep the brightest street clusters from washing out the buildings.
      litArea*=1.-.45*smoothstep(.974,.998,nearby);
      activity=max(activity,district.w*litArea);
      float width=.031+.056*district.w*district.w;
      vec3 centre=normalize(district.xyz-objectSun*.014);
      float shade=smoothstep(1.-width*width,1.-width*width*.31,dot(centre,objectN));
      occlusion=max(occlusion,shade);
    }
    float darkness = 1.-smoothstep(-.22,.21,incidence);
    float glow = max(0.,texture2D(features,vUv,2.3).g-.04);
    float street = max(0.,data.g-.04)*(1.-ocean);
    float power = activity*(.16+1.43*darkness);
    colour += (vec3(1.38,.79,.26)*street + vec3(.73,.30,.09)*glow)*power;
    colour += vec3(.32,.5,.54)*smoothstep(.64,.96,street)*power;
    colour += atmosphere(daylight)*pow(edge,8.)*(.34+.21*daylight);
    colour*=1.-approach*occlusion*.64;
    colour=mix(colour,vec3(.12,.22,.44)+daylight*vec3(.22,.38,.34),approach*(.18+.39*edge));
    gl_FragColor = vec4(colour,1.);
  }
`;
const sky = common + `
  uniform vec3 storm;
  uniform float flash;
  void main(){
    vec3 N=normalize(vWorld), V=normalize(vEye);
    float d=dot(N,star);
    float lit=smoothstep(-.15,.19,d);
    float edge=1.-sat(dot(N,V));
    float density = texture2D(clouds,cloudUV()).r;
    vec2 towards = vec2(dot(star,normalize(vEast+vec3(.00001))),dot(star,cross(N,normalize(vEast+vec3(.00001)))));
    float depth = texture2D(clouds,cloudUV()+vec2(.0011,.0022)*towards).r;
    float lining = sat((density-depth)*1.8);
    vec3 cloud = mix(vec3(.17,.25,.49),vec3(.98,.98,1.),lit);
    cloud *= vec3(.85,.88,.99) + vec3(.17,.14,.06)*sqrt(sat(d)) + .3*lining;
    cloud += vec3(.35,.12,.02)*(1.-smoothstep(.0,.2,abs(d-.065)));
    float alpha = sat(density*(.93+.35*edge)+lining*.09)*(.27+.67*lit);
    float stormLight = flash*smoothstep(.995,1.,dot(normalize(vObject),storm))*(1.-.83*lit);
    cloud += stormLight*vec3(.72,.67,1.);
    alpha += density*.65*stormLight;
    gl_FragColor=vec4(cloud,sat(alpha)*(1.-.39*approach));
  }
`;
const polar = common + `
  uniform float seconds;
  void main(){
    float px=vUv.x*6.283185;
    float y=abs(vUv.y-.5);
    float a=px+seconds*.045;
    float centre=.329+.014*sin(3.*a)+.008*sin(8.*a+1.)+.0035*sin(19.*a);
    float h=y-centre;
    float ribbons=.52+.25*sin(11.*a)+.15*sin(26.*a)+.08*sin(113.*a);
    float veil=smoothstep(-.009,.0005,h)*(1.-smoothstep(.0,.033,h));
    float thread=1.-smoothstep(.0,.003,abs(h));
    float fade=(1.-smoothstep(-.54,.14,dot(normalize(vWorld),star)))*ribbons;
    vec3 tint=mix(vec3(.2,1.,.82),vec3(.53,.43,1.),smoothstep(.001,.023,h));
    float rays= .65+.17*sin(237.*px+seconds)+.18*sin(133.*px-2.*seconds);
    gl_FragColor=vec4(tint,fade*(.61*veil*rays+.34*thread));
  }
`;
const haze = common + `
  void main(){
    // Closest approach of this view ray to the centre, in planet radii.
    // Use the grazing normal to light the rim instead of the back face.
    vec3 N=normalize(vWorld), V=normalize(vEye);
    vec3 tangent=N-V*dot(N,V);
    float height=max(0., length(tangent)*1.15-1.);
    float d=dot(normalize(tangent),star);
    float lit=smoothstep(-.22,.6,d);
    float high=exp(-height*28.);
    float low=exp(-height*154.);
    float limb=exp(-height*440.);
    vec3 tint=atmosphere(lit)*vec3(.7,.83,1.) + vec3(.19,.11,.13)*low + .30*limb;
    float opacity = (.26*high+.50*low+.38*limb)*(.48+.67*lit);
    gl_FragColor=vec4(tint,sat(opacity)*(1.-smoothstep(.087,.148,height)));
  }
`;

export function makeSurface(T,{terrain,weather,relief}){
  const group = new T.Group();
  const rad=Math.PI/180;
  function vector(lon,lat){
    const a=lon*rad,b=lat*rad;
    return new T.Vector3(Math.cos(a)*Math.cos(b),Math.sin(b),-Math.sin(a)*Math.cos(b));
  }
  const districts=[[-35,18],[14,-9],[46,26],[-9,-39],[-146,20],[136,-26]].map(
    ([lon,lat])=>new T.Vector4(...vector(lon,lat).toArray(),0)
  );
  const uniforms={
    star:{value:new T.Vector3(.75,.4,.2).normalize()},
    texel:{value:new T.Vector2(1/(relief.image?.width||2048),1/(relief.image?.height||1024))},
    atlas:{value:terrain},features:{value:relief},clouds:{value:weather},
    drift:{value:0},seconds:{value:0},storm:{value:vector(-15,5)},flash:{value:0},
    objectSun:{value:new T.Vector3()},approach:{value:0},
    districts:{value:districts}
  };
  for(const map of [terrain,weather,relief]){
    if(map.wrapS!==T.RepeatWrapping){
      map.wrapS=T.RepeatWrapping;
      map.needsUpdate=true;
    }
  }
  const globe=new T.SphereGeometry(1,112,72);
  // Skip empty lower latitudes in the aurora pass. Each pole needs
  // only a thin band of geometry, even at the highest zoom setting.
  const curtains=new T.SphereGeometry(1,96,48);
  const {array}=curtains.index, uv=curtains.attributes.uv, strip=[];
  for(let k=0;k<array.length;k+=3){
    const y=Math.abs(uv.getY(array[k])-.5);
    if(y>.25&&y<.43)strip.push(array[k],array[k+1],array[k+2]);
  }
  curtains.setIndex(strip);
  const materials=[];
  function shell(name,radius,fragmentShader,options={},geometry=globe){
    const material=new T.ShaderMaterial({uniforms,vertexShader:vertex,fragmentShader,toneMapped:false,
      depthWrite:radius===1,transparent:radius!==1,...options});
    materials.push(material);
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;
    mesh.scale.setScalar(radius);
    mesh.renderOrder=group.children.length-4;
    group.add(mesh);
  }
  shell('Ocean and terrain',1,land);
  shell('Atmosphere',1.15,haze,{side:T.BackSide});
  shell('Cloud layer',1.008,sky);
  shell('Aurora',1.018,polar,{blending:T.AdditiveBlending},curtains);
  const inverse=new T.Quaternion();
  function update({time=0,sun,levels=[],motion=true,approach=0}){
    uniforms.approach.value=approach;
    if(sun){
      uniforms.star.value.copy(sun).normalize();
      inverse.copy(group.parent?.quaternion||group.quaternion).invert();
      uniforms.objectSun.value.copy(sun).applyQuaternion(inverse);
    }
    for(let i=0;i<districts.length;i++){
      const tier=Math.max(0,Math.min(4,levels[i]||0));
      districts[i].w=Math.sqrt(tier*.25);
    }
    uniforms.flash.value=0;
    if(!motion)return;
    uniforms.seconds.value=time;
    uniforms.drift.value=(time*.00094)%1;
    const phase=(time+7)%14;
    if(phase<1.15){
      const n=Math.floor((time+7)/14);
      uniforms.storm.value.copy(vector(137*n-48,32*Math.sin(n*7.4)));
      uniforms.flash.value=.68*Math.exp(-Math.pow((phase-.44)*4.6,2));
    }
  }
  function dispose(){
    globe.dispose();curtains.dispose();
    for(const material of materials)material.dispose();
    group.clear();
  }
  return {group,update,dispose};
}
