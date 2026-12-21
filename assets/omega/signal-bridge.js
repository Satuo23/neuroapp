// The K7X flight deck. The moon and the deck are painted at device size once.
// The centre vessel has a rigid hull with independent perspective and lighting.
const {PI,sin,cos,round,min,max,sqrt,pow,abs,floor}=Math,TAU=2*PI;
const mint="#78ffed",ice="#e7ffff",blue="#4ed9ff",gold="#ffc177",ember="#ff7855";
function randomSource(seed){
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}
function clouds(){
  const next=randomSource(115);
  const grid=Float32Array.from({length:128*128},()=>next());
  function n(x,y){
    const i=floor(x),j=floor(y),a=(i&127),b=((i+1)&127),k=(j&127)*128,l=((j+1)&127)*128;
    let u=x-i,v=y-j;
    u=u*u*(3-2*u);v=v*v*(3-2*v);
    return (grid[a+k]*(1-u)+grid[b+k]*u)*(1-v)+(grid[a+l]*(1-u)+grid[b+l]*u)*v;
  }
  return (x,y)=>.5*n(x,y)+.26*n(2.12*x+2.1,2.12*y)+.14*n(4.16*x,4.16*y)+.071*n(9.1*x,9.1*y)+.029*n(17*x,17*y);
}
function stops(gradient,colours){
  colours.forEach((c,i)=>gradient.addColorStop(i/(colours.length-1),c));return gradient;
}
export function create(canvas,{reduced=false}={}){
  const ctx=canvas.getContext("2d",{alpha:false});
  const sheet=()=>canvas.ownerDocument.createElement("canvas");
  const stars=sheet(),deck=sheet();
  const cloud=clouds();
  const rng=randomSource(952);
  const motes=Array.from({length:155},()=>[rng()*TAU,rng(),rng(),rng()*TAU]);
  let c=ctx,w=0,h=0,u=1,mx=500,my=350,dx=0,dy=0,disposed=false,last=-1;
  const linear=(x,y,x2,y2,...cols)=>stops(c.createLinearGradient(x,y,x2,y2),cols);
  const radial=(x,y,r,...cols)=>stops(c.createRadialGradient(x,y,0,x,y,r),cols);
  function box(x,y,width,height,fill){c.fillStyle=fill;c.fillRect(x,y,width,height)}
  function draw(fill,line,weight=1){
    if(fill){c.fillStyle=fill;c.fill()}
    if(line){c.strokeStyle=line;c.lineWidth=weight;c.stroke()}
  }
  function path(points,fill,line,weight=1){
    c.beginPath();c.moveTo(...points[0]);
    for(let i=1;i<points.length;i++)c.lineTo(...points[i]);
    if(fill)c.closePath();draw(fill,line,weight);
  }
  function trace(points,line,size=1){path(points,null,line,size)}
  function ellipse(x,y,a,b,fill,edge,line=1){
    c.beginPath();c.ellipse(x,y,a,b,0,0,TAU);draw(fill,edge,line);
  }
  function arc(x,y,r,start,end,tint,size=1){
    c.beginPath();c.arc(x,y,r,start,end);draw(null,tint,size);
  }
  function halo(x,y,r,col,strength=1,stretch=1){
    c.save();c.translate(x,y);c.scale(1,stretch);c.globalAlpha*=strength;
    c.globalCompositeOperation="lighter";
    box(-r,-r,2*r,2*r,radial(0,0,r,col,col+"59",col+"14",col+"00"));
    c.restore();
  }
  function beacon(x,y,r,col){
    halo(x,y,r*8,col,.73);halo(x,y,r*15,col,.83,.063);ellipse(x,y,r,r,ice);
  }
  function sides(draw){
    for(const side of [-1,1]){
      c.save();c.scale(side,1);draw(side);c.restore();
    }
  }

  // Interstellar gas and a sphere shaded from surface normals. Sampling the
  // texture on the sphere (rather than a flat disc) foreshortens the terminator.
  function backdrop(){
    stars.width=round(w+72*u);stars.height=round(h+72*u);
    c=stars.getContext("2d");
    const S=sheet(),p=min(1,760/stars.width,680/stars.height);
    S.width=round(stars.width*p);S.height=round(stars.height*p);
    const a=S.getContext("2d"),image=a.createImageData(S.width,S.height),data=image.data;
    const rand=randomSource(234);
    const planetX=.606*mx,planetY=-.55*my,r=min(.6*mx,.66*my);
    const sx=planetX-r*.76,sy=planetY+r*.65;
    for(let j=0,b=0;j<S.height;j++){
      const y=(j-S.height*.5)/(u*p);
      for(let i=0;i<S.width;i++,b+=4){
        const x=(i-S.width*.5)/(u*p);
        const q=x*.0043,f=y*.0043;
        const warp=cloud(q+53,f+23);
        const v=cloud(q*2.2+warp*2.5,f*2.2+warp*2.4);
        const z=cloud(q*12+v,f*12+warp);
        const fleck=rand()*3;
        const d=(y+.31*x+.29*my)/114+1.9*(warp-.45)+.92*(v-.6);
        const band=1/(1+d*d);
        const density=(.17+pow(max(0,v*.83+z*.45),3))*band;
        const outer=1/(1+pow(.8*d+1.78,2));
        const haze=1/(1+pow((x-sx)/143,2)+pow((y-sy)/113,2));
        const violet=max(0,.4-.66*x/mx);
        let R=4+fleck+density*(13+61*violet)+136*haze;
        let G=9+fleck+62*density+13*outer+67*haze;
        let B=23+fleck+122*density+38*outer+48*haze;
        const nx=(x-planetX)/r,ny=(y-planetY)/r;
        const dist=sqrt(nx*nx+ny*ny);
        if(dist<1){
          const nz=sqrt(1-dist*dist);
          const light=min(1,max(0,-.77*nx+.66*ny-.32*nz));
          const lat=ny*2.51+nx*.84+nz*.8;
          const currents=cloud(nx*2+nz*5.2,lat*6.2+cloud(nx+11,lat*2.1));
          const clouds=max(0,(.38*currents+.29*warp+.33*z-.44)*2.9);
          const bands=.61+.29*sin(lat*20.+currents*3.)+.1*sin(lat*60.);
          const gain=light*(.31+.64*clouds+.32*bands);
          const dusk=pow(light,5),haze=pow(dist,8)*.46;
          R=6+fleck+gain*55+125*dusk+31*haze;
          G=11+fleck+gain*100+73*dusk+51*haze;
          B=30+fleck+gain*159+42*dusk+93*haze;
        }
        const atmo=1/(1+pow((dist-1)*22,2));
        const limb=.38+.62*max(0,.8*ny-.66*nx);
        data[b]=R+atmo*limb*123;
        data[b+1]=G+atmo*limb*163;
        data[b+2]=B+atmo*limb*230;
        data[b+3]=255;
      }
    }
    a.putImageData(image,0,0);
    c.drawImage(S,0,0,stars.width,stars.height);
    S.width=S.height=1;
    c.translate(stars.width/2,stars.height/2);c.scale(u,u);
    c.save();
    for(let i=0;i<3200;i++){
      const x=(rand()-.5)*(mx*2+70),y=(rand()-.5)*(my*2+70);
      if(Math.hypot(x-planetX,y-planetY)<r)continue;
      const size=.36+1.07*pow(rand(),7);
      c.globalAlpha=.16+.82*rand();
      if(i<52)beacon(x,y,.61+rand()*.83,i%4?blue:gold);
      else box(x,y,size,size,i%15?"#c3dfff":"#ffdfbc");
    }
    c.restore();
    // Fine concentric rings, drawn only on the sunward half of the planet.
    c.save();c.translate(planetX,planetY);c.rotate(-.29);
    for(let i=0;i<35;i++){
      c.beginPath();
      c.ellipse(0,0,r*(1.4+i*.018),r*(.37+i*.006),0,0,PI);
      draw(null,i%7===0?"#d9e7ff69":"#a8bffa22",.34+rand());
    }
    c.restore();
    arc(planetX,planetY,r,.693,3.32,"#85cbff",1.6);
    arc(planetX,planetY,r,1.54,3.1,"#ffe6cd",2.7);
    halo(sx,sy,177,"#ff9d55",.54);
    halo(sx,sy,79,"#ffb155",1.16);halo(sx,sy,31,"#ffecd1",1);
    halo(sx,sy,254,"#ffb475",.93,.023);
    beacon(sx,sy,6.5,ice);
    for(let j=0;j<24;j++){
      const angle=rand()*TAU,len=18+rand()*50;
      trace([[sx,sy],[sx+len*cos(angle),sy+len*sin(angle)]],"#ffeac63f",.62);
    }
    // A smaller satellite contrasts with the bright side of the nebula.
    const lx=-mx*.438,ly=-my*.344,lr=min(46,mx*.09);
    halo(lx,ly,lr*1.7,"#9675ff",.3);
    ellipse(lx,ly,lr,lr,radial(lx-.23*lr,ly+.29*lr,lr*1.51,"#080c1e","#10122e","#442756","#ffb777"),"#9495ed77");
    arc(lx,ly,lr,-1.5,.54,"#ffcc98",1.6);
    halo(lx+lr*.924,ly-lr*.4,17,"#ffac7a",.59);
    c=ctx;
  }

  function frame(){
    deck.width=w;deck.height=h;
    c=deck.getContext("2d");c.scale(w/1000,h/680);c.translate(500,340);
    c.lineJoin="round";
    const black="#020715";
    const metal=linear(0,-340,0,-240,"#02050d","#1e2a40","#0b1328","#364961","#13243c");
    // Multi-layer armoured glass. Highlights on the braces face the planet.
    sides(side=>{
      const yoke=linear(305,-108,462,-171,"#0b1322","#1b2943","#020814","#576480","#122038");
      path([[196,-342],[288,-342],[517,44],[511,192],[419,117],[363,-45],[276,-208]],yoke,"#0c1426",3);
      trace([[181,-342],[268,-205],[350,-43],[414,128]],"#3e6178",5);
      trace([[190,-342],[274,-205],[357,-43],[411,113]],black,13);
      trace([[214,-329],[286,-207],[368,-45],[418,99]],"#50667d",4);
      trace([[222,-335],[293,-208],[374,-47],[422,87]],"#90b6cc99",1);
      trace([[256,-330],[341,-177],[454,36]],black,21);
      trace([[221,-324],[284,-207],[356,-66]],side===1?"#ffcca4":"#84d9ff",2.8);
      trace([[360,-54],[382,13]],"#70cdff",3);
      trace([[389,34],[397,57]],"#fa9c58",4);
      for(let j=0;j<12;j++){
        const x=302+8.5*j,y=-227+17*j;
        trace([[x,y],[x+14,y-6]],j%4?"#384561":"#7493ad",2);
      }
      path([[401,-343],[522,-340],[511,-105],[498,-49],[448,-154]],black);
      trace([[391,-340],[447,-152],[506,-33]],"#50617d",3);
      path([[439,-39],[506,-10],[511,213],[394,161]],"#0a1020","#4b6890",3);
      trace([[439,-36],[501,-8]],"#a1c9ee",2);
      // A pair of inset navigation strips.
      path([[456,-8],[490,10],[483,105],[438,94]],"#020812","#324660",2);
      for(let i=0;i<7;i++){
        const x=462-i*2,y=9+i*11;
        trace([[x,y],[x+17,y+7]],i<2?gold:i===5?"#213d4a":mint,3);
      }
    });
    path([[-502,-342],[502,-342],[407,-285],[253,-263],[124,-297],[-123,-297],[-253,-263],[-407,-285]],metal,"#04101f",6);
    trace([[-475,-303],[-253,-279],[-120,-309],[120,-309],[253,-279],[475,-303]],"#486783",3);
    trace([[-178,-330],[178,-330]],"#0c1322",13);
    trace([[-91,-329],[91,-329]],"#64cfeb",2);
    halo(0,-325,144,blue,.43,.135);
    sides(()=>{
      trace([[156,-307],[238,-288]],"#b2faff",3);
      for(let i=0;i<7;i++)box(242+i*14,-323,7,9,i===1||i===2?gold:"#325169");
      path([[229,-308],[278,-306],[321,-228],[292,-214],[271,-236]],linear(249,-222,303,-258,"#141e2b","#415772","#08111f","#213148"),"#182b3e",2);
      ellipse(286,-248,8,8,"#040916","#66839b",2);
      ellipse(286,-248,3,3,"#375775");
      halo(357,-66,63,blue,.21);
    });

    // Reflections of the recessed console on the windscreen.
    box(-500,-75,1000,283,linear(0,-75,0,208,"#1a526500","#1a526512","#1a809345"));
    sides(()=>{
      path([[114,182],[206,61],[328,18],[307,37],[209,75],[125,181]],"#70eff60a");
      trace([[147,154],[238,51],[303,27]],"#66f9ff23",1);
      for(let i=0;i<7;i++){
        trace([[286+i*4,77-i*2],[307+i*4,108-i*2]],"#83c3ff0f",2);
      }
    });
    const consoleShade=linear(0,95,0,341,"#263850","#0c172e","#121f39","#030918","#03040c");
    path([[-509,63],[-341,86],[-282,123],[-158,159],[-78,166],[78,166],[158,159],[282,123],[341,86],[509,63],[510,342],[-510,342]],consoleShade,"#0b1422",7);
    sides(side=>{
      trace([[0,163],[82,163],[157,155],[281,119],[340,83],[507,61]],"#7f9cbd",3);
      trace([[114,167],[262,129]],"#111827",10);
      trace([[113,167],[262,129]],mint,2);
      halo(233,135,38,blue,.58);
      path([[311,125],[360,96],[507,77],[501,350],[418,350],[311,239]],linear(320,132,454,274,"#354461","#02091c","#1a2744","#0a0d21","#162133"),"#415574",1);
      path([[346,120],[489,99],[473,201],[382,208]],"#020914","#38506d",3);
      path([[358,126],[480,110],[467,193],[389,198]],linear(0,109,0,184,"#0f3345","#061022"),"#36708a",1);
      for(let i=0;i<10;i++){
        const y=137+i*5;
        trace([[382+i,y],[409,y-3]],i%3===0?gold:"#509aaf",2);
      }
      for(let i=0;i<16;i++){
        const x=422+i*3;
        box(x,180,1.75,-21-17*sin(i*.74)*cos(i*.11),i%7===0?gold:mint);
      }
      for(let i=0;i<6;i++){
        const x=404+i*14;
        path([[x,218],[x+10,217],[x+8,231],[x-1,232]],"#050d18","#385172",1);
        box(x+1,220,7,4,i<2&&side===1?ember:blue);
      }
      path([[419,244],[497,241],[491,329],[470,329]],"#090e1a");
      for(let i=0;i<8;i++)trace([[428+5*i,251+i*9],[488,247+i*9]],"#334461",3);
      // Flight displays along the lower coaming, skewed toward a common horizon.
      path([[126,193],[316,129],[446,343],[173,343]],linear(229,151,269,328,"#324864","#050f1b","#25344b","#23314d"),"#020b14",7);
      path([[143,200],[310,148],[407,321],[182,322]],"#030c17","#40526b",3);
      path([[155,206],[306,158],[393,313],[188,313]],linear(0,158,0,322,"#17404e","#041322","#072138"),"#3e98a8",1.3);
      c.save();c.transform(1,-.135,.45,.75,264,247);
      c.fillStyle="#4b9fad52";
      for(let j=-4;j<=4;j++){
        c.fillRect(-77,j*14,150,.86);c.fillRect(j*16,-58,.86,127);
      }
      if(side<0){
        // A profile of the K7X, foreshadowing the incoming ship.
        sides(()=>{
          path([[-.5,-60],[9,-40],[13,-15],[41,5],[51,-19],[59,33],[17,18],[12,42],[-.5,39]],"#24516b",mint,1.6);
          path([[5,-37],[13,-4],[30,5],[12,5],[8,26]],"#78effe73");
          box(46,25,12,3,ice);box(4,42,7,3,gold);
        });
        ellipse(0,-5,33,48,null,"#4da8b477");
      }else{
        for(let j=1;j<5;j++)ellipse(0,0,14*j,14*j,null,j===4?mint:"#37a4b6a8");
        for(let j=0;j<32;j++){
          const a=j*TAU/32,r=j%4===0?49:54;
          trace([[r*cos(a),r*sin(a)],[58*cos(a),58*sin(a)]],"#a4e4d6",1.1);
        }
        trace([[-58,-4],[-20,-4],[-12,1],[0,-5],[12,1],[20,-4],[58,-4]],gold,2);
        for(let j=0;j<4;j++)trace([[-23,j*11-18],[23,j*11-18]],mint,.93);
      }
      for(let j=0;j<7;j++){
        box(-72,j*13-44,7,5,j%6?blue:gold);
        box(64,j*13-44,4,5,"#57aecc");
      }
      c.restore();
      trace([[191,323],[409,322]],"#50a3b7",2);
      halo(267,239,145,"#1eaab3",.13);
    });
    // A faceted, forward-projecting radar pedestal.
    path([[-157,343],[-121,194],[-92,170],[92,170],[121,194],[157,343]],linear(0,167,0,340,"#506981","#0a152d","#02081b","#192642"),"#020712",6);
    path([[-114,197],[-89,177],[89,177],[114,197],[124,218],[-124,218]],"#07101f","#243954",2);
    for(let i=0;i<19;i++)box(-93+10*i,192,6,5,i>5&&i<13?mint:i%4?blue:gold);
    path([[-133,343],[-103,218],[103,218],[133,343]],linear(0,218,0,342,"#031021","#061929","#0e2535"),"#27516b",3);
    for(let j=1;j<=4;j++)ellipse(0,297,23*j,14*j,null,j===4?"#61c9cc":"#359ca18a",1.5);
    for(let j=0;j<32;j++){
      const a=j*TAU/32;
      trace([[85*cos(a),52*sin(a)],[92*cos(a),56*sin(a)]],"#83b9ba",1.5);
    }
    trace([[0,240],[0,341]],"#408e98",1);
    trace([[-91,297],[91,297]],"#408e98",1);
    halo(0,299,123,"#28cae0",.13);
    box(-500,260,1000,80,linear(0,260,0,340,"#02071300","#02071352"));
    c=ctx;
  }

  // K7X in ship space. The pointed nose, sweep, split wings and four ion
  // intakes match the bridge's own telemetry drawing. Positive Z faces us.
  const steel=["#8196b3","#213452"],dark=["#244261","#0e162e"],white=["#fff1cf","#8c9dab"],
    warm=["#ffd69b","#8b654e"],glass=["#3ae5ff","#07283e"],shade=["#132840","#040c1c"];
  const plates=[],lights=[];
  for(const sign of [-1,1]){
    function panel(col,...corners){
      plates.push({colour:col,points:corners.map(([x,y,z])=>[sign*x,y,z])});
    }
    const addLight=(x,y,z,r,col)=>lights.push([sign*x,y,z,r,col]);
    const plate=sign>0?white:steel;
    // Broad sweeps and their undersides.
    panel(dark,[15,-2,12],[142,-11,-65],[164,-27,-125],[16,1,-104]);
    panel(shade,[14,4,6],[143,-5,-63],[164,-24,-122],[16,18,-100]);
    panel(plate,[17,-1,22],[76,-8,-21],[138,-14,-61],[148,-20,-75],[31,-9,-24]);
    panel(dark,[17,-1,22],[138,-14,-61],[138,-9,-61],[17,6,22]);
    panel(warm,[31,-9,-24],[148,-20,-75],[147,-23,-89],[32,-10,-35]);
    panel(steel,[15,-8,-46],[112,-18,-83],[128,-21,-111],[13,-10,-83]);
    panel(glass,[32,-2,9],[130,-14,-52],[129,-11,-51],[32,1,9]);
    panel(plate,[137,-14,-59],[158,-22,-87],[174,-56,-129],[141,-28,-88]);
    panel(shade,[137,-14,-59],[157,-19,-86],[174,-56,-129],[147,-32,-78]);
    panel(warm,[143,-23,-69],[173,-56,-128],[174,-50,-128],[151,-28,-71]);
    addLight(171,-51,-126,2.3,sign>0?mint:ember);
    // Twin outboard engine housings.
    function turbine(axis,y,z,r,length){
      const ring=(depth,radius,k)=>{
        const a=k*TAU/10;
        return [axis+radius*cos(a),y+radius*sin(a),z-depth];
      };
      for(let k=0;k<10;k++){
        const a=ring(0,r,k),b=ring(0,r,k+1);
        panel(k>4?plate:dark,a,b,ring(length,r*.8,k+1),ring(length,r*.8,k));
        panel(k>4?white:steel,a,b,ring(-1.5,r*.8,k+1),ring(-1.5,r*.8,k));
        panel(k%2?glass:shade,ring(-1.5,r*.8,k),ring(-1.5,r*.8,k+1),[axis,y,z+.8]);
      }
      addLight(axis,y,z+2,r*.33,blue);
    }
    turbine(109,-10,-22,15,93);
    turbine(43,-7,30,12,107);
    // Elongated hull, with faceted plates along the keel.
    const bulkheads=[[0,-4,2,132],[15,-13,9,73],[29,-22,16,17],[32,-25,18,-45],[19,-19,13,-111]];
    for(let j=1;j<bulkheads.length;j++){
      const [x,a,b,z]=bulkheads[j-1],[X,A,B,Z]=bulkheads[j];
      panel(plate,[0,a,z],[x,a*.42,z],[X,A*.42,Z],[0,A,Z]);
      panel(steel,[x,a*.42,z],[x,2,z],[X,2,Z],[X,A*.42,Z]);
      panel(shade,[x,2,z],[x*.65,b,z],[X*.65,B,Z],[X,2,Z]);
      panel(dark,[x*.65,b,z],[0,b,z],[0,B,Z],[X*.65,B,Z]);
      panel(warm,[x*.65,a*.74-1,z],[x*.76,a*.68-1,z],[X*.76,A*.68-1,Z],[X*.65,A*.74-1,Z]);
    }
    panel(steel,[0,-16,66],[15,-16,46],[19,-23,6],[0,-39,4]);
    panel(glass,[0,-16,68],[12,-17,45],[15,-23,9],[0,-36,12]);
    panel(shade,[0,-37,10],[19,-21,8],[10,-22,-41],[0,-34,-33]);
    panel(plate,[12,-20,-49],[18,-48,-112],[17,-19,-102]);
    panel(warm,[13,-27,-65],[18,-50,-112],[17,-39,-105]);
    for(let j=0;j<5;j++){
      addLight(31,-11,-7-j*8,.76,gold);
      addLight(68+j*5,-9,-17-j*3,.74,mint);
    }
    addLight(5,-22,41,1.8,mint);
    addLight(18,-47,-111,1.38,ember);
  }
  function vessel(t,size,X,Y,interest){
    c.save();c.translate(X,Y);c.scale(size,size);
    const yaw=-.33+.23*sin(t*.24)+.13*dx,pitch=.334+.06*sin(.41*t)+.078*dy,bank=-.094+.053*sin(t*.29);
    const a=cos(yaw),b=sin(yaw),j=cos(pitch),k=sin(pitch),l=cos(bank),m=sin(bank);
    function project([x,y,z]){
      const x1=x*a+z*b,z1=z*a-x*b;
      const y1=y*j+z1*k,Z=z1*j-y*k;
      const gain=580/(580-Z);
      return [(x1*l-y1*m)*gain,(y1*l+x1*m)*gain,Z];
    }
    halo(0,0,228,"#2176da",.27,.58);
    for(const side of [-1,1]){
      // Faint blue wakes, behind the metal so only the exposed parts show.
      const [rx,ry]=project([side*109,-10,-115]),[sx,sy]=project([side*109,-10,-257]);
      const gradient=linear(rx,ry,sx,sy,"#83ffffda","#2894de69","#4b83f000");
      path([[rx-8,ry+4],[rx+9,ry-3],[sx+5,sy-1],[sx-4,sy+2]],gradient);
      halo(rx,ry,60,blue,.48);
    }
    const sorted=plates.map(({points,colour})=>{
      const p=points.map(project);
      return {p,colour,z:p.reduce((n,v)=>n+v[2],0)/p.length};
    }).sort((a,b)=>a.z-b.z);
    c.lineJoin="round";
    for(const {p,colour} of sorted){
      const o=p[0],e=p[2];
      path(p,linear(o[0],o[1],e[0]+.01,e[1]+.01,...colour),"#152437",.61);
    }
    for(const lamp of lights){
      const [x,y]=project(lamp),r=lamp[3];
      if(r>1)beacon(x,y,r,lamp[4]);
      else box(x,y,r*2,r*1.28,lamp[4]);
    }
    const [cx,cy]=project([0,-29,21]);
    halo(cx,cy,35,mint,.36);halo(cx,cy,63,mint,.71,.045);
    c.restore();
    // Optical sight. Corner brackets track the real projected scale.
    const width=178*size+14,height=94*size+12;
    c.save();c.translate(X,Y-5*size);
    c.globalAlpha=.62+.18*interest;
    for(let i=0;i<4;i++){
      c.save();c.scale(i%2?-1:1,i<2?1:-1);
      trace([[width-16,height],[width,height],[width,height-11]],ice,1.33);
      trace([[width+5,0],[width+18,0]],mint,1.54);
      trace([[width+10,5],[width+14,5]],blue,1);
      c.restore();
    }
    c.restore();
  }

  function render({time=0,level=1,pulse=0,x=0,y=0,progress=0,frame:state={},playing=false}={}){
    if(disposed||!canvas.clientWidth||!canvas.clientHeight)return;
    const W=canvas.clientWidth,H=canvas.clientHeight;
    const scale=min(2,globalThis.devicePixelRatio||1,sqrt(1010000/(W*H)));
    const rw=max(1,round(W*scale)),rh=max(1,round(H*scale)),resize=rw!==w||rh!==h;
    if(resize){
      canvas.width=w=rw;canvas.height=h=rh;
      u=min(w/800,h/608);mx=w/(2*u);my=h/(2*u);
      backdrop();frame();last=-1;
    }
    const quiet=playing&&!!state?.monitor;
    // Freeze the bridge while the player is watching. The receiver is the
    // only moving item in a live watch. The scene resumes after the result.
    const watch=state?.watch||0;
    const key=[quiet,level,watch,progress,state?.fault,playing].join("/");
    if(last>=0&&key===lastKey&&(quiet||reduced||time-last<.033))return;
    last=time;lastKey=key;
    const t=reduced?0:time;
    dx+=((reduced||quiet?0:x)-dx)*.106;dy+=((reduced||quiet?0:y)-dy)*.106;
    c=ctx;c.save();
    c.translate(w*.5,h*.5);c.scale(u,u);
    c.drawImage(stars,-stars.width*.5/u-11*dx+sin(t*.089)*5,-stars.height*.5/u-11*dy+sin(t*.18)*4,stars.width/u,stars.height/u);
    const clock=.02*t;
    c.save();
    for(const [a,b,z,n] of motes){
      const d=(b+clock*(.57+z*.7))%1;
      const px=mx*1.4*cos(a)*d-16*dx,py=my*1.4*sin(a)*d-18*dy,ray=d*d*z*5;
      c.globalAlpha=(.54+.23*cos(n+t*.9))*min(1,d*4);
      trace([[px,py],[px+ray*cos(a),py+ray*sin(a)]],ice,.59+z*1.13);
    }
    c.restore();
    // The sails grow and the unknown ship turns into the same silhouette
    // displayed at the pilot's left hand.
    const amount=min(1,max(0,(level-1+.19*watch+.33*progress)/4.45));
    const span=min(mx/435,my/321);
    const size=(.69+.78*amount)*span;
    const X=-(.16-.118*amount)*mx+sin(t*.241)*14-21*dx;
    const Y=-.121*my+sin(t*.512)*6-12*dy;
    vessel(t,size,X,Y,amount);
    c.restore();
    c.drawImage(deck,0,0);
    c.save();c.scale(w/1000,h/680);c.translate(500,340);
    const active=state?.fault?gold:mint;
    c.save();c.translate(0,297);c.scale(1,.63);c.rotate(t*.87);
    for(let i=0;i<13;i++){
      c.beginPath();c.moveTo(0,0);c.arc(0,0,89,-.056*(i+1),-.056*i);c.closePath();
      c.globalAlpha=(13-i)*.014;draw(active);
    }
    c.globalAlpha=1;trace([[0,0],[89,0]],active,1.33);c.restore();
    beacon(-6,253+amount*29,3,active);
    for(let i=0;i<6;i++)box(-29+i*11,191,6,6,i<=5*progress?active:"#294257");
    if(abs(pulse)>.025&&!reduced){
      const tint=pulse>0?mint:ember;
      halo(0,304,254,tint,.4*abs(pulse),.46);
      sides(()=>halo(329,115,116,tint,.54*abs(pulse)));
    }
    if(state?.fault&&!quiet){
      sides(()=>halo(356,-71,78,ember,.28));
    }
    if(quiet)box(-500,-340,1000,680,"#03081877");
    box(-500,-340,1000,680,linear(0,-340,0,-273,"#040915ac","#04091500"));
    box(-500,-340,1000,680,linear(0,270,0,341,"#04091500","#040915be"));
    c.restore();
  }
  let lastKey="";
  return {render,dispose(){
    disposed=true;
    stars.width=stars.height=deck.width=deck.height=1;
  }};
}
