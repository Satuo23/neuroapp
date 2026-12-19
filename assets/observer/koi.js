// The fish swim in the direction of the positive x-axis. Their markings and
// silhouette stay identical throughout a run, independent of the target.
let serial = 0;
export function koi() {
  const id = 'so-koi-' + (++serial) + '-';
  const paint = key => 'url(#' + id + key + ')';
  const fin = `<path d="M124 35C116 4 98 13 76 6Q80 34 106 44L125 46Z" fill="${paint('silk')}" stroke="#b6fff5" stroke-width="1.6"/>
    <path d="M79 9Q85 22 113 36M92 13Q95 23 118 33M104 15L120 31M86 26Q97 34 113 38" fill="none" stroke="#edfffd" stroke-width="1.6" opacity=".86"/>
    <path d="M96 25Q112 26 121 36L114 40Z" fill="#ffbf61"/>`;
  const eye = `<path d="M146 34Q159 35 163 45L152 45Z" fill="#df7d2e"/>
    <circle cx="154" cy="39" r="7.6" fill="#ffe7a8"/>
    <circle cx="154" cy="39" r="6" fill="#1b273a"/>
    <circle cx="156" cy="37" r="2" fill="#fff"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" class="so-koi" viewBox="0 0 192 124" width="100%" height="100%" style="display:block;overflow:visible">
    <defs>
      <linearGradient id="${id}silk" x1="0" y1="0" x2="0.74" y2="1">
        <stop stop-color="#6aecff" stop-opacity=".48"/><stop offset=".54" stop-color="#cafff5" stop-opacity=".91"/><stop offset=".83" stop-color="#fff6cf"/><stop offset="1" stop-color="#ffc773"/>
      </linearGradient>
      <linearGradient id="${id}pearl" x1="0" y1="0" x2=".14" y2="1">
        <stop stop-color="#67a9bf"/><stop offset=".24" stop-color="#fffcda"/><stop offset=".48" stop-color="#ffffff"/><stop offset=".71" stop-color="#ffeac4"/><stop offset="1" stop-color="#5aaec6"/>
      </linearGradient>
      <linearGradient id="${id}fire" x1="0" y1="0" x2=".12" y2="1">
        <stop stop-color="#ef651c"/><stop offset=".28" stop-color="#ffb832"/><stop offset=".6" stop-color="#ff8220"/><stop offset="1" stop-color="#de4310"/>
      </linearGradient>
    </defs>
    <g class="so-tail">
      <path d="M56 64C42 68 27 30 5 32C16 46 7 71 34 76C13 82 23 99 7 112C41 110 38 92 57 81Z" fill="${paint('silk')}" stroke="#b8fff4" stroke-width="2"/>
      <path d="M48 73C22 68 27 48 13 40M45 73C28 75 18 59 16 50M44 79Q29 86 27 99M49 79Q30 87 18 105" fill="none" stroke="#fff" stroke-width="1.7" opacity=".87"/>
      <path d="M31 59Q45 69 53 68L54 80L30 93L41 77L33 73L38 71Z" fill="#ffb23a"/>
    </g>
    <path d="M83 44Q67 40 57 32Q56 54 70 60M85 78Q75 95 59 96L72 76" fill="${paint('silk')}" stroke="#a1f7f2" stroke-width="1.5"/>
    <g class="so-fin-a">${fin}</g>
    <g class="so-fin-b"><g transform="translate(5 121) scale(1 -1)">${fin}</g></g>
    <path d="M45 70C60 60 78 31 110 29C145 26 177 41 180 57Q182 63 176 70C164 89 125 101 92 88Q65 77 46 80Z" fill="${paint('pearl')}" stroke="#e3fffb" stroke-width="2"/>
    <path d="M45 71Q57 63 64 54Q61 71 70 81L46 79Z" fill="${paint('fire')}"/>
    <path d="M83 40Q99 28 119 30Q107 35 111 45Q111 54 104 59Q98 64 89 59Q78 59 77 53Q75 46 83 40Z" fill="${paint('fire')}"/>
    <path d="M91 87C78 73 99 64 111 70C120 73 121 65 129 71C138 80 126 87 133 91Q113 95 91 87Z" fill="${paint('fire')}"/>
    <path d="M125 35Q147 33 155 50C161 66 147 76 136 68Q127 65 127 54Q113 45 125 35Z" fill="${paint('fire')}"/>
    <path d="M65 67Q76 58 83 65T82 79Q68 76 65 67Z" fill="#f4b438"/>
    <path d="M142 81Q139 73 146 72T159 80L148 86Z" fill="#ff9d28"/>
    <path d="M56 73C76 53 90 58 115 53C109 63 88 64 80 60Q66 67 56 73Z" fill="#fffbe0" stroke="#ffc06c" stroke-width="1.4"/>
    <path d="M148 49Q144 42 129 41M83 49Q90 39 102 38" fill="none" stroke="#ffe7a1" stroke-width="4" stroke-linecap="round"/>
    <path d="M169 48Q160 55 165 69" fill="none" stroke="#edaa68" stroke-width="1.5"/>
    <path d="M175 55Q189 48 187 40M175 65Q189 70 186 80" stroke="#fff0bb" fill="none" stroke-linecap="round" stroke-width="1.8"/>
    ${eye}<g transform="translate(0 121) scale(1 -1)">${eye}</g>
  </svg>`;
}

export const koiMotion = `
.so-koi .so-tail{transform-origin:27% 60%;animation:so-sweep 1.28s ease-in-out infinite alternate}
.so-koi .so-fin-a,.so-koi .so-fin-b{transform-origin:62% 32%;animation:so-row 1.1s ease-in-out infinite alternate}
.so-koi .so-fin-b{transform-origin:62% 68%;animation-direction:alternate-reverse}
@keyframes so-sweep{from{transform:rotate(-15deg)}to{transform:rotate(14deg)}}
@keyframes so-row{from{transform:rotate(-9deg)}to{transform:rotate(10deg)}}
@media(prefers-reduced-motion:reduce){.so-koi .so-tail,.so-koi .so-fin-a,.so-koi .so-fin-b{animation:none}}
`;
