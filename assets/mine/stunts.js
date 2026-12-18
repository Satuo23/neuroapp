// Local coordinates, measured once per reveal. Players spend 180 ms in
// the impact pose, then recoil along separate paths so the pile reads.
const clamp=n=>Math.max(0,Math.min(1,n));
export const pose=(x,y,angle=0,scale=1)=>`translate3d(${x}px,${y}px,0) rotate(${angle}deg) scale(${scale})`;
const flight=[.42,.72,.12,.32,.82,.58];
export function trajectory(hero,dx,dy,spread,crash){
  const dir=dx>=0?1:-1,height=Math.abs(dy);
  const keys=[];
  for(let k=0;k<=54;k++){
    const t=k/54,out=t<.5;
    const u=clamp(out?(t-.052)/.368:(.93-t)/.408);
    const dist=out?1-(1-u)**1.45:u;
    const arc=4*u*(1-u),hop=height*arc*(out?flight[hero]:crash?.41:.16);
    const squash=t<.052?Math.sin(t*Math.PI/.052):Math.sin(clamp((t-.93)/.07)*Math.PI);
    let x=(dx+spread)*dist,y=dy*dist-hop,angle=dir*23*arc,opacity=1;
    let scale=1+.2*arc-.16*squash-(crash?.16:0)*u;
    if(out){
      switch(hero){
        case 0: // Rocco paws at the loot, overshoots it and hangs on.
          x+=dir*height*.16*arc;angle+=dir*12*arc;break;
        case 1: // Scarlett somersaults in a high, tight arc.
          angle=dir*360*u;break;
        case 2: // Don Frost skims the roof on his belly, then pops up.
          y=dy*u**3-hop;angle=dir*83*Math.sin(Math.PI*u)**.55;break;
        case 3: // Midnight vanishes and materialises above the mark.
          opacity=1-clamp(Math.sin(Math.PI*u)*2.4);
          scale-=arc*.54;angle=-dir*34*arc;break;
        case 4: // Bao hangs high before the slam.
          y=dy*dist-hop;angle=-dir*21*arc;scale+=.21*arc;break;
        case 5: // Dash banks hard around the other thieves.
          x-=dir*height*.28*arc;angle=dir*51*arc;break;
      }
    }else if(crash){
      x+=arc*(spread-dir*.1*height);
      angle=-dir*360*(1-u);
      y-=height*.09*arc*(hero%3);
    }else{
      const walk=Math.sin(u*3*Math.PI);
      angle=walk*10;x+=walk*height*.06;y-=Math.abs(walk)*height*.046;
      if(hero===0){x+=dir*height*.13*arc;angle-=dir*23*arc;}
    }
    keys.push({x,y,transform:pose(x,y,angle,scale),opacity});
  }
  return keys;
}
const props=[
  '<path fill="#1c2441" d="M9 29L6 4Q20-1 34 4L31 29Z"/><path fill="#ce3859" d="M8 20H32V27H8Z"/><ellipse fill="#121932" cx="20" cy="29" rx="19" ry="5"/>',
  '<path fill="#36d992" d="M2 5L20 13 38 5 35 30 20 22 4 31Z"/><circle cx="20" cy="18" r="6" fill="#ffc857"/>',
  '<path fill="#9ce7ff" d="M4 14L12 4 28 7 36 14 19 36Z"/><path fill="#fff" d="M4 14H24L19 36Z"/>',
  '<path fill="#c083ff" d="M3 9L20 14 37 9Q37 34 20 24Q3 34 3 9Z"/><path fill="#130d33" d="M8 15L16 18Q9 23 8 15M32 15L24 18Q31 23 32 15"/>',
  '<ellipse cx="20" cy="10" rx="17" ry="6" fill="#fee27b"/><path d="M3 10Q20 23 37 10V26Q20 39 3 26Z" fill="#dd3045"/><path d="M4 21H36" stroke="#ffcc56" stroke-width="4"/>',
  '<path fill="#f69736" d="M2 12Q18-4 32 11L39 22 28 18Q10 27 2 12Z"/><circle cx="16" cy="10" r="5" fill="#fff"/>'
];
export const accessory=hero=>`<svg viewBox="0 0 40 40" width="100%" height="100%">${props[hero]}</svg>`;
export const colors=["#ffb432","#ff5885","#8deaff","#bf90ff","#ff7142","#41ffca"];
export const pathOf=keys=>keys.map(({transform,opacity})=>({transform,opacity}));

// Registration points in the 144-unit character frame, including the gold suits.
const eyes=[[70,52,99,47],[67,51,99,54],[60,52,92,55],[66,46,98,46],[62,39,92,35],[64,41,93,36]];
export function expression(hero,crash){
  const [x,y,x2,y2]=eyes[hero];
  const angle=Math.atan2(y2-y,x2-x)*180/Math.PI;
  const drawing=crash?[-15,15].map(cx=>`<g transform="translate(${cx})"><circle r="11" fill="#fff7d8" stroke="#3e1b2c" stroke-width="2.8"/>
    <path d="M0 0c-1-4-6-1-4 3 3 5 12 2 10-4-1-7-10-8-13-2" fill="none" stroke="#48213c" stroke-width="2.8" stroke-linecap="round"/></g>`).join(""):
    `<path d="M-34-9Q0-13 34-9V-5L30-3Q26 15 10 8Q5 7 3 0Q0-4-3 0Q-8 14-22 8L-30-4L-34-5Z" fill="#06132b" stroke="#ffd666" stroke-width="2.3"/>
      <path d="M-18-6l-8 8M-11-6l-11 11M23-6L13 4" stroke="#b7f4ff" stroke-width="3" opacity=".84"/>`;
  return `<svg viewBox="0 0 144 144" width="100%" height="100%"><g transform="translate(${(x+x2)/2} ${(y+y2)/2}) rotate(${angle})">${drawing}</g></svg>`;
}
