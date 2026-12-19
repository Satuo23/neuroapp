import { gameBar } from "../modules/game-frame.js";
import { settings } from "../modules/data.js";
import { tone, unlock } from "../modules/sound.js";
import { createRound, duration } from "./rules.js";

const mixNotes = {
  "Radio mix":"Alternate between categories and starting letters.",
  "Semantic categories":"Name things in a category. Phrases like “polar bear” count.",
  "Initial letter":"Start with the given letter. Use one word of 3+ letters.",
};
const wave = '<span class="vf-wave" aria-hidden="true">'+
  [3,5,9,5,14,19,7,12,22,17,6,14,10,7,4,2].map((h,i)=>
    `<i style="--h:${h}px;--i:${(i*7)%13}"></i>`).join("")+'</span>';

export function briefing(){
  return {help:'Type one English answer at a time. Three matches change the prompt. Repeats and common forms count once. <span id="vf-description"></span>'};
}

export function bindMode(root, previous) {
  const select = root.querySelector("#mode");
  if (Object.hasOwn(mixNotes,previous)) select.value = previous;
  const describe = () => { root.querySelector("#vf-description").textContent = mixNotes[select.value]; };
  select.addEventListener("change",describe);
  describe();
}

export function play(host, opt, save, exit, game) {
  const controller = new AbortController();
  const listen = (node,event,fn) => node.addEventListener(event,fn,{signal:controller.signal});
  host.innerHTML = `<section class="vf vf-live" aria-label="Verbal Fluency Engine">
    <div class="vf-stage">
      ${gameBar({game,opt},{time:"1:00",percent:0})}
      <div class="vf-panel vf-desk">
        <div class="vf-strip">
          <div><small>Words</small><b id="vf-score"></b></div>
          <div class="vf-clock">${wave}<time role="timer"></time>${wave}</div>
          <div><small>Chain</small><b id="vf-chain"></b></div>
        </div>
        <div class="vf-tuner"><i></i></div>
        <div class="vf-cue" aria-live="polite" aria-atomic="true">
          <div class="vf-kicker" id="vf-type"></div>
          <h1 id="vf-prompt"></h1>
          <p id="vf-guide"></p>
        </div>
        <ol class="vf-slots" aria-label="Matches for this prompt"><li></li><li></li><li></li></ol>
        <form autocomplete="off">
          <input id="vf-answer" type="text" aria-label="English answer" aria-describedby="vf-prompt vf-guide"
            placeholder="Type your answer" maxlength="42" autocorrect="off" autocapitalize="none" spellcheck="false" enterkeyhint="send">
          <button class="vf-gold" type="submit">Send <span aria-hidden="true">↵</span></button>
        </form>
        <div class="vf-bottom">
          <span class="vf-feedback" role="status"></span>
          <button type="button" class="vf-skip"></button>
        </div>
      </div>
    </div>
    <section class="vf-curtain" role="dialog" aria-modal="true" aria-labelledby="vf-title" aria-describedby="vf-detail" hidden>
      <div class="vf-panel">
        <div class="vf-kicker">Midnight FM</div><h2 id="vf-title"></h2><p id="vf-detail"></p>
        <div class="vf-actions">
          <button class="vf-gold" id="vf-resume"></button>
          <button id="vf-save" hidden>Save and finish</button>
          <button id="vf-exit">Leave studio</button>
        </div>
      </div>
    </section>
  </section>`;
  const $ = selector => host.querySelector(selector);
  const stage = $(".vf-stage"), live = $(".vf-live"), answer = $("#vf-answer");
  const curtain = $(".vf-curtain"), resume = $("#vf-resume"), skip = $(".vf-skip");
  const slots = [...host.querySelectorAll(".vf-slots li")];
  const feedback = $(".vf-feedback"), clock = $("time"), tuner = $(".vf-tuner i");
  const focus = () => answer.focus({preventScroll:true});
  let leaveHome=false;
  let round, practice, started, frozen, status, interval, lastSecond;

  function fit() {
    const viewport = window.visualViewport;
    const height = Math.round(viewport?.height ?? window.innerHeight);
    live.style.height = height+"px";
    live.style.top = (viewport?.offsetTop ?? 0)+"px";
    live.classList.toggle("vf-compact",height < 650);
    live.classList.toggle("vf-short",height < 485);
  }
  listen(window, "resize", fit);
  if (window.visualViewport) {
    listen(window.visualViewport, "resize", fit);
    listen(window.visualViewport, "scroll", fit);
  }
  fit();

  function message(text, kind = "") {
    feedback.textContent = text;
    feedback.dataset.kind = kind;
  }
  function draw() {
    const {filled, chain, total} = round.state;
    $("#vf-score").textContent = String(total).padStart(2,"0");
    $("#vf-chain").textContent = String(chain).padStart(2,"0");
    slots.forEach((slot,i) => {
      slot.textContent = filled[i] || String(i+1).padStart(2,"0");
      slot.classList.toggle("vf-hit", !!filled[i]);
    });
  }
  function cue() {
    const {prompt,index} = round.state, letter = prompt.kind === "letter";
    $("#vf-type").textContent = (practice?"Rehearsal":"Set "+String(index).padStart(2,"0"))+
      "  /  "+(letter?"Starting letter":"Category");
    $("#vf-prompt").textContent = letter ? "Starts with "+prompt.name : prompt.name;
    $("#vf-guide").textContent = practice ?
      (letter?"Try sun, sky and sea, one at a time.":"Try cat, dog and fox, one at a time.") :
      (letter?"Find 3 words of 3+ letters.":"Name 3 different examples.");
    draw();
  }
  function interrupt(type) {
    clearInterval(interval);
    status = type;
    const count = round.trials.length;
    const canSave = type === "paused" && !practice && count > 0;
    const pausedDetail = practice ? "Practice is paused. No scores will be saved." :
      canSave ? "Save " + count + " submitted answer" + (count === 1 ? "" : "s") +
        " as a partial session. Only completed rounds count towards records." :
        "Your clock is paused. No answers submitted yet.";
    const [title,detail,button] = {
      paused:["Off air",pausedDetail,"Resume"],
      ready:["You’re ready","Three matches change the prompt. Skip anytime to keep your points and start a new set.","Play for 60 seconds"],
      empty:["Time’s up","No answers submitted. Nothing was saved.","Try again"],
    }[type];
    stage.inert = true;
    $(".vf-curtain h2").textContent = title;
    $(".vf-curtain p").textContent = detail;
    resume.textContent = button;
    $("#vf-save").hidden = !canSave;
    $("#vf-exit").textContent = canSave
      ? (leaveHome ? "Discard and return home" : "Discard session")
      : (leaveHome ? "Return home" : "Leave studio");
    curtain.hidden = false;
    live.scrollTop = 0;
    curtain.scrollTop = 0;
    resume.focus({preventScroll:true});
  }
  function elapsed() { return performance.now() - started; }
  function tick(ms = elapsed()) {
    if (status !== "playing") return false;
    if (practice) return true;
    if (ms >= duration) {
      if (!round.trials.length) interrupt("empty");
      else {
        status = "done";
        clearInterval(interval);
        save(round.trials, duration/1000);
      }
      return false;
    }
    const remaining = Math.ceil((duration-ms)/1000);
    if (remaining !== lastSecond) {
      lastSecond = remaining;
      clock.textContent = remaining===60 ? "1:00" : "0:"+String(remaining).padStart(2,"0");
      tuner.style.transform = `scaleX(${remaining/60})`;
      $(".game-status b").textContent=clock.textContent;
      $(".game-fill").style.width=(60-remaining)*100/60+"%";
      live.classList.toggle("vf-final",remaining<=10);
    }
    return true;
  }
  function run() {
    leaveHome=false;
    curtain.hidden = true;
    stage.inert = false;
    status = "playing";
    started = performance.now() - frozen;
    focus();
    tick();
    if (!practice) interval = setInterval(tick,100);
  }
  function start(rehearsal) {
    practice = rehearsal;
    round = createRound(opt.mode,practice);
    answer.value = "";
    frozen = 0;
    lastSecond = null;
    $(".game-status span").textContent = practice ? "Practice" : opt.mode;
    $(".game-status b").textContent = practice ? "Untimed" : "1:00";
    skip.textContent = practice ? "Play now" : "Skip ↠";
    clock.textContent = "∞";
    message(practice ? "Untimed · No scores saved" : "One point per new word");
    cue();
    run();
  }
  function pause(home = false) {
    if (status !== "playing") return;
    leaveHome = home;
    frozen = elapsed();
    if (tick(frozen)) interrupt("paused");
  }
  listen($("[data-pause]"),"click",()=>pause());
  listen($("[data-session-exit]"),"click",()=>pause());
  listen($("[data-session-home]"),"click",e=>{
    e.preventDefault();
    pause(true);
  });
  listen(document,"visibilitychange",()=>{ if (document.hidden && status === "playing") pause(); });
  listen(document,"keydown",e=>{
    if (e.key === "Escape" && !e.isComposing && !e.repeat) {
      if (status === "playing") pause();
      else if (status === "paused") run();
    }
  });
  listen(resume,"click",()=>{
    if (status === "paused") run();
    else if (status === "ready" || status === "empty") start(false);
  });
  listen($("#vf-save"),"click",()=>{
    if (status !== "paused" || practice || !round.trials.length) return;
    status = "done";
    save(round.trials, frozen / 1000, false);
  });
  listen($("#vf-exit"),"click",()=>{
    if (status === "playing" || status === "done") return;
    status = "done";
    if (leaveHome) location.hash="/home";
    else exit();
  });
  for (const button of [skip,$("form button")]) {
    listen(button,"pointerdown",e=>{ if (document.activeElement === answer) e.preventDefault(); });
  }
  listen(skip,"click",()=>{
    if (!tick()) return;
    if (practice) return start(false);
    answer.value = "";
    message(round.skip());
    cue();
    focus();
  });
  listen(answer,"focus",()=>{ if (settings.volume && settings.effects) void unlock(); });
  listen($("form"),"submit",e=>{
    e.preventDefault();
    const ms = elapsed();
    if (!tick(ms)) return;
    const verdict = round.submit(answer.value,ms);
    focus();
    if (!verdict) return message("Enter an answer first.");
    const power = settings.effects/500;
    if (verdict.error) {
      answer.select();
      message(verdict.error,"miss");
      if (power) tone(220,.12,0,"sine",0,power,155);
      draw();
      return;
    }
    answer.value = "";
    if (power) {
      tone(verdict.clear ? 784 : round.state.filled.length === 1 ? 523 : 659,.18,0,"sine",0,power);
      if (verdict.clear) tone(1047,.32,0,"sine",.09,power);
    }
    message(verdict.response+" +1"+(verdict.clear?" · Set complete":""),"hit");
    if (practice && verdict.clear) {
      draw();
      interrupt("ready");
    } else if (verdict.clear) cue();
    else draw();
  });
  start(!opt.quick);
  return () => {
    status = "done";
    controller.abort();
    clearInterval(interval);
  };
}
