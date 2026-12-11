// The painted dock is decorative. Both code strips remain fixed, including during feedback.
const freighter = `<svg viewBox="0 0 600 110" preserveAspectRatio="none" aria-hidden="true" focusable="false">
  <path class="exhaust" d="M51 40 4 47l24 6L2 63l49 8z"/>
  <path class="keel" d="m45 32 39-10 34-17h53l12 9h233l29 14 62 1 42 9 44 22-9 10-68 18-68 4-25 13H115L96 91H58L39 73z"/>
  <path class="armor" d="m62 35 48-17h50l-9 12h283l30 12h37l15 8-17 22h-48l-25 15H111L95 75H55z"/>
  <path class="stripe" d="M69 34h31l18-12h32m8 8h261l29 12h43M65 76h28l23 15h305l28-13h45"/>
  <path class="window" d="m503 37 34 6 37 14-57 2z"/>
  <path class="rib" d="m117 7-9 11m28-11-9 11m28-11-9 11m214 80-7 7m22-7-7 7m22-7-7 7m22-7-7 7"/>
  <path class="engine-pod" d="M36 29h33v14H36zm0 39h33v14H36z"/>
  <path class="lights" d="M37 31v10m0 29v10m410 0h15m10 0h9"/>
</svg>`;

function ship(code, name, berth) {
  const cells = code.map(char => '<b aria-hidden="true">' + char + '</b>').join("");
  return `<div class="cargo-ship ${berth}">${freighter}<small>${name}</small>
    <div class="cargo-code" role="img" aria-label="${name}: ${code.join(" ")}">${cells}</div></div>`;
}

export function cargoInspection(c, {syms, pick, ri, coin}) {
  const {mode, level, index, total, memory, practice} = c;
  const length = Math.min(9, 3 + level);
  const alphabet = mode === "Letters" ? "ABCEFHJK" : mode === "Numbers" ? "12346789" : syms;
  const manifest = Array.from({length}, () => pick(alphabet));
  const arrival = [...manifest];
  const match = coin();
  const position = ri(0, length - 1);
  if (!match) arrival[position] = pick([...alphabet].filter(char => char !== manifest[position]));
  const rush = !practice && index >= total - 3;
  const pips = Array.from({length:total}, (_, i) => '<i class="' + (i < index ? "done" : i === index ? "now" : "") + '"></i>').join("");
  return {
    prompt: "Do the two cargo codes match?",
    choices: ["Same", "Different"],
    answer: match ? 0 : 1,
    size: length + " characters",
    feedbackMs: 400,
    stim: `<div class="cargo${rush ? " rush" : ""}" style="--n:${length}">
      <div class="cargo-hud"><span class="cargo-dock-name">${rush ? "Final Rush" : "Dock 07"}</span>
      <span>Chain <em data-chain>${memory.cargoChain || 0}</em></span>
      <span>Cleared <em data-cleared>${memory.cargoCleared || 0}</em></span></div>
      <div class="cargo-berths">${ship(manifest,"Manifest","manifest")}${ship(arrival,"Arrival","arrival")}</div>
      <div class="cargo-foot"><div class="cargo-pips" aria-hidden="true">${pips}</div><span class="cargo-stamp" hidden></span></div></div>`,
    setup(view) {
      const labels = view.area.querySelectorAll("[data-choice] .answer-content");
      labels[0].textContent = "Pass · Match";
      labels[1].textContent = "Hold · Mismatch";
      view.ready();
    },
    reveal(stim, record) {
      const scene = stim.querySelector(".cargo");
      memory.cargoChain = record.correct ? (memory.cargoChain || 0) + 1 : 0;
      memory.cargoCleared = (memory.cargoCleared || 0) + Number(record.correct);
      scene.querySelector("[data-chain]").textContent = memory.cargoChain;
      scene.querySelector("[data-cleared]").textContent = memory.cargoCleared;
      if (!match) {
        for (const code of scene.querySelectorAll(".cargo-code")) code.children[position].classList.add("fault");
      }
      const stamp = scene.querySelector(".cargo-stamp");
      stamp.textContent = record.choice === "Same" ? "Passed" : "Held";
      stamp.hidden = false;
      scene.classList.add(record.correct ? "right" : "wrong");
      return (record.correct ? "Correct" : "Incorrect") + (match ? " · Codes match" :
        ` · Position ${position + 1}: ${manifest[position]} → ${arrival[position]}`);
    }
  };
}
