// Perspective ray/sphere intersection for browsers that cannot create WebGL.
// Terrain and weather are sampled on the sphere, independently of the HUD.
const rad=Math.PI/180, tau=Math.PI*2;
const clamp=x=>Math.max(0,Math.min(1,x));
const clampSigned=x=>Math.max(-1,Math.min(1,x));
const mix=(pixels,i,f,g,stride)=>{
  const a=pixels[i]+(pixels[i+4]-pixels[i])*f, j=i+stride;
  return a+(pixels[j]+(pixels[j+4]-pixels[j])*f-a)*g;
};
function halo(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);
  g.addColorStop(.3,color+"66");
  g.addColorStop(1,color+"00");
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
function source(canvas,w,h,terrain,weather,relief){
  const work=canvas.ownerDocument.createElement("canvas");
  work.width=w;work.height=h;
  const c=work.getContext("2d",{willReadFrequently:true});
  function layer(image){
    c.drawImage(image,0,0,w,h);
    return c.getImageData(0,0,w,h).data;
  }
  // The colour map is opaque. Reuse its alpha channel for cloud coverage.
  const colour=layer(terrain),clouds=layer(weather);
  for(let k=0;k<colour.length;k+=4)colour[k+3]=clouds[k];
  const layers=[colour,layer(relief)];
  work.width=work.height=1;
  return layers;
}

// A coarse light map modulates the texture's street and window lights by
// the settlements actually developed in this player's training history.
function settlementMap(regions){
  const field=new Float32Array(256*128);
  for(const {lon,lat,level} of regions){
    const u=(lon+180)*256/360,v=(90-lat)*128/180;
    for(let y=0;y<128;y++)for(let x=0;x<256;x++){
      const dy=y-v,d=Math.abs(x-u),dx=Math.min(d,256-d);
      const f=Math.max(0,1-(dx*dx+dy*dy)/1650);
      field[y*256+x]=Math.max(field[y*256+x],f*Math.sqrt(level*.25));
    }
  }
  return field;
}

export function makeSoftware(canvas,{terrain,weather,relief,regions,shipImage,satellites=[],trail}){
  const c=canvas.getContext("2d",{alpha:true});
  const buffer=canvas.ownerDocument.createElement("canvas"),dc=buffer.getContext("2d");
  const tw=Math.min(2048,terrain.naturalWidth||terrain.width),th=tw>>1;
  const [albedo,features]=source(canvas,tw,th,terrain,weather,relief);
  let lights=settlementMap(regions);
  let pixels,size=0,uv,normals,view,stamp=-Infinity;
  let prevLat,prevDist,prevLon,prevSun,prevTime,prevMotion,disposed=false;
  let activeSize=416,extent=1,offset=0;
  const indexed=regions.map(({lon,lat})=>{
    const a=lon*rad,b=lat*rad;
    return [Math.sin(a)*Math.cos(b),Math.sin(b),Math.cos(a)*Math.cos(b)];
  });

  function geometry(n,lat,d,visibleExtent,shift){
    if(size!==n){
      size=buffer.width=buffer.height=n;
      pixels=dc.createImageData(n,n);
      uv=new Float32Array(n*n*2);
      normals=new Float32Array(n*n*3);
      view=new Float32Array(n*n);
    }else if(lat===prevLat&&d===prevDist&&extent===visibleExtent&&offset===shift)return;
    else if(extent!==visibleExtent||offset!==shift){pixels.data.fill(0);view.fill(0)}
    prevLat=lat;prevDist=d;extent=visibleExtent;offset=shift;
    const cl=Math.cos(lat*rad),sl=Math.sin(lat*rad),f=Math.sqrt(d*d-1);
    for(let y=0;y<n;y++){
      const py=(1-(y+.5)*2/n)*extent+offset;
      for(let x=0;x<n;x++){
        const px=((x+.5)*2/n-1)*extent,k=y*n+x,r2=px*px+py*py;
        if(r2>1)continue;
        const t=(d-Math.sqrt(1-r2))/(1+r2/(f*f));
        const nx=px*t/f,ny=py*t/f,nz=d-t;
        normals[3*k]=nx;normals[3*k+1]=ny;normals[3*k+2]=nz;
        view[k]=Math.sqrt((1-r2)/(1+r2/(f*f)));
        uv[2*k]=(Math.atan2(nx,nz*cl-ny*sl)/tau+.5)*tw;
        uv[2*k+1]=(.5-Math.asin(clampSigned(ny*cl+nz*sl))/Math.PI)*th;
        pixels.data[4*k+3]=Math.round(255*clamp((1-r2)*n*.25));
      }
    }
  }
  function surface({w,h,cy,radius,distance:d=4,lon,lat,sun,motion,time,interacting}){
    const now=performance.now();
    // A fixed grid for motion avoids allocating on each pinch or drag frame.
    // At high zoom spend that pixel budget on the visible part of the sphere.
    const n=motion||interacting?activeSize:Math.min(704,Math.ceil(radius*3.5/16)*16);
    const visibleExtent=Math.min(1,.51*Math.max(w,h)/radius);
    const crop=Math.min(1-visibleExtent,Math.max(0,(cy-h*.5)/radius));
    const same=n===size&&extent===visibleExtent&&offset===crop&&prevLon===lon&&prevLat===lat&&prevDist===d&&prevMotion===motion&&
      prevSun?.x===sun.x&&prevSun?.y===sun.y&&prevSun?.z===sun.z;
    if(same&&(!motion||Math.abs(time-prevTime)<.25))return;
    if(motion&&size&&prevMotion&&now-stamp<39&&Math.abs(lon-prevLon)<.45&&Math.abs(lat-prevLat)<.45&&visibleExtent<=extent)return;
    stamp=now;prevTime=time;prevMotion=motion;prevLon=lon;prevSun={x:sun.x,y:sun.y,z:sun.z};
    geometry(n,lat,d,visibleExtent,crop);
    const dst=pixels.data, shift=tw*((lon/360%1+1)%1),wind=(time*.62)%tw;
    const close=radius>tw/7;
    const sx=sun.x,sy=sun.y,sz=sun.z;
    for(let k=0;k<n*n;k++){
      const v=view[k];if(!v)continue;
      const u0=uv[2*k]+shift,u=u0>=tw?u0-tw:u0;
      const y=Math.min(th-1,uv[2*k+1]|0),row=y*tw,i=(row+(u|0))*4;
      const fx=u-(u|0),fy=uv[2*k+1]-y,detail=close&&y<th-1&&u<tw-1;
      const x=normals[k*3],ny=normals[k*3+1],z=normals[k*3+2];
      const dot=x*sx+ny*sy+z*sz;
      const day=clamp(2.65*dot+.53),key=Math.sqrt(clamp(1.2*dot+.075));
      const edge=1-v,rim=edge*edge*edge,glow=rim*rim;
      const wx=u+wind>=tw?u+wind-tw:u+wind,ci=(row+(wx|0))*4;
      const cloud=(detail&&wx<tw-1?mix(albedo,ci+3,wx-(wx|0),fy,tw*4):albedo[ci+3])/255;
      const cover=clamp(1.08*cloud),clear=1-cover;
      const sea=features[i+2]/255;
      const ridge=(features[i]-features[i+(u<tw-1?4:0)])*.004;
      const light=.085+.21*day+.82*key+ridge*day;
      const mist=cover*(20+78*day+146*key);
      let r=(detail?mix(albedo,i,fx,fy,tw*4):albedo[i])*clear*light+mist*.98+1;
      let g=(detail?mix(albedo,i+1,fx,fy,tw*4):albedo[i+1])*clear*(light+.045)+mist+6;
      let b=(detail?mix(albedo,i+2,fx,fy,tw*4):albedo[i+2])*clear*(light+.15)+mist+18;
      if(sea>.05&&day>.01){
        const reflected=(2*dot*(d*z-1)+dot-d*sz)/Math.sqrt(d*d+1-2*d*z);
        let shine=clamp(reflected);
        shine*=shine;shine*=shine;shine*=shine;shine*=shine;shine*=shine;
        const glint=shine*sea*clear*(36+165*shine*shine);
        r+=glint;g+=glint*.91;b+=glint*.74;
      }
      if(features[i+1]>0){
        const city=lights[Math.min(127,y*128/th|0)*256+Math.min(255,u*256/tw|0)];
        const emit=(detail?mix(features,i+1,fx,fy,tw*4):features[i+1])*city*(1.7-day*1.36)*(1-cover*.71);
        r+=emit;g+=emit*.73;b+=emit*.34;
      }
      if((y<th*.16||y>th*.84)&&day<.85){
        const t=time*.14;
        const p=u/tw*tau,dist=Math.abs(Math.min(y/th,1-y/th)-.105-.019*Math.sin(6*p+t)-.006*Math.sin(22*p+t));
        const curtain=(1-day)*clamp(1-24*dist)*(1+.35*Math.sin(83*p));
        g+=102*curtain;b+=76*curtain;
      }
      const air=(.34+.66*day)*rim,haze=(.32+.68*day)*edge;
      const dusk=clamp(1-Math.abs(dot+.025)*6.4)*(1-rim);
      const out=k*4;
      dst[out]=r+air*44+glow*91+dusk*42;
      dst[out+1]=g+air*143+glow*73+haze*28+dusk*13;
      dst[out+2]=b+air*220+glow*54+haze*58+dusk*13;
    }
    dc.putImageData(pixels,0,0);
    if(motion&&size>320&&performance.now()-now>46)activeSize=320;
  }

  function network({cx,cy,lon,lat,radius,distance:d=4,time,selected,markers,arrival}){
    const a=lon*rad,b=lat*rad,sa=Math.sin(a),ca=Math.cos(a),sb=Math.sin(b),cb=Math.cos(b);
    const points=indexed.map(([x,y,z])=>{
      const f=x*sa+z*ca;
      return [x*ca-z*sa,y*cb-f*sb,f*cb+y*sb];
    });
    const scale=radius*Math.sqrt(d*d-1);
    c.save();c.globalCompositeOperation="lighter";
    for(const [i,j] of [[0,1],[0,2],[0,3],[1,2],[1,3],[2,5],[4,5],[4,0],[3,4],[3,5]]){
      const start=points[i],end=points[j],active=i===selected||j===selected;
      const color=regions[active?selected:i].color;
      const lit=regions[i].level+regions[j].level;
      if(!lit&&!active)continue;
      if(start[2]<0&&end[2]<0)continue;
      const phase=(time*.23+i*.27+j*.13)%1;
      let dot,wasVisible=false;
      c.beginPath();
      for(let k=0;k<=40;k++){
        const t=k/40,u=1-t;
        let x=start[0]*u+end[0]*t,y=start[1]*u+end[1]*t,z=start[2]*u+end[2]*t;
        const length=(1.014+t*u*(active?.61:.39))/Math.hypot(x,y,z);
        x*=length;y*=length;z*=length;
        const p=scale/(d-z);
        const visible=z>1/d||p*p*(x*x+y*y)>radius*radius;
        if(visible){
          const xx=cx+p*x,yy=cy-p*y;
          if(wasVisible)c.lineTo(xx,yy);else c.moveTo(xx,yy);
          if(k===Math.round(phase*40))dot=[xx,yy];
        }
        wasVisible=visible;
      }
      c.globalAlpha=active?.21:.09;c.strokeStyle=color;c.lineWidth=3.8;c.stroke();
      c.globalAlpha=active?.84:.47;c.lineWidth=active?1.1:.75;c.stroke();
      if(dot){
        halo(c,...dot,6,color);
        c.fillStyle="#ffffff";c.beginPath();c.arc(...dot,1.4,0,tau);c.fill();
      }
    }
    for(const [i,point] of markers.entries()){
      if(!point.visible)continue;
      const {color,level}=regions[i],{x,y}=point;
      const burst=arrival&&i===selected?Math.sin(Math.PI*arrival):0;
      c.globalAlpha=.45+.4*burst;halo(c,x,y,10+level*4+burst*28,color);
      if(burst>0){
        c.globalAlpha=burst;c.strokeStyle=color;c.lineWidth=2;
        c.beginPath();c.arc(x,y,arrival*radius*.45,0,tau);c.stroke();
      }
    }
    c.restore();
    if(d<2.2)points.forEach(([x,y,z],i)=>{
      if(z<=1/d+.01)return;
      const s=scale/(d-z), px=cx+x*s,py=cy-y*s;
      if(px<-.18*s||px>2*cx+.18*s||py<-.18*s)return;
      // Project a local tangent disc. Buildings stand along its radial
      // axis, with the same centre and summit as the WebGL version.
      const height=h=>h*d*Math.hypot(x,y)/(d-z*(1+h*.001));
      const tilt=(d*z-1)/(d-z);
      const {level,color}=regions[i],r=level?28+14*level:32;
      c.save();c.translate(px,py);c.rotate(Math.atan2(x,y));c.scale(.001*s,.001*s);
      c.globalAlpha=clamp((2.2-d)*2);
      c.translate(0,-height(13));c.lineWidth=1.6;
      function ring(radius,paint){
        c.strokeStyle=paint;c.beginPath();c.ellipse(0,0,radius,radius*tilt,0,0,tau);c.stroke();
      }
      c.beginPath();c.ellipse(0,0,r-3,(r-3)*tilt,0,0,tau);
      c.fillStyle="#112740";c.fill();
      ring(r,color);ring(r-7,color+"ad");
      const a=time*.74+i;
      halo(c,r*Math.cos(a),tilt*r*Math.sin(a),6,color);
      if(level){
        for(let band=0;band<level;band++){
          const n=12+band*6,belt=26+14*band;
          ring(belt+7,color+"8c");
          for(let j=0;j<n;j++){
            const a=tau*j/n+band*.29,bx=belt*Math.cos(a),by=belt*tilt*Math.sin(a);
            const h=height(7+(19-3*band)*Math.sin(j*19+i+band)**2);
            c.fillStyle="#456782";c.fillRect(bx-3,by-h,6,h);
            c.fillStyle=color;c.fillRect(bx-3,by-h,6,1.6);
            for(let k=3;k<h;k+=3)c.fillRect(bx-2,by-h+k,1.5,1.2);
          }
        }
      }
      const top=height(34+10*level)-height(13);
      c.beginPath();c.moveTo(0,-top);c.lineTo(10,-top*.37);
      c.lineTo(0,0);c.lineTo(-10,-top*.37);c.closePath();
      c.fillStyle=color;c.fill();
      c.beginPath();c.moveTo(0,-top);c.lineTo(0,0);c.lineTo(-10,-top*.37);
      c.fillStyle="#142649";c.fill();
      for(let j=1;j<=level;j++){
        c.translate(0,-top/(level+1));ring(17-j*2,color);
      }
      c.restore();
    });
  }

  function fleet({cx,cy,radius,distance=4,orbitTime,time,orbiter}){
    const scale=radius*Math.sqrt(distance*distance-1);
    function project(t,relay=false){
      const slope=relay?-.76:.28,tilt=relay?.55:-.44,r=relay?1.14:1.26;
      const a=r*Math.cos(t),b=r*Math.sin(t),z=b*Math.sqrt(1-tilt*tilt);
      const s=scale/(distance-z);
      const x=s*(a*Math.cos(slope)-b*tilt*Math.sin(slope));
      const y=-s*(a*Math.sin(slope)+b*tilt*Math.cos(slope));
      return {x:cx+x,y:cy+y,visible:z>1/distance||x*x+y*y>radius*radius,s};
    }
    function line(from,to,steps,relay,color,opacity){
      let pen=false;
      c.beginPath();
      for(let i=0;i<=steps;i++){
        const p=project(from+(to-from)*i/steps,relay);
        if(p.visible){
          if(pen)c.lineTo(p.x,p.y);else c.moveTo(p.x,p.y);
        }
        pen=p.visible;
      }
      c.globalAlpha=opacity;c.strokeStyle=color;c.lineWidth=opacity>.6?1.55:1;c.stroke();
      c.globalAlpha=1;
    }
    c.save();
    if(satellites.length)line(0,tau,120,true,satellites[0].tint,.26);
    satellites.forEach(({tint},i)=>{
      const t=tau*i/satellites.length+time*.067+.7;
      const {x,y,visible,s}=project(t,true);
      if(!visible)return;
      c.save();c.translate(x,y);c.rotate(-.2-t);c.scale(s,s);
      c.fillStyle="#dfeaff";c.fillRect(-.093,-.003,.186,.006);
      c.fillStyle="#ffcf72";c.fillRect(-.019,-.023,.038,.046);
      for(const k of [-1,1]){
        c.fillStyle="#c1e3ff";c.fillRect(k*.03,-.018,k*.065,.036);
        c.fillStyle="#3061aa";
        for(let n=0;n<3;n++)c.fillRect(k*(.032+.021*n),-.015,k*.018,.03);
      }
      halo(c,0,-.021,.042,tint);c.restore();
    });
    let rotation=-.14,flip=1;
    if(Number.isFinite(orbitTime)){
      const color=trail||"#9eccff";
      line(0,tau,144,false,color,.44);
      line(orbitTime-.31,orbitTime-.1,16,false,color,.94);
      const a=project(orbitTime),b=project(orbitTime+.02);
      orbiter=orbiter||{...a,size:.31*a.s};
      flip=b.x>a.x?-1:1;
      rotation=Math.atan2(b.y-a.y,b.x-a.x)-(flip>0?Math.PI-.41:.41);
    }
    if(orbiter?.visible&&shipImage?.naturalWidth){
      const {x,y,size:w}=orbiter,sh=w*shipImage.naturalHeight/shipImage.naturalWidth;
      c.translate(x,y);c.rotate(rotation);c.scale(flip,1);
      c.globalCompositeOperation="lighter";halo(c,w*.18,-w*.05,w*.44,"#00abff");
      c.globalCompositeOperation="source-over";
      c.drawImage(shipImage,-w*.5,-sh*.5,w,sh);
    }
    c.restore();
  }

  function render(p){
    if(disposed||!(p.w>0&&p.h>0&&p.radius>0))return;
    const {w,h,cx,cy,radius:r}=p;
    const scale=Math.min(window.devicePixelRatio||1,2,Math.sqrt(1350000/(w*h)));
    const width=Math.ceil(w*scale),height=Math.ceil(h*scale);
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
    c.setTransform(scale,0,0,scale,0,0);c.clearRect(0,0,w,h);
    surface(p);
    const unit=Math.min(w,h)*.396;
    const mx=cx+unit*(-.93+.07*Math.sin(p.lon*rad+p.time*.029)),my=h*.15,mr=unit*.134;
    const lunar=c.createRadialGradient(mx-mr*p.sun.x*.49,my+mr*.23,mr*.26,mx,my,mr);
    lunar.addColorStop(0,"#09122b");lunar.addColorStop(.55,"#192341");lunar.addColorStop(1,"#c8d8ee");
    c.beginPath();c.arc(mx,my,mr,0,tau);c.fillStyle=lunar;c.fill();
    const dx=clampSigned(p.sun.x*2)*Math.min(unit*.91,r*.84);
    c.globalAlpha=clamp((p.sun.z+.53)/.73)*.86;
    halo(c,cx+dx,cy-Math.sqrt(r*r-dx*dx)-unit*.015,unit*.42,"#ffb47a");
    c.globalAlpha=1;
    const atmosphere=c.createRadialGradient(cx,cy,r*.986,cx,cy,r*1.27);
    atmosphere.addColorStop(0,"#a3ffff");atmosphere.addColorStop(.045,"#5ddfffed");
    atmosphere.addColorStop(.094,"#3186ffb5");atmosphere.addColorStop(.24,"#255efb4b");
    atmosphere.addColorStop(.54,"#1b65fd15");atmosphere.addColorStop(1,"#1843ee00");
    c.fillStyle=atmosphere;c.fillRect(cx-1.27*r,cy-1.27*r,2.54*r,2.54*r);
    const half=r*extent;
    c.drawImage(buffer,cx-half,cy-half-offset*r,2*half,2*half);
    network(p);
    if(p.distance>1.66)fleet(p);
  }
  function setRegions(zones){
    if(zones.some((r,i)=>r.level!==regions[i].level)){
      lights=settlementMap(zones);
      prevLon=undefined;
      stamp=-Infinity;
    }
    regions=zones;
  }
  return {render,setRegions,dispose(){disposed=true;canvas.width=canvas.height=buffer.width=buffer.height=1}};
}
