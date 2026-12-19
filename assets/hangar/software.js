// The same hulls, camera and orbit controls on phones without WebGL. The
// plating and exhausts intersect, so centroid-sorting triangles leaves gaps.
// Project each face into a small reusable colour + depth buffer instead.
const rgb = new Uint8Array(4096);
for (let i=0; i<rgb.length; i++) rgb[i]=Math.round(255*Math.pow(i/4095,1/2.2));
const channel = x => rgb[Math.max(0,Math.min(4095,Math.round(x*4095)))];
const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0]===1;
function paint(r,g,b){
  return littleEndian ? (255<<24)|(b<<16)|(g<<8)|r : (r<<24)|(g<<16)|(b<<8)|255;
}

// Approximate a warm softbox and a blue strip light in camera space. The
// refraction band on the canopy moves with the reflection of the horizon.
function finish(m,n,v){
  const {r,g,b}=m.color;
  if(m.isMeshBasicMaterial)return paint(channel(r),channel(g),channel(b));
  const x=n.x,y=n.y,z=n.z, a=Math.max(0,n.dot(v));
  const metal=m.metalness, glass=m.roughness<.13;
  const exposure=.94-.48*metal;
  const key=Math.max(0,.28*x+.87*y+.4*z);
  const light=exposure*(.13+.93*key);
  const blue=Math.max(0,-.8*x+.58*y-.24*z);
  const rim=(1-a)**4;
  const ry=2*a*y-v.y,rx=2*a*x-v.x;
  const reflected=Math.min(1,.65*ry+.35);
  const line=Math.max(0,1-Math.abs(ry-.22+rx*.14)*(glass?17:6));
  const band=Math.max(0,1-Math.abs(ry-.83+rx*.09)*9);
  const sheen=glass ? .34*band**2+.63*line**2 : (.105*reflected**2+.62*line**3)*metal;
  const edge=.04*blue+.22*blue**5+.33*rim;
  const shine=(.24+.55*metal)*Math.max(0,.17*x+.52*y+.837*z)**(glass?160:45);
  return paint(channel(r*light+shine+sheen*.41+edge*.26),
    channel(g*(light+.09)+shine*.9+sheen*.73+edge*.72),
    channel(b*(light+.18)+shine*.73+sheen+edge));
}

export function createSoftware(T,canvas){
  const ctx=canvas.getContext('2d',{alpha:true});
  const buffer=canvas.ownerDocument.createElement('canvas');
  const surface=buffer.getContext('2d',{alpha:true});
  const view=new T.Matrix4(),normal=new T.Matrix3(),point=new T.Vector3();
  const n=new T.Vector3(),v=new T.Vector3();
  let w=0,h=0,pixels,frame,depth;
  function setSize(width,height){
    canvas.width=Math.max(1,Math.round(width));
    canvas.height=Math.max(1,Math.round(height));
    // Supersample smaller screens while bounding cost on high DPI panels.
    const scale=Math.min(2,Math.sqrt(800000/(canvas.width*canvas.height)));
    w=buffer.width=Math.max(1,Math.round(canvas.width*scale));
    h=buffer.height=Math.max(1,Math.round(canvas.height*scale));
    frame=surface.createImageData(w,h);
    pixels=new Uint32Array(frame.data.buffer);
    depth=new Float32Array(w*h);
  }
  function triangle(a,b,c,colour){
    if(a.y>b.y){const t=a;a=b;b=t;}
    if(b.y>c.y){const t=c;c=b;b=t;}
    if(a.y>b.y){const t=a;a=b;b=t;}
    const start=Math.max(0,Math.ceil(a.y)),stop=Math.min(h,Math.ceil(c.y));
    if(start>=stop)return;
    const bx=b.x-a.x, by=b.y-a.y, bz=b.z-a.z;
    const cx=c.x-a.x, cy=c.y-a.y, cz=c.z-a.z;
    const area=bx*cy-cx*by;
    if(Math.abs(area)<1e-5)return;
    const dz=(bz*cy-cz*by)/area;
    const slope=cx/cy,top=by ? bx/by : 0,bottom=c.y!==b.y ? (c.x-b.x)/(c.y-b.y) : 0;
    for(let y=start;y<stop;y++){
      const p=a.x+slope*(y-a.y);
      const q=y<b.y ? a.x+top*(y-a.y) : b.x+bottom*(y-b.y);
      const x=Math.max(0,Math.ceil(Math.min(p,q)));
      const end=Math.min(w,Math.ceil(Math.max(p,q)))+y*w;
      let z=a.z+cz*((y-a.y)/cy)+dz*(x-p);
      for(let i=x+y*w;i<end;i++,z+=dz){
        if(z<depth[i]){
          depth[i]=z;
          pixels[i]=colour;
        }
      }
    }
  }

  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3();
  function project(p,matrix){
    p.applyMatrix4(matrix);
    p.x=(p.x+1)*w*.5-.5;
    p.y=(1-p.y)*h*.5-.5;
  }
  function render(scene,camera){
    if(!frame)setSize(canvas.width,canvas.height);
    pixels.fill(0);
    depth.fill(Infinity);
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const ship=scene.getObjectByName('craft');
    const flares=[];
    ship?.traverseVisible(mesh=>{
      if(!mesh.isMesh)return;
      const {position,normal: normals,offset,hue}=mesh.geometry.attributes;
      if(!position)return;
      view.multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld);
      if(offset&&hue){
        const k=view.getMaxScaleOnAxis()*.25*camera.projectionMatrix.elements[5]*h;
        for(let i=0;i<position.count;i+=6){
          point.fromBufferAttribute(position,i).applyMatrix4(view);
          if(point.z>=-camera.near)continue;
          const r=offset.getZ(i)*k/(camera.isPerspectiveCamera ? -point.z : 1);
          project(point,camera.projectionMatrix);
          flares.push({x:point.x,y:point.y,z:point.z,r,
            hue:[hue.getX(i),hue.getY(i),hue.getZ(i)].map(channel).join(','),
            power:mesh.material.uniforms.pulse.value});
        }
        return;
      }
      if(!normals||!mesh.material.color)return;
      normal.getNormalMatrix(view);
      // Ship.js batches the faceted shell into non-indexed triangles.
      for(let i=0;i<position.count;i+=3){
        a.fromBufferAttribute(position,i).applyMatrix4(view);
        b.fromBufferAttribute(position,i+1).applyMatrix4(view);
        c.fromBufferAttribute(position,i+2).applyMatrix4(view);
        if(Math.max(a.z,b.z,c.z)>=-camera.near)continue;
        n.fromBufferAttribute(normals,i).applyNormalMatrix(normal);
        v.copy(a).add(b).add(c).normalize().negate();
        if(n.dot(v)<0)n.negate();
        const colour=finish(mesh.material,n,v);
        project(a,camera.projectionMatrix);
        project(b,camera.projectionMatrix);
        project(c,camera.projectionMatrix);
        triangle(a,b,c,colour);
      }
    });
    surface.putImageData(frame,0,0);
    surface.globalCompositeOperation='lighter';
    for(const {x,y,z,r,hue,power} of flares){
      if(x<0||y<0||x>=w||y>=h||depth[(y|0)*w+(x|0)]+.00001<z)continue;
      const glow=surface.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,'rgba('+hue+','+power*.9+')');
      glow.addColorStop(.32,'rgba('+hue+','+power*.24+')');
      glow.addColorStop(1,'rgba('+hue+',0)');
      surface.fillStyle=glow;
      surface.fillRect(x-r,y-r,2*r,2*r);
    }
    surface.globalCompositeOperation='source-over';
    ctx.clearRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(buffer,0,0,canvas.width,canvas.height);
  }
  function dispose(){
    frame=pixels=depth=null;
    buffer.width=buffer.height=0;
  }
  return {setSize,render,dispose};
}
