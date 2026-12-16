import { bindChoiceControls } from "./choice-controls.js";
import { roundStats, stageStyle, voyages } from "./stages.js";
import { artFamily, answerArt, firewallCue, firewallGuide } from "./game-art.js";
import { addTutorialCheck } from "./tutorial.js";
import { labs, settings, read, write, esc, history, dayKey } from "./data.js";
import { signalSchedule, totalFor } from "./races.js";
import { ghostHud } from "./race-view.js";
import { buildTrial, shuffle } from "./trials.js";
import { icon } from "./icons.js";
import { unlock, stopAudio, tone, prepareVoices, accent } from "./sound.js";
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
const fluencyWords = text => text.toLocaleLowerCase().split(/[,;\n\s]+/).map(trim).filter(Boolean);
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
        ...(opt.ghost && !S.practice ? {ghostId:opt.ghost.id} : {}),
        stairStreak: S.streak,
        game: game.id,
        ...(game.id===16 ? {ship:opt.ship,engine:opt.engine} : {}),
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
  const theme = stageStyle(game.id);
  const {cardArt, cardPalette} = globalThis.NeuroforgeWorkspace;
  const palette = cardPalette(game.id);
  const emblem = game.id === 2 ? "" : `<div class="session-emblem" aria-hidden="true"
    style="--card-primary:${palette.primary};--card-secondary:${palette.secondary}">${cardArt(game, true)}</div>`;
  const titlebar = () =>
    '<div class="sessionbar" style="' + theme + '" data-art="' + artFamily(game) + '" data-cover="' + game.id + '"><div><div class="eyebrow" style="--accent:' +
    lab.color +
    '">' +
    icon(lab.icon, 14) +
    (game.id === 2 ? "Echo Array Observatory" : lab.name) +
    "</div><h1>" +
    game.name +
    '</h1><span class="session-ability">' + esc(game.ability) + '</span></div>' + emblem + '<div class="session-actions"><a class="btn secondary session-home" href="#/home" data-session-home>' + icon("home", 16) + '<span>Home</span></a><button class="btn secondary" data-session-exit>End session</button></div></div>';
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
    if (!settings.voice && (opt.mode==="Auditory Stroop" || game.id===15 && opt.mode==="Speech")) {
      soundStatus("Voice is muted. Raise Voice in Settings to hear spoken cues.");return false;
    }
    if (game.id === 13 && !settings.stereo) {
      soundStatus("Enable stereo to hear which side the signal comes from.");
      return false;
    }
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
      (game.id === 13 && !settings.stereo ? '<button class="btn secondary" data-stereo>Enable stereo</button>' : '') +
      '<p role="status" data-sound-status></p>';
    const stereo = section.querySelector("[data-stereo]");
    if (stereo) stereo.onclick = () => {
      settings.stereo = true;
      write("settings",settings);
      stereo.remove();
      soundStatus("Stereo enabled. Test the left and right channels with headphones.");
    };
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
      if(game.id === 13){
        tone(440,0.3,-1);
        tone(440,0.3,1,"sine",0.65);
        soundStatus("Left ear first, then right. Check your headphones if both sound the same.");
      }else if(game.id === 4){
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
      2: opt.mode === "Compass" ? "For ← ← ↑ ← ←, choose Up. Use any arrow key, tap a direction, or swipe on the scope." : "For ← ← → ← ←, choose Right. The middle arrow determines the answer.",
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
  else {
    const tutorialControls = new AbortController();
    cancelCurrent = () => tutorialControls.abort();
    addTutorialCheck(host, game, opt.mode, tutorialControls.signal);
  }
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
    if (opt.ghost && !practice) S.memory.ghostSignals = signalSchedule(opt.ghost,shuffle);
    const last = !practice && !opt.assessment && history().find(s => !s.assessment && !s.ghostId && s.game === game.id && s.mode === opt.mode && (s.variant || "") === (opt.variant || "") && s.trials.some(t=>typeof t.correct==="boolean"));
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
    const ghostTrial = !S.practice && opt.ghost?.trials[S.index];
    if (ghostTrial) S.level = ghostTrial.level;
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
    if (game.id === 4) S.beforeMemory.firewallWaves = S.memory.firewallWaves;
    if (game.id === 29) S.beforeMemory.reactorOrder = S.memory.reactorOrder;
    if (game.id === 32) S.beforeMemory.editionOrder = S.memory.editionOrder;
    const pacedGames = [1,8,10,15,23,24,26,27,29,30,33,34,36,38];
    if (!S.practice && !opt.assessment && S.level>1 && pacedGames.includes(game.id) && !t.input && t.answer !== null && !t.auto) {
      const words=t.choices.join(" ").split(/\s+/).length;
      t.windowSeconds=ghostTrial?.windowSeconds ?? Math.ceil((9+words*.55)*(1.12-S.level*.085));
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
    const measured = t.answer !== null;
    const path=voyages[game.id];
    const phase=Math.min(2,Math.floor(S.index*3/S.total));
    const hits=S.trials.filter(r=>r.correct).length;
    const journey=path?`<div class="od-chart"><b>${path[phase+1]}</b>
      <i aria-hidden="true">${[0,1,2].map(i=>`<em class="${i<=phase?"on":""}"></em>`).join("")}</i>
      <span>${S.practice?"Practice":game.id===40?"Garden walk":game.id===12?hits*350+" m":game.id===41?hits+" seals":game.id===14?hits+" tracks":game.id===20?hits+" scans":game.id===7?hits+" crossings":game.id===42?hits+" orbits":hits+" cells"}</span></div>`:"";
    const scenic = ![2,3,6,16,17,18,19,29,32].includes(game.id);
    const drawStats = () => ghostTrial ? ghostHud(S) : roundStats(S, measured);
    host.innerHTML =
      titlebar() +
      '<section class="sessionpanel panel exercise-screen' + (path ? " scenic od-game" : scenic ? " scenic" : "") + '" data-world="'+artFamily(game)+'" data-game="'+game.id+'" style="' + theme + ';--exercise-accent:' + lab.color + '"><div class="sessionmeta">' +
      badge(S.practice ? "Practice" : opt.assessment ? "Assessment" : opt.mode === "Standard" ? game.ability : opt.mode) +
      '<span class="mono">' +
      (game.id === 9 && !S.practice ? '' : 'Trial ') + totalLabel +
      '</span><button class="small-link" data-pause><i class="pause-symbol" aria-hidden="true"></i>Pause</button></div><div class="progressline"><i style="width:' +
      progress +
      '%"></i></div><div class="arena' + (t.input || [11,23,33,36,40].includes(game.id) ? ' reading-arena' : ' decision-arena') + '">' + journey + '<h2 id="prompt">' +
      (t.focusBadge ? '<span class="' + esc(t.focusBadge.style) + '">' + esc(t.focusBadge.label) + '</span> ' : '') +
      esc(t.prompt) +
      '</h2><div id="stim">' +
      (t.stim || "") +
      '</div><div id="responses"' + (t.showControlsBeforeSignal ? '' : ' hidden') + '>' +
      (t.input
        ? '<textarea id="written-response" aria-label="Your response" rows="4" placeholder="Write your response here…"></textarea><div id="word-count"></div>'
        : "") +
      '<div class="response-title">' + (t.compass ? 'Press an arrow key, tap a direction, or swipe the scope' : t.input ? 'Submit response' : t.choices.length === 1 ? 'Response' : t.choices.length === 2 ? 'Use ← or →, or swipe toward your answer' : 'Choose an answer') + '</div><div class="choicebar">' +
      t.choices
        .map(
          (s, i) =>
            '<button class="choice" data-choice="' +
            i +
            '"><span class="key">' +
            (i + 1) +
            "</span>" +
            '<span class="answer-content">' + (t.compass ? esc(s) : answerArt(game,s)) + '</span>' +
            "</button>",
        )
        .join("") +
      '</div>' +
      (!t.input && !t.check && t.choices.length > 2
        ? '<p class="swipe-hint">Tap an answer or swipe its card</p>' : '') +
      '</div><div class="trialmessage" role="status"></div><div class="trialtime"></div></div><div class="round-footer">' + drawStats() + '</div>' +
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
        if (t.fluency) {
          const words = fluencyWords(written.value);
          const count = new Set(words).size;
          area.querySelector("#word-count").textContent = count + " unique · " + (words.length-count) + " repeated";
          return;
        }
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
        if (t.windowSeconds) {
          const clock = area.querySelector(".trialtime");
          const showTime = () => {
            const seconds = Math.max(0, Math.ceil(t.windowSeconds - (performance.now()-t0)/1000));
            clock.textContent = seconds+" s remaining";
          };
          showTime();
          interval = setInterval(showTime, 250);
        }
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
        "windowSeconds",
        "condition",
        "lead",
        "flankerRow",
        "formation",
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
      if (ok === false && !t.check && !t.advance && t.choices.length > 1 && Number.isInteger(t.answer) && t.answer >= 0) {
        rec.expected = t.choices[t.answer];
        rec.recap = t.recap || t.word || t.prompt;
      }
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
      if (t.fluency) rec.condition = t.fluency.category;
      if (typed) rec.response = typed;
      t.onAnswer?.(ok, area);
      if (!hasAudio && !opt.assessment && ok!==null && game.id!==9) accent(ok?"hit":"miss",0,game.lab);
      t.onText?.(typed);
      if (ok === false && t.word && !S.practice) {
        const deck = read("vocabulary", {});
        deck[t.word] = { ...deck[t.word], due: Date.now(), days: 0 };
        write("vocabulary", deck);
      }
      if (!S.practice) {
        S.trials.push(rec);
        if (!opt.assessment && !ghostTrial && typeof ok === "boolean") {
          S.streak = ok ? S.streak + 1 : 0;
          if (S.streak >= 3) {
            S.level = Math.min(7, S.level + 1);
            S.streak = 0;
          } else if (!ok) S.level = Math.max(1, S.level - 1);
        }
      }
      const leveledUp = !S.practice && !opt.assessment && S.level > rec.level;
      const milestone = leveledUp ? 'Level up · Level ' + S.level : '';
      host.querySelector(".round-footer").innerHTML = drawStats();
      const bar = host.querySelector(".progressline i");
      if (game.id !== 9) bar.style.width = (100 * (S.index + 1) / S.total) + "%";
      S.phase = "feedback";
      const pauseButton = host.querySelector("[data-pause]");
      if (pauseButton) pauseButton.disabled = true;
      if (t.reveal) {
        const outcome = t.reveal(area.querySelector("#stim"), rec);
        const explanation = S.practice && t.explanation ? '<small>' + esc(t.explanation) + '</small>' : '';
        response.innerHTML = '<div class="scene-result" role="status"><b>' +
          esc(outcome) + '</b>' + (milestone ? '<small>' + esc(milestone) + '</small>' : '') + explanation + '</div>';
        const practiceDelay = S.practice && auto ? t.practiceTimeoutFeedbackMs : undefined;
        if (t.fork) {
          response.insertAdjacentHTML("beforeend",'<div class="nf-fork"><strong>Which lead will you follow?</strong>'+
            t.fork.labels.map((label,k)=>'<button type="button" class="btn secondary" data-lead="'+k+'">'+esc(label)+'</button>').join("")+'</div>');
          const buttons=[...response.querySelectorAll("[data-lead]")];
          let selected=false;
          for(const b of buttons)b.onclick=()=>{
            if(selected||!active())return;
            selected=true;t.fork.choose(+b.dataset.lead);next();
          };
          bindChoiceControls(area,buttons,()=>active()&&!selected,controller.signal);
          buttons[0].focus({preventScroll:true});
          return;
        }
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
        if (!ok && rec.expected) response.querySelector('[data-choice="' + t.answer + '"]')?.classList.add("answer-key");
        msg.textContent = ok
          ? milestone || (i >= 0 ? "Correct · " + rt + " ms" : "Correct")
          : rec.note ||
            (i < 0 && t.answer >= 0
              ? "Missed response"
              : t.target === false
                ? "False alarm"
                : rec.expected && rec.expected.length <= 32 ? "Answer · " + rec.expected : "Incorrect response");
        later(S.practice ? 750 : 400, next);
      }
    }
    function review(t, rec, typed) {
      if (t.fluency) {
        const words = fluencyWords(typed),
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
              ? w.startsWith(f.category.toLowerCase()) &&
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
                    (f.letter && !w.startsWith(f.category.toLowerCase()) ? "disabled" : "") +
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
    if (!t.input && (t.choices.length === 2 || (!t.check && t.choices.length > 2))) {
      const buttons = [...response.querySelectorAll("[data-choice]")];
      bindChoiceControls(area, buttons, () => alive() && ready && !response.hidden, controller.signal, {tapOnRelease:game.id === 2, compass:t.compass});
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
        if (e.key === " " && e.target.closest(".orb")) return;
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
