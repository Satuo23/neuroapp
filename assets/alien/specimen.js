// A specimen is five independent binary properties, from shape through charge.
const fields = [
  ["Shape", "Orb", "Cube"],
  ["Colour", "Amber", "Blue"],
  ["Size", "Small", "Large"],
  ["Motion", "Still", "Drifting"],
  ["Charge", "Negative", "Positive"]
];
const bit = (n,i) => (n >> i) & 1;

export function describe(n) {
  const [shape,colour,size,motion,charge] = fields.map((f,i)=>f[1+bit(n,i)].toLowerCase());
  return `${size} ${colour} ${shape}, ${motion}, ${charge} charge`;
}

const palettes = [
  ["#fffcd7", "#ffdc69", "#ff911c", "#bd3c0e", "#480f20"],
  ["#edffff", "#74eaff", "#208dff", "#2333bf", "#0a124b"]
];
const gradient = (type,id,dir,colors) =>
  `<${type}Gradient id="${id}" ${dir}>${colors.map(([offset,color,alpha=1])=>
    `<stop offset="${offset}%" stop-color="${color}" stop-opacity="${alpha}"/>`).join("")}</${type}Gradient>`;

function sphere(id,[white,ice,mid,deep]) {
  return `<circle r="49" fill="url(#${id}-glass)" stroke="${ice}" stroke-width="1.2"/>
    <circle r="48" fill="url(#${id}-rim)"/>
    <path d="M-45 -6 A46 46 0 0 1 39 -23 Q-18 -39 -45 -6" fill="${white}" opacity=".46"/>
    <g fill="none">
      <ellipse rx="46" ry="17" transform="rotate(-35)" stroke="${white}" opacity=".29"/>
      <ellipse rx="35" ry="48" transform="rotate(-35)" stroke="${deep}" opacity=".4"/>
      <path d="M-47 -5 A47 47 0 0 1 18 -43" stroke="${white}" stroke-width="1.6"/>
      <path d="M-33 23 Q12 42 45 2" stroke="${mid}" stroke-width="2" opacity=".65"/>
      <path d="M-28 34 A44 44 0 0 0 44 1" stroke="${ice}" stroke-width="2" opacity=".86"/>
      <path d="M-12 44 A45 45 0 0 0 39 22" stroke="${white}" stroke-width="1.5"/>
      <path d="M-37 -23 Q-31 -32 -21 -35" stroke="${white}" opacity=".95" stroke-width="4" stroke-linecap="round"/>
    </g>
    <circle cx="-33" cy="-16" r="2" fill="${white}"/>`;
}
function crystal(id,[white,ice,mid,deep,shade]) {
  return `<g stroke-linejoin="round" stroke-width="1.1">
      <path d="M0 -53 47 -29 45 26 0 54 -45 26 -47 -29Z" stroke="${ice}" fill="${deep}"/>
      <path d="M0 -53 47 -29 0 -5 -47 -29Z" stroke="${white}" fill="url(#${id}-top)"/>
      <path d="M-47 -29 0 -5 0 54 -45 26Z" stroke="${ice}" fill="url(#${id}-left)"/>
      <path d="M47 -29 0 -5 0 54 45 26Z" stroke="${ice}" fill="url(#${id}-right)"/>
      <path d="M0 -49 -37 -29 0 -10 38 -29Z" fill="none" stroke="${white}" opacity=".72"/>
      <path d="M-42 -22 -5 -3 -4 46 -40 24Z M42 -22 5 -3 4 46 40 24Z" fill="none" stroke="${ice}" opacity=".55"/>
      <path d="M-44 22 -40 -15 0 9 44 -24 42 8 0 46Z" fill="${shade}" opacity=".21"/>
      <path d="M-43 -28 -41 20 -32 -20 M4 50 43 7 44 24" fill="${ice}" opacity=".29"/>
      <path d="M-45 26 -45 -27 -1 -5 46 -29 M0 -5 0 53" stroke="${white}" fill="none" opacity=".89"/>
      <path d="M-44 -28 -24 -18 M-44 -29 -28 -37 M-44 -26 -44 -17" stroke="${white}" fill="none" stroke-width="2.7"/>
      <path d="M12 42 39 24" stroke="${mid}" stroke-width="2.5"/>
    </g>`;
}

let sequence=0;
export function specimen(n,uid=++sequence) {
  const id="xs-"+String(uid).replace(/[^a-zA-Z0-9_-]/g,"");
  const [cube,blue,large,drifting,positive]=fields.map((_,i)=>bit(n,i));
  const palette=palettes[blue], [white,ice,mid,deep,shade]=palette;
  const shine='x1="0" y1="0" x2="1" y2="1"';
  const shell = cube ? [
    gradient("linear",id+"-top",shine,[[0,white],[31,ice],[74,mid],[100,ice]]),
    gradient("linear",id+"-left",'x1=".1" y1="0" x2=".4" y2="1"',[[0,ice],[33,mid],[88,deep],[100,ice]]),
    gradient("linear",id+"-right",shine,[[0,mid],[58,shade],[85,deep],[100,mid]])
  ].join("") : [
    gradient("radial",id+"-glass",'cx=".29" cy=".22" r=".8"',[[0,white],[19,ice],[44,mid],[79,deep],[94,shade],[100,mid]]),
    gradient("radial",id+"-rim",'cx=".47" cy=".47" r=".55"',[[55,mid,0],[73,ice,.04],[92,ice,.48],[100,white,.97]])
  ].join("");
  return `<svg class="xs-object" role="img" aria-label="${describe(n)}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160">
    <defs>
      ${shell}
      ${gradient("radial",id+"-halo","",[[0,ice,.7],[61,mid,.28],[100,mid,0]])}
      ${gradient("linear",id+"-streak",'x1="0" y1="0" x2="1" y2="0"',[[0,ice,0],[100,ice,1]])}
    </defs>
    <g transform="translate(80 80)">
      <g class="${drifting?"xs-drift":"xs-static"}">
        <g transform="scale(${large?1.09:.77})">
          <circle r="70" fill="url(#${id}-halo)"/>
          ${drifting?`<path d="M-72 -20H-29 M-83 -7H-31 M-67 7H-29 M-77 20H-28" stroke="url(#${id}-streak)" stroke-width="3" stroke-linecap="round"/>`:""}
          ${cube?crystal(id,palette):sphere(id,palette)}
          <circle r="19" fill="${shade}" fill-opacity=".82" stroke="${ice}" stroke-width="1.4"/>
          <circle r="15.5" fill="#050f22" fill-opacity=".8" stroke="${white}" stroke-opacity=".38"/>
          <path d="M-8 0H8${positive?"M0 -8V8":""}" fill="none" stroke="white" stroke-width="4" stroke-linecap="round"/>
          <path d="M-41 -37 -40 -30 -33 -29 -40 -28 -41 -21 -42 -28 -49 -29 -42 -30Z" fill="white"/>
        </g>
      </g>
    </g>
  </svg>`;
}

const swap='<svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5h11l-3-3M14 11H3l3 3"/></svg>';
export function designer(n) {
  const colour=bit(n,1)?"#62d9ff":"#ffbb51";
  return `<div class="xs-designer" role="group" aria-label="Design your specimen">
    <div class="xs-projector" style="--xs-light:${colour}">
      <svg aria-hidden="true" class="xs-stand" viewBox="0 0 160 50" fill="none" stroke="currentColor">
        <ellipse cx="80" cy="23" rx="68" ry="18" opacity=".23"/>
        <ellipse cx="80" cy="23" rx="61" ry="15" stroke-width="3" stroke-dasharray="1 6" opacity=".6"/>
        <ellipse cx="80" cy="23" rx="55" ry="13" opacity=".6"/>
        <ellipse cx="80" cy="23" rx="38" ry="8" opacity=".36" fill="currentColor" fill-opacity=".22"/>
        <path d="M24 32Q80 54 136 32" stroke-width="1.5"/>
      </svg>
      ${specimen(n,"design-"+(++sequence))}
    </div>
    <div class="xs-choices">${fields.map(([name,a,b],i)=>{
      const current=bit(n,i)?b:a, next=current===a?b:a;
      return `<button type="button" class="xs-trait" data-bit="${i}" aria-label="${name} ${current}. Switch to ${next}" title="Switch to ${next}">
        <span>${name}</span><strong>${i===1?`<i style="background:${colour}"></i>`:""}${current}</strong>${swap}
      </button>`;
    }).join("")}</div>
  </div>`;
}
