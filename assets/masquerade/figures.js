// Miniature costume shop. Each mask keeps one silhouette, fabric and plume
// throughout the ball, the inspector's portrait and the final reveal.
import {names} from "./rules.js";

const silks = [
  ["#cc315a","#ffac98"],["#103168","#a2e5ff"],["#f6e9c7","#fffce8"],["#308571","#8cffe1"],
  ["#4483c1","#c6fbff"],["#802235","#ff674f"],["#ee7f7b","#ffdddd"],["#403042","#edbdd1"],
  ["#a282ce","#f5d6ff"],["#a66317","#ffe585"],["#126262","#60fff7"],["#e2d6b5","#fffefa"],
  ["#b36e24","#ffdb6a"],["#375069","#c2deeb"],["#741539","#fd6ab2"],["#804334","#ffbd83"],
  ["#829f80","#e9ff97"],["#533878","#caa3ff"],["#253566","#97b3ff"],["#bb3f20","#ffab55"],
  ["#265335","#6dfb9d"],["#15151e","#e4c489"],["#b25495","#ffb4da"],["#206789","#67c9ff"]
];
const skins=["#efba8f","#b36a49","#ffdbbf","#814933","#df9272"];
const hair=["#241526","#743823","#ffe3a9","#21151b","#ebdfd0","#4c2826"];
const gold="#ffdb83",shade="#180f1b",ivory="#fff8db";
export const color=i=>silks[i][1];
const paths=new Map();
function shape(c,str,fill,edge,w=1){
  if(!paths.has(str))paths.set(str,new Path2D(str));
  const p=paths.get(str);
  if(fill){c.fillStyle=fill;c.fill(p);}
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p);}
}
function oval(c,x,y,w,h,fill,edge){
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=fill;c.fill();
  if(edge){c.lineWidth=1;c.strokeStyle=edge;c.stroke();}
}
function satin(c,r,base,light){
  const g=c.createLinearGradient(-r,0,r,0);
  for(const [p,k] of [[0,shade],[.19,base],[.38,light],[.48,base],[.83,base],[1,shade]])g.addColorStop(p,k);
  return g;
}
function plume(c,i){
  const [base,light]=silks[i];
  shape(c,"M0 0Q-5-24 11-24Q3-19 5-13L2-14L4-11Q3-5 0 0Z",base,light,.8);
  shape(c,"M0 0Q-1-14 7-21M0-8L-3-14M1-11L5-16",null,ivory,.65);
}
function face(c,i,look,back){
  const [base,light]=silks[i],skin=skins[i%5],locks=hair[i%6];
  if(!(i%2))oval(c,1,-10,10,8,locks,shade);
  oval(c,0,-1,12,13,locks,shade);
  if(!back){
    c.save();c.translate(look*3,0);
    oval(c,0,2,9.5,10,skin);
    shape(c,"M-10-1Q-9-14 3-10Q10-9 10 0L4-6Q1-3-10-1",locks);
    for(const k of [-1,1]){
      c.save();c.scale(k,1);
      shape(c,"M-1 1Q1-3 7-3L14-7Q13 7 6 6Q2 5 0 9Z",i%3?shade:ivory,gold,1.1);
      shape(c,"M1 1Q4-2 9 0Q6 5 1 1Z",ivory,shade,.9);
      oval(c,4+look*k,1,1.45,1.55,"#110d19");
      shape(c,"M7-2L11-4L10-2M10 1L12 0",null,gold,.75);
      if(!(i%2)){oval(c,10,5,1.6,2.6,gold);oval(c,10,6,1,1.4,light);}
      c.restore();
    }
    oval(c,0,9,2.4,.8,"#94294c");
    oval(c,0,-1,1.6,2,light);
    c.restore();
  }else shape(c,"M-11-8Q-7 12 1 10T11-9Q8 10 0 12Q-9 10-11-8",shade);
  if(i%2){
    shape(c,"M-14-6Q-13-21 0-19Q13-20 14-6Z",base,shade);
    shape(c,"M-20-14Q-10-13-3-8Q4-9 20-16L15-6Q1-2-15-5Z",shade,gold,1.6);
    shape(c,"M-16-10Q-5-3 16-11",null,light,1.1);
  }else{
    shape(c,"M-12-9L-7-8L0-16L8-9L12-12L9-5Q0-10-10-5Z",gold,ivory,.65);
    oval(c,0,-10,2,3,base);
  }
  c.save();c.translate(i%4<2?9:-9,-8);c.scale(i%4<2?1:-1,1);
  c.rotate(i%3*.25);plume(c,i);
  if(i%2===0){c.rotate(-.65);c.scale(.8,.72);plume(c,(i+2)%24);}
  oval(c,0,0,3,3,gold);oval(c,0,0,1.7,1.7,base);c.restore();
}
function costume(c,i,back){
  const [base,light]=silks[i],gown=!(i%2);
  if(gown){
    shape(c,"M-7-39Q-22-32-25-6Q0 6 25-6Q20-32 7-39Z",satin(c,25,base,light),shade,1.6);
    shape(c,"M-4-39Q-14-28-12-6L-18-7Q-16-26-4-39M4-39Q17-27 19-7L11-6Q14-29 4-39","#16071c63");
    shape(c,"M-23-11Q0 0 23-11M-8-35Q0-12 22-13M8-35Q0-12-22-13M0-33V-20",null,gold,1.25);
    for(let j=-2;j<=2;j++)oval(c,j*8,-8-j*j*.48,1,1.2,ivory);
    shape(c,"M-6-36L-9-9L0-5L9-9L4-36",i%4?"#fff2de49":"#18072049",light,.8);
  }else{
    shape(c,"M-10-40L-17-9L-5-14L0-34L5-14L17-10L10-40",base,gold,.85);
  }
  shape(c,"M-9-34L-15-56Q-12-62 0-61T15-56L9-34Q0-30-9-34Z",satin(c,16,base,light),shade,1.3);
  if(!back){
    shape(c,gown?"M-12-58Q0-47 12-58Q0-39-12-58":"M-10-59L0-39L10-59Z",ivory,gold,1);
    shape(c,"M-9-57L0-39L9-57M-10-35L0-33L10-35",null,gold,1.35);
    oval(c,0,-54,2.5,3.2,base,gold);
    for(let j=0;j<3;j++)oval(c,0,-45+j*4,1.2,1.2,gold);
  }else shape(c,"M-12-56Q0-41 12-56M-9-35L0-33L9-35",null,gold,1.4);
}
// Cache static details at high resolution. Limbs, gaze, weight and
// orientation are composed independently at render time.
const cache=new Map();
function layer(c,i,back,head,look=0){
  const key=[i,back,head,look].join("/");
  if(!cache.has(key)){
    const buf=document.createElement("canvas"),r=3;
    buf.width=68*r;buf.height=(head?62:72)*r;
    const b=buf.getContext("2d");
    b.scale(r,r);b.translate(34,head?44:66);b.lineJoin="round";
    if(head)face(b,i,look,back);else costume(b,i,back);
    cache.set(key,buf);
  }
  c.drawImage(cache.get(key),-34,head?-44:-66,68,head?62:72);
}
export function figure(c,i,angle,gait,pose,t){
  const [base,light]=silks[i],back=Math.sin(angle)<-.44,side=Math.cos(angle);
  const sway=Math.sin(t*8+i)*gait;
  const gesture=Math.sin(t*3+i);
  c.save();
  c.lineCap="round";
  if(i%2)for(const dir of [-1,1]){
    const x=dir*6+sway*dir*side*8;
    c.beginPath();c.moveTo(dir*5,-34);c.lineTo(dir*6,-17);
    c.lineTo(x,-4-Math.max(0,sway*dir*6));
    c.strokeStyle=shade;c.lineWidth=8;c.stroke();c.strokeStyle="#bda692";c.lineWidth=4;c.stroke();
    oval(c,x+side*2,-3-Math.max(0,sway*dir*6),5.8,3.6,shade);
  }
  c.translate(0,-Math.abs(sway)*2+gesture*.5);
  c.rotate(.023*sway+(pose===2?.035*gesture:0));
  layer(c,i,back,false);
  for(const dir of [-1,1]){
    c.save();c.translate(13*dir,-54);c.scale(dir,1);
    c.rotate(-.15+sway*.26*dir-(pose===2?.76:0));
    oval(c,0,2,5,6,base,gold);
    shape(c,"M-4 4L-3 15L4 15L4 3",base,shade,.8);
    c.translate(0,14);
    c.rotate(pose===2?-.3:pose&&dir===1?2.35+.33*gesture:.4+dir*sway*.4);
    shape(c,"M-3 0L-2 11H2L3 0Z",base,gold);
    oval(c,0,12,2.8,3.6,ivory);
    if(pose===1&&dir===1&&!(i%2)){
      shape(c,"M0 13L-9 24Q0 32 11 22Z",base,gold);
      shape(c,"M0 13L-4 25M0 13L5 25",null,light,1);
    }
    c.restore();
  }
  c.translate(side*1.6,-68);c.rotate(.045*gesture);
  layer(c,i,back,true,Math.round(side));
  c.restore();
}
export function portrait(canvas,id){
  if(!canvas)return;
  canvas.width=canvas.height=180;
  canvas.setAttribute("aria-label",names[id]);
  const c=canvas.getContext("2d");
  c.translate(90,245);c.scale(2.2,2.2);
  figure(c,id,1.36,0,0,0);
}
