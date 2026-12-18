import { settings } from "../modules/data.js";
import { tone, unlock } from "../modules/sound.js";
import { createRound, duration } from "./rules.js";

const mixNotes = {
  "Radio mix":"Alternate between categories and starting letters.",
  "Semantic categories":"Name things in a category. Phrases like “polar bear” count.",
  "Initial letter":"Start with the given letter. Use one word of 3+ letters.",
};
const wings = '<i class="vf-wing" aria-hidden="true"></i>';
const wave = '<span class="vf-wave" aria-hidden="true">'+
  [3,5,9,5,14,19,7,12,22,17,6,14,10,7,4,2].map((h,i)=>
    `<i style="--h:${h}px;--i:${(i*7)%13}"></i>`).join("")+'</span>';

export function briefing(game, back, playIcon) {
  return `<a class="backlink" href="#/lab/language">${back} Language Intelligence</a>
  <header class="vf vf-poster">
    <div class="vf-title">
      <div class="vf-kicker">Midnight FM &nbsp; / &nbsp; 103.1</div>
      <h1 aria-label="${game.name} · On Air">${wings}<em>On Air</em>${wings}</h1>
      <div class="vf-mark">${game.name}</div>
    </div>
    <div class="vf-panel vf-brief">
      <p><b>60 seconds.</b> Type one English answer at a time. Every three matches change the prompt.</p>
      <label class="vf-select"><span>Mode</span><select id="mode" aria-label="Training mode">
        ${game.modes.map(m=>`<option value="${m}">${m}</option>`).join("")}
      </select></label>
      <p id="vf-description"></p>
      <div class="entry-play">
        <button class="vf-gold" data-quick data-start="31">${playIcon} Play</button>
        <button data-start="31">Practice</button>
      </div>
      <small>Checked automatically against English word lists. Repeats and common forms count once.</small>
    </div>
  </header>`;
}

export function bindMode(root, previous) {
  const select = root.querySelector("#mode");
  if (Object.hasOwn(mixNotes,previous)) select.value = previous;
  const describe = () => { root.querySelector("#vf-description").textContent = mixNotes[select.value]; };
  select.addEventListener("change",describe);
  describe();
}

export function play(host, opt, save, exit) {
  const controller = new AbortController();
  const listen = (node,event,fn) => node.addEventListener(event,fn,{signal:controller.signal});
  host.innerHTML = `<section class="vf vf-live" aria-label="Verbal Fluency Engine">
    <div class="vf-stage">
      <header class="vf-top">
        <div class="vf-light"></div><div class="vf-station">Midnight FM <span>103.1</span></div>
        <button class="vf-pause" aria-label="Pause game"><i></i> Pause</button>
      </header>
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
    <section class="vf-curtain" hidden>
      <div class="vf-panel">
        <div class="vf-kicker">Midnight FM</div><h2></h2><p></p>
        <button class="vf-gold" id="vf-resume"></button><button id="vf-exit">Leave studio</button>
      </div>
    </section>
  </section>`;
  const $ = selector => host.querySelector(selector);
  const stage = $(".vf-stage"), live = $(".vf-live"), answer = $("#vf-answer");
  const curtain = $(".vf-curtain"), resume = $("#vf-resume"), skip = $(".vf-skip");
  const slots = [...host.querySelectorAll(".vf-slots li")];
  const feedback = $(".vf-feedback"), clock = $("time"), tuner = $(".vf-tuner i");
  const focus = () => answer.focus({preventScroll:true});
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
    const [title,detail,button] = {
      paused:["Off air","Your clock is paused. Leaving will discard this round.","Resume"],
      ready:["You’re ready","Three matches change the prompt. Skip anytime to keep your points and start a new set.","Play for 60 seconds"],
      empty:["Time’s up","No answers submitted. Nothing was saved.","Try again"],
    }[type];
    stage.inert = true;
    $(".vf-curtain h2").textContent = title;
    $(".vf-curtain p").textContent = detail;
    resume.textContent = button;
    curtain.hidden = false;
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
      live.classList.toggle("vf-final",remaining<=10);
    }
    return true;
  }
  function run() {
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
    $(".vf-light").textContent = practice ? "Practice" : "On air";
    skip.textContent = practice ? "Play now" : "Skip ↠";
    clock.textContent = "∞";
    message(practice ? "Untimed · No scores saved" : "One point per new word");
    cue();
    run();
  }
  function pause() {
    frozen = elapsed();
    if (tick(frozen)) interrupt("paused");
  }
  listen($(".vf-pause"),"click",pause);
  listen(document,"visibilitychange",()=>{ if (document.hidden && status === "playing") pause(); });
  listen(document,"keydown",e=>{
    if (e.key === "Escape" && !e.isComposing && !e.repeat) {
      if (status === "playing") pause();
      else if (status === "paused") run();
    }
  });
  listen(resume,"click",()=>status === "paused" ? run() : start(false));
  listen($("#vf-exit"),"click",exit);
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
