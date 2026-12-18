// Puzzle math is shared by both endpoints. No finish event is client-awarded.
export const midnightKinds=["crystal","clock","mirror","palace","threads"];
export const paintings=["worlds/archive","worlds/aurora","worlds/gate","worlds/lake","worlds/pilot","worlds/prism","worlds/relay","worlds/station","worlds/studio","universe/scenario-3"];
export const paintingNames=["Library","Aurora","Portal","Moonlight","Pilot","Waterfall","City","Spaceport","Studio","Orchids"];
const rand=n=>Math.floor(Math.random()*n);
const pick=a=>a[rand(a.length)];
export function shuffle(a){
  const b=a.slice();
  for(let i=b.length-1;i>0;i--){
    const j=rand(i+1);
    [b[i],b[j]]=[b[j],b[i]];
  }
  return b;
}

// Directions are east, south, west, north. Mirrors 1 and 2 are \ and /.
// Stop on a repeated directed edge even for a closed arrangement.
export function beam(grid){
  let x=0,y=0,d=0;
  const path=[[-.5,.5]],seen=new Set();
  while(x>=0&&x<3&&y>=0&&y<3){
    const n=y*3+x,k=4*n+d;
    if(seen.has(k))return {path,open:false};
    seen.add(k);
    path.push([x+.5,y+.5]);
    if(grid[n])d^=grid[n]===1?1:3;
    x+=[1,0,-1,0][d];y+=[0,1,0,-1][d];
  }
  path.push([x+.5,y+.5]);
  return {path,open:x===3&&y===2};
}
export function mirrorPlan(grid){
  const slots=grid.flatMap((v,i)=>v?[i]:[]);
  let best;
  for(let mask=0;mask<1<<slots.length;mask++){
    const taps=slots.filter((_,k)=>mask>>k&1);
    if(best&&best.length<=taps.length)continue;
    const g=grid.slice();
    for(const n of taps)g[n]=3-g[n];
    if(beam(g).open)best=taps;
  }
  return best;
}
function mirrors(tier){
  // Each path describes the corners of a valid route. Non-corner cells
  // on the route stay clear. A spare mirror can offer another solution.
  const route=pick([[0,1,4,5,8],[0,3,4,7,8],[0,3,6,7,8],[0,1,2,5,8],[0,3,4,1,2,5,8]]);
  const grid=Array(9).fill(0),steps=[-1,...route,9];
  for(let j=1;j<steps.length-1;j++){
    const n=steps[j],a=n-steps[j-1],b=steps[j+1]-n;
    if(a!==b)grid[n]=a*b>0?1:2;
  }
  const spare=shuffle(grid.map((_,n)=>n).filter(n=>!route.includes(n)));
  const corners=shuffle(grid.flatMap((v,i)=>v?[i]:[]));
  for(const k of spare.slice(0,2))grid[k]=1+rand(2);
  for(const k of corners.slice(0,tier+1))grid[k]=3-grid[k];
  if(beam(grid).open)grid[corners[0]]=3-grid[corners[0]];
  return grid;
}

// The array maps fixed sockets, clockwise, to consecutive beads on a
// closed necklace. A planar necklace has no pair of interleaved chords.
export function crossings(grid){
  const edges=grid.map((_,i)=>[grid.indexOf(i),grid.indexOf((i+1)%grid.length)]);
  const red=new Set();
  edges.forEach(([a,b],i)=>{
    const inside=n=>n>Math.min(a,b)&&n<Math.max(a,b);
    for(let j=0;j<i;j++){
      const [c,d]=edges[j];
      if(c!==a&&c!==b&&d!==a&&d!==b&&inside(c)!==inside(d)){red.add(i);red.add(j);}
    }
  });
  return {edges,red};
}
export function threadPlan(grid){
  let best;
  for(const dir of [1,-1])for(const first of grid){
    const a=grid.slice(),taps=[];
    for(let n=0;n<a.length;n++){
      const dest=(first+n*dir+a.length)%a.length,j=a.indexOf(dest);
      if(n!==j){[a[j],a[n]]=[a[n],a[j]];taps.push(n,j);}
    }
    if(!best||taps.length<best.length)best=taps;
  }
  return best;
}

export function wheelStep(kind,i,n){
  return i===n?1:kind==="clock"&&Math.abs(i-n)===1?-1:0;
}
export function wheelPlan({kind,grid}){
  if(kind==="crystal")return grid.flatMap((v,i)=>Array((8-v)%8).fill(i));
  // Each quarter-turn changes the adjacent hands in reverse. Solve the
  // three coupled congruences modulo four.
  const [a,b,c]=grid,m=(a+b+c)%4;
  return [(m-a+4)%4,m,(m-c+4)%4].flatMap((k,i)=>Array(k).fill(i));
}
export function specialLock(kind,tier){
  if(kind==="mirror")return {kind,grid:mirrors(tier)};
  if(kind==="threads"){
    const base=Array.from({length:tier===3?7:6},(_,i)=>i);
    let grid=shuffle(base);
    if(!crossings(grid).red.size)[grid[0],grid[2]]=[grid[2],grid[0]];
    return {kind,grid,index:-1};
  }
  if(kind==="palace"){
    const grid=shuffle(paintings.map((_,i)=>i)).slice(0,tier===3?6:4);
    return {kind,grid,changed:rand(grid.length),replacement:pick(paintings.map((_,i)=>i).filter(n=>!grid.includes(n)))};
  }
  if(kind==="crystal")return {kind,grid:[0,1,2].map(()=>7-rand(tier+1))};
  const grid=[rand(4),rand(4),rand(4)];
  if(grid.every(v=>v===0))grid[0]=1;
  return {kind,grid};
}
export function specialStep(lock,n){
  const {grid,kind}=lock;
  if(!Number.isInteger(n)||n<0||n>=grid.length)return "invalid";
  if(kind==="palace")return n===lock.changed?"open":"miss";
  if(kind==="mirror"){
    if(!grid[n])return "invalid";
    grid[n]=3-grid[n];
    return beam(grid).open?"open":"hit";
  }
  if(kind==="threads"){
    const k=lock.index;
    if(k<0){lock.index=n;return "hit";}
    [grid[k],grid[n]]=[grid[n],grid[k]];lock.index=-1;
    return crossings(grid).red.size?"hit":"open";
  }
  const mod=kind==="clock"?4:8;
  for(let i=0;i<grid.length;i++)grid[i]=(grid[i]+mod+wheelStep(kind,i,n))%mod;
  return grid.every(v=>v===0)?"open":"hit";
}
