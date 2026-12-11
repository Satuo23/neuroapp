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
) {
  if (!ctx || ctx.state !== "running" || settings.volume <= 0) return;
  const o = ctx.createOscillator(),
    g = ctx.createGain(),
    t = ctx.currentTime + delay;
  let last = g;
  o.type = shape;
  o.frequency.value = Math.max(80, Math.min(1900, hz));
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
export async function recordedVoice(text, rate = 1, signal) {
  const generation = playbackGeneration;
  try {
    if (!(await unlock()) || !settings.volume) return false;
    const clip = await loadVoice(text);
    if (generation !== playbackGeneration || signal?.aborted) return false;
    const source = ctx.createBufferSource(), gain = ctx.createGain();
    gain.gain.value = settings.volume / 100;
    source.buffer = clip;
    source.playbackRate.value = rate;
    source.connect(gain); gain.connect(master);
    const stop = () => {try {source.stop();} catch {}};
    signal?.addEventListener("abort",stop,{once:true});
    source.onended = () => {signal?.removeEventListener("abort",stop);active.delete(source);source.disconnect();gain.disconnect();};
    active.add(source);
    source.start();
    return true;
  } catch { return false; }
}
export function speak(text, onFailure = () => {}) {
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
    recordedVoice(text, Number(settings.voiceRate) || 1, controller.signal).then(ok => {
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
    line.volume = settings.volume / 100;
    line.onstart = () => clearTimeout(timer);
    line.onerror = fallback;
    line.onend = () => {live = false;clearTimeout(timer);};
    timer = setTimeout(fallback, 1600);
    synth.speak(line);
  } catch { fallback(); }
}
export function stopAudio() {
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
