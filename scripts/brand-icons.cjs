// Optional design tool. Production uses the checked-in PNGs and needs no dependencies.
const fs = require("node:fs/promises");
const path = require("node:path");
const sharp = require("sharp");
const directory = path.resolve(__dirname, "../assets/arcade");

async function build() {
  const svg = await fs.readFile(path.join(directory, "mark.svg"), "utf8");
  const mark = svg.slice(svg.indexOf("<defs>"), svg.lastIndexOf("</svg>"));
  for (const [size, name, radius, scale] of [
    [16, "16", 20, .98], [32, "32", 20, .92], [180, "180", 0, .78],
    [192, "192", 22, .78], [512, "512", 22, .78], [512, "maskable", 0, .75]
  ]) {
    // Solid edges for iOS and Android masks. Keep the star well inside the safe circle.
    const image = `<svg xmlns="http://www.w3.org/2000/svg" width="${size*4}" height="${size*4}" viewBox="0 0 100 100">
      <linearGradient id="ink" x2="0" y2="1">
        <stop stop-color="#1c2330"/><stop offset="1" stop-color="#090b11"/>
      </linearGradient>
      <rect width="100" height="100" rx="${radius}" fill="url(#ink)"/>
      <g transform="translate(50 50) scale(${scale}) translate(-48 -50)">${mark}</g>
    </svg>`;
    await sharp(Buffer.from(image)).resize(size,size)
      .png({palette:true,colours:size<64?64:128, dither:0, effort:9})
      .toFile(path.join(directory, `icon-cereora-${name}.png`));
  }
}
build().catch(error => {console.error(error);process.exitCode=1;});
