import {asteroidField, monitor, soundLog, garden} from "./odyssey.js";
import {bossBoard} from "./fleet.js";
import {biomes,sectorIndex,waveStats} from "./campaign.js";
import { flankerTrial } from "./flanker.js";
import "../lexical-reactor.js";
import "../night-edition.js";
import { cargoInspection } from "../cargo-inspector.js";
import { nightWatch } from "../night-watch.js";
import { firewallCue, seal, pieces, massBoard, launchBay, signalFlight, flightResult, balanceResult } from "./game-art.js";
import { settings, read, write, esc, dayKey, history } from "./data.js";
import {
  vocab,
  translations,
  grammarSentences,
  claritySentences,
  passages,
  groups,
  glossary,
  reviewPool,
  compression,
  semanticBank,
} from "./content.js";
import { score, tone, speak, recordedVoice, ambience, scapes, stopAudio } from "./sound.js";
import { icon } from "./icons.js";
const pick = (a) => a[Math.floor(Math.random() * a.length)],
  ri = (a, b) => a + Math.floor(Math.random() * (b - a + 1)),
  coin = () => Math.random() < 0.5;
export const shuffle = (arr) => {
  const a = [...arr];
  for (let j = a.length - 1; j > 0; j--) {
    const k = ri(0, j);
    [a[j], a[k]] = [a[k], a[j]];
  }
  return a;
};
const colours = ["Red", "Blue", "Green", "Yellow"],
  inks = ["#ff8389", "#70afff", "#67e5a9", "#efcd6c"],
  syms = ["◇", "○", "△", "□", "+", "×", "≋", "⊙"];
const big = (x, extra = "") =>
  '<div class="bigstim" ' + extra + ">" + x + "</div>";
const textStim = (s) => '<div class="textstim">' + s + "</div>";
const wave =
  '<div class="soundglyph" aria-hidden="true">' +
  Array.from(
    { length: 23 },
    (_, i) =>
      '<i style="height:' +
      (10 + Math.abs(Math.sin(i * 1.47) * Math.cos(i * 0.24)) * 55) +
      'px"></i>',
  ).join("") +
  "</div>";
const multiple = (prompt, stim, correct, rest, extra = {}) => {
  const choices = shuffle([...new Set([correct, ...rest])]);
  return { prompt, stim, choices, answer: choices.indexOf(correct), ...extra };
};
const binary = (prompt, stim, yes, a = "Yes", b = "No", rest = {}) => ({
  prompt,
  stim,
  choices: [a, b],
  answer: yes ? 0 : 1,
  ...rest,
});
const seq = (v, steps, gap, render, question) => {
  steps.forEach((s, i) => v.later(i * gap, () => v.stim(render(s))));
  v.later(steps.length * gap, () => {
    v.prompt(question);
    v.stim(render("?"));
    v.ready();
  });
};
function scanDisplay(sequence,index=0,count=0) {
  const symbols = sequence.split(" ");
  const strip=Array.from({length:count},(_,i)=>`<i class="${i===index?"now":i<index?"seen":""}"></i>`).join("");
  return '<div class="od-scan"><div class="scan-glass">' + [0,1,2].map(i => {
    const value = symbols.length === 1 ? (i === 1 ? sequence : "") : symbols[i];
    return '<span>' + value + '</span>';
  }).join("") + '</div><div class="od-frames">'+strip+'</div></div>';
}
// Each segment is one solved calculation. The dial never moves during a question.
function reactorDial(equation, charge, total, heat) {
  const segments = Array.from({length:total}, (_,i) =>
    `<path class="${i < charge ? "lit" : ""}" transform="rotate(${360*i/total} 100 100)" d="M83 11 Q100 7 117 11"/>`).join("");
  return `<div class="od-core" data-temp="${heat>=4?"hot":"stable"}"><div class="math-reactor"><svg aria-hidden="true" viewBox="0 0 200 200">
    <circle cx="100" cy="100" r="99" fill="#0f101dea" stroke="#edb975"/>
    <circle cx="100" cy="100" r="90" fill="none" stroke="#fece7a" stroke-width="13" stroke-dasharray="1 4" opacity=".4"/>
    <circle cx="100" cy="100" r="79" fill="#171421" stroke="#ffa75e" stroke-width="1"/>
    <circle cx="100" cy="100" r="74" fill="none" stroke="#e89360" stroke-dasharray="24 5 2 5" opacity=".55"/>
    <g class="reactor-charge">${segments}</g>
    </svg><small>Reactor</small><b>${equation}</b><span>Charge · ${charge}/${total}</span></div>
    <div class="od-thermal">${heat>=4?"Overheat":"Heat"} ${Array.from({length:6},(_,i)=>`<i class="${heat>i?"lit":""}"></i>`).join("")}${heat}/6</div></div>`;
}
function condition(c, rule) {
  const previous = c.memory.rule;
  c.memory.rule = rule;
  return previous == null
    ? "First rule"
    : previous === rule
      ? "Repeat"
      : "Switch";
}
function memoryDeck(c, name, list) {
  let seq = c.memory[name];
  if (!seq || !seq.length) seq = c.memory[name] = shuffle(list);
  return seq.pop();
}
function listen(prompt, choices, answer, fn, ms, extra = {}) {
  return {
    prompt,
    stim: '<div class="audio-meter listening">' + wave + '<span>Listening</span></div>',
    choices,
    answer,
    ...extra,
    setup(v) {
      fn(v);
      v.later(ms, () => {
        const meter = v.area.querySelector(".audio-meter");
        meter.classList.remove("listening");
        meter.querySelector("span").textContent = "Your turn";
        v.ready();
      });
    },
  };
}
function passage(c, deep = false) {
  const item = deep
    ? passages.find((p) => p[0] === c.opt.topic) || passages[0]
    : memoryDeck(c, "passages", passages);
  const topicIndex = passages.indexOf(item),
    idx = deep ? c.index % 5 : c.index % 3;
  const detail = !deep && memoryDeck(c, "details", [
    "The notes were filed in a blue folder.",
    "The report was printed on recycled paper.",
    "The editor used green ink for the headings.",
    "The summary had a grey cover.",
    "A paper clip held the pages together.",
    "The author sent a copy on a Thursday.",
    "The archive assigned the file number 251.",
    "There was a coffee ring on the envelope.",
    "The table of contents used Roman numerals.",
    "The first draft had wide margins.",
  ]);
  let q = item[idx + 3];
  if (!deep) {
    const bank = compression[topicIndex],
      other = compression[(topicIndex + 1) % compression.length];
    q =
      idx === 0
        ? [
            "Which statement captures the central claim?",
            bank[0],
            other[0],
            "The observations establish a universal law.",
          ]
        : idx === 1
          ? [
              "Which fact is essential to the interpretation?",
              bank[1],
              other[1],
              detail,
            ]
          : [
              "Which detail can be omitted from a summary?",
              detail,
              bank[0],
              bank[1],
            ];
  }
  const types = [
    "Literal comprehension",
    "Inference",
    "Causal reasoning",
    "Critical evaluation",
    "Practical application",
  ];
  const ans = multiple(q[0], textStim(q[0]), q[1], q.slice(2), {
    question: deep
      ? types[idx]
      : ["Central claim", "Essential fact", "Irrelevant detail"][idx],
    explanation: q[1],
    word: glossary[topicIndex][0],
  });
  if (!deep || c.index === 0) {
    ans.setup = (v) => {
      const start = performance.now();
      v.prompt("Read at your own pace");
      v.stim(
        '<div class="reading"><div class="eyebrow">' +
          item[0] +
          "</div><h3>" +
          item[1] +
          "</h3><p>" +
          item[2] +
          (deep ? "" : " " + detail) +
          '</p><button class="btn primary" data-read>Answer questions</button></div>',
      );
      v.area.querySelector("[data-read]").onclick = () => {
        ans.readMs = performance.now() - start;
        ans.words = item[2].split(/\s+/).length;
        v.prompt(q[0]);
        v.stim(textStim(item[1]));
        v.ready();
      };
    };
  }
  return ans;
}
function languageWord(c) {
  const offset =
    c.id === 29
      ? Math.max(
          0,
          ["Beginner", "Intermediate", "Advanced", "Academic"].indexOf(c.mode),
        ) * 5
      : 0;
  const word = memoryDeck(
    c,
    "words",
    c.id === 29 ? vocab.slice(offset, offset + 5) : vocab,
  );
  const [w, syn, def, ant, sent] = word;
  const idx = c.id === 32 ? 2 : c.index % 3;
  const q =
    idx === 0
      ? "Choose the closest synonym"
      : idx === 1
        ? "Choose the antonym"
        : "Infer the meaning from context";
  return multiple(
    q,
    idx === 2
      ? textStim(
          esc(sent).replace(
            new RegExp(w, "i"),
            (m) => "<mark>" + m + "</mark>",
          ),
        )
      : big(w),
    [syn, ant, def][idx],
    shuffle(vocab.filter((v) => v[0] !== w))
      .slice(0, 3)
      .map((v) => v[[1, 3, 2][idx]]),
    { word: w, explanation: w + " means " + def + "." },
  );
}
function reflection(prompt, stim, review, meta = {}) {
  return {
    prompt,
    stim: textStim(stim),
    input: "textarea",
    choices: ["Review response"],
    answer: null,
    review,
    ...meta,
  };
}
export function buildTrial(c) {
  const { id, mode, index: n, level, practice } = c;
  switch (id) {
    case 1: {
      if (mode === "Auditory Stroop") {
        const high = coin(),
          word = coin() ? "High" : "Low";
        return listen(
          "Identify the pitch of the spoken word",
          ["High", "Low"],
          high ? 0 : 1,
          (v) => {
            stopAudio();
            recordedVoice(word, high ? 1.30 : 0.76);
          },
          600,
          {
            condition: high === (word === "High") ? "Congruent" : "Incongruent",
          },
        );
      }
      const ink = ri(0, 3),
        same =
          mode === "Classic Stroop"
            ? memoryDeck(c, "congruency", [true, true, false, false])
            : coin(),
        w = same ? ink : pick([0, 1, 2, 3].filter((x) => x !== ink)),
        rule = mode === "Rule switching" && coin() ? "Word" : "Ink",
        neutral = mode === "Neutral trials" && n % 2 === 0;
      return {
        focusBadge: rule === "Ink"
          ? {style:"stroop-rule-badge ink", label:"FOCUS: INK COLOUR"}
          : {style:"stroop-rule-badge word", label:"FOCUS: WRITTEN WORD"},
        prompt: rule === "Ink" ? "Identify the ink colour" : "Identify the written word",
        stim: big(
          (neutral ? "XXXXX" : colours[w].toUpperCase()) +
            (settings.colours
              ? '<small class="colourcue">Ink code · ' +
                colours[ink][0] +
                "</small>"
              : ""),
          'style="color:' + inks[ink] + '"',
        ),
        choices: colours,
        answer: rule === "Ink" ? ink : w,
        recap: (rule === "Ink" ? "Ink colour" : "Written word") + " · " +
          (neutral ? "XXXXX" : colours[w].toUpperCase()) + " in " + colours[ink].toLowerCase(),
        condition: neutral ? "Neutral" : same ? "Congruent" : "Incongruent",
        ruleType: condition(c, rule),
        explanation:
          rule === "Ink"
            ? "The ink is " + colours[ink].toLowerCase() + "."
            : "Read the word itself.",
      };
    }
    case 2:
      return flankerTrial(c, {coin, shuffle});
    case 4: {
      const auditory = mode === "Auditory";
      const waveIndex = Math.floor(n/8);
      // Each wave includes two traps. Their positions stay fixed if a trial is resumed.
      if (!c.memory.firewallWaves) c.memory.firewallWaves = [];
      const packets = c.memory.firewallWaves[waveIndex] ??= shuffle([true,true,true,true,true,true,false,false]);
      const go = practice ? n===0 : packets[n%8];
      const duration = practice ? 3000 : Math.max(560, 1510 - (level-1)*123 - waveIndex*100);
      const score = c.memory.firewallScore || 0;
      const combo = c.memory.firewallCombo || 0;
      const {open,locked,high,low}=firewallCue;
      const prompt = auditory ? "High tone → route. Low tone → wait." : open+" Open → route. "+locked+" Locked → wait.";
      const symbol = auditory ? "≋" : go ? open : locked;
      const instruction = go ? "Press Route packet or Space before the gate." : "Wait for the firewall to block it.";
      const signalLabel = auditory ? "Listen for the pitch" : go ? "Incoming open packet "+open : "Incoming locked packet "+locked;
      const lane = ri(0,2);
      const log = (c.memory.bossLog??=[[],[],[]])[waveIndex];
      // The boss gains a second and then a third data lane each wave.
      const liveLane=practice?lane:lane%(waveIndex+1);
      function board(state, message, points=score, chain=combo) {
        return '<div class="firewall-console '+state+'" style="--flight:'+duration+'ms">'+(practice?'':bossBoard(waveIndex,log,state,c.memory.bossLog,dayKey()))+'<div class="firewall-hud"><b>'+
          (practice?'Practice '+(n+1)+' / 2':'Wave '+(waveIndex+1)+' / 3')+'</b>'+
          (practice?'<span>Unscored</span>':'<span>'+points+' pts</span><span>×'+chain+' chain</span>')+'</div>'+
          '<div class="firewall-lanes" aria-hidden="true">'+[0,1,2].map(i=>'<div><i></i>'+(i===liveLane&&state==="incoming"?'<em>'+symbol+'</em>':'')+'</div>').join('')+
          '</div><div class="firewall-meter" aria-hidden="true"><i></i></div><p>'+message+'</p></div>';
      }
      return {
        prompt, stim:board("standby","Scanning for packets"), choices:["Route packet"],
        answer:go?0:-1, auto:duration, target:go, condition:go?"Go signal":"Withhold",
        feedbackMs:640, explanation:instruction,
        setup(v) {
          v.later(ri(230,580),()=>{
            v.stim(board("incoming",practice?instruction:signalLabel));
            if(auditory)tone(go?high:low,.22);
            v.ready();
          });
        },
        reveal(el,rec) {
          log.push({target:go,correct:rec.correct});
          const chain = rec.correct ? combo+1 : 0;
          const earned = rec.correct ? 100+Math.min(50,(chain-1)*10) : 0;
          c.memory.firewallCombo=chain;
          c.memory.firewallScore=score+earned;
          const result=go?(rec.correct?"Packet routed":"Open packet missed"):(rec.correct?"Locked packet blocked":"Locked packet let through");
          rec.note=result;
          el.innerHTML=board(rec.correct?"success":"fault",result,score+earned,chain);
          if(!practice && log.length===8){
            const w=waveStats(log,waveIndex);
            return w.elite?"Boss stopped · Elite crest":w.clear?"Boss stopped · District secured":"Boss escaped · Need 6 hits and both locks";
          }
          return rec.correct&&!practice?result+" · +"+earned+" pts":result;
        }
      };
    }
    case 3:
      return nightWatch(c, {pick, ri});
    case 9: {
      const go = practice ? n===0 : n%5===1 || Math.random()<.1;
      const letter = go ? "X" : pick("ABCEFHJKMNRSTV".split(""));
      const duration = 1450-(level-1)*65;
      const panel = (state, glyph) => '<div class="watch-display '+state+'"><i aria-hidden="true"></i><strong>'+glyph+'</strong><i aria-hidden="true"></i></div>';
      return {
        prompt:"Respond only to X", stim:panel("idle","+"), choices:["Respond"],
        answer:go?0:-1, auto:duration, target:go, condition:go?"Go signal":"Withhold",
        setup(v) {
          v.later(ri(160,650),()=>{
            v.stim(panel("reading",letter)); v.ready();
          });
        }
      };
    }
    case 5: {
      const q=ri(0,3), names=["Upper left","Upper right","Lower left","Lower right"];
      const duration=[1350,1050,800,640,510,400,320][level-1];
      const radius=20+level*2, count=1+Math.floor(level/2);
      const blips=[];
      for(let quadrant=0;quadrant<4;quadrant++){
        const offsets=shuffle([[-6,-7],[6,-7],[-6,7],[6,7]]);
        for(let k=0;k<count;k++){
          const x=50+(quadrant%2?1:-1)*radius+offsets[k][0];
          const y=50+(quadrant>=2?1:-1)*radius+offsets[k][1];
          const target=quadrant===q && k===0;
          const symbol=target?"◇":pick(level<3?["○","＋"]:["○","□","△"]);
          blips.push('<i class="orb-contact" data-echo="'+(target?'diamond':'noise')+'" style="left:'+x+'%;top:'+y+'%">'+symbol+'</i>');
        }
      }
      const board=(state,contacts='',cue='')=>'<div class="orb-map '+state+'"><div class="orb-horizon"></div><div class="orb-reticle">'+(cue||'+')+'</div>'+contacts+'</div>';
      const field=board('scan',blips.join(''));
      const cued=mode==="Spatial cueing", cue=cued?(q<2?"↑":"↓"):"+";
      return {
        prompt:cued?"Cue marks a half. Locate the diamond.":"Look at the cross. Where does the diamond appear?",
        stim:board('fix', '',cue), choices:names,answer:q,location:names[q],size:radius+"% offset",
        setup(v){
          v.later(550,()=>{
            v.stim(field);v.ready();
            v.later(duration,()=>v.stim(board('recall')));
          });
        },
        reveal(el,rec){
          el.innerHTML=board('resolved',blips.join(''));
          return (rec.correct?"Located":"Diamond location")+" · "+names[q];
        }
      };
    }
    case 6: {
      const shapes = [
        ["diamond", "M12 2 21 12 12 22 3 12Z"],
        ["ring", "M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"],
        ["delta", "M12 3 23 21 12 17 1 21Z"],
        ["cross", "M9 2h6v7h7v6h-7v7H9v-7H2V9h7Z"],
        ["hexagon", "M7 3h10l5 9-5 9H7l-5-9Z"],
        ["twin chevron", "m3 10 9-7 9 7M3 20l9-7 9 7"],
        ["split ring", "M8 4a9 9 0 0 0 0 16m8 0a9 9 0 0 0 0-16M12 8v8"]
      ];
      const colours = [["cyan","#6ef5fa","C"],["amber","#ffd379","A"],["violet","#d7aaff","V"]];
      const zone=practice?0:sectorIndex(n);
      const shape=(level-1+zone*2)%shapes.length, hue=(shape+zone)%colours.length;
      const scans=c.memory.scans??=[0,0,0];
      const [cols,rows] = [[4,3],[4,4],[5,4],[5,5],[6,5],[6,6],[7,6]][level-1];
      const size = cols*rows, exists = c.memory.ghostSignals?.[n] ?? coin(), hit = exists ? ri(0,size-1) : -1;
      const conjunction = mode === "Conjunction search";
      const glyph = (s,h) => '<span class="hunter-glyph" style="color:'+colours[h][1]+'"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+shapes[s][1]+'"/></svg>'+(settings.colours?'<sup>'+colours[h][2]+'</sup>':'')+'</span>';
      const callsign = colours[hue][0]+" "+shapes[shape][0];
      const contacts = Array.from({length:size},(_,i)=>{
        const near = conjunction && i!==hit && i%2===0;
        const s = i===hit || near ? shape : (shape+1+ri(0,Math.min(5,shape)))%shapes.length;
        const h = near ? (hue+1+ri(0,1))%colours.length : hue;
        return '<span class="hunter-contact">'+glyph(s,h)+'</span>';
      });
      const shuffled = shuffle(contacts.map((html,i)=>({html,target:i===hit})));
      const board = '<div class="hunter-console" data-biome="'+zone+'"><div class="nf-zone"><b>'+biomes[zone]+'</b><span>Scans · '+Math.min(3,scans[zone])+'/3</span></div><div class="hunter-key">'+glyph(shape,hue)+'<div><small>Target signature</small><strong>'+callsign+'</strong></div><b>LV '+level+'</b></div><div class="hunter-scope" style="--cols:'+cols+'">'+shuffled.map(c=>c.html).join("")+'</div></div>';
      return binary("Is the target signal present?",board,exists,"Present","Absent",{
        condition:mode,target:exists,size:size+" items",
        reveal(stim,rec){
          if(rec.correct)scans[zone]++;
          const tally=stim.querySelector(".nf-zone span");
          tally.textContent=scans[zone]>=3?"Specimen secured":"Scans · "+scans[zone]+"/3";
          stim.querySelector(".hunter-console").dataset.scan = exists ? "located" : "clear";
          const index=shuffled.findIndex(c=>c.target);
          if(index>=0)stim.querySelectorAll(".hunter-contact")[index].classList.add("located");
          return (rec.correct?"Correct · ":"")+ (exists?"Signal located":"Field clear");
        }
      });
    }
    case 7: {
      const total = Math.min(12, 6 + level),
        targets = shuffle(Array.from({ length: total }, (_, i) => i)).slice(
          0,
          Math.min(4, 2 + Math.floor(level / 3)),
        ),
        sel = new Set();
      return {
        prompt: "Remember the highlighted asteroids",
        stim: "",
        choices: ["Confirm targets"],
        answer: 0,
        check: () =>
          targets.length === sel.size && targets.every((i) => sel.has(i)),
        reveal(el,rec) {
          el.querySelectorAll(".orb").forEach((b,i)=>{
            b.disabled=true;
            b.classList.toggle("orb-found",targets.includes(i));
            b.classList.toggle("orb-decoy",sel.has(i)&&!targets.includes(i));
          });
          const matched=targets.filter(i=>sel.has(i)).length;
          return matched+" / "+targets.length+" targets tracked";
        },
        validate: () =>
          sel.size === targets.length
            ? ""
            : "Select " + targets.length + " asteroids.",
        setup(v) {
          const orbit =
            '<div class="orbits">' +
            Array.from(
              { length: total },
              (_, i) =>
                '<button disabled aria-pressed="false" aria-label="Asteroid ' +
                (i + 1) +
                '" data-orb="' +
                i +
                '" class="orb ' +
                (targets.includes(i) ? "lit" : "") +
                '"></button>',
            ).join("") +
            "</div>";
          v.stim(orbit);
          const nodes = [...v.area.querySelectorAll(".orb")];
          const position = asteroidField(nodes,level);
          position(0);
          v.later(1350, () => {
            nodes.forEach((el) => el.classList.remove("lit"));
            v.prompt("Track the original asteroids");
            const start = performance.now(),
              len = practice ? 1800 : 2600 + level * 300;
            const frame = () => {
              if (!v.alive()) return;
              const ms = performance.now() - start;
              position(ms);
              if (ms < len) requestAnimationFrame(frame);
              else {
                v.prompt("Select the " + targets.length + " original targets");
                nodes.forEach((el, i) => {
                  el.disabled = false;
                  el.onclick = () => {
                    if (sel.has(i)) sel.delete(i);
                    else if (sel.size < targets.length) sel.add(i);
                    el.classList.toggle("lit", sel.has(i));
                    el.setAttribute("aria-pressed",String(sel.has(i)));
                  };
                });
                v.ready();
              }
            };
            frame();
          });
        },
      };
    }
    case 8: {
      const num=ri(level>=4?10:1,[9,17,29,49,69,89,99][level-1]);
      const interrupted=n%(level<4?3:2)===1;
      const digits=String(num).padStart(2,"0");
      const deck = (state,body)=>'<div class="relay-deck '+state+'"><div class="relay-chassis" aria-hidden="true"><i></i><span></span><i></i></div>'+body+'</div>';
      const live=deck("locked",'<small>Active channel</small><strong class="relay-number">'+digits+'</strong>');
      const choices=["Odd","Even"];
      return {
        prompt:"Is the channel number odd or even?",stim:interrupted?"":live,choices,
        answer:num%2?0:1,condition:interrupted?"Resumption":"Ongoing",
        setup(v){
          function resume(){
            v.prompt("Is the channel number odd or even?");v.stim(live);v.ready();
            if(level>=3)v.later([0,0,2300,1850,1480,1150,900][level-1],()=>v.stim(deck("hold","<small>Channel held</small><strong>••</strong>")));
          }
          if(!interrupted){resume();return;}
          const ports=shuffle(["A","B","C","D"]).slice(0,level<3?2:level<6?3:4);
          const sequence=shuffle(ports).slice(0,level<4?1:level<7?2:3);
          let step=0;
          v.prompt("Reconnect the relay, then resume the number rule.");
          v.stim(deck("reroute",'<small>Reconnect in order</small><strong class="relay-route">'+sequence.join(" → ")+'</strong><div class="relay-ports">'+ports.map(p=>'<button type="button" data-port="'+p+'">'+p+'</button>').join('')+'</div><span class="relay-hint" role="status">Select port '+sequence[0]+'</span>'));
          v.area.querySelectorAll("[data-port]").forEach(button=>button.onclick=()=>{
            if(!v.alive())return;
            const hint=v.area.querySelector(".relay-hint");
            if(button.dataset.port!==sequence[step]){hint.textContent="Try port "+sequence[step];return;}
            button.disabled=true;
            if(++step===sequence.length){resume();return;}
            hint.textContent="Select port "+sequence[step];
          });
        },
        reveal(el,rec){
          el.innerHTML=live;
          return (rec.correct?(interrupted?"Channel recovered":"Channel confirmed"):"Channel review")+" · "+num+" is "+(num%2?"odd":"even");
        }
      };
    }
    case 10: {
      const global = coin() ? "H" : "S",
        local = coin() ? "H" : "S",
        wide = coin();
      const shape = (
        global === "H"
          ? ["1   1", "1   1", "11111", "1   1", "1   1"]
          : ["11111", "1    ", "11111", "    1", "11111"]
      )
        .join("\n")
        .replaceAll("1", local);
      return {
        focusBadge: wide
          ? {style:"navon-scope-badge global", label:"Focus · Global shape"}
          : {style:"navon-scope-badge local", label:"Focus · Local elements"},
        prompt: wide ? "Identify the large letter" : "Identify the small letters",
        stim: '<div class="scale-board" role="img" aria-label="Letter mosaic">'+
          shape.replaceAll("\n","").split("").map(x=>'<span aria-hidden="true">'+(x===" "?"":x)+'</span>').join("")+'</div>',
        choices: ["H", "S"],
        answer: (wide ? global : local) === "H" ? 0 : 1,
        ruleType: condition(c, wide ? "Global" : "Local"),
        condition:
          (wide ? "Global · " : "Local · ") +
          (global === local ? "Congruent" : "Incongruent"),
      };
    }
    case 11: {
      const phase = practice ? 0 : n,
        standard = mode.startsWith("Standard"),
        len = practice ? 6 : (standard ? [300, 300, 120] : [35, 35, 20])[phase],
        names = c.memory.scapes || ["Rain", "Clock ticking", "Birds"],
        instructions = [
          "Attend to one sound while the others continue.",
          "Move your attention to the highlighted sound.",
          "Listen to the three sounds together.",
        ];
      const sound = pick(["One", "Two"]),
        a = {
          prompt: [
            "Selective attention",
            "Attentional switching",
            "Divided attention",
          ][phase],
          stim: "",
          answer: sound === "One" ? 0 : 1,
          choices: ["One tone", "Two tones"],
          condition: ["Selective", "Switching", "Divided"][phase],
          setup(v) {
            const mixed = [0.7, 0.7, 0.7],
              stops = [];
            const mixer = () => {
              stopAudio();
              names.forEach(
                (x, i) => (stops[i] = ambience(x, (i - 1) * 0.7, mixed[i])),
              );
            };
            v.stim(
              '<div class="soundmix"><p>' +
                instructions[phase] +
                '</p><b id="att-cue"></b><div class="mixchannels">' +
                names
                  .map(
                    (x, i) =>
                      "<label>Source " +
                      (i + 1) +
                      '<select data-scape="' +
                      i +
                      '">' +
                      scapes
                        .map(
                          (y) =>
                            "<option " +
                            (x === y ? "selected" : "") +
                            ">" +
                            y +
                            "</option>",
                        )
                        .join("") +
                      '</select><input aria-label="Source ' +
                      (i + 1) +
                      ' level" data-level="' +
                      i +
                      '" type="range" min="0" max="100" value="70"></label>',
                  )
                  .join("") +
                '</div><div class="countread"></div></div>',
            );
            v.area.querySelectorAll("[data-scape]").forEach(
              (el) =>
                (el.onchange = () => {
                  names[Number(el.dataset.scape)] = el.value;
                  c.memory.scapes = names;
                  mixer();
                }),
            );
            v.area.querySelectorAll("[data-level]").forEach(
              (el) =>
                (el.oninput = () => {
                  const i = Number(el.dataset.level);
                  mixed[i] = el.value / 100;
                  stops[i]?.();
                  stops[i] = ambience(names[i], (i - 1) * 0.7, mixed[i]);
                }),
            );
            mixer();
            let last = "";
            for (let sec = 0; sec < len; sec++)
              v.later(sec * 1000, () => {
                const cue =
                  phase === 2
                    ? "All sources"
                    : names[
                        phase === 1
                          ? Math.floor(sec / Math.max(5, Math.floor(len / 4))) %
                            3
                          : 0
                      ];
                v.area.querySelector("#att-cue").textContent = cue;
                v.area.querySelector(".countread").textContent =
                  len - sec + " s remaining";
                if (cue !== last && settings.spoken) speak("Attend to " + cue);
                last = cue;
              });
            v.later(len * 1000, () => {
              stopAudio();
              v.prompt("How many probe tones can you hear?");
              v.stim(wave);
              tone(560, 0.2);
              if (sound === "Two") tone(560, 0.2, 0, "sine", 0.5-(level-1)*.036);
              v.later(800, () => v.ready());
            });
          },
        };
      return a;
    }
    case 12: {
      const same = coin(),
        ref = pick([330, 420, 510]),
        probe = same ? ref : ref * (1 + Math.max(0.018, 0.18 - level * 0.019)),
        delay = Math.max(0.4, 0.8 - level * 0.045),
        lead = level > 2 ? 0.64 : 0;
      return listen(
        level > 2
          ? "Compare the final two tones. Ignore the lead-in."
          : "Do the reference and probe pitches match?",
        ["Same", "Different"],
        same ? 0 : 1,
        () => {
          if (lead) {
            tone(230, 0.13);
            tone(260, 0.13, 0, "sine", 0.27);
          }
          tone(ref, 0.28, 0, "sine", lead);
          tone(probe, 0.28, 0, "sine", lead + delay);
        },
        (lead + delay + 0.32) * 1000,
        { condition: same ? "Matched pitch" : "Different pitch",
          stim:monitor(false),reveal:soundLog([ref,probe],false,practice) },
      );
    }
    case 13: {
      const pos = ri(0, 2);
      return listen(
        mode === "Monitor left"
          ? "Did the sound come from the left?"
          : "Locate the sound",
        mode === "Monitor left"
          ? ["Left signal", "Other location"]
          : ["Left", "Centre", "Right"],
        mode === "Monitor left" ? (pos === 0 ? 0 : 1) : pos,
        () => tone(440, 0.33, (pos - 1)*(1-(level-1)*.085)),
        390,
        { location: ["Left", "Centre", "Right"][pos] },
      );
    }
    case 14: {
      const steps = Math.min(7, 3 + Math.floor(level / 2)),
        gaps = Array.from({ length: steps - 1 }, () => pick([0.18, 0.38])),
        same = coin(),
        p = [...gaps];
      if (!same) {
        const k = ri(0, p.length - 1);
        p[k] = p[k] === 0.18 ? 0.38 : 0.18;
      }
      const times = (g) => g.reduce((a, gap) => [...a, a.at(-1) + gap], [0]),
        a = times(gaps),
        b = times(p),
        off = a.at(-1) + 0.85;
      return listen(
        "Compare the first and second rhythm",
        ["Same", "Different"],
        same ? 0 : 1,
        () => {
          a.forEach((t) => tone(380, 0.09, 0, "triangle", t));
          b.forEach((t) => tone(380, 0.09, 0, "triangle", off + t));
        },
        (off + b.at(-1) + 0.2) * 1000,
        {stim:monitor(true),reveal:soundLog([a,b],true,practice)},
      );
    }
    case 15: {
      const repeat = coin(),
        freq = mode === "Environmental" ? 1250 : 700;
      return listen(
        mode === "Speech"
          ? "Did the spoken sequence repeat a word?"
          : mode === "Environmental"
            ? "Did the bird stream contain a double chirp?"
            : "Did the high stream contain a double tone?",
        ["Repeated event", "No repeat"],
        repeat ? 0 : 1,
        () => {
          for (let i = 0; i < 5; i++) {
            tone(180, 0.26, -0.6, "triangle", i * 0.39, 0.3);
            if (mode !== "Speech") tone(freq, 0.1, 0.6, "sine", i * 0.42, 0.6);
          }
          if (mode === "Speech")
            recordedVoice(repeat ? "leaf stone stone cloud" : "leaf stone sand cloud");
          else if (repeat) tone(freq, 0.07, 0.6, "sine", 0.61);
        },
        mode === "Speech" ? 2500 : 2100,
        { target: repeat, condition: mode },
      );
    }
    case 16: {
      let onset = false;
      return {
        prompt: mode === "Auditory" ? "Hold until the tone, then tap" : "Hold until Launch, then tap",
        stim: launchBay(c),
        reveal: (el,rec) => flightResult(el,rec,c.memory,c.opt.ghost?.trials[n]),
        choices: ["Respond"],
        answer: 0,
        check: (choice) => onset && choice === 0,
        annotate: (rt) =>
          !onset
            ? "Anticipation"
            : rt < 200
              ? "Ultra reflex: " + Math.round(rt) + " ms"
              : rt < 280
                ? "Elite reflex: " + Math.round(rt) + " ms"
                : rt > 1500
                  ? "Delayed response"
                  : "Signal detected: " + Math.round(rt) + " ms",
        setup(v) {
          v.area.querySelector(".race-stage").onclick = () => v.choose(0);
          v.ready();
          v.later(ri(Math.max(500,1100-90*(level-1)),3200+140*(level-1)), () => {
            onset = true;
            if (mode === "Auditory") tone(520, 0.2);
            signalFlight(v.area.querySelector(".launch-bay"));
            v.prompt("Launch now");
            v.resetTime();
            if (!practice && !c.opt.assessment && level > 1) {
              v.startSignalWindow(Math.max(550, 2200 - (level - 1) * 260));
            }
          });
        },
      };
    }
    case 17: {
      const k = Math.min(syms.length,[2, 4, 6][n % 3]+Math.floor((level-1)/2)),
        opts = shuffle(syms).slice(0, k),
        a = ri(0, k - 1);
      return {
        prompt: "Select the matching symbol",
        stim: '<div class="optics-bench"><div class="optics-lens">' + seal(opts[a]) + "</div></div>",
        choices: opts,
        answer: a,
        condition: k + " alternatives",
        reveal(stim, record) {
          stim.querySelector(".optics-bench").dataset.lock = record.correct ? "matched" : "missed";
          const target = stim.querySelector(".cipher-seal").getAttribute("aria-label");
          return record.correct ? "Aligned · " + record.rt + " ms" : "Target was " + target;
        },
      };
    }
    case 18: {
      const bank=c.memory.cipher || (c.memory.cipher=shuffle(syms));
      const key=bank.slice(0,Math.min(8,4+Math.floor(level/1.5)));
      const answer=ri(0,key.length-1);
      const plates=key.map((symbol,i)=>'<div class="cipher-plate">'+seal(symbol)+'<span>'+(i+1)+'</span></div>').join('');
      return {
        prompt:"Which number decodes this symbol?",
        stim:'<div class="cipher-machine"><div class="cipher-vault"><div class="cipher-dial"><div class="cipher-face">'+seal(key[answer])+'</div></div></div><div class="cipher-plates">'+plates+'</div></div>',
        choices:key.map((_,i)=>String(i+1)),answer,condition:"Symbol decoding",
        reveal(el,rec){
          el.querySelectorAll(".cipher-plate")[answer].classList.add("decoded");
          el.querySelector(".cipher-vault").dataset.result = rec.correct ? "open" : "review";
          el.querySelector(".cipher-dial").classList.add("decoded");
          return (rec.correct?"Decoded":"Correct key")+" · "+(answer+1);
        }
      };
    }
    case 19:
      return cargoInspection(c, {syms, pick, ri, coin});
    case 20: {
      const patterns = ["△ ○ □", "△ □ ○", "○ △ □", "□ ○ △", "○ □ △", "□ △ ○"],
        target = memoryDeck(c, "scanPatterns", patterns),
        pool = patterns.filter(p => p !== target),
        has = coin(),
        items = Array.from({ length: 4 + Math.min(4, level) }, () =>
          pick(pool),
        );
      if (has) items[ri(0, items.length - 1)] = target;
      return {
        prompt: "Watch for the pattern " + target,
        stim: scanDisplay("+",-1,items.length),
        choices: ["Present", "Absent"],
        answer: has ? 0 : 1,
        target: has,
        reveal(el,rec){
          const index=items.indexOf(target);
          el.innerHTML=scanDisplay(target,index,items.length);
          return (rec.correct?"Confirmed":"Review")+" · "+(index<0?"No matching frame":"Match in frame "+(index+1));
        },
        setup(v) {
          let frame=0;
          v.later(600, () =>
            seq(v, items, Math.max(300, 650 - level * 40), item=>scanDisplay(item,frame++,items.length), "Did " + target + " appear?"),
          );
        },
      };
    }
    case 21: {
      const distance = [1, 2, 3, 5][n % 4],
        a = ri(2, 8),
        b = ri(2, 8),
        a2 = a === 8 ? 3 : a + 1,
        b2 = b === 8 ? 2 : b + 1,
        items = Array.from({ length: 12 }, () => pick("ACDFHKLMNP")),
        opts = shuffle([
          a + " · " + b,
          a + " · " + b2,
          a2 + " · " + b,
          a2 + " · " + b2,
        ]);
      items[3] = a;
      items[3 + distance] = b;
      return {
        prompt: "Watch for the two digits",
        stim: big("+"),
        choices: opts,
        answer: opts.indexOf(a + " · " + b),
        condition: "Lag " + distance,
        lag: distance,
        t1: a,
        t2: b,
        setup(v) {
          v.later(650, () =>
            seq(
              v,
              items,
              practice ? 260 : Math.max(105, 180 - level * 7),
              big,
              "Which digits appeared, in order?",
            ),
          );
        },
      };
    }
    case 22: {
      const l = c.opt.numberLevel + (level-1)*0.5,
        op =
          mode === "Mixed"
            ? c.opt.ghost?.trials[n].condition ?? pick([
                "Addition",
                "Subtraction",
                "Multiplication",
                "Division",
                "Comparison",
              ])
            : mode,
        a = ri(2, Math.round(6 + l * 5)),
        b = ri(2, 5 + l * 2),
        timing = c.opt.deadline ? { auto:c.opt.deadline * 1000, windowSeconds:c.opt.deadline } : {};
      const charge = c.memory.charge || 0;
      const heat=c.memory.heat||0;
      const display = text => reactorDial(text, charge, c.total,heat);
      const options = {
        condition: op, ...timing,
        onAnswer(correct) {
          c.memory.heat=Math.max(0,Math.min(6,heat+(correct?-1:2)));
          if(correct)c.memory.charge=charge+1;
        },
        reveal(el,rec){
          const comparison=op==="Comparison";
          const value=comparison?Math.max(a,a===b?b+1:b):res;
          el.innerHTML=reactorDial(value,c.memory.charge||0,c.total,c.memory.heat);
          const status=rec.correct?(heat?"Coolant released":"Cell charged"):(c.memory.heat>=4?"Overheat":"Heat rising");
          return status+" · "+(comparison?"Larger number "+value:text+" = "+res);
        },
        feedbackMs:800
      };
      if (op === "Comparison")
        return binary(
          "Choose the larger number",
          display(a + "　" + (a === b ? b + 1 : b)),
          a > b,
          "Left",
          "Right",
          { ...options, recap: "Larger number · " + a + " or " + (a === b ? b + 1 : b) },
        );
      const [text, res] = {
        Addition: [a + " + " + b, a + b],
        Subtraction: [a + b + " − " + b, a],
        Multiplication: [a + " × " + b, a * b],
        Division: [a * b + " ÷ " + b, a],
      }[op];
      return multiple(
        "Solve the calculation",
        display(text),
        String(res),
        [res + 1, res - 2, res + ri(3, 6)].map(String),
        { ...options, recap: text },
      );
    }
    case 23:
      return passage(c);
    case 24: {
      const type =
          mode === "Letter and colour" || mode === "Shape and colour"
            ? n < 2
              ? "Colour"
              : coin()
                ? "Colour"
                : mode.startsWith("Letter")
                  ? "Letter"
                  : "Shape"
            : n < 2
              ? "Parity"
              : coin()
                ? "Parity"
                : "Magnitude",
        q = pick([1, 2, 3, 4, 6, 7, 8, 9]),
        red = coin(),
        vowel = coin(),
        letter = pick(vowel ? "AEIOU" : "BCDFGHJKLMNPQRSTVWXZ"),
        square = coin(),
        r = condition(c, type);
      const a =
        type === "Parity"
          ? binary(
              "Is the number odd or even?",
              big(q),
              q % 2 === 1,
              "Odd",
              "Even",
            )
          : type === "Magnitude"
            ? binary(
                "Compare with five",
                big(q),
                q > 5,
                "Above five",
                "Below five",
              )
            : type === "Letter"
              ? binary(
                  "Classify the letter",
                  big(letter),
                  vowel,
                  "Vowel",
                  "Consonant",
                )
              : type === "Shape"
                ? binary(
                    "Classify the shape",
                    big(square ? "□" : "○"),
                    square,
                    "Square",
                    "Circle",
                  )
                : binary(
                    "Classify the colour",
                    big(
                      settings.colours ? (red ? "Red" : "Blue") : "◆",
                      'style="color:' + inks[red ? 0 : 1] + '"',
                    ),
                    red,
                    "Warm",
                    "Cool",
                  );
      const composite =
        mode === "Letter and colour"
          ? letter
          : mode === "Shape and colour"
            ? square
              ? "□"
              : "○"
            : q;
      return {
        ...a,
        stim: big(
          composite +
            (settings.colours &&
            ["Letter and colour", "Shape and colour"].includes(mode)
              ? '<small class="colourcue">' +
                (red ? "Red" : "Blue") +
                "</small>"
              : ""),
          'style="color:' +
            (["Letter and colour", "Shape and colour"].includes(mode)
              ? inks[red ? 0 : 1]
              : "inherit") +
            '"',
        ),
        recap: a.prompt + " · " + (type === "Colour" ? (red ? "Red " : "Blue ") : "") + composite,
        ruleType: n < 2 ? "Single rule" : r,
        condition: type,
      };
    }
    case 25: {
      if (c.memory.streak >= Math.max(2,5-Math.floor(level/2))) {
        c.memory.ruleIndex = 1 - (c.memory.ruleIndex || 0);
        c.memory.streak = 0;
        c.memory.changed = true;
      }
      const rule = c.memory.ruleIndex || 0,
        red = coin(),
        sq = coin(),
        a = (rule ? sq : red) ? 0 : 1;
      return {
        prompt: "Discover which group this object belongs to",
        stim: big(
          (sq ? "■" : "●") +
            (settings.colours
              ? '<small class="colourcue">' +
                (red ? "Red" : "Blue") +
                "</small>"
              : ""),
          'style="color:' + inks[red ? 0 : 1] + '"',
        ),
        choices: ["Group A", "Group B"],
        answer: a,
        condition: c.memory.changed ? "Revised rule" : "Initial rule",
        oldAnswer: (!rule ? sq : red) ? 0 : 1,
        explanation:
          "This object belongs to Group " +
          (a === 0 ? "A" : "B") +
          ". Use the feedback on the next trial.",
        onAnswer(ok) {
          c.memory.streak = ok ? (c.memory.streak || 0) + 1 : 0;
        },
      };
    }
    case 26: {
      const reverse = n >= Math.ceil(c.total / 2);
      if (c.memory.firstChannel === undefined) c.memory.firstChannel = ri(0,1);
      const answer = reverse ? 1-c.memory.firstChannel : c.memory.firstChannel;
      const labels = ["Channel α","Channel β"];
      const prior = c.memory.lastChannel;
      function radio(state, message) {
        const wave = state === "lost" ? "M0 24h22l3-8 4 16 3-21 4 25 3-12h24l4-5 4 11 4-6h25" :
          "M0 24h12q4 0 8-11t9 11 9 11 9-11 9-11 9 11 9 11 9-11 9-11 9 11h8";
        return '<div class="reverse-radio '+state+'"><svg aria-hidden="true" viewBox="0 0 100 48" preserveAspectRatio="none"><path d="'+wave+'"/></svg><b>'+message+'</b></div>';
      }
      return {
        prompt: prior ? "Find the stable channel" : "Try a channel to test its signal",
        stim: radio("listening",prior ? "Last test · "+prior : "Choose α or β"),
        choices:labels,answer,condition:reverse?"After reversal":"Initial learning",
        setup(v) { tone(380,.09,0,"sine",0,.36);v.ready(); },
        reveal(el,rec) {
          if(rec.choice==="Time expired"){
            el.innerHTML=radio("lost","No channel selected");
            return "Time expired · choose a channel next time";
          }
          const result=rec.correct?"stable":"lost";
          c.memory.lastChannel=rec.choice+" · "+result;
          el.innerHTML=radio(result,c.memory.lastChannel);
          tone(rec.correct?440:330,.16,0,"triangle");
          tone(rec.correct?660:196,.27,0,"sine",.18);
          return rec.correct?"Signal held · stay on this channel":"Signal lost · try the other channel";
        }
      };
    }
    case 27: {
      const kind = n < (practice ? 1 : 3) ? 0 : n < (practice ? 2 : 6) ? 1 : 2,
        sq = coin(),
        sound = coin(),
        shape = sq ? "Square" : "Circle",
        toneName = sound ? "tone" : "silence",
        opts =
          kind === 0
            ? ["Square", "Circle"]
            : kind === 1
              ? ["Tone", "Silence"]
              : [
                  "Square + tone",
                  "Square + silence",
                  "Circle + tone",
                  "Circle + silence",
                ];
      return {
        prompt: [
          "Classify the shape",
          "Detect the tone",
          "Classify the shape and sound",
        ][kind],
        stim: kind === 1 ? wave : big(sq ? "□" : "○"),
        choices: opts,
        answer:
          kind === 0
            ? sq
              ? 0
              : 1
            : kind === 1
              ? sound
                ? 0
                : 1
              : opts.indexOf(shape + " + " + toneName),
        shapeAnswer: shape,
        audioAnswer: toneName,
        condition: ["Visual only", "Auditory only", "Combined"][kind],
        setup(v) {
          if (kind > 0 && sound) tone(550, 0.2);
          v.ready();
        },
      };
    }
    case 28: {
      const p = memoryDeck(c, "observations", [
        "A colleague offers no comments during a group discussion.",
        "Demand for a product falls after a price cut.",
        "Two teams interpret the same survey differently.",
        "A museum has more visitors but sells fewer postcards.",
        "The library is busier after its morning hours are cut.",
        "A runner slows down on familiar routes.",
        "A class submits its work earlier but earns lower marks.",
        "A cafe receives fewer complaints after removing the comment box.",
        "Two sensors give different readings in the same room.",
        "A train gets to its last stop early despite leaving late.",
        "Fewer people attend a free concert than a paid one.",
        "A neighbourhood gets quieter during a power cut.",
        "The most watched lesson has the fewest comments.",
        "A factory uses less electricity while making more units.",
        "An island records fewer birds just after a storm.",
      ]);
      return reflection(
        "Generate two explanations and a way to distinguish them",
        p,
        "Check whether both explanations fit the observation. Name one extra piece of evidence that would favour each account.",
        { condition: "Perspective reflection" },
      );
    }
    case 29:
      return globalThis.LexicalReactor.trial(c,{history,shuffle,esc});
    case 32:
      return globalThis.NeuroforgeEdition.trial(c, {history, shuffle, esc});
    case 30: {
      const a = memoryDeck(c, "concepts", semanticBank),
        opts = shuffle(a.slice(1, 4));
      return {
        prompt: "Select the concept with the closest semantic relationship",
        stim: '<div class="constellation"><svg class="links" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d="M50 50L50 12M50 50L22 86M50 50L78 86" fill="none" stroke="#987caf" stroke-width="1" vector-effect="non-scaling-stroke"/></svg><b>' + esc(a[0]) + '</b>' +
          opts.map((x, i) => '<button type="button" data-node="' + i + '" aria-label="' + (i+1) + ': ' + esc(x) + '"><span class="node-index">0' + (i+1) + '</span>' + esc(x) + '</button>').join("") + '</div>',
        choices: opts,
        answer: opts.indexOf(a[1]),
        condition: a[4],
        recap: "Closest relationship · " + a[0],
        target: a[0],
        explanation: a[0] + " → " + a[1] + " (" + a[4] + ").",
        setup(v) {
          v.ready();
          v.area.querySelectorAll("[data-node]").forEach((b) => (b.onclick = () => v.choose(+b.dataset.node)));
        },
      };
    }
    case 31: {
      const category =
          mode === "Initial letter" ? pick("SBPTMCDR") : pick(Object.keys(groups)),
        dict = Object.fromEntries(
          Object.entries(groups[category] || {}).flatMap(([cl, s]) =>
            s.split(" ").map((w) => [w, cl]),
          ),
        ),
        accepted = read("acceptedWords", {});
      const dur = practice ? 12 : 60;
      return {
        prompt:
          mode === "Initial letter"
            ? "Generate words starting with " + category
            : "Generate words in the category “" + category + "”",
        stim: textStim(
          "Separate words with commas or new lines. Repetitions count once.",
        ),
        input: "textarea",
        choices: ["Review words"],
        answer: null,
        wordLimitTime: dur,
        fluency: {
          category,
          dict,
          accepted,
          letter: mode === "Initial letter",
        },
        condition: "Word generation",
      };
    }
    case 33:
      return passage(c, true);
    case 34: {
      const bank = mode === "Clarity" ? claritySentences : mode === "Grammar" ? grammarSentences : [...grammarSentences, ...claritySentences];
      const row = memoryDeck(c, "sentences", bank);
      if (mode !== "Reconstruction") {
        return multiple(
          mode === "Grammar" ? "Select the grammatical sentence" : "Select the clearest sentence",
          textStim("Choose a revision"),
          row[0],
          row.slice(1),
        );
      }
      const words = row[0].toLowerCase().replace(".", "").split(" "),
        selected = [];
      return {
        prompt: "Arrange the words to rebuild the sentence",
        stim:
          '<div class="sentenceanswer"></div><div class="wordbank">' +
          shuffle(words)
            .map((w, i) => '<button data-word="' + i + '">' + w + "</button>")
            .join("") +
          "</div>",
        choices: ["Check sentence"],
        answer: 0,
        check: () =>
          selected.map((b) => b.textContent).join(" ") === words.join(" "),
        validate: () =>
          selected.length === words.length
            ? ""
            : "Use every word before checking.",
        explanation: row[0],
        setup(v) {
          const bank = v.area.querySelector(".wordbank"),
            out = v.area.querySelector(".sentenceanswer");
          v.area.querySelectorAll("[data-word]").forEach(
            (b) =>
              (b.onclick = () => {
                if (selected.includes(b)) {
                  selected.splice(selected.indexOf(b), 1);
                  bank.append(b);
                } else {
                  selected.push(b);
                  out.append(b);
                }
              }),
          );
          v.ready();
        },
      };
    }
    case 35: {
      const pair = memoryDeck(c, "translations", translations),
        tr = mode.startsWith("Turkish");
      return reflection(
        "Translate into " + (tr ? "English" : "Turkish"),
        pair[tr ? 0 : 1],
        "Reference translation: " +
          pair[tr ? 1 : 0] +
          " Compare meaning, grammar, naturalness, vocabulary and nuance. Other phrasings can be valid.",
        { selfRate: true, rubric: true, condition: mode },
      );
    }
    case 36: {
      const p = memoryDeck(c, "spoken", passages),
        q = p[3 + (n % 3)],
        a = multiple(q[0], wave, q[1], q.slice(2), {
          question: ["Detail recall", "Inference", "Causal reasoning"][n % 3],
        });
      a.setup = (v) => {
        const start = performance.now();
        v.stim(
          '<div class="listenpanel">' +
            wave +
            '<button class="btn secondary" data-play>Play passage</button><button class="btn outline" data-finish-listen>Answer question</button><details ' +
            (settings.transcript ? "open" : "") +
            "><summary>Transcript</summary><p>" +
            p[2] +
            "</p></details></div>",
        );
        v.prompt("Listen to the passage");
        v.area.querySelector("[data-play]").onclick = () => {
          stopAudio();
          if(!settings.voice||!settings.volume){
            v.area.querySelector("details").open=true;
            v.area.querySelector("[data-play]").textContent="Voice muted · See transcript";
            return;
          }
          speak(p[2], () => { const transcript = v.area.querySelector("details"); if (transcript) transcript.open = true; });
        };
        v.area.querySelector("[data-finish-listen]").onclick = () => {
          stopAudio();
          a.listenMs = performance.now() - start;
          v.stim(textStim(q[0]));
          v.prompt("Choose an answer");
          v.ready();
        };
      };
      return a;
    }
    case 37: {
      const idea =
          c.memory.idea ||
          (c.memory.idea = pick([
            "Why retrieval practice can help memory",
            "How feedback changes a system",
            "Why a small sample can mislead",
            "How a shortcut can create congestion",
            "Why averaging can hide a trend",
            "How a city park can cool nearby streets",
            "Why some habits outlast the goals that started them",
            "How setting a deadline can change priorities",
            "Why the best choice depends on what you give up",
            "How a shared language helps teams coordinate",
            "Why predictions change as evidence accumulates",
            "How a written record can protect a fragile memory",
            "Why more information can slow a decision",
            "Why independent estimates can improve a group prediction",
            "Why a single observation may allow several explanations",
          ])),
        caps = [100, 50, 100],
        cap = caps[n % 3];
      return reflection(
        n % 3 === 2
          ? "Compress the idea into one sentence"
          : "Explain the idea in up to " + cap + " words",
        idea +
          (c.memory.previous
            ? "<p>Your previous version: " + esc(c.memory.previous) + "</p>"
            : ""),
        "Look for the central relationship, a necessary qualification and words you could remove without changing the meaning.",
        {
          maxWords: cap,
          oneSentence: n % 3 === 2,
          onText: (x) => (c.memory.previous = x),
          condition: n % 3 === 2 ? "One sentence" : cap + " words",
        },
      );
    }
    case 38: {
      const arr = [
          [
            "The garden received less rain this month.",
            "Dry soil reduces seed germination.",
            "Fewer seeds may germinate.",
            "Irrigation did not compensate for the rain shortage.",
            "An irrigation system kept the soil moist.",
          ],
          [
            "Travel time fell after a new rail line opened.",
            "Faster journeys can encourage rail use.",
            "More commuters may choose rail.",
            "The new line serves their routes.",
            "Most commuters live far from stations.",
          ],
          [
            "The theatre now offers subtitles.",
            "Subtitles can make dialogue easier to follow.",
            "More visitors may enjoy the show.",
            "Visitors can see the subtitles from their seats.",
            "A balcony blocks the screen from most seats.",
          ],
          [
            "A library has added evening hours.",
            "People working daytime shifts often have free evenings.",
            "More local workers may borrow books.",
            "Workers can reach the library after their shifts.",
            "The last bus leaves before most shifts end.",
          ],
          [
            "The market has added a second checkout.",
            "Serving customers in parallel can shorten queues.",
            "Customers may spend less time waiting.",
            "A second cashier is available during busy periods.",
            "Only one cashier is scheduled at a time.",
          ],
          [
            "The school planted trees beside its playground.",
            "Shade reduces heating from direct sunlight.",
            "The play area may stay cooler at midday.",
            "The trees cast shade over the play area at midday.",
            "The trees shade only the car park at noon.",
          ],
          [
            "The concert hall added acoustic panels.",
            "Absorbing echoes can improve speech clarity.",
            "Listeners may understand announcements better.",
            "Echoes were making speech hard to understand.",
            "The real problem is a faulty microphone.",
          ],
          [
            "The ferry will run twice as often.",
            "Shorter waits can attract passengers.",
            "More people may take the ferry.",
            "The added trips run when people want to travel.",
            "All the new trips run after midnight when demand is low.",
          ],
          [
            "A studio has installed solar panels.",
            "Generating electricity on site can reduce grid purchases.",
            "The studio may pay less for grid power.",
            "The panels receive enough direct light.",
            "A tall office block shades the roof all day.",
          ],
          [
            "The town added a protected bike lane.",
            "Separation from traffic can make cycling feel safer.",
            "More residents may cycle to work.",
            "People can use the lane on their commute.",
            "The lane ends well outside the employment district.",
          ],
          [
            "The garden has planted more flowering herbs.",
            "Nectar can attract bees.",
            "More bees may visit the garden.",
            "The herbs are allowed to bloom.",
            "The herbs are always harvested before they flower.",
          ],
          [
            "The museum introduced a family ticket.",
            "Lower entry costs can encourage family visits.",
            "More families may come this year.",
            "The ticket reduces the price for a typical family.",
            "Most families already qualified for free admission.",
          ],
        ],
        r = memoryDeck(c, "arguments", arr),
        q = n % 5,
        labels = [
          "Identify a premise",
          "Identify the conclusion",
          "Identify an assumption",
          "Identify a counterargument",
          "Which inference would go too far?",
        ],
        answer = [r[0], r[2], r[3], r[4], "The predicted outcome is certain."][
          q
        ];
      return multiple(
        labels[q],
        '<div class="argmap"><span>' +
          r[0] +
          "</span><span>" +
          r[1] +
          "</span><i>↓</i><b>" +
          r[2] +
          "</b></div>",
        answer,
        shuffle(
          [r[0], r[2], r[3], r[4], "The predicted outcome is certain."].filter(
            (x) => x !== answer,
          ),
        ).slice(0, 2),
        { question: labels[q], recap: labels[q] + " · " + r[0] },
      );
    }
    case 39: {
      const deck = read("vocabulary", {}),
        pool = reviewPool(deck);
      const queue = c.memory.reviewQueue || (c.memory.reviewQueue = pool);
      const w = queue.shift();
      return {
        prompt: "Recall the meaning before revealing the reference",
        stim:
          big(w[0]) +
          '<button class="btn secondary compact" data-pronounce>Pronounce word</button>',
        input: "textarea",
        choices: ["Reveal definition"],
        answer: null,
        review:
          w[2] +
          ". Example: " +
          w[4] +
          " Synonym: " +
          w[1] +
          ". Turkish: " +
          w[5] +
          ".",
        selfRate: true,
        reviewWord: w[0],
        condition: "Spaced recall",
        setup(v) {
          v.area.querySelector("[data-pronounce]").onclick = () => speak(w[0]);
          v.ready();
        },
      };
    }
    case 41: {
      const shapes = shuffle(["○", "◇", "△", "□"]).slice(0, 3);
      const direction = pick([1, 2]);
      const step = level >= 3 ? pick([1, 2]) : 0;
      const start = ri(0, 2);
      const tile = (row, column) => shapes[(row + direction * column) % 3]
        .repeat(1 + (start + step * (row + column)) % 3);
      const cells = Array.from({length: 9}, (_, i) =>
        '<span class="matrix-cell">' + (i === 8 ? "?" : pieces(tile(Math.floor(i / 3), i % 3))) + '</span>');
      const correct = tile(2, 2);
      return multiple("Which tile completes the grid?", '<div class="matrix-atlas">' + cells.join("") + '</div>',
        correct, shuffle(shapes.flatMap(shape => [1,2,3].map(n => shape.repeat(n))).filter(x => x !== correct)).slice(0,3),
        {reveal(el,rec){
           const cell=el.querySelector(".matrix-cell:last-child");
           cell.innerHTML=pieces(correct);
           cell.classList.add("od-key");
           el.querySelector(".matrix-atlas").classList.add("od-solved");
           return (rec.correct?"Seal opened":"Missing tile")+" · "+correct;
         },condition: step ? "Shape and count" : "Shape cycle", explanation: "Each row uses the same shape cycle shifted one position down the grid. " +
          (step ? "The symbol counts cycle in both directions across the grid." : "The symbol count stays constant.") + " The missing tile is " + correct + "."});
    }
    case 42: {
      const unit = ri(2, 6), count = ri(2, 4), extra = ri(1, 3);
      const [moon, core] = shuffle(["◇", "○", "△", "□"]);
      const complex = level >= 3;
      const target = complex ? unit * count + extra : unit * count;
      const facts = massBoard(moon, core, count, unit, extra, complex);
      return multiple("How many units balance the final load?", facts, String(target),
        [target - 1, target + 1, target + unit].map(String),
        {reveal: (stim, record) => balanceResult(stim, record, target), condition: complex ? "Two substitutions" : "One substitution", explanation: count + " × " + unit +
          (complex ? " + " + extra : "") + " = " + target + " units."});
    }
    case 40: {
      const cues = {
          "Meta-awareness": [
            "Rest attention on a sound around you.",
            "Notice when you become aware of a thought.",
            "Choose a sound to return to.",
          ],
          "Attentional disengagement": [
            "Notice a thought that is present.",
            "Allow the thought to remain as you notice a sound.",
            "Rest with the sound you selected.",
          ],
          "Detached mindfulness": [
            "Observe a thought as a passing event.",
            "Let it develop without answering it.",
            "Return to the room around you.",
          ],
          "Cognitive defusion": [
            "Bring a familiar thought to mind.",
            "Silently say “I am noticing the thought that…”",
            "Observe how that phrasing feels.",
          ],
          "Emotional non-reactivity": [
            "Notice a feeling at a comfortable intensity.",
            "Describe one physical quality of the feeling.",
            "Choose your next action deliberately.",
          ],
          "Intentional switching": [
            "Attend to a nearby sound.",
            "Move attention to a distant sound.",
            "Return to your first sound.",
          ],
        },
        cue = cues[mode][n % 3],
        len = practice ? 4 : 20;
      const a = reflection(
        "Describe what you noticed, if you wish",
        cue,
        "Notice the difference between an observation and an interpretation. You may return to this cue at any time.",
        { optional: true, condition: mode },
      );
      a.setup = (v) => {
        v.prompt("Steady Observer");
        garden(v,n%3,cue);
        if(!settings.spoken)score(4);
        if (settings.spoken) speak(cue);
        for (let t = 0; t < len; t++)
          v.later(
            t * 1000,
            () =>
              (v.area.querySelector(".countread").textContent = len - t + " s"),
          );
        v.later(len * 1000, () => {
          stopAudio();
          v.prompt(a.prompt);
          v.stim(textStim(cue));
          v.ready();
        });
      };
      return a;
    }
    default:
      throw new Error("Unknown exercise");
  }
}
