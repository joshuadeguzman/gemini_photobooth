/**
 * Booth sound effects, synthesized live with Web Audio: chiptune blips, beeps
 * and noise. No audio files, nothing to license or download.
 *
 * Browsers only allow audio after a user gesture, so the context is created on
 * the first sound (every sound is triggered by a click or by the show that a
 * click started). Mute is remembered per browser.
 */

const MUTE_KEY = "pbc.muted";
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch { /* storage blocked */ }

function ac(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.35;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

export function isMuted(): boolean {
  return muted;
}

export function setMuted(m: boolean): void {
  muted = m;
  try { localStorage.setItem(MUTE_KEY, m ? "1" : "0"); } catch { /* ignore */ }
  if (master && ctx) master.gain.setTargetAtTime(m ? 0 : 0.35, ctx.currentTime, 0.02);
}

/** One square/triangle note with a quick envelope. */
function tone(freq: number, start: number, dur: number, type: OscillatorType = "square", vol = 0.5, slideTo?: number): void {
  const c = ac();
  if (!c || !master || muted) return;
  const t = c.currentTime + start;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(master);
  o.start(t);
  o.stop(t + dur + 0.02);
}

/** A burst of filtered noise (shutter, whoosh, printer). */
function noise(start: number, dur: number, vol = 0.4, from = 1200, to = 4000, q = 0.8): void {
  const c = ac();
  if (!c || !master || muted) return;
  const t = c.currentTime + start;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = "bandpass";
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + dur);
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.02, dur / 3));
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(master);
  src.start(t);
  src.stop(t + dur + 0.02);
}

export const sfx = {
  /** Any button press. */
  blip: () => tone(880, 0, 0.06, "square", 0.25),
  /** Picking a place, a style or a length. */
  select: () => { tone(660, 0, 0.06, "square", 0.25); tone(990, 0.06, 0.08, "square", 0.25); },
  /** Back / cancel. */
  back: () => { tone(660, 0, 0.06, "square", 0.22); tone(440, 0.06, 0.08, "square", 0.22); },
  /** The booth slides to a new layout. */
  whoosh: () => noise(0, 0.35, 0.18, 300, 2400, 0.6),
  /** Your face is in. */
  ding: () => { tone(1046, 0, 0.12, "triangle", 0.4); tone(1568, 0.09, 0.25, "triangle", 0.35); },
  /** Countdown beep; the last one (1) is higher and longer. */
  count: (n: number) => (n === 1 ? tone(1318, 0, 0.32, "square", 0.32) : tone(880, 0, 0.14, "square", 0.3)),
  /** Shutter click and flash pop. */
  shutter: () => { noise(0, 0.05, 0.6, 3000, 6000, 1.2); noise(0.06, 0.08, 0.5, 2500, 5000, 1.2); tone(2200, 0.02, 0.25, "sine", 0.15, 400); },
  /** Printer chatter while the strip comes out. */
  print: (seconds: number) => {
    const steps = Math.floor(seconds / 0.07);
    for (let i = 0; i < steps; i++) noise(i * 0.07, 0.045, 0.22, 900 + (i % 3) * 300, 1600, 2);
    tone(180, 0, seconds, "sawtooth", 0.04);
  },
  /** Result fanfare. */
  tada: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.09, i === 3 ? 0.4 : 0.12, "square", 0.25)),
  /** Something went wrong. */
  sad: () => { tone(392, 0, 0.18, "square", 0.25); tone(311, 0.18, 0.3, "square", 0.25); },
};

/**
 * The booth "developing" sound: a soft motor hum and random computer bleeps.
 * Returns a stop function.
 */
export function startDeveloping(): () => void {
  const c = ac();
  if (!c || !master || muted) return () => undefined;
  const hum = c.createOscillator();
  const lfo = c.createOscillator();
  const lfoGain = c.createGain();
  const g = c.createGain();
  hum.type = "sawtooth";
  hum.frequency.value = 72;
  lfo.frequency.value = 3;
  lfoGain.gain.value = 6;
  lfo.connect(lfoGain).connect(hum.frequency);
  const f = c.createBiquadFilter();
  f.type = "lowpass";
  f.frequency.value = 380;
  g.gain.value = 0.0001;
  g.gain.exponentialRampToValueAtTime(0.07, c.currentTime + 0.4);
  hum.connect(f).connect(g).connect(master);
  hum.start();
  lfo.start();
  const notes = [1046, 1174, 1318, 1568, 1760, 2093];
  const bleeps = setInterval(() => {
    if (Math.random() < 0.6) tone(notes[Math.floor(Math.random() * notes.length)]!, 0, 0.05, "square", 0.1);
  }, 260);
  return () => {
    clearInterval(bleeps);
    const t = c.currentTime;
    g.gain.cancelScheduledValues(t);
    g.gain.setTargetAtTime(0.0001, t, 0.08);
    hum.stop(t + 0.4);
    lfo.stop(t + 0.4);
  };
}
