import { esc,settings } from "./data.js";

export const firewallCue = {open: "◇", locked: "⊠", high: 650, low: 240};

export function firewallGuide(mode) {
  const auditory = mode === "Auditory";
  const cues = [
    [auditory ? "↑" : firewallCue.open, auditory ? "High tone" : "Open packet",
      "Tap Route packet or press Space before it reaches the gate."],
    [auditory ? "↓" : firewallCue.locked, auditory ? "Low tone" : "Locked packet",
      "Wait. The firewall blocks it automatically at the gate."],
  ];
  return '<p>A packet is the tile moving across one of the three lanes. ' +
    (auditory ? "Both packet types use the same tile in Auditory mode. Listen to the pitch." :
      "The symbol on the tile tells you what to do.") +
    '</p><div class="firewall-guide">' + cues.map(([symbol,label,action]) =>
      '<div><span class="firewall-example" aria-hidden="true">'+symbol+'</span><div><strong>'+label+'</strong><p>'+action+'</p></div></div>'
    ).join("") + '</div>';
}

const familyNames = ["optic", "kinetic", "semantic", "prism", "still"];
export function artFamily(game) {
  return game.id >= 11 && game.id <= 15 ? "sonic" : familyNames[game.lab];
}

const shapes = {
  "○": "circle",
  "□": "square",
  "△": "triangle",
  "◇": "diamond",
};
export function pieces(symbols) {
  const description = Array.from(symbols, (symbol) => shapes[symbol]).join(
    ", ",
  );
  return (
    '<span class="piece-group" role="img" aria-label="' +
    esc(description) +
    '">' +
    Array.from(
      symbols,
      (symbol) =>
        '<i aria-hidden="true" class="game-piece piece-' +
        shapes[symbol] +
        '"></i>',
    ).join("") +
    "</span>"
  );
}

const glyphNames = {"◇":"Diamond","○":"Circle","△":"Triangle","□":"Square","+":"Plus","×":"Cross","≋":"Waves","⊙":"Bullseye"};
const sealPaths = {
  "◇":"M24 4 43 24 24 44 5 24Z M24 11 36 24 24 37 12 24Z",
  "○":"M24 5a19 19 0 1 1 0 38 19 19 0 1 1 0-38Z",
  "△":"M24 5 45 41H3Z M24 16 35 35H13Z",
  "□":"M6 6h36v36H6Z M13 13h22v22H13Z",
  "+":"M20 5h8v15h15v8H28v15h-8V28H5v-8h15Z",
  "×":"m9 5 15 15L39 5l4 4-15 15 15 15-4 4-15-15L9 43l-4-4 15-15L5 9Z",
  "≋":"M4 15q7-10 20-2t20-2M4 25q7-10 20-2t20-2M4 35q7-10 20-2t20-2",
  "⊙":"M24 5a19 19 0 1 1 0 38 19 19 0 1 1 0-38Z M24 17a7 7 0 1 1 0 14 7 7 0 1 1 0-14Z"
};
export function seal(symbol){
  return '<svg class="cipher-seal" role="img" aria-label="'+glyphNames[symbol]+'" viewBox="0 0 48 48"><path d="'+sealPaths[symbol]+'"/></svg>';
}
export function answerArt(game, choice) {
  if (game.id === 41) return pieces(choice);
  if (game.id === 1) {
    const swatch = {
      Red: "#ff767d",
      Blue: "#60a5fa",
      Green: "#4ade80",
      Yellow: "#fbbf24",
    }[choice];
    if (swatch)
      return (
        '<i aria-hidden="true" class="answer-swatch" style="--ink:' +
        swatch +
        '"></i><span class="swatch-label">' +
        esc(choice) +
        '</span>'
      );
  }
  if (game.id === 2) {
    if (choice === "← Left" || choice.includes("Left") || choice === "←")
      return '<span class="flanker-btn-art left"><i class="flank-arrow">←</i> Left Arrow</span>';
    if (choice === "Right →" || choice.includes("Right") || choice === "→")
      return '<span class="flanker-btn-art right">Right Arrow <i class="flank-arrow">→</i></span>';
  }
  if (game.id === 3 || game.id === 4 || game.id === 9) {
    if (choice === "Respond")
      return '<span class="tactical-trigger-label"><i class="trigger-spark">⚡</i> RESPOND TO SIGNAL</span>';
  }
  if (game.id === 5) {
    const qIcons = {
      "Upper left": "↖ Upper Left",
      "Upper right": "↗ Upper Right",
      "Lower left": "↙ Lower Left",
      "Lower right": "↘ Lower Right",
    };
    if (qIcons[choice]) return '<span class="spatial-quad-art">' + qIcons[choice] + '</span>';
  }
  if (game.id === 6) {
    if (choice === "Present") return '<span class="search-binary-art hit"><i class="sym">✓</i> Target Detected</span>';
    if (choice === "Absent") return '<span class="search-binary-art miss"><i class="sym">✗</i> Target Absent</span>';
  }
  if (game.id === 8) {
    if (choice === "Odd") return '<span class="parity-art odd">ODD NUMBER</span>';
    if (choice === "Even") return '<span class="parity-art even">EVEN NUMBER</span>';
  }
  if (game.id === 10) {
    if (choice === "H") return '<span class="navon-key-glyph">H</span>';
    if (choice === "S") return '<span class="navon-key-glyph">S</span>';
  }
  if (game.id === 12) {
    if (choice === "Same") return '<span class="pitch-art same"><i class="pitch-icon">≋</i> Matched Pitch</span>';
    if (choice === "Different") return '<span class="pitch-art diff"><i class="pitch-icon">≠</i> Different Pitch</span>';
  }
  if (game.id === 13) {
    const posMap = {
      "Left": "◀ Left Channel",
      "Centre": "● Centre Channel",
      "Right": "Right Channel ▶",
      "Left signal": "◀ Left Signal",
      "Other location": "◇ Other Channel"
    };
    if (posMap[choice]) return '<span class="azimuth-art">' + posMap[choice] + '</span>';
  }
  if (game.id === 14) {
    if (choice === "Same") return '<span class="rhythm-art same"><i class="rhythm-icon">♩=♩</i> Identical Rhythm</span>';
    if (choice === "Different") return '<span class="rhythm-art diff"><i class="rhythm-icon">♩≠♪</i> Different Rhythm</span>';
  }
  if (game.id === 15) {
    if (choice === "Repeated event") return '<span class="stream-art hit"><i class="stream-icon">🔁</i> Repeated Event</span>';
    if (choice === "No repeat") return '<span class="stream-art miss"><i class="stream-icon">➔</i> No Repeat</span>';
  }
  if (game.id === 17) return seal(choice);
  if (game.id === 18) {
    return '<span class="cipher-key-art">Key ' + esc(choice) + '</span>';
  }
  if (game.id === 19) {
    if (choice === "Same") return '<span class="compare-art same"><i class="sym">✓</i> Identical Strings</span>';
    if (choice === "Different") return '<span class="compare-art diff"><i class="sym">≠</i> Mismatched Strings</span>';
  }
  if (game.id === 20) {
    if (choice === "Present") return '<span class="scanner-art hit"><i class="sym">✓</i> Pattern Detected</span>';
    if (choice === "Absent") return '<span class="scanner-art miss"><i class="sym">✗</i> Pattern Absent</span>';
  }
  return esc(choice);
}

export function massBoard(moon, core, count, unit, extra, complex) {
  const label = (shape, value) =>
    '<span class="mass-key">' + pieces(shape) + "<b>=</b>" + value + "</span>";
  const known =
    label(moon, unit + " units") +
    (complex ? label(core, pieces(moon.repeat(count))) : "");
  const load = complex
    ? pieces(core) + "<span>+ " + extra + " units</span>"
    : pieces(moon.repeat(count));
  return (
    '<div class="mass-board"><div class="mass-legend">' +
    known +
    "</div>" +
    '<div class="orbit-instrument"><i class="orbit-stand" aria-hidden="true"></i><div class="orbit-arm"><i class="orbit-beam" aria-hidden="true"></i>' +
    '<div class="orbit-pan left"><div class="orbit-load">' + load +
    '</div></div><div class="orbit-pan right"><div class="orbit-load"><span class="orbit-weight">?</span></div></div>' +
    '</div></div></div>'
  );
}
export function balanceResult(stim, record, target) {
  const instrument = stim.querySelector(".orbit-instrument");
  const weight = Number(record.choice);
  const difference = weight - target;
  // Equal lever arms. The normalized torque sets the resting angle.
  const tilt = 13*Math.tanh(6*difference/(weight+target));
  instrument.style.setProperty("--rest-angle", tilt + "deg");
  instrument.dataset.result = difference === 0 ? "level" : "tilted";
  instrument.querySelector(".orbit-weight").textContent = weight;
  if(!settings.motion&&!matchMedia("(prefers-reduced-motion: reduce)").matches&&instrument.animate){
    const frames=Array.from({length:55},(_,i)=>{
      const t=i/54,decay=Math.exp(-5.8*t);
      const angle=tilt*(1-decay*Math.cos(15*t))+4*decay*Math.sin(15*t);
      return {"--orbit-angle":(i===54?tilt:angle)+"deg"};
    });
    instrument.animate(frames,{duration:900});
  }
  if (difference === 0) return "Balanced · " + target + " units on each side";
  return "Your weight is " + Math.abs(difference) + (Math.abs(difference) === 1 ? " unit" : " units") +
    (difference > 0 ? " too heavy" : " too light") + " · Balance needs " + target;
}
