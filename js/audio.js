const STORAGE_KEY = "meloclef-muted";

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = localStorage.getItem(STORAGE_KEY) === "1";
  const listeners = new Set();

  function ensure() {
    if (ctx) return ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    ctx = new AudioCtx();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.32;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16;
    comp.knee.value = 18;
    comp.ratio.value = 3.2;
    comp.attack.value = 0.004;
    comp.release.value = 0.18;
    master.connect(comp);
    comp.connect(ctx.destination);
    return ctx;
  }

  function resume() {
    ensure();
    if (ctx.state === "suspended") ctx.resume();
  }

  function tone({ freq = 440, dur = 0.12, type = "sine", gain = 0.18, slide = 1, delay = 0 }) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), t);
    if (slide !== 1) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * slide), t + dur);
    }
    amp.gain.setValueAtTime(0.0001, t);
    amp.gain.exponentialRampToValueAtTime(gain, t + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(amp);
    amp.connect(master);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  function noise({ dur = 0.08, gain = 0.08, freq = 1800 }) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const length = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.value = freq;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t);
    amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(amp);
    amp.connect(master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function notify() {
    listeners.forEach((fn) => fn(muted));
  }

  return {
    resume,
    get muted() {
      return muted;
    },
    toggle() {
      resume();
      muted = !muted;
      localStorage.setItem(STORAGE_KEY, muted ? "1" : "0");
      if (master) master.gain.value = muted ? 0 : 0.32;
      notify();
      return muted;
    },
    onChange(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    kick() {
      tone({ freq: 156, dur: 0.11, type: "sine", gain: 0.16, slide: 0.38 });
    },
    tap(combo = 0) {
      tone({ freq: 520 + Math.min(combo, 24) * 16, dur: 0.09, type: "triangle", gain: 0.16, slide: 1.45 });
    },
    vinyl() {
      tone({ freq: 392, dur: 0.16, type: "sine", gain: 0.14 });
      tone({ freq: 587, dur: 0.16, type: "triangle", gain: 0.07, delay: 0.03 });
    },
    orb() {
      tone({ freq: 680, dur: 0.13, type: "sine", gain: 0.13, slide: 1.7 });
    },
    bomb() {
      tone({ freq: 120, dur: 0.26, type: "sawtooth", gain: 0.1, slide: 0.32 });
      noise({ dur: 0.12, gain: 0.05, freq: 400 });
    },
    miss() {
      tone({ freq: 196, dur: 0.08, type: "square", gain: 0.035, slide: 0.7 });
    },
    combo() {
      [523, 659, 784].forEach((freq, i) => {
        tone({ freq, dur: 0.12, type: "triangle", gain: 0.11, delay: i * 0.055 });
      });
    },
    over() {
      [392, 330, 262, 196].forEach((freq, i) => {
        tone({ freq, dur: 0.2, type: "sine", gain: 0.1, delay: i * 0.11, slide: 0.82 });
      });
    },
    ui() {
      tone({ freq: 740, dur: 0.05, type: "sine", gain: 0.07 });
    },
  };
}
