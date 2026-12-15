import {symbols} from "./rules.js";
const glints='<path fill="#fff" d="M31 9l1.2 4L36 14l-3.8 1-1.2 4-1-4-4-1 4-1z"/>';
const art=[
  `<path d="M27 5C-5 10 3 58 37 56Q53 53 58 36Q45 46 32 36T27 5Z"/>
    <path fill="#fff9" d="M17 14Q3 38 28 52Q12 48 10 35T17 14Z"/>
    <path d="M45 8L48 17L57 20L48 23L45 32L42 23L33 20L42 17Z"/>`,
  `${Array.from({length:8},(_,n)=>`<path transform="rotate(${n*45} 32 32)" d="M32 2L36 13L32 15L28 13Z"/>`).join("")}
    <circle cx="32" cy="32" r="14"/><path d="M21 33Q23 21 35 21Q24 26 21 33" fill="white"/>`,
  `<path d="M32 3L52 29L32 61L12 29Z"/><path d="M32 4L25 29L32 59L13 29Z" fill="#fff7"/>
   <path d="M32 4L39 29L32 59L51 29Z" fill="#47159980"/><path d="M13 29H51M32 4L25 29L32 59L39 29Z" fill="none" stroke="#fff9" stroke-width="1.7"/>${glints}`,
  `<path d="M35 4H53L37 25H54L20 61L27 37H10Z"/>
   <path d="M35 5L15 34L32 34L23 54L49 27L33 27L47 5Z" fill="#fff5"/>
   <path d="M37 5L16 32L40 8Z" fill="#fff"/>`
];
export const defs=`<svg width="0" height="0" aria-hidden="true" style="position:absolute"><defs>
  ${["#12d5ea","#ff9b12","#b365ff","#ff4675"].map((color,i)=>`<linearGradient id="rd-g${i}" x1="0" x2=".36" y1="0" y2="1"><stop stop-color="#fff"/><stop offset=".46" stop-color="${color}"/><stop offset="1" stop-color="#ffffff"/></linearGradient><symbol id="rd-i${i}" viewBox="0 0 64 64"><g stroke="#fff9" stroke-linejoin="round" stroke-width="1" fill="url(#rd-g${i})">${art[i]}</g></symbol>`).join("")}
  </defs></svg>`;
export function rune(i){
  return `<svg class="rd-rune rd-c${i}" viewBox="0 0 64 64" role="img" aria-label="${symbols[i]}"><use href="#rd-i${i}"/></svg>`;
}
export const star=`<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M16 1 20 11 31 12 22 19 25 30 16 24 7 30 10 19 1 12 12 11Z" stroke="currentColor" stroke-width="1.5" fill="currentColor"/><path d="M16 1V16L1 12L12 11Z" fill="#fff5"/></svg>`;
