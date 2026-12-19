import {gameBar,updateProgress} from "./game-frame.js";
import { courses } from "./campaign.js";
import { expeditionScreen, expeditionStats, showOutcome } from "../expeditions/view.js";
import { flightScreen, flightStats } from "../raceway/flight.js";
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
        completed: S.studioComplete ?? (
          S.trials.length >= S.total ||
          (game.id === 9 &&
            performance.now() - S.started - S.paused >=
              parseInt(opt.mode) * 60000)),
        colourCues: settings.colours,
        assessment: opt.assessment || null,
        seconds: S.duration ?? Math.max(0, (performance.now() - S.started - S.paused) / 1000),
        trials: S.trials,
        level: S.level,
      };
      if (S.pendingDeck) {
        // Only commit the words answered here, leaving newer reviews untouched.
        const deck=read("vocabulary",{});
        for (const [word,edit] of Object.entries(S.pendingDeck)) {
          if ((deck[word]?.due ?? null) === edit.before) deck[word]=edit.value;
        }
        write("vocabulary",deck);
      }
      stopSession();
      onSave(s);
    };
  const exit = () => {
    stopSession();
    onExit();
  };
  if (game.id === 31) {
    cancelCurrent = opt.studio.play(host, opt, (trials, seconds, completed=true) => {
      if (!active()) return;
      S.practice = false;
      S.trials = trials;
      S.duration = seconds;
      S.studioComplete = completed;
      S.total = 1;
      finish();
    }, exit, game);
    return;
  }
  const pond = game.id===40 && opt.mode==="The Return";
  const guided = game.id===40 && !pond;
  const mission = opt.mission;
  const scene = mission || (pond ? opt.observer : game.id===28 ? opt.parallax : null);
  const directions = mission ? mission.instructions(game,opt.mode) : game.id===11 ? "Follow the soundscape and count tones after each phase." : guided ? "Follow three timed cues by the lake. You can add an optional observation after each cue or leave it blank." : game.how;
  const theme = stageStyle(game.id);
  const titlebar = () => gameBar({game,opt},{screen:S.phase==="paused"?"Paused":S.phase==="ready"?"Ready":"Tutorial"});
  const goHome = () => {
    stopSession();
    location.hash = "/home";
  };
  const audioRequired = (game.audio && ![26,36].includes(game.id)) || opt.mode.includes("Auditory");
  const hasAudio = audioRequired || game.id === 26 || game.id === 36 || (guided && settings.spoken);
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
      soundStatus("Audio could not start. Tap Test sound to retry, or open Cereora in your browser.");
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
      if ((S.phase === "trial" || S.phase === "feedback") && !S.practice) { pause(true, true); return; }
      if (S.trials.length && !window.confirm("Return home and discard this unfinished session? Choose End session to save recorded responses instead.")) return;
      goHome();
    };
    host.querySelector("[data-session-exit]").onclick = () => {
      if (S.phase === "trial" || S.phase === "feedback") pause(true);
      else if (S.trials.length) finish();
      else exit();
    };
  };
  const introHelp = mission ? directions :
    {
      1: "A red word can be printed in blue ink. When the cue asks for ink colour, choose Blue.",
      2: opt.mode === "Compass" ? "For ← ← ↑ ← ←, choose Up. Use any arrow key, tap a direction, or swipe in that direction." : "For ← ← → ← ←, choose Right. The middle arrow determines the answer.",
      3: "Press Respond for X. Other letters pass automatically.",
      5: opt.mode === "Spatial cueing" ? "The arrow points to the upper or lower half. When the contacts appear, tap the quadrant that contains the diamond." : "Keep looking at the cross. You can tap the sonar screen or choose the quadrant where the diamond appeared.",
      8: "Classify the number as odd or even. When the signal cuts out, select the letters in order, then classify the new number. The clock starts when the number appears.",
      6: "Check every candidate for the requested colour and shape before reporting the target absent.",
      7: "Remember locations during the highlight. Keep tracking through movement, then select the original targets.",
      11: "Use the source controls to set a comfortable mix. The end-of-phase tone probe is scored separately from your focus.",
      16: "The delay is intentionally unpredictable. Tap anywhere on the course or press Space when the launch signal appears or the tone sounds.",
      21: "Keep looking at the same location. Choose the two digits in the order they appeared.",
      27: "In combined trials, the correct answer includes both the visual shape and the presence or absence of a tone.",
      28: "Red walls block a scout’s view. Drag the board until the named scout is at the bottom to see their left and right. When the spark jumps, remember where that scout last saw it while awake. Tap a gate or use keys 1–3.",
    }[game.id] || (pond ? "Hold the koi with the star in mind. In Widen, find the koi that ripples twice. Switch to the diamond in Switch. In Return, stay with the first koi. Tap a fish or use its number when they stop." : directions);
  host.innerHTML =
    titlebar() +
    '<section class="sessionpanel panel tutorial">' +
    badge("Interactive tutorial") +
    '<span class="tutorialicon" style="--accent:' +
    lab.color +
    '">' +
    icon(lab.icon, 36) +
    "</span><h2>" +
    (game.id === 4 ? "How to play Impulse Firewall" : mission ? mission.title : pond ? "The Return" : guided ? esc(opt.mode) : game.ability) +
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
    const cue=globalThis.NeuroforgeProgress?.letterCues ?? (()=>false);
    const withCues=cue({game:game.id,mode:opt.mode,colourCues:settings.colours});
    const last = !practice && !opt.assessment && history().find(s =>
      !s.assessment && !s.ghostId && !s.practice && s.completed!==false && s.game === game.id &&
      s.mode === opt.mode && (s.variant || "") === (opt.variant || "") && cue(s)===withCues &&
      s.trials.some(t=>typeof t.correct==="boolean"));
    S.streak = Math.max(0,Math.min(2,Number(last?.stairStreak)||0));
    S.level = opt.assessment ? 1 : Math.max(1,Math.min(7,Number(last?.level)||Number(settings.level)||1));
    S.total = practice
      ? mission ? mission.practice : pond ? 4 : [7, 11, 23, 33, 35, 37, 39, 40].includes(game.id)
        ? 1
        : game.id === 27 || game.id === 28
          ? 3
          : 2
      : totalFor(game.id, opt.mode);
    if (hasAudio && !audioRequired && Number(settings.volume) > 0) await unlock();
    if (!active()) return;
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
      directions +
      '</p><p class="note">' +
      (game.id === 9
        ? opt.mode
        : totalFor(game.id, opt.mode) +
          " " +
          (guided || (!mission && [11, 37].includes(game.id)) ? "phases" : "trials")) +
      " · " +
      esc(opt.mode) +
      (guided ? ' · Guided walk' : ' · Scored session') + '</p><button class="btn primary" data-real>' +
      icon("play", 14) +
      (guided ? "Start guided walk" : "Start scored session") + "</button></section>";
    wireExit();
    host.querySelector("[data-real]").onclick = () => startBlock(false);
  }
  function next() {
    if (!active()) return;
    // A brief automatic feedback timer can expire while the exit menu is open.
    if (S.phase === "paused") { S.pendingNext=true; return; }
    if (S.phase !== "feedback") return;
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
    if (!active() || !["trial","feedback"].includes(S.phase)) return;
    // Keep the already scored screen and its handlers. Rebuilding it as a
    // fresh trial would let the same answer count twice.
    const review = S.phase==="feedback" ? [...host.children] : null;
    const draft = !review && S.draftTime;
    const snapshot = draft ? structuredClone(S.memory) : S.beforeMemory;
    const elapsed = draft ? draft() : 0;
    if (!review) cancelCurrent();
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
        ? "You can save " + S.trials.length + " recorded response" + (S.trials.length === 1 ? "" : "s") + " now."
        : review ? "Resume to review the answer. Practice is not saved."
        : draft ? "Your work is here. Resume when you are ready."
        : "Resume when you are ready. The current trial will restart.") +
      '</p><div class="row-actions"><button class="btn primary" data-resume>Resume training</button><button class="btn secondary" data-end>' +
      (S.trials.length ? "Save and finish" : "Leave session") +
      ' </button><button class="btn secondary" data-discard-home>Return home without saving</button></div></section>';
    wireExit();
    host.querySelector("[data-discard-home]").onclick = goHome;
    const close=host.querySelector("[data-session-exit]");
    close.setAttribute("aria-label","Close pause menu");
    close.title="Close pause menu";
    close.onclick=()=>host.querySelector("[data-resume]").click();
    host.querySelector("[data-end]").onclick = () => {
      S.trials.length ? finish() : home ? goHome() : exit();
    };
    host.querySelector("[data-resume]").onclick = async (e) => {
      if (!active() || S.phase !== "paused") return;
      const resume = e.currentTarget;
      resume.disabled = true;
      S.phase = "resuming";
      if (!review && audioRequired && !(await enableSound())) {
        S.phase = "paused"; resume.disabled = false; return;
      }
      if (!active()) return;
      S.paused += performance.now() - S.pauseAt;
      if (review) {
        S.phase="feedback";
        host.replaceChildren(...review);
        if (S.pendingNext) { S.pendingNext=false; next(); }
        else host.querySelector("[data-next]")?.focus({preventScroll:true});
        return;
      }
      S.memory = snapshot;
      trial(elapsed);
    };
  }
  function trial(elapsed=0) {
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
    const t = (mission ? mission.trial : buildTrial)({
      id: game.id,
      mode: opt.mode,
      index: S.index,
      level: S.level,
      practice: S.practice,
      memory: S.memory,
      total: S.total,
      opt,
    });
    // Source selections and mixer levels are live controls during guided listening.
    if (!mission && game.id===11) S.beforeMemory=S.memory;
    if (game.id === 4) S.beforeMemory.firewallWaves = S.memory.firewallWaves;
    S.draftTime = t.resumeDraft ? () => ready ? performance.now()-t0 : elapsed : null;
    if (mission) S.beforeMemory = structuredClone(S.memory);
    if (pond) S.beforeMemory.pond = structuredClone(S.memory.pond);
    if (game.id === 28) S.beforeMemory.parallax = structuredClone(S.memory.parallax);
    if (game.id === 29) S.beforeMemory.reactorOrder = S.memory.reactorOrder;
    if (game.id === 32) S.beforeMemory.editionOrder = S.memory.editionOrder;
    const pacedGames = [1,8,10,15,23,24,26,27,29,30,33,34,36,38];
    if (!S.practice && !opt.assessment && S.level>1 && !mission && pacedGames.includes(game.id) && !t.input && t.answer !== null && !t.auto) {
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
    const expedition = courses[game.id];
    const drawStats = () => scene ? scene.stats(S) : expedition ? expeditionStats(S) : game.id === 16 ? flightStats(S) : ghostTrial ? ghostHud(S) : roundStats(S, measured);
    host.innerHTML = scene ? scene.screen(S,t) : expedition ? expeditionScreen(S,t,drawStats()) : game.id === 16 ? flightScreen(S, t, drawStats()) :
      gameBar(S,game.id===9 && !S.practice ? {time:totalLabel,percent:progress} : {}) +
      '<section class="sessionpanel panel exercise-screen' + (path ? " scenic od-game" : scenic ? " scenic" : "") + '" data-world="'+artFamily(game)+'" data-game="'+game.id+'" style="' + theme + ';--exercise-accent:' + lab.color + '"><div class="arena' + (t.input || [11,23,33,36,40].includes(game.id) ? ' reading-arena' : ' decision-arena') + '">' + journey + '<h2 id="prompt">' +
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
    const area = host.querySelector(".arena, .ls-play, .ex-play, .px-play, .so-play, .ms-play"),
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
      signal:controller.signal,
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
        t0 = performance.now()-elapsed;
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
      },
    };
    function choose(i, auto = false) {
      if (!alive() || !ready || (scene && t.replaying)) return;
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
      const invalid = timedOut ? "" : t.validate?.(i);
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
      if (mission && t.check && !ok) { rec.expected=t.word||t.target||t.explanation; rec.recap=t.recap||t.prompt; }
      if (pond && t.lure>=0) rec.decoy = i===t.lure;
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
      t.onAnswer?.(ok, area);
      if (!hasAudio && !opt.assessment && ok!==null && game.id!==9) accent(ok?"hit":"miss",0,game.lab);
      t.onText?.(typed);
      if (mission?.schedule && !S.practice && !opt.assessment && !opt.ghost) {
        const current=read("vocabulary",{});
        const updated=mission.schedule(current,t,rec,S);
        if (updated) (S.pendingDeck??={})[t.word]={before:current[t.word]?.due??null,value:updated[t.word]};
      } else if (!mission && ok === false && t.word && !S.practice) {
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
      updateProgress(host,rec,S);
      S.phase = "feedback";
      const pauseButton = host.querySelector("[data-pause]");
      if (pauseButton) pauseButton.disabled = true;
      if (scene) {
        scene.reveal(area, t, rec, S, next);
        return;
      }
      if (t.reveal) {
        const outcome = t.reveal(area.querySelector("#stim"), rec);
        const explanation = S.practice && t.explanation ? '<small>' + esc(t.explanation) + '</small>' : '';
        const feedback = '<div class="scene-result" role="status"><b>' +
          esc(outcome) + '</b>' + (milestone ? '<small>' + esc(milestone) + '</small>' : '') + explanation + '</div>';
        if (expedition) showOutcome(area,t,rec,feedback);
        else response.innerHTML = feedback;
        const practiceDelay = S.practice && auto ? t.practiceTimeoutFeedbackMs : undefined;
        if (t.fork) {
          response.insertAdjacentHTML("beforeend",'<div class="nf-fork"><strong>Which lead will you follow?</strong>'+
            t.fork.labels.map((label,k)=>'<button type="button" class="btn secondary" data-lead="'+k+'">'+esc(label)+'</button>').join("")+'</div>');
          const buttons=[...response.querySelectorAll("[data-lead]")];
          let selected=false;
          for(const b of buttons)b.onclick=()=>{
            if(selected||!active())return;
            if (S.phase!=="feedback") return;
            selected=true;t.fork.choose(+b.dataset.lead);next();
          };
          bindChoiceControls(area,buttons,()=>active()&&S.phase==="feedback"&&!selected,controller.signal);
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
        const observation=area.querySelector("textarea");
        observation.oninput=()=>{rec.response=observation.value.trim()};
        area.querySelector("[data-next]").onclick = () => {
          rec.response = observation.value.trim();
          next();
        };
        return;
      }
      if (t.review) {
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
    if ((!mission || game.id===26) && !pond && !t.input && (t.choices.length === 2 || (!t.check && t.choices.length > 2))) {
      const buttons = [...response.querySelectorAll("[data-choice]")];
      bindChoiceControls(area, buttons, () => alive() && ready && !response.hidden, controller.signal, {tapOnRelease:!!expedition, compass:t.compass});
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
        if (t.noShortcuts || (t.keyOffset===0 && !/^[0-9]$/.test(e.key))) return;
        let i = +e.key - (t.keyOffset ?? 1);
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
    if (scene) scene.connect(view,t,S);
    else if (t.setup) t.setup(view);
    else view.ready();
  }
}
