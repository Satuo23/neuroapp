import * as T from "../hangar/three.js";

const PI=Math.PI;
const white=0xeeeae1, steel=0x8494ac, iron=0x33425d, black=0x10172a, ink=0x030918;
const gold=0xffad13, sun=0xffffac, ice=0x89ffff;

// Each rigid link is one draw call. Bevels use flat normals so the edges
// catch the skyline, even on devices without antialiasing.
export function plates(parent,material,x=0,y=0,z=0){
  const pos=[],tints=[],edges=[],glows=[];
  const v=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),rotation=new T.Euler();
  let colour,light;
  function tri(p,q,r){
    a.subVectors(q,p).cross(b.subVectors(r,p)).normalize();
    for(const pt of [p,q,r]){
      pos.push(pt.x,pt.y,pt.z);edges.push(a.x,a.y,a.z);
      tints.push(colour>>16,(colour>>8)&255,colour&255);glows.push(light);
    }
  }
  // Extrude successive counter-clockwise rings along +Z.
  function shell(cx,cy,cz,c,rot,shine,rings){
    colour=c;light=shine;
    rotation.set(...rot);
    const count=rings[0].length;
    let prev;
    for(const ring of rings){
      for(const pt of ring)pt.applyEuler(rotation).add(v.set(cx,cy,cz));
      if(prev)for(let i=0;i<count;i++){
        const j=(i+1)%count;
        tri(prev[i],prev[j],ring[j]);tri(prev[i],ring[j],ring[i]);
      }
      prev=ring;
    }
    const back=rings[0];
    for(let i=2;i<count;i++){
      tri(back[0],back[i],back[i-1]);tri(prev[0],prev[i-1],prev[i]);
    }
  }
  function box(x,y,z,w,h,d,c,cut=0,rot=[0,0,0],shine=0){
    const radius=Math.min(cut,w*.48,h*.48), lip=Math.min(radius*.46,d*.33);
    function ring(depth,inset){
      const u=w/2-inset,t=h/2-inset,s=radius-inset*.68;
      const points=s>0?[[-u+s,-t],[u-s,-t],[u,-t+s],[u,t-s],[u-s,t],[-u+s,t],[-u,t-s],[-u,-t+s]]:
        [[-u,-t],[u,-t],[u,t],[-u,t]];
      return points.map(([a,b])=>new T.Vector3(a,b,depth));
    }
    const h2=d/2;
    shell(x,y,z,c,rot,shine,lip?[ring(-h2,lip),ring(-h2+lip,0),ring(h2-lip,0),ring(h2,lip)]:
      [ring(-h2,0),ring(h2,0)]);
  }
  function disc(x,y,z,r,d,c,axis='z',shine=0,n=16){
    const ring=depth=>Array.from({length:n},(_,i)=>new T.Vector3(Math.cos(2*PI*i/n)*r,Math.sin(2*PI*i/n)*r,depth));
    shell(x,y,z,c,axis==='x'?[0,PI/2,0]:axis==='y'?[PI/2,0,0]:[0,0,0],shine,[ring(-d/2),ring(d/2)]);
  }
  function build(){
    const g=new T.BufferGeometry();
    g.setAttribute("position",new T.Float32BufferAttribute(pos,3));
    g.setAttribute("normal",new T.Float32BufferAttribute(edges,3));
    g.setAttribute("tint",new T.Uint8BufferAttribute(tints,3,true));
    g.setAttribute("lamp",new T.Float32BufferAttribute(glows,1));
    const mesh=new T.Mesh(g,material);mesh.position.set(x,y,z);parent.add(mesh);
    return mesh;
  }
  return {box,disc,build};
}

export function pilot(scene,material,flare){
  const part=(parent,x,y,z,draw)=>{
    const p=plates(parent,material,x,y,z);
    draw(p.box,p.disc);return p.build();
  };
  const sides=[1,-1];
  const chassis=part(scene,0,2.83,0,(box,disc)=>{
    box(0,0,0,1.38,.57,.84,black,.18);
    box(0,-.04,.4,.7,.55,.24,iron,.1);
    box(0,.05,.55,.39,.105,.03,gold);
    disc(0,.27,0,.6,.36,iron,'y');
    for(const s of sides)box(.69*s,-.04,.03,.38,.58,.96,white,.1,[0,0,.18*s]);
  });
  const torso=part(chassis,0,.32,0,(box,disc)=>{
    box(0,.74,-.08,1.56,1.37,1.07,ink,.28);
    box(0,1.03,-.62,1.28,1.36,.48,iron,.14);
    box(0,1.23,0,1.96,.9,1.06,steel,.22);
    box(0,.43,.13,1.28,.56,.94,black,.14);
    for(let i=0;i<3;i++)box(0,.03+i*.18,.58,.96+i*.08,.14,.16,iron,.043,[-.2,0,0]);
    for(const s of sides){
      box(.65*s,.53,.47,.42,.69,.43,steel,.12,[.05,0,-.39*s]);
      box(.65*s,1.12,.51,.98,.7,.57,white,.14,[-.17,.17*s,.26*s]);
      box(.66*s,1.50,.29,.81,.16,.58,black,.056,[-.15,0,.22*s]);
      box(.83*s,1.22,.8,.28,.075,.035,black,0,[0,.15*s,.26*s]);
      box(.83*s,1.23,.822,.21,.033,.016,ice,0,[0,.15*s,.26*s],1);
      box(.72*s,.89,.793,.34,.065,.02,gold,0,[0,.15*s,.26*s]);
      box(.9*s,1.16,-.53,.54,1.45,.73,black,.13,[.03,0,-.14*s]);
      box(.97*s,1.72,-.52,.49,.35,.77,gold,.07,[.03,0,-.14*s]);
    }
    box(0,.99,.68,.87,.93,.41,ink,.27);
    disc(0,1,.92,.36,.12,steel,'z',0,12);
    disc(0,1,1,.302,.08,black);
    disc(0,1,1.05,.23,.034,ice,'z',1);
    disc(0,1,1.075,.178,.03,iron);
    disc(0,1,1.11,.105,.04,0xffffff,'z',1);
    disc(0,1.67,.08,.45,.46,black,'y');
  });
  flare(torso,0,1,1.18,1.36,1.36,0x25dcff,.48);
  const head=part(torso,0,2.12,.18,(box,disc)=>{
    box(0,.04,-.07,1.32,1.12,1.15,white,.3);
    box(0,.05,.34,1.27,.81,.64,ink,.21);
    box(0,.29,.25,1.33,.57,.92,white,.15,[-.14,0,0]);
    box(0,.50,.22,.32,.21,1.05,gold,.06,[-.14,0,0]);
    box(0,-.055,.645,1.13,.46,.15,black,.145);
    box(0,-.07,.73,.974,.282,.058,0xff6304,.119,[0,0,0],1);
    box(0,-.075,.766,.82,.14,.026,sun,.067,[0,0,0],1);
    box(0,-.36,.51,.63,.35,.41,white,.11,[.11,0,0]);
    for(let i=-2;i<=2;i++)box(.07*i,-.36,.72,.043,.123,.02,ink);
    for(const s of sides){
      disc(.65*s,.025,.024,.334,.19,black,'x');
      disc(.755*s,.025,.024,.237,.06,gold,'x');
      disc(.797*s,.025,.024,.151,.05,iron,'x');
      box(.54*s,-.314,.47,.223,.4,.38,steel,.055,[0,0,-s*.32]);
      box(s*.72,.43,-.06,.122,.58,.22,black,.036,[.1,0,-s*.18]);
      box(s*.762,.706,-.028,.133,.11,.224,ice,0,[.1,0,-s*.18],1);
    }
  });
  flare(head,0,-.07,.84,2.12,1.18,0xff7200,.72);
  flare(head,0,-.07,.86,3.3,.17,0xff9812,.82);
  const limbs=sides.map((s,i)=>{
    const accent=i?0xff851f:0x14e2ff,hot=i?0xffcd79:ice;
    const thigh=part(chassis,s*.58,-.12,0,(box,disc)=>{
      disc(0,0,0,.36,.63,ink,'x');
      box(0,-.67,0,.6,1.07,.7,iron,.15);
      box(0,-.59,.16,.68,.76,.71,white,.119,[.04,0,0]);
      box(.35*s,-.58,.01,.1,.61,.33,black,.04);
      box(0,-.75,.52,.45,.08,.018,accent,0,[0,0,0],.8);
      for(let j=0;j<3;j++)box(0,-.89-j*.10,0,.56,.058,.72,black);
    });
    const shin=part(thigh,0,-1.25,0,(box,disc)=>{
      disc(0,0,0,.35,.81,black,'x');
      disc(s*.41,0,0,.24,.085,steel,'x');
      disc(s*.46,0,0,.15,.031,accent,'x',1);
      box(0,-.63,-.065,.74,1.13,.79,iron,.13);
      box(0,-.73,0,.9,.76,.95,white,.13);
      box(0,-.91,.01,.92,.19,.97,black,.067);
      box(0,-.91,.021,.94,.095,.98,accent,.043,[0,0,0],1);
      box(0,-.47,.36,.6,.69,.39,steel,.08,[-.15,0,0]);
      box(0,-.06,.36,.71,.65,.43,white,.12,[.1,0,0]);
      box(0,-.06,.575,.4,.13,.03,black,.037);
      box(0,-.06,.597,.27,.049,.02,hot,0,[0,0,0],1);
    });
    const foot=part(shin,0,-1.25,0,(box,disc)=>{
      disc(0,0,0,.28,.79,black,'x');
      box(0,-.225,.19,.96,.27,1.47,black,.09);
      box(0,-.198,.19,.978,.075,1.5,accent,.03,[0,0,0],1);
      box(0,-.013,.4,.94,.39,1.08,steel,.1);
      box(0,-.014,.66,.92,.34,.65,white,.1,[.118,0,0]);
      box(0,-.08,.994,.49,.07,.03,hot,0,[0,0,0],1);
    });
    flare(foot,0,-.15,1.05,1.85,.63,accent,.56);
    const arm=part(torso,s*1.35,1.37,-.05,(box,disc)=>{
      disc(0,0,0,.45,.89,black,'x');
      box(0,-.62,0,.56,1.02,.6,iron,.12);
      box(0,-.54,0,.62,.47,.68,steel,.06);
      box(0,.12,0,1.07,.87,1.21,white,.19,[0,0,-.1*s]);
      box(.27*s,.12,0,.275,.898,1.225,gold,.098,[0,0,-.1*s]);
      box(-.109*s,.061,.599,.367,.22,.043,black,.035,[0,0,-.1*s]);
      for(let j=-1;j<=1;j++)box(s*(-.109+j*.093),.061,.629,.05,.14,.018,accent,0,[0,0,-.22*s],1);
      disc(s*.523,.047,.05,.293,.08,iron,'x');
      disc(s*.572,.047,.05,.211,.03,black,'x');
    });
    const glove=part(arm,0,-1.05,0,(box,disc)=>{
      disc(0,0,0,.31,.73,black,'x');
      box(0,-.46,0,.716,.87,.78,black,.126);
      box(.03*s,-.43,.073,.78,.77,.86,white,.125);
      box(.03*s,-.684,.071,.799,.135,.89,gold,.052);
      for(let j=0;j<3;j++)box(0,-.32-j*.09,.505,.416,.047,.04,iron,0,[0,0,.16*s]);
      box(0,-1.085,0,.69,.56,.719,ink,.106);
      for(let j=-1;j<=1;j++)box(0,-1.18,.211*j,.73,.293,.178,iron,.042);
      box(-s*.31,-1.065,.26,.27,.39,.33,iron,.056,[.2,0,-s*.25]);
    });
    return {thigh,shin,foot,arm,glove};
  });
  // Solve the two-link legs against moving foot targets. The ankle
  // compensates for both pivots so a planted sole stays on the deck.
  function pose(phase,lift,hit,guard,punch,zap,look,fall){
    const sway=Math.sin(phase), turn=Math.cos(phase);
    chassis.position.set(.105*sway,2.83-.115*sway*sway-.34*hit-.89*fall,0);
    torso.rotation.set(.095+.17*hit+.28*fall,-.24*turn+.25*punch-.12*guard,-.054*sway-.17*hit);
    head.rotation.set(-.04+.33*fall-.15*zap,.22*turn+look,-.09*sway);
    for(const [i,{thigh,shin,foot,arm,glove}] of limbs.entries()){
      const s=sides[i], swing=Math.max(0,s*sway), z=-.62*s*turn;
      const dy=chassis.position.y-.48-swing*swing*(.415+lift*.42);
      const bend=Math.acos(Math.min(1,Math.hypot(dy,z)/2.5));
      thigh.rotation.x=-Math.atan2(z,dy)-bend;
      shin.rotation.x=2*bend;
      foot.rotation.x=-thigh.rotation.x-shin.rotation.x+.35*swing*swing*turn*s;
      const push=i?punch:guard;
      arm.rotation.set(-.07-.49*turn*s-push*1.16,0,s*(.145+.11*hit+.24*guard));
      glove.rotation.set(-.52+.23*turn*s+push*(i ? .345:-.57),0,-s*(.165+.37*guard));
    }
    chassis.updateMatrixWorld(true);
  }
  return {pose,limbs,head};
}
