import { metrics } from "./metrics.js";
import { artFamily, answerArt, firewallCue, firewallGuide } from "./game-art.js";
import { addTutorialCheck } from "./tutorial.js";
import { labs, settings, read, write, esc, history, dayKey } from "./data.js";
import { buildTrial } from "./trials.js";
import { icon } from "./icons.js";
import { unlock, stopAudio, tone, prepareVoices } from "./sound.js";
import { groups, reviewPool } from "./content.js";
let live = null,
  cancelCurrent = () => {};
export const sessionActive = () => !!live;
export function stopSession() {
  cancelCurrent();
  cancelCurrent = () => {};
  stopAudio();
  live = null;
  document.body.classList.remove("in-session");
}
const totalFor = (id, mode) =>
  id === 30 ? ([20, 50, 100, 120].includes(parseInt(mode, 10)) ? parseInt(mode, 10) : 20) : ({
    3: 30,
    4: 24,
    7: 5,
    9: 99999,
    11: 3,
    21: 16,
    23: 5,
    25: 16,
    26: 12,
    27: 12,
    28: 3,
    31: 1,
    33: 5,
    35: 8,
    37: 3,
    38: 10,
    39: 5,
    40: 3,
  })[id] || 10;
const trim = (s) =>
  s
    .toLocaleLowerCase()
    .trim()
    .replace(/[.!?]+$/, "");
export function launch(game, opt, host, onSave, onExit) {
  stopSession();
  const S = (live = {
    game,
    opt,
    host,
    started: 0,
    trials: [],
    level: 1,
    index: 0,
    practice: true,
    phase: "tutorial",
    memory: {},
    paused: 0,
    streak: 0,
    total: 2,
  });
  document.body.classList.add("in-session");
  window.scrollTo(0, 0);
  const lab = labs[game.lab],
    active = () => S === live,
    finish = () => {
      if (!active()) return;
      if (S.phase === "paused") S.paused += performance.now() - S.pauseAt;
      const s = {
        id:
          globalThis.crypto.randomUUID?.() ||
          String(Date.now()) + "-" + Math.random().toString(36).slice(2),
        date: new Date().toISOString(),
        localDay: dayKey(),
        variant: opt.variant || "",
        stairStreak: S.streak,
        game: game.id,
        mode: opt.mode,
        completed:
          S.trials.length >= S.total ||
          (game.id === 9 &&
            performance.now() - S.started - S.paused >=
              parseInt(opt.mode) * 60000),
        colourCues: settings.colours,
        assessment: opt.assessment || null,
        seconds: Math.max(0, (performance.now() - S.started - S.paused) / 1000),
        trials: S.trials,
        level: S.level,
      };
      stopSession();
      onSave(s);
    };
  const exit = () => {
    stopSession();
    onExit();
  };
  const titlebar = () =>
    '<div class="sessionbar" data-art="' + artFamily(game) + '" data-cover="' + game.id + '"><div><div class="eyebrow" style="--accent:' +
    lab.color +
    '">' +
    icon(lab.icon, 14) +
    lab.name +
    "</div><h1>" +
    game.name +
    '</h1><span class="session-ability">' + esc(game.ability) + '</span></div><div class="session-actions"><a class="btn secondary session-home" href="#/home" data-session-home>' + icon("home", 16) + '<span>Home</span></a><button class="btn secondary" data-session-exit>End session</button></div></div>';
  const goHome = () => {
    stopSession();
    location.hash = "/home";
  };
  const audioRequired = (game.audio && ![26,36].includes(game.id)) || opt.mode.includes("Auditory");
  const hasAudio = audioRequired || game.id === 26 || game.id === 36 || (game.id === 40 && settings.spoken);
  function soundStatus(message) {
    const status = host.querySelector("[data-sound-status]");
    if (status) status.textContent = message;
  }
  async function enableSound() {
    if (!Number(settings.volume)) {
      soundStatus("Game volume is muted. Raise it here to hear the cues.");
      return false;
    }
    if (!(await unlock())) {
      soundStatus("Audio could not start. Tap Test sound to retry, or open NeuroForge in your browser.");
      return false;
    }
    return true;
  }
  function attachSoundCheck() {
    const button = host.querySelector("[data-try], [data-real], [data-resume]");
    if (!hasAudio || !button) return;
    const section = document.createElement("section");
    section.className = "lab-sound-check";
    section.setAttribute("aria-label","Sound check");
    section.innerHTML = '<button type="button" class="btn secondary" data-check-tone>' + icon("volume",16) + 'Test sound</button>' +
      '<label>Game volume <output>' + settings.volume + '%</output><input type="range" min="0" max="100" value="' + settings.volume + '"></label>' +
      '<p role="status" data-sound-status></p>';
    const actions = button.closest(".row-actions") || button;
    actions.before(section);
    const input = section.querySelector("input");
    input.oninput = () => {
      settings.volume = Number(input.value);
      write("settings",settings);
      section.querySelector("output").textContent = input.value + "%";
      soundStatus(settings.volume ? "" : "Game volume is muted.");
    };
    section.querySelector("button").onclick = async () => {
      if (!(await enableSound()) || !active() || !section.isConnected) return;
      stopAudio();
      if(game.id === 4){
        tone(firewallCue.high,.22);
        tone(firewallCue.low,.22,0,"sine",.55);
        soundStatus("High tone first (route), low tone second (wait).");
      }else{
        tone(440,0.28);
        tone(660,0.28,0,"sine",0.4);
        soundStatus("Two test tones. If you didn’t hear them, check media volume and the selected speaker or headphones.");
      }
    };
    if (!settings.volume) soundStatus("Game volume is muted.");
  }
  const wireExit = () => {
    attachSoundCheck();
    host.querySelector("[data-session-home]").onclick = (e) => {
      e.preventDefault();
      if (S.phase === "trial" && !S.practice) { pause(true, true); return; }
      if (S.trials.length && !window.confirm("Return home and discard this unfinished session? Choose End session to save recorded responses instead.")) return;
      goHome();
    };
    host.querySelector("[data-session-exit]").onclick = () => {
      if (S.phase === "trial") pause(true);
      else if (S.trials.length) finish();
      else exit();
    };
  };
  const introHelp =
    {
      1: "A red word can be printed in blue ink. When the cue asks for ink colour, choose Blue.",
      2: "For ← ← → ← ←, choose Right. The middle arrow determines the answer.",
      3: "Press Respond for X. Other letters pass automatically.",
      6: "Check every candidate for the requested colour and shape before reporting the target absent.",
      7: "Remember locations during the highlight. Keep tracking through movement, then select the original targets.",
      11: "Use the source controls to set a comfortable mix. The end-of-phase tone probe is scored separately from your focus.",
      16: "The delay is intentionally unpredictable. Press Respond when the launch signal appears or the tone sounds.",
      21: "Keep looking at the same location. Choose the two digits in the order they appeared.",
      27: "In combined trials, the correct answer includes both the visual shape and the presence or absence of a tone.",
      30: "Choose the node most closely related to the central concept. Use the numbered nodes or keys 1–3. A new concept appears after each response review.",
      39: "Write a definition in your own words. Rate recall after comparing the reference definition.",
    }[game.id] || game.how;
  host.innerHTML =
    titlebar() +
    '<section class="sessionpanel panel tutorial">' +
    badge("Interactive tutorial") +
    '<span class="tutorialicon" style="--accent:' +
    lab.color +
    '">' +
    icon(lab.icon, 36) +
    "</span><h2>" +
    (game.id === 4 ? "How to play Impulse Firewall" : game.ability) +
    "</h2>" +
    (game.id === 4 ? firewallGuide(opt.mode) + '<p>Practise one route and one block before starting the scored waves.</p>' :
      "<p>" + introHelp + "</p>") +
    '<div class="tutorialsteps"><span>1 <b>Practise</b></span>' +
    icon("chev", 12) +
    "<span>2 <b>Train</b></span>" +
    icon("chev", 12) +
    '<span>3 <b>Review</b></span></div><button class="btn primary" data-try>' +
    icon("play", 14) +
    (game.id === 4 ? "Practise the two packets" : "Try practice round") + "</button></section>";
  if(game.id === 4) host.querySelector(".tutorialsteps").remove();
  else addTutorialCheck(host, game, opt.mode);
  wireExit();
  function badge(text) {
    return '<div class="badge">' + esc(text) + "</div>";
  }
  const startBlock = async (practice) => {
    if (!active() || S.phase === "starting") return;
    const previousPhase = S.phase;
    S.phase = "starting";
    if (audioRequired) {
      if (!(await enableSound())) { S.phase = previousPhase; return; }
      try { await prepareVoices(game.id,opt.mode); }
      catch { soundStatus("The spoken cues could not load. Try starting again."); S.phase = previousPhase; return; }
      if (!active()) return;
    }
    S.practice = practice;
    S.memory = {};
    S.index = 0;
    const last = !practice && !opt.assessment && history().find(s => !s.assessment && s.game === game.id && s.mode === opt.mode && (s.variant || "") === (opt.variant || "") && s.trials.some(t=>typeof t.correct==="boolean"));
    S.streak = Math.max(0,Math.min(2,Number(last?.stairStreak)||0));
    S.level = opt.assessment ? 1 : Math.max(1,Math.min(7,Number(last?.level)||Number(settings.level)||1));
    S.total = practice
      ? [7, 11, 23, 28, 31, 33, 35, 37, 39, 40].includes(game.id)
        ? 1
        : game.id === 27
          ? 3
          : 2
      : totalFor(game.id, opt.mode);
    if (hasAudio && !audioRequired && Number(settings.volume) > 0) await unlock();
    if (!active()) return;
    if (game.id === 39) {
      S.total = Math.min(S.total, reviewPool(read("vocabulary", {})).length);
      if (S.total === 0) {
        host.innerHTML =
          titlebar() +
          '<section class="panel tutorial"><h2>Reviews are up to date</h2><p>Your next words become available at their scheduled review time.</p><button class="btn primary" data-back>Return to exercise</button></section>';
        wireExit();
        host.querySelector("[data-back]").onclick = exit;
        return;
      }
    }
    if (!practice) {
      S.started = performance.now();
      S.paused = 0;
    }
    trial();
  };
  host.querySelector("[data-try]").onclick = () => startBlock(true);
  const needsFirewallPractice = game.id === 4 && !history().some(s =>
    s.game === 4 && s.mode === opt.mode && s.variant === opt.variant &&
    s.completed !== false && s.trials.length > 0);
  if (opt.quick && !needsFirewallPractice) {
    const retry = host.querySelector("[data-try]");
    retry.textContent = "Play";
    retry.onclick = () => startBlock(false);
    void startBlock(false);
  }
  function practiceEnd() {
    S.phase = "ready";
    host.innerHTML =
      titlebar() +
      '<section class="sessionpanel panel tutorial">' +
      badge("Practice complete") +
      '<div class="tutorialicon">' +
      icon("check", 32) +
      "</div><h2>Ready for training</h2><p>" +
      game.how +
      '</p><p class="note">' +
      (game.id === 9
        ? opt.mode
        : totalFor(game.id, opt.mode) +
          " " +
          ([11, 37, 40].includes(game.id) ? "phases" : "trials")) +
      " · " +
      esc(opt.mode) +
      ' · Scored session</p><button class="btn primary" data-real>' +
      icon("play", 14) +
      "Start scored session</button></section>";
    wireExit();
    host.querySelector("[data-real]").onclick = () => startBlock(false);
  }
  function next() {
    if (!active()) return;
    S.index++;
    if (
      !S.practice &&
      game.id === 9 &&
      performance.now() - S.started - S.paused >= parseInt(opt.mode) * 60000
    ) {
      finish();
      return;
    }
    if (S.index >= S.total) {
      if (S.practice) practiceEnd();
      else finish();
    } else trial();
  }
  function pause(leaving = false, home = false) {
    if (!active() || S.phase !== "trial") return;
    const snapshot = S.beforeMemory;
    cancelCurrent();
    stopAudio();
    S.phase = "paused";
    S.pauseAt = performance.now();
    host.innerHTML =
      titlebar() +
      '<section class="sessionpanel panel tutorial">' +
      badge("Session paused") +
      "<h2>" +
      (home ? "Return to the main page?" : leaving ? "End this session?" : "Take a break") +
      "</h2><p>" +
      (S.trials.length
        ? "Your " + S.trials.length + " recorded responses can be saved now."
        : "Resume when you are ready. The current trial will restart.") +
      '</p><div class="row-actions"><button class="btn primary" data-resume>Resume training</button><button class="btn secondary" data-end>' +
      (S.trials.length ? "Save and finish" : "Leave session") +
      ' </button><button class="btn secondary" data-discard-home>Return home without saving</button></div></section>';
    wireExit();
    host.querySelector("[data-discard-home]").onclick = goHome;
    host.querySelector("[data-session-exit]").onclick = () =>
      S.trials.length ? finish() : exit();
    host.querySelector("[data-end]").onclick = () => {
      S.trials.length ? finish() : home ? goHome() : exit();
    };
    host.querySelector("[data-resume]").onclick = async (e) => {
      if (!active() || S.phase !== "paused") return;
      const resume = e.currentTarget;
      resume.disabled = true;
      S.phase = "resuming";
      if (audioRequired && !(await enableSound())) {
        S.phase = "paused"; resume.disabled = false; return;
      }
      S.paused += performance.now() - S.pauseAt;
      S.memory = snapshot;
      if (active()) trial();
    };
  }
  function trial() {
    if (!active()) return;
    cancelCurrent();
    stopAudio();
    S.phase = "trial";
    const timers = new Set(),
      controller = new AbortController();
    let settled = false,
      ready = false,
      t0 = 0,
      interval;
    S.beforeMemory = structuredClone(S.memory);
    const t = buildTrial({
      id: game.id,
      mode: opt.mode,
      index: S.index,
      level: S.level,
      practice: S.practice,
      memory: S.memory,
      total: S.total,
      opt,
    });
    if (game.id === 29) S.beforeMemory.reactorOrder = S.memory.reactorOrder;
    if (game.id === 32) S.beforeMemory.editionOrder = S.memory.editionOrder;
    const pacedGames = [1,8,10,15,23,24,26,27,29,30,33,34,36,38];
    if (!S.practice && !opt.assessment && S.level>1 && pacedGames.includes(game.id) && !t.input && t.answer !== null && !t.auto) {
      const words=t.choices.join(" ").split(/\s+/).length;
      t.windowSeconds=Math.ceil((9+words*.55)*(1.12-S.level*.085));
      t.auto=t.windowSeconds*1000;
    }
    const later = (ms, fn) => {
      const timer = setTimeout(() => {
        timers.delete(timer);
        if (active() && !controller.signal.aborted) fn();
      }, ms);
      timers.add(timer);
      return timer;
    };
    const clear = () => {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      clearInterval(interval);
    };
    cancelCurrent = () => {
      controller.abort();
      clear();
      stopAudio();
    };
    const alive = () => active() && !controller.signal.aborted && !settled;
    const runningMetric = metrics(S.trials);
    const liveSummary =
      !S.practice && S.trials.length && ![3, 4, 9, 16].includes(game.id)
        ? '<div class="live-summary"><span>' +
          S.trials.length +
          " recorded</span>" +
          (runningMetric.accuracy === null
            ? ""
            : "<span>" + runningMetric.accuracy + "% accuracy</span>") +
          (runningMetric.median === null
            ? ""
            : "<span>" + runningMetric.median + " ms median</span>") +
          "</div>"
        : "";
    const totalLabel =
      game.id === 9 && !S.practice
        ? Math.max(
            0,
            Math.ceil(
              (parseInt(opt.mode) * 60000 -
                performance.now() +
                S.started +
                S.paused) /
                1000,
            ),
          ) + " s remaining"
        : S.index + 1 + " / " + S.total;
    const progress =
      game.id === 9 && !S.practice
        ? Math.min(
            100,
            (100 * (performance.now() - S.started - S.paused)) /
              (parseInt(opt.mode) * 60000),
          )
        : (100 * S.index) / S.total;
    // Holographic UI: genuine recorded metrics, static decorative mesh.
    const times = S.trials.filter(x=>x.correct && Number.isFinite(x.rt)).slice(-10).map(x=>x.rt);
    const maxRT = Math.max(1,...times), spark = times.length ? `<svg viewBox="0 0 180 52" class="holo-spark" role="img" aria-label="Recent correct reaction times"><path d="M0 13H180M0 39H180" stroke="#243b52" fill="none" stroke-dasharray="2 5"/><polyline points="${times.map((x,i)=>`${times.length===1?90:i*176/(times.length-1)+2},${48-43*x/maxRT}`).join(' ')}" fill="none" stroke="#48d8ff" stroke-width="2"/>${times.map((x,i)=>`<circle cx="${times.length===1?90:i*176/(times.length-1)+2}" cy="${48-43*x/maxRT}" r="2.5" fill="#8dedff"/>`).join('')}</svg>` : '<div class="holo-no-data">Awaiting recorded responses</div>';
    const elapsed = S.started ? Math.max(0,Math.floor((performance.now()-S.started-S.paused)/1000)) : 0;
    const elapsedLabel = String(Math.floor(elapsed/60)).padStart(2,'0')+':'+String(elapsed%60).padStart(2,'0');
    const acc = runningMetric.accuracy;
    const leftHud = `<div class="holo-rail holo-left"><div class="holo-card"><small>◉ &nbsp; TRIAL PROGRESS</small><strong>${esc(totalLabel)}</strong><div class="holo-meter"><i style="width:${progress}%"></i></div><small>DIFFICULTY LEVEL</small><b>${S.level} / 7</b></div><div class="holo-card"><small>ϟ &nbsp; MEDIAN REACTION</small><strong>${runningMetric.median ?? '—'} <em>ms</em></strong>${spark}<small>LAST 10 CORRECT RESPONSES</small></div><div class="holo-card"><small>◎ &nbsp; ACCURACY</small><div class="holo-accuracy"><span style="--pct:${acc??0}%">${acc===null?'—':acc+'%'}</span><b>${runningMetric.n} scored<br><small>this session</small></b></div></div></div>`;
    const rightHud = `<div class="holo-rail holo-right"><div class="holo-card arc-focus-card"><img src="${globalThis.NeuroforgeWorkspace.cover(game, NFassets)}" alt=""><small>TRAINING FOCUS</small><b>${esc(game.ability)}</b></div><div class="holo-card"><small>SESSION STATUS</small><strong>${elapsedLabel}</strong><small>ELAPSED AT TRIAL START</small><div class="holo-meter"><i style="width:${progress}%"></i></div><b>${Math.round(progress)}% complete</b></div><div class="holo-card"><small>TRAINING MODE</small><b>${esc(opt.mode)}</b><small>${S.practice?'PRACTICE · UNSCORED':opt.assessment?'BASELINE ASSESSMENT':'ACTIVE SESSION'}</small></div></div>`;
    const runChain = game.id<=10 && !S.practice && !opt.assessment
      ? '<div class="attention-chain"><span>Current chain</span><strong>'+globalThis.NeuroforgeProgress.chain(S.trials).current+'</strong></div>' : "";
    const levelGoal = !S.practice && !opt.assessment && t.answer !== null && S.level < 7
      ? `<div class="arc-level"><b>Next level · ${S.streak}/3 correct in a row</b><span class="arc-level-dots" aria-hidden="true">${[0,1,2].map(i=>'<i class="'+(i<S.streak?'lit':'')+'"></i>').join("")}</span></div>` : "";
    host.innerHTML =
      titlebar() +
      '<section class="sessionpanel panel exercise-screen" data-world="'+artFamily(game)+'" data-game="'+game.id+'" style="--exercise-accent:' + lab.color + '"><div class="sessionmeta">' +
      badge(
        S.practice
          ? "Unscored practice"
          : opt.assessment
            ? "Baseline assessment"
            : "Training session",
      ) +
      '<span class="mono">' +
      (game.id === 9 && !S.practice ? '' : 'Trial ') + totalLabel +
      '</span><button class="small-link" data-pause><i class="pause-symbol" aria-hidden="true"></i>Pause</button></div><div class="progressline"><i style="width:' +
      progress +
      '%"></i></div><div class="arena' + (t.input || [11,23,33,36,40].includes(game.id) ? ' reading-arena' : ' decision-arena') + '"><h2 id="prompt">' +
      (t.focusBadge ? '<span class="' + esc(t.focusBadge.style) + '">' + esc(t.focusBadge.label) + '</span> ' : '') +
      esc(t.prompt) +
      '</h2><div id="stim">' +
      (t.stim || "") +
      '</div><div id="responses"' + (t.showControlsBeforeSignal ? '' : ' hidden') + '>' +
      (t.input
        ? '<textarea id="written-response" aria-label="Your response" rows="4" placeholder="Write your response here…"></textarea><div id="word-count"></div>'
        : "") +
      '<div class="response-title">' + (t.input ? 'Submit response' : t.choices.length === 1 ? 'Response' : 'Choose an answer') + '</div><div class="choicebar">' +
      t.choices
        .map(
          (s, i) =>
            '<button class="choice" data-choice="' +
            i +
            '"><span class="key">' +
            (i + 1) +
            "</span>" +
            '<span class="answer-content">' + answerArt(game,s) + '</span>' +
            "</button>",
        )
        .join("") +
      '</div>' +
      (!t.input && !t.check && t.choices.length >= 2
        ? '<p class="swipe-hint">' + (t.choices.length === 2
          ? 'Swipe left or right to choose'
          : 'Tap an answer or swipe its card') + '</p>'
        : '') +
      '</div><div class="trialmessage" role="status"></div><div class="trialtime"></div>' + leftHud + rightHud + '</div>' +
      levelGoal + runChain + liveSummary +
      '</section><p class="sessionnote' + (t.input ? '' : ' keyboard-note') + '">' +
      (t.input
        ? (globalThis.NeuroforgeAccounts.user ? "Written responses are saved to your training account." : "Written responses are saved in this browser.")
        : "Use the response buttons" +
          (t.choices.length === 1
            ? " or the space bar."
            : " or the corresponding number keys.")) +
      "</p>";
    wireExit();
    host.querySelector("[data-pause]").onclick = () => pause();
    const area = host.querySelector(".arena"),
      msg = area.querySelector(".trialmessage"),
      response = area.querySelector("#responses"),
      written = area.querySelector("textarea");
    if (written)
      written.oninput = () => {
        area.querySelector("#word-count").textContent =
          written.value.trim().split(/\s+/).filter(Boolean).length +
          " words" +
          (t.maxWords ? " / " + t.maxWords : "");
      };
    const view = {
      area,
      alive,
      later,
      stim: (html) => {
        if (alive()) area.querySelector("#stim").innerHTML = html;
      },
      prompt: (s) => {
        if (alive()) area.querySelector("#prompt").textContent = s;
      },
      resetTime: () => (t0 = performance.now()),
      startSignalWindow: (ms) => {
        area.querySelector(".trialtime").textContent = "Response window · " + (ms / 1000).toFixed(1) + " s";
        later(ms, () => { t.expired = true; choose(-1, true); });
      },
      choose: (i) => choose(i),
      ready: () => {
        if (!alive() || ready) return;
        ready = true;
        t0 = performance.now();
        if (response.hidden) response.hidden = false;
        if (written) written.focus({ preventScroll: true });
        if (t.windowSeconds) area.querySelector(".trialtime").textContent="Response window · "+t.windowSeconds+" s";
        if (t.auto) later(t.auto, () => choose(-1, true));
        if (t.wordLimitTime) {
          const limit = t.wordLimitTime * 1000;
          area.querySelector(".trialtime").textContent = t.wordLimitTime + " s";
          interval = setInterval(() => {
            const out = area.querySelector(".trialtime");
            if (out)
              out.textContent =
                Math.max(
                  0,
                  Math.ceil((limit - performance.now() + t0) / 1000),
                ) + " s";
          }, 150);
          later(limit, () => choose(0, true));
        }
      },
    };
    function choose(i, auto = false) {
      if (!alive() || !ready) return;
      if (t.advance && !t.advance(i, view)) return;
      const typed = written?.value.trim() || "";
      if (written && !typed && !t.optional && !auto) {
        msg.textContent = "Enter a response to continue.";
        written.focus();
        return;
      }
      const wordN = typed.split(/\s+/).filter(Boolean).length;
      if (t.maxWords && wordN > t.maxWords) {
        msg.textContent = "Use up to " + t.maxWords + " words.";
        return;
      }
      if (
        t.oneSentence &&
        typed.split(/[.!?]+\s*/).filter(Boolean).length > 1
      ) {
        msg.textContent = "Combine your explanation into one sentence.";
        return;
      }
      const timedOut = i < 0 && (t.expired || t.windowSeconds);
      const invalid = timedOut ? "" : t.validate?.();
      if (invalid) {
        msg.textContent = invalid;
        return;
      }
      const rt = Math.round(performance.now() - t0),
        ok = t.answer === null ? null : timedOut ? false : t.check ? t.check(i) : i === t.answer;
      settled = true;
      clear();
      stopAudio();
      const rec = {
        correct: ok,
        rt: i < 0 || ok === null ? null : rt,
        choice: i < 0 ? (t.expired || t.windowSeconds ? "Time expired" : "Withheld") : t.choices[i],
        label: game.ability,
        elapsed: S.started ? Math.max(0, Math.round(performance.now() - S.started - S.paused)) : 0,
        level: S.level,
      };
      for (const k of [
        "condition",
        "ruleType",
        "location",
        "size",
        "question",
        "target",
        "readMs",
        "listenMs",
        "words",
        "lag",
        "t1",
        "t2",
        "word",
      ])
        if (t[k] !== undefined) rec[k] = t[k];
      if (t.condition === "Combined") {
        rec.visualCorrect = String(rec.choice).startsWith(t.shapeAnswer);
        rec.audioCorrect = String(rec.choice).endsWith(t.audioAnswer);
      }
      if (t.lag) {
        const [a, b] = String(rec.choice).split(" · ").map(Number);
        rec.firstCorrect = a === t.t1;
        rec.secondCorrect = b === t.t2;
      }
      if (t.oldAnswer !== undefined)
        rec.perseverative =
          t.condition === "Revised rule" && !ok && t.oldAnswer === i;
      if (t.annotate) rec.note = t.expired ? "Missed signal" : t.annotate(rt);
      if (typed) rec.response = typed;
      t.onAnswer?.(ok);
      t.onText?.(typed);
      if (ok === false && t.word && !S.practice) {
        const deck = read("vocabulary", {});
        deck[t.word] = { ...deck[t.word], due: Date.now(), days: 0 };
        write("vocabulary", deck);
      }
      if (!S.practice) {
        S.trials.push(rec);
        if (!opt.assessment && typeof ok === "boolean") {
          S.streak = ok ? S.streak + 1 : 0;
          if (S.streak >= 3) {
            S.level = Math.min(7, S.level + 1);
            S.streak = 0;
          } else if (!ok) S.level = Math.max(1, S.level - 1);
        }
      }
      const leveledUp = !S.practice && !opt.assessment && S.level > rec.level;
      const milestone = leveledUp ? 'Level up · Level ' + S.level : '';
      if (leveledUp) {
        const goal = host.querySelector(".arc-level");
        if (goal) goal.innerHTML = '<b>' + milestone + '</b>';
      }
      S.phase = "feedback";
      const pauseButton = host.querySelector("[data-pause]");
      if (pauseButton) pauseButton.disabled = true;
      if (t.reveal) {
        const outcome = t.reveal(area.querySelector("#stim"), rec);
        const explanation = S.practice && t.explanation ? '<small>' + esc(t.explanation) + '</small>' : '';
        response.innerHTML = '<div class="scene-result" role="status"><b>' +
          esc(outcome) + '</b>' + (milestone ? '<small>' + esc(milestone) + '</small>' : '') + explanation + '</div>';
        const practiceDelay = S.practice && auto ? t.practiceTimeoutFeedbackMs : undefined;
        if ((S.practice && practiceDelay === undefined) || t.manualContinue) {
          response.insertAdjacentHTML("beforeend", '<button class="btn primary" data-next>Continue ' + icon("arrow",14) + '</button>');
          response.querySelector("[data-next]").onclick = next;
          response.querySelector("[data-next]").focus({preventScroll:true});
        } else {
          later(practiceDelay ?? (opt.assessment ? 400 : t.feedbackMs ?? 1050), next);
        }
        return;
      }
      if (game.id === 11) {
        area.innerHTML =
          '<div class="feedback">' +
          badge("Listening probe") +
          "<h2>" +
          (ok ? "Correct identification" : "Probe review") +
          "</h2><p>The probe contained " +
          esc(t.choices[t.answer].toLowerCase()) +
          '.</p><label class="field">What did you notice about your attention? (optional)<textarea rows="2" aria-label="Listening observation"></textarea></label><button class="btn primary" data-next>Continue</button></div>';
        area.querySelector("[data-next]").onclick = () => {
          rec.response = area.querySelector("textarea").value.trim();
          next();
        };
        return;
      }
      if (t.review || t.fluency) {
        review(t, rec, typed);
        return;
      }
      const show =
        !auto && (S.practice || [25, 26, 29, 30, 32, 33, 34, 38].includes(game.id));
      if (show) {
        const comparison = !ok && i >= 0 && t.answer >= 0 && !t.check && t.choices.length > 1
          ? '<div class="answer-review"><div><small>Your answer</small><b>' + answerArt(game, t.choices[i]) +
            '</b></div><div><small>Correct answer</small><b>' + answerArt(game, t.choices[t.answer]) + '</b></div></div>'
          : "";
        area.innerHTML =
          '<div class="feedback ' +
          (ok ? "correct" : "incorrect") +
          '">' +
          icon(ok ? "check" : "repeat", 28) +
          "<h2>" +
          (milestone || (ok ? "Correct response" : "Review the response")) +
          "</h2>" + comparison + "<p>" +
          esc(
            t.explanation ||
              (ok
                ? "You followed the current rule."
                : t.answer < 0
                  ? "This trial called for withholding your response."
                  : "The expected response was " + t.choices[t.answer] + "."),
          ) +
          '</p><button class="btn primary" data-next>Continue ' +
          icon("arrow", 14) +
          "</button></div>";
        area.querySelector("[data-next]").onclick = next;
      } else {
        response.querySelectorAll("button").forEach((b) => {
          b.disabled = true;
          if (Number(b.dataset.choice) === i) b.classList.add(ok ? "answer-hit" : "answer-miss");
        });
        msg.textContent = ok
          ? milestone || "Correct"
          : rec.note ||
            (i < 0 && t.answer >= 0
              ? "Missed response"
              : t.target === false
                ? "False alarm"
                : "Incorrect response");
        later(S.practice ? 750 : 400, next);
      }
    }
    function review(t, rec, typed) {
      if (t.fluency) {
        const words = typed
            .toLocaleLowerCase()
            .split(/[,;\n\s]+/)
            .map(trim)
            .filter(Boolean),
          distinct = [...new Set(words)],
          f = t.fluency,
          known = new Set(
            Object.values(groups)
              .flatMap((group) =>
                Object.values(group).flatMap((s) => s.split(" ")),
              )
              .concat([
                "sea",
                "sky",
                "sun",
                "star",
                "stone",
                "sand",
                "sit",
                "sing",
                "song",
                "sleep",
                "spring",
                "stay",
                "school",
                "story",
                "small",
                "smile",
                "science",
              ]),
          ),
          valid = (w) =>
            f.letter
              ? w.startsWith("s") &&
                (known.has(w) || f.accepted[f.category]?.includes(w))
              : Object.hasOwn(f.dict, w) || f.accepted[f.category]?.includes(w);
        const unknown = distinct.filter((w) => !valid(w)),
          repeats = words.length - distinct.length;
        area.innerHTML =
          '<div class="feedback"><h2>Review your words</h2><p>' +
          distinct.filter(valid).length +
          " dictionary matches · " +
          repeats +
          " repetitions.</p>" +
          (unknown.length
            ? "<p>Confirm additional valid entries for " +
              esc(f.category) +
              '.</p><div class="fluencychecks">' +
              unknown
                .map(
                  (w) =>
                    '<label><input type="checkbox" value="' +
                    esc(w) +
                    '" ' +
                    (f.letter && !w.startsWith("s") ? "disabled" : "") +
                    ">" +
                    esc(w) +
                    "</label>",
                )
                .join("") +
              "</div>"
            : "") +
          '<button class="btn primary" data-next>Save review</button></div>';
        area.querySelector("[data-next]").onclick = () => {
          const added = [...area.querySelectorAll("input:checked")].map(
            (el) => el.value,
          );
          const allowed = distinct.filter((w) => valid(w) || added.includes(w));
          let sw = 0,
            prev = "";
          allowed.forEach((w) => {
            const cl = f.dict[w];
            if (cl && prev && cl !== prev) sw++;
            if (cl) prev = cl;
          });
          rec.wordCount = allowed.length;
          rec.repetitions = repeats;
          rec.switches = sw;
          rec.clusters = allowed.length && !f.letter ? sw + 1 : 0;
          rec.note = allowed.length + " valid words, " + repeats + " repeats";
          if (!S.practice) {
            f.accepted[f.category] = [
              ...new Set([...(f.accepted[f.category] || []), ...added]),
            ];
            write("acceptedWords", f.accepted);
          }
          next();
        };
        return;
      }
      if (t.rubric) {
        const dimensions = [
          "Meaning",
          "Grammar",
          "Naturalness",
          "Vocabulary",
          "Nuance",
        ];
        area.innerHTML =
          '<div class="feedback">' +
          badge("Translation review") +
          "<blockquote>" +
          esc(typed) +
          "</blockquote><p>" +
          esc(t.review) +
          '</p><div class="rubric">' +
          dimensions
            .map(
              (d) =>
                "<label>" +
                d +
                '<select data-dimension="' +
                d +
                '"><option value="">Rate</option>' +
                [1, 2, 3, 4, 5]
                  .map((v) => "<option>" + v + "</option>")
                  .join("") +
                "</select></label>",
            )
            .join("") +
          '</div><p class="note">1 = needs revision · 5 = fully satisfied</p><button class="btn primary" data-rate-all>Save self-assessment</button></div>';
        area.querySelector("[data-rate-all]").onclick = () => {
          const scores = [...area.querySelectorAll("[data-dimension]")];
          if (scores.some((el) => !el.value)) {
            area.querySelector(".note").textContent =
              "Choose a rating for each dimension.";
            return;
          }
          rec.rubric = Object.fromEntries(
            scores.map((el) => [el.dataset.dimension, Number(el.value)]),
          );
          rec.note = "Reviewed five dimensions";
          next();
        };
        return;
      }
      area.innerHTML =
        '<div class="feedback">' +
        badge("Guided review") +
        "<h2>" +
        (t.reviewWord
          ? "Recall review"
          : t.selfRate
            ? "Review your response"
            : "Reflect on your response") +
        "</h2>" +
        (typed ? "<blockquote>" + esc(typed) + "</blockquote>" : "") +
        "<p>" +
        esc(t.review) +
        "</p>" +
        (t.selfRate
          ? '<div class="eyebrow">SELF-RATING</div><div class="row-actions">' +
            ["Needs review", "Partial", "Confident"]
              .map(
                (x, i) =>
                  '<button class="btn secondary" data-rate="' +
                  i +
                  '">' +
                  x +
                  "</button>",
              )
              .join("") +
            "</div>"
          : '<button class="btn primary" data-next>Continue ' +
            icon("arrow", 14) +
            "</button>") +
        "</div>";
      area.querySelectorAll("[data-rate]").forEach(
        (b) =>
          (b.onclick = () => {
            const score = +b.dataset.rate;
            rec.note = "Self-rating · " + b.textContent;
            rec.selfRating = score;
            if (t.reviewWord && !S.practice) {
              const deck = read("vocabulary", {}),
                old = deck[t.reviewWord]?.days || 0,
                days = score === 0 ? 0 : score === 1 ? 1 : Math.max(2, old * 2);
              deck[t.reviewWord] = {
                days,
                due: Date.now() + (days ? days * 86400000 : 600000),
              };
              write("vocabulary", deck);
            }
            next();
          }),
      );
      if (area.querySelector("[data-next]"))
        area.querySelector("[data-next]").onclick = next;
    }
    area
      .querySelectorAll("[data-choice]")
      .forEach((b) => (b.onclick = () => choose(+b.dataset.choice)));
    if (t.showControlsBeforeSignal) {
      // A press begun on the fixation mark must not score when released on the letter.
      let earlyPress = false;
      response.addEventListener("pointerdown", () => { earlyPress = !ready; });
      response.addEventListener("click", event => {
        if (earlyPress && event.detail > 0) event.stopPropagation();
      }, true);
    }
    // Horizontal gestures leave vertical scrolling and interactive stimuli alone.
    if (!t.input && !t.check && t.choices.length >= 2) {
      area.classList.add("swipe-enabled");
      let gesture = null;
      area.addEventListener("pointerdown", (event) => {
        if (event.pointerType !== "touch" || !ready || !alive()) return;
        const target = event.target;
        const card = target.closest("[data-choice]");
        if (target.closest("input, textarea, select, a, [data-orb], [data-node], [data-word]") ||
            (target.closest("button") && !card)) return;
        if (!card && (t.choices.length !== 2 || !target.closest("#stim"))) return;
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY,
          choice: card ? Number(card.dataset.choice) : null };
      }, { signal: controller.signal });
      const clearPreview = () => area.querySelector(".swipe-candidate")?.classList.remove("swipe-candidate");
      area.addEventListener("pointermove", (event) => {
        if (!gesture || gesture.id !== event.pointerId) return;
        const dx = event.clientX - gesture.x;
        const dy = event.clientY - gesture.y;
        clearPreview();
        if (Math.abs(dx) < 20 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        const index = t.choices.length === 2 ? Number(dx > 0) : gesture.choice;
        area.querySelector('[data-choice="' + index + '"]')?.classList.add("swipe-candidate");
      }, { signal: controller.signal });
      area.addEventListener("pointercancel", () => { gesture = null; clearPreview(); }, { signal: controller.signal });
      area.addEventListener("pointerup", (event) => {
        if (!gesture || gesture.id !== event.pointerId) return;
        const dx = event.clientX - gesture.x;
        const dy = event.clientY - gesture.y;
        const current = gesture;
        clearPreview();
        gesture = null;
        if (Math.abs(dx) < 55 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
        const choice = t.choices.length === 2 ? (dx < 0 ? 0 : 1) : current.choice;
        if (choice !== null) choose(choice);
      }, { signal: controller.signal });
    }
    document.addEventListener(
      "keydown",
      (e) => {
        if (t.showControlsBeforeSignal && !ready &&
            ((e.key === " " && e.target === document.body) ||
             ([" ", "Enter"].includes(e.key) && e.target.closest("[data-choice]")))) {
          e.preventDefault();
        }
        if (
          !alive() ||
          !ready ||
          e.repeat ||
          e.altKey ||
          e.ctrlKey ||
          e.metaKey ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)
        )
          return;
        let i = +e.key - 1;
        if (e.key === " " && t.choices.length === 1) i = 0;
        if (Number.isInteger(i) && i >= 0 && i < t.choices.length) {
          e.preventDefault();
          choose(i);
        }
      },
      { signal: controller.signal },
    );
    document.addEventListener(
      "visibilitychange",
      () => {
        if (document.hidden && alive()) pause();
      },
      { signal: controller.signal },
    );
    if (audioRequired) window.addEventListener("nf-audio-interrupted", () => {
      if (alive() && S.phase === "trial") pause();
    }, {signal:controller.signal});
    if (t.setup) t.setup(view);
    else view.ready();
  }
}
