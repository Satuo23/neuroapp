const widths = [3, 5, 5, 7, 7, 9, 9];
const exposures = [1450, 1150, 900, 700, 550, 430, 330];
const choices = ["← Left", "Right →"];
const directions = ["L","R","U","D"];
export const directionNames = {L:"Left",R:"Right",U:"Up",D:"Down"};
const glyphs = {L:"←",R:"→",U:"↑",D:"↓"};
const compassChoices = [...choices,"↑ Up","↓ Down"];

export function flankerArrows(row, layout="line") {
  const middle = Math.floor(row.length / 2);
  const chart=[...row].map((d,i)=>{
    const distance=Math.abs(i-middle);
    const step=!distance||layout==="line"?0:layout==="wedge"?distance:layout==="split"?distance%2?1:-1:Math.sign(i-middle)*((distance-1)%3+1);
    return step;
  });
  return `<div class="echo-arrows" style="--count:${row.length}" role="img" aria-label="${[...row].map(d => directionNames[d]).join(", ")}">${[...row].map((d,i) =>
    `<span style="--offset:${chart[i]}" aria-hidden="true" class="echo-cell${i === middle ? " echo-centre" : ""}"><i class="echo-arrow" data-dir="${d}">${glyphs[d]}</i></span>`).join("")}</div>`;
}

export function flankerTrial(c, {coin, shuffle}) {
  const {level, mode, index, memory, total, practice} = c;
  const compass = mode === "Compass";
  let target;
  if (compass) {
    if (!memory.bearings) {
      const order = shuffle(directions);
      memory.bearings = shuffle(Array.from({length:total}, (_,i) => order[i%4]));
    }
    target = practice ? ["U","D"][index%2] : memory.bearings[index];
  } else {
    target = coin() ? "R" : "L";
  }
  let aligned;
  if (practice) {
    aligned = index === 0;
  } else if (compass || mode === "Interference") {
    // Seven of the ten scored rows oppose the centre. Never signal which ones in advance.
    memory.flankerSchedule ??= shuffle(Array.from({length:total}, (_,i) => i >= Math.round(total * .7)));
    aligned = memory.flankerSchedule[index];
  } else {
    aligned = coin();
  }
  const width = widths[level-1], middle = (width-1)/2;
  const opposite = {L:"R",R:"L",U:"D",D:"U"};
  const decoy = compass ? shuffle(directions.filter(d => d !== target))[0] : opposite[target];
  const row = Array.from({length:width}, (_,i) => {
    if (i === middle || aligned) return target;
    if (level >= 4 && Math.abs(i-middle) > 1) return compass ? shuffle(directions)[0] : coin() ? "R" : "L";
    return decoy;
  }).join("");
  const layout=practice||level<2?"line":level<4?"wedge":level<6?"split":"echelon";
  const fleet=flankerArrows(row,layout);
  const results = memory.flankerTrace ??= [];
  const chain = results.length - results.lastIndexOf(false) - 1;
  return {
    prompt:"Follow the centre arrow", exposure:exposures[level-1],
    compass, choices:compass ? compassChoices : choices, answer:directions.indexOf(target), condition:aligned ? "Congruent" : "Incongruent", flankerRow:row,formation:layout,
    feedbackMs:400,
    stim:`<div class="echo-console" data-formation="${layout}">
      <div class="fp-ruler" aria-hidden="true"><b></b></div>
      <div class="fp-visor">${fleet}<span class="fp-fix" aria-hidden="true">+</span></div>
      <div class="fp-instruments"><small>${layout}</small><i aria-hidden="true"></i><small>${exposures[level-1]} ms</small></div>
    </div>`,
    setup(view) {
      const panel = view.area.querySelector(".echo-console");
      view.ready();
      view.later(exposures[level-1], () => {
        panel.classList.add("echo-masked");
        panel.querySelector(".echo-arrows").setAttribute("aria-hidden", "true");
      });
    },
    reveal(stim, record) {
      const panel = stim.querySelector(".echo-console");
      results.push(record.correct === true);
      panel.classList.remove("echo-masked");
      panel.querySelector(".echo-arrows").removeAttribute("aria-hidden");
      if(!practice)panel.dataset.bearing=target;
      panel.dataset.outcome = record.correct ? "hit" : "miss";
      const nextChain = record.correct ? chain + 1 : 0;
      const direction = directionNames[target].toLowerCase();
      if (nextChain > 0 && nextChain % 3 === 0) return `Signal lock ×${nextChain} · ${record.rt} ms`;
      return record.correct ? `Signal read · ${direction} · ${record.rt} ms` : `Missed signal · Centre pointed ${direction}`;
    },
  };
}
