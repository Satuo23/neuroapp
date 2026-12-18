// Vector sprites share the same orthographic camera as the playfield.
import { names, symbols } from "./rules.js";
export const colours=["#ffcc61","#66f5ff","#ff8bdc"];
export const suits=["#65f7ed","#ff9ab5"];
const gems=[
  '<circle r="15"/><g stroke="currentColor" stroke-width="5.5" stroke-linecap="round">'+Array.from({length:8},(_,i)=>'<path d="M0 -23V-27" transform="rotate('+i*45+')"/>').join("")+'</g>',
  '<path d="M11-25A27 27 0 1 0 27 11A23 23 0 0 1 11-25"/><path d="M17-21Q18-12 27-11Q18-10 17 0Q16-10 7-11Q16-12 17-21"/>',
  '<g>'+Array.from({length:6},(_,i)=>'<path transform="rotate('+i*60+')" d="M0-8Q-13-21 0-30Q13-21 0-8"/>').join("")+'<circle r="5"/>'
];
export const glyph=i=>`<svg viewBox="-34 -34 68 68" aria-hidden="true" fill="currentColor">${gems[i]}</svg>`;
const gradient=(id,stops,coords='x1="0" x2="0" y1="0" y2="1"',radial=false)=>{
  const name=radial?"radialGradient":"linearGradient";
  return `<${name} id="px-${id}" ${coords}>${stops.map((c,i)=>`<stop offset="${i/(stops.length-1)}" stop-color="${c}"/>`).join("")}</${name}>`;
};
const fill=id=>'url(#px-'+id+')';
function defs(){
  return `<defs>
  ${gradient("edge",["#bdefff","#6888c8","#223766","#0f1637","#06102c","#516797"])}
  ${gradient("metal",["#4b5488","#acbcee","#323657","#121831","#586495","#daeaff","#283363"],'x1="0" x2="1" y1="0" y2="0"')}
  ${gradient("deck",["#364779","#243960","#172949","#101b39","#09142e"],'cx=".48" cy=".47" r=".56"',true)}
  ${gradient("face",["#494880","#192347","#0a132c","#03071c"],'cx=".34" cy=".16" r=".8"',true)}
  ${gradient("shell",["#fff","#f5fcff","#9eb6e3","#485587","#a6bdf0"],'cx=".32" cy=".18" r=".88"',true)}
  ${gradient("shield",["#ffcbc9","#ff5c72","#99184a","#ff335f"])}
  <radialGradient id="px-glow"><stop stop-color="white" stop-opacity=".95"/><stop offset=".26" stop-color="white" stop-opacity=".46"/><stop offset="1" stop-color="white" stop-opacity="0"/></radialGradient>
  <radialGradient id="px-shadow"><stop stop-color="#030717"/><stop offset="1" stop-color="#01091e" stop-opacity="0"/></radialGradient>
  <pattern id="px-grid" width="33" height="33" patternUnits="userSpaceOnUse"><path d="M33 0H0V33" stroke="#a1e5ff" opacity=".18" fill="none" stroke-width="1.6"/></pattern>
  <filter id="px-bloom" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="5"/></filter>
  </defs>`;
}
const ring=(r,stroke,w=1,attrs="")=>`<circle r="${r}" fill="none" stroke="${stroke}" stroke-width="${w}" ${attrs}/>`;
const repeat=(n,item,step=360/n)=>Array.from({length:n},(_,i)=>`<g transform="rotate(${i*step})">${item}</g>`).join("");
function deck(){
  return `<g transform="scale(1 .75)">
    <circle cy="37" r="252" fill="#050b21" stroke="#436aab" stroke-width="4"/>
    <circle cy="30" r="270" fill="#0f1935" stroke="#57ceff" stroke-width="4"/>
    <circle cy="22" r="279" fill="${fill('metal')}" stroke="#1d2a60" stroke-width="5"/>
    <circle cy="13" r="281" fill="#0c1433" stroke="#304672" stroke-width="4"/>
    <g transform="translate(0 15)">${ring(279,'#a6eaff',3,'stroke-dasharray="27 10 5 8 2 40"')}</g>
    <circle r="282" fill="${fill('deck')}" stroke="${fill('metal')}" stroke-width="9"/>
    ${ring(291,"#95cbff",1.25,'opacity=".55" stroke-dasharray="94 6 4 6"')}
    ${ring(273,"#53dcff",3,'opacity=".78"')}${ring(265,"#a0baff",1)}
    <g class="px-dial">
      <circle r="253" fill="url(#px-grid)"/>
      ${ring(259,"#afc8ff",5,'stroke-dasharray="1.4 7.6" opacity=".65"')}
      ${ring(200,"#73c8ff",1.8,'stroke-dasharray="5 6" opacity=".32"')}
      ${ring(157,"#62cdff",1,'opacity=".28"')}${ring(84,"#7ed6ff",1,'opacity=".25"')}
      ${repeat(12,'<path d="M-13-275L-9-264H9L13-275" fill="#071633" stroke="#6482b5" stroke-width="1.4"/><path d="M0-254L-5-264H5Z" fill="#acdeff"/><path d="M0-246V-191" stroke="#a5ccff" stroke-dasharray="6 7" opacity=".42"/>')}
      ${repeat(4,'<path d="M-45-279L-39-267H39L45-279Z" stroke="#799bd5" stroke-width="2" fill="#0b183b"/><path d="M-31-273H31" stroke="#74e6ff" stroke-width="3"/>',90)}
    </g>
  </g>`;
}
export function scout(i){
  return `<g style="color:${suits[i]}" class="px-bot" data-scout="${i}">
    <ellipse rx="53" ry="22" fill="url(#px-shadow)"/>
    <ellipse rx="35" ry="13" fill="#0e233f" stroke="currentColor" stroke-width="3" stroke-dasharray="9 3"/>
    <g class="px-hover">
      <path d="M-17-20L-6 3H6L17-20Z" fill="currentColor" opacity=".7" filter="url(#px-bloom)"/>
      <ellipse cy="-12" rx="11" ry="4" fill="currentColor"/>
      <path d="M-22-35Q-18-9 0-13Q18-9 22-35L0-42Z" fill="${fill('shell')}" stroke="#11203e" stroke-width="2"/>
      <path d="M-12-27Q0-17 12-27L8-19Q0-14-8-19Z" fill="#1a284e"/>
      <circle cy="-22" r="3.2" fill="currentColor"/>
      <path d="M-21-35C-36-37-36-11-27-16L-17-25M21-35C36-37 36-11 27-16L17-25" stroke="#152751" stroke-width="2" fill="${fill('shell')}"/>
      ${i?'<path d="M-24-56Q-42-78-19-69L0-53L21-73Q41-80 25-55" stroke="#582d61" stroke-width="2" fill="currentColor"/>':'<path d="M10-51L19-75" stroke="#779bc4" stroke-width="4"/><circle cx="19" cy="-75" r="8" fill="currentColor" opacity=".65" filter="url(#px-bloom)"/><circle cx="19" cy="-75" r="5" fill="currentColor" stroke="#fff" stroke-width="2"/>'}
      <rect x="-38" y="-53" width="76" height="19" rx="8" fill="currentColor" stroke="#132745" stroke-width="3"/>
      <rect x="-33" y="-67" width="66" height="44" rx="21" fill="${fill('shell')}" stroke="#c5d6f9" stroke-width="1.8"/>
      <path d="M-28-52Q-21-69 2-63" stroke="white" fill="none" stroke-width="3" stroke-linecap="round"/>
      <rect x="-28" y="-59" width="56" height="33" rx="16" fill="${fill('face')}" stroke="#4c5d91" stroke-width="2"/>
      <path d="M-21-51Q-12-58 7-55" fill="none" stroke="#879bea" stroke-width="2" opacity=".45" stroke-linecap="round"/>
      <g class="px-awake" fill="currentColor">
        <ellipse cx="-10" cy="-42" rx="4" ry="7.2"/><ellipse cx="10" cy="-42" rx="4" ry="7.2"/>
        <path d="M-3-36Q0-32 3-36" fill="none" stroke="currentColor" stroke-width="1.7"/>
        <circle cx="-11" cy="-45" r="1.8" fill="#fff"/><circle cx="9" cy="-45" r="1.8" fill="#fff"/>
      </g>
      <g class="px-asleep">
        <path d="M-16-42Q-10-34-5-42M5-42Q10-34 16-42" fill="none" stroke="#9ca7ca" stroke-width="3.5" stroke-linecap="round"/>
        <text x="34" y="-54" transform="rotate(8)" fill="white" font-size="25" font-weight="800">Z</text>
      </g>
    </g>
    <g class="px-name"><rect x="-32" y="-15" width="64" height="30" rx="12" fill="#08132b" stroke="currentColor" stroke-width="2"/>
      <text x="0" y="7" text-anchor="middle" fill="currentColor" font-weight="750" font-size="23">${names[i]}</text></g>
  </g>`;
}
function gate(i){
  return `<g class="px-gate" data-gate="${i}" style="color:${colours[i]}">
    <ellipse rx="57" ry="26" cy="9" fill="url(#px-shadow)"/>
    <ellipse rx="43" ry="27" cy="8" fill="#101733" stroke="#435380" stroke-width="3"/>
    <ellipse rx="43" ry="28" cy="3" fill="#0c112a" stroke="currentColor" stroke-width="2.4"/>
    <ellipse rx="35" ry="22" cy="3" fill="currentColor" opacity=".26"/>
    <ellipse rx="35" ry="21" cy="2" fill="none" stroke="currentColor" stroke-width="3" stroke-dasharray="15 4"/>
    <g class="px-token">
      <circle r="41" fill="currentColor" opacity=".4" filter="url(#px-bloom)"/>
      <circle r="34" fill="${fill('face')}" stroke="currentColor" stroke-width="3.2"/>
      <circle r="30" fill="currentColor" opacity=".12"/>
      <g fill="currentColor" transform="scale(.83)">${gems[i]}</g>
      <path d="M-24-19Q-10-36 10-29" stroke="white" stroke-linecap="round" opacity=".95" fill="none" stroke-width="2.5"/>
      <circle r="41" class="px-outline" fill="none" stroke-width="4"/>
    </g>
    <circle cy="-12" r="46" fill="transparent" pointer-events="all"/>
  </g>`;
}
export function platform(b){
  return `<svg class="px-map" viewBox="-320 -276 640 540" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
    ${defs()}${deck()}
    <g class="px-guides"></g>
    <g class="px-walls">${b.walls.map(()=>'<g><path stroke="#460a3c" stroke-width="17" stroke-linecap="round"/><path stroke="#ff4773" stroke-width="16" filter="url(#px-bloom)"/><path fill="url(#px-shield)" stroke="#ffa4bb" stroke-width="1.5"/><path stroke="#ffdae3" stroke-width="4" stroke-linecap="round"/><circle r="6" fill="#ffccd5" stroke="#ff3764" stroke-width="3"/><circle r="6" fill="#ffccd5" stroke="#ff3764" stroke-width="3"/></g>').join("")}</g>
    <g class="px-items">${symbols.map((_,i)=>gate(i)).join("")}</g>
    <g class="px-pilots">${names.map((_,i)=>i===b.who||b.pair?scout(i):"").join("")}</g>
    <g class="px-light" opacity="0"><circle r="24" fill="#ffcb52" filter="url(#px-bloom)"/>
      <path d="M0-29L7-8L24 0L7 8L0 29L-7 8L-24 0L-7-8Z" fill="#fffce5" stroke="#ffbd47" stroke-width="3"/></g>
    <g class="px-annotations"></g></svg>`;
}
