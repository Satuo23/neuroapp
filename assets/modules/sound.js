import { settings } from "./data.js";
let ctx,
  master,
  active = new Set(),
  loops = new Set(),
  buffer;
export async function unlock() {
  let timeout;
  try {
    if (!ctx || ctx.state === "closed") {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch {}
      ctx = new Audio();
      master = ctx.createGain();
      master.gain.value = 0.68;
      master.connect(ctx.destination);
      ctx.onstatechange = () => {
        if (ctx.state !== "running") window.dispatchEvent(new Event("nf-audio-interrupted"));
      };
    }
    if (ctx.state !== "running") {
      await Promise.race([ctx.resume(), new Promise(resolve => { timeout = setTimeout(resolve, 2000); })]);
    }
    return ctx.state === "running";
  } catch {
    return false;
  } finally {
    clearTimeout(timeout);
  }
}
export function tone(
  hz = 440,
  len = 0.2,
  pan = 0,
  shape = "sine",
  delay = 0,
  power = 0.55,
  endHz = 0,
) {
  if (!ctx || ctx.state !== "running" || settings.volume <= 0) return;
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + delay;
  let last = g;
  o.type = shape;
  o.frequency.value = Math.max(80, Math.min(1900, hz));
  if(endHz){
    o.frequency.setValueAtTime(hz,t);
    o.frequency.exponentialRampToValueAtTime(endHz,t+len);
  }
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = settings.stereo ? pan : 0;
    g.connect(p);
    last = p;
  }
  last.connect(master);
  o.connect(g);
  const peak = Math.min(1, settings.volume / 100) * power;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + 0.012);
  g.gain.setValueAtTime(peak * 0.88, t + len);
  g.gain.linearRampToValueAtTime(0, t + len + 0.035);
  o.start(t);
  o.stop(t + len + 0.05);
  active.add(o);
  o.onended = () => {
    active.delete(o);
    o.disconnect();
    g.disconnect();
    if (last !== g) last.disconnect();
  };
}
function noise(len, cut, pan, power = 0.35, delay = 0) {
  if (!ctx || ctx.state !== "running" || settings.volume <= 0 || power <= 0) return;
  if (!buffer) {
    buffer = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const a = buffer.getChannelData(0);
    for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
  }
  const t = ctx.currentTime + delay,
    n = ctx.createBufferSource(),
    f = ctx.createBiquadFilter(),
    g = ctx.createGain();
  n.buffer = buffer;
  n.loop = true;
  f.type = "lowpass";
  f.frequency.value = cut;
  n.connect(f);
  f.connect(g);
  let last = g;
  if (ctx.createStereoPanner) {
    const p = ctx.createStereoPanner();
    p.pan.value = settings.stereo ? pan : 0;
    g.connect(p);
    last = p;
  }
  last.connect(master);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(
    (settings.volume / 100) * power,
    t + Math.min(0.5, len * 0.2),
  );
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  n.start(t);
  n.stop(t + len + 0.02);
  active.add(n);
  n.onended = () => {
    active.delete(n);
    n.disconnect();
    f.disconnect();
    g.disconnect();
    if (last !== g) last.disconnect();
  };
}
export const scapes = [
  "Rain",
  "Ocean waves",
  "Wind",
  "Birds",
  "Forest ambience",
  "Distant traffic",
  "Clock ticking",
  "Flowing water",
  "Mechanical hum",
  "Spacecraft ambience",
];
const recordings = {
  Rain: "rain",
  "Ocean waves": "ocean",
  "Clock ticking": "clock",
};
const samples = new Map(),
  pending = new Set();
function playRecording(name, pan, level) {
  let fallbackStop;
  let cancelled = false,
    source = null;
  const stop = () => {
    cancelled = true;
    fallbackStop?.();
    pending.delete(stop);
    if (source) {
      try {
        source.stop();
      } catch {}
    }
  };
  pending.add(stop);
  const file = recordings[name];
  if (!samples.has(file))
    samples.set(
      file,
      fetch(NFassets[file+".mp3"])
        .then((r) => {
          if (!r.ok) throw Error("Audio unavailable");
          return r.arrayBuffer();
        })
        .then((b) => ctx.decodeAudioData(b))
        .catch(() => null),
    );
  samples.get(file).then((sample) => {
    if (cancelled || !ctx) return;
    if (!sample) {
      fallbackStop = ambience(name, pan, level, false);
      return;
    }
    source = ctx.createBufferSource();
    source.buffer = sample;
    source.loop = true;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(
      (level * settings.volume) / 100,
      ctx.currentTime + 0.25,
    );
    source.connect(gain);
    let last = gain;
    if (ctx.createStereoPanner) {
      const p = ctx.createStereoPanner();
      p.pan.value = settings.stereo ? pan : 0;
      gain.connect(p);
      last = p;
    }
    last.connect(master);
    source.start();
    active.add(source);
    source.onended = () => {
      active.delete(source);
      pending.delete(stop);
      source.disconnect();
      gain.disconnect();
      if (last !== gain) last.disconnect();
    };
  });
  return stop;
}
export function ambience(name, pan, level = 1, useRecording = true) {
  if (useRecording && recordings[name] && ctx) return playRecording(name, pan, level);
  const play = () => {
    const m = level * 0.55;
    switch (name) {
      case "Clock ticking":
        tone(860, 0.04, pan, "triangle", 0, m * 0.4);
        break;
      case "Birds":
        tone(1250, 0.12, pan, "sine", 0, m * 0.45);
        tone(1570, 0.1, pan, "sine", 0.19, m * 0.35);
        break;
      case "Mechanical hum":
        tone(150, 3.8, pan, "triangle", 0, m * 0.6);
        break;
      case "Spacecraft ambience":
        tone(94, 4, pan, "sine", 0, m * 0.65);
        tone(142, 4, pan, "sine", 0.3, m * 0.3);
        break;
      case "Forest ambience":
        noise(3.5, 1200, pan, m);
        tone(1400, 0.1, pan, "sine", 1, m * 0.35);
        break;
      default:
        noise(
          name === "Ocean waves" ? 4.4 : 2.6,
          {
            Rain: 3100,
            Wind: 700,
            "Flowing water": 1900,
            "Distant traffic": 430,
            "Ocean waves": 1050,
          }[name] || 900,
          pan,
          m * 1.4,
        );
    }
  };
  play();
  const t = setInterval(
    play,
    name === "Clock ticking"
      ? 900
      : name === "Birds"
        ? 2300
        : name === "Ocean waves"
          ? 4400
          : ["Mechanical hum", "Spacecraft ambience"].includes(name)
            ? 4000
            : name === "Forest ambience"
              ? 3500
              : 2600,
  );
  loops.add(t);
  return () => {
    clearInterval(t);
    loops.delete(t);
  };
}
let playbackGeneration = 0;
let cancelVoice = () => {};
const voiceBuffers = new Map();
function loadVoice(text) {
  if (!voiceBuffers.has(text)) {
    const job = import("../voice-bank.js").then(({default: voices}) => {
      const file = voices[text];
      if (!file) throw Error("Missing speech clip");
      return fetch(file);
    }).then(response => {
      if (!response.ok) throw Error("Speech clip unavailable");
      return response.arrayBuffer();
    }).then(bytes => ctx.decodeAudioData(bytes));
    voiceBuffers.set(text, job);
    job.catch(() => voiceBuffers.delete(text));
  }
  return voiceBuffers.get(text);
}
export function prepareVoices(game, mode) {
  const lines = game === 1 && mode === "Auditory Stroop" ? ["High", "Low"]
    : game === 15 && mode === "Speech" ? ["leaf stone stone cloud","leaf stone sand cloud"] : [];
  return Promise.all(lines.map(loadVoice));
}
export async function recordedVoice(text, rate = 1, signal, onEnd) {
  const generation = playbackGeneration;
  try {
    if (!(await unlock()) || !settings.volume) return false;
    const clip = await loadVoice(text);
    if (generation !== playbackGeneration || signal?.aborted) return false;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    gain.gain.value = settings.volume * settings.voice / 10000;
    source.buffer = clip;
    source.playbackRate.value = rate;
    source.connect(gain); gain.connect(master);
    const stop = () => {try {source.stop();} catch {}};
    signal?.addEventListener("abort",stop,{once:true});
    source.onended = () => {
      signal?.removeEventListener("abort",stop);
      active.delete(source);
      source.disconnect();
      gain.disconnect();
      if(!signal?.aborted && generation===playbackGeneration)onEnd?.();
    };
    active.add(source);
    source.start();
    return true;
  } catch { return false; }
}
export function speak(text, onFailure = () => {}, onEnd) {
  cancelVoice();
  let live = true, timer;
  const synth = window.speechSynthesis;
  const controller = new AbortController();
  const fallback = () => {
    if (!live) return;
    live = false;
    clearTimeout(timer);
    synth?.cancel();
    const generation = playbackGeneration;
    recordedVoice(text, Number(settings.voiceRate) || 1, controller.signal, onEnd).then(ok => {
      if (!ok && !controller.signal.aborted && generation === playbackGeneration) onFailure();
    });
  };
  cancelVoice = () => { live = false; clearTimeout(timer); controller.abort(); synth?.cancel(); };
  if (!settings.volume) {onFailure();return;}
  const voice = synth?.getVoices().find(v => v.lang === settings.accent);
  if (!voice) {fallback();return;}
  try {
    const line = new SpeechSynthesisUtterance(text);
    line.voice = voice;
    line.lang = settings.accent;
    line.rate = settings.voiceRate;
    line.volume = settings.volume * settings.voice / 10000;
    line.onstart = () => clearTimeout(timer);
    line.onerror = fallback;
    line.onend = () => {if(live)onEnd?.();live = false;clearTimeout(timer);};
    timer = setTimeout(fallback, 1600);
    synth.speak(line);
  } catch { fallback(); }
}
export function stopAudio() {
  scoreGeneration++;
  playbackGeneration++;
  cancelVoice();
  for (const stop of [...pending]) stop();
  for (const t of loops) clearInterval(t);
  loops.clear();
  for (const n of active) {
    try {
      n.stop();
    } catch {}
  }
  active.clear();
  if ("speechSynthesis" in window) speechSynthesis.cancel();
}

// Keep decorative audio on the same cancellation clock as measured cues.
// Each phrase is scheduled in Web Audio time. Tracks 6–11 belong to the guardians.
let scoreGeneration=0;
const themes=[
  [220,.63,[0,7,14,19,16,11,7,14]],
  [146.83,.34,[0,12,7,15,10,19,7,17]],
  [164.81,.56,[0,3,10,14,15,10,7,3]],
  [196,.41,[0,9,4,14,11,16,4,9]],
  [261.63,.82,[0,7,9,4,12,14,9,7]],
  [246.94,.55,[0,4,7,14,19,16,12,7]],
  [155.56,.51,[12,0,15,0,7,14,7,0]],
  [123.47,.38,[0,3,7,0,10,7,0,3]],
  [196,.32,[12,0,12,7,12,3,12,1]],
  [174.61,.46,[0,1,8,13,13,8,1,0]],
  [110,.64,[0,7,12,6,0,7,18,12]],
  [130.81,.33,[0,7,14,19,15,7,10,17]]
];
export async function score(id=0,once=false){
  stopAudio();
  const generation=scoreGeneration;
  if(!settings.music||!settings.volume||document.hidden||navigator.userActivation?.hasBeenActive===false)return;
  if(!await unlock()||generation!==scoreGeneration)return;
  const [root,beat,pattern]=themes[id]||themes[0];
  let variation=0;
  function bar(){
    if(generation!==scoreGeneration||document.hidden)return;
    const amp=settings.music/100, key=root*2**([0,-5,-2,-7][variation++%4]/12);
    tone(key/2,beat*7,0,"sine",0,amp*.18);
    pattern.forEach((note,i)=>{
      const pan=Math.sin(i*1.7)*.62;
      tone(key*2**(note/12),beat*(i%2?.39:.77),pan,id>5?"triangle":"sine",i*beat,amp*.16);
      if(i%2===0)tone(key*2**(note/12),beat*.7,-pan,"sine",(i+.64)*beat,amp*.052);
    });
  }
  bar();
  if(!once)loops.add(setInterval(bar,beat*8000));
}
export function accent(kind,pan=0,world=0){
  if(settings.haptics&&typeof navigator!=="undefined"&&navigator.userActivation?.hasBeenActive){
    navigator.vibrate?.(kind==="unlock"?[20,35,30]:kind==="miss"?24:10);
  }
  const gain=settings.effects/100;
  if(!gain||!settings.volume)return;
  const key=themes[world]?.[0]||220;
  const notes={hit:[2,3],miss:[1,.78],finish:[1,1.5,2,2.5],unlock:[1,1.5,2,2.5,3,4],boost:[1,1.25,1.5,2],break:[1.5,1,.75]}[kind]||[];
  if(kind==="boost")tone(82,.36,pan,"triangle",0,.34*gain,270);
  if(kind==="boost"||kind==="break")noise(.44,kind==="boost"?840:380,pan,.42*gain);
  notes.forEach((pitch,i)=>tone(key*pitch,notes.length>3?.24:.1,pan||Math.sin(i*2)*.36,"triangle",i*(notes.length>3?.096:.052),gain*.22));
}
if(typeof document!=="undefined")document.addEventListener("visibilitychange",()=>{if(document.hidden)stopAudio();});
