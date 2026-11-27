// Background sounds for focus time, generated in the browser so they also work offline.
export type SoundKind = 'rain'|'waves'|'forest';
let ctx: AudioContext | null = null, master: GainNode | null = null, current: SoundKind | '' = '', volume = .5;
let nodes: AudioScheduledSourceNode[] = [], timers: ReturnType<typeof setInterval>[] = [], out: GainNode | null = null;
const subs = new Set<() => void>();
export const soundState = () => current;
export const soundVolume = () => volume;
export const onSound = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const emit = () => subs.forEach(f => f());

function noise(c: AudioContext, brown: boolean) {
  const len = c.sampleRate * 6, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const white = Math.random() * 2 - 1; if (brown) { last = (last + .02 * white) / 1.02; d[i] = last * 3.2; } else d[i] = white * .5; }
  // Blend the end into the start so the loop has no click.
  const f = c.sampleRate / 10 | 0; for (let i = 0; i < f; i++) { const k = i / f; d[len - f + i] = d[len - f + i] * (1 - k) + d[i] * k; }
  const src = c.createBufferSource(); src.buffer = buf; src.loop = true; src.loopStart = f / c.sampleRate; nodes.push(src); return src;
}
const filter = (c: AudioContext, type: BiquadFilterType, freq: number) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; return f; };
const gain = (c: AudioContext, v: number) => { const g = c.createGain(); g.gain.value = v; return g; };
const lfo = (c: AudioContext, rate: number, depth: number, target: AudioParam) => { const o = c.createOscillator(), g = gain(c, depth); o.frequency.value = rate; o.connect(g); g.connect(target); nodes.push(o); };
const chain = (...n: AudioNode[]) => n.reduce((a, b) => (a.connect(b), b));
function blip(c: AudioContext, to: AudioNode, from: number, end: number, at: number, len: number, peak: number) {
  const o = c.createOscillator(), g = gain(c, 0);
  o.frequency.setValueAtTime(from, at); o.frequency.exponentialRampToValueAtTime(end, at + len);
  g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + len * .2); g.gain.exponentialRampToValueAtTime(.0001, at + len);
  chain(o, g, to); o.start(at); o.stop(at + len + .02);
}

const BUILD: Record<SoundKind, (c: AudioContext, to: AudioNode) => void> = {
  rain(c, to) {
    chain(noise(c, false), filter(c, 'highpass', 500), filter(c, 'lowpass', 6500), gain(c, .5), to);
    chain(noise(c, true), filter(c, 'lowpass', 900), gain(c, .35), to);
    timers.push(setInterval(() => { for (let i = 0; i < 4; i++) { const f = 1400 + Math.random() * 2800; blip(c, to, f, f * .55, c.currentTime + Math.random() * .25, .02 + Math.random() * .03, .015 + Math.random() * .05); } }, 220));
  },
  waves(c, to) {
    for (const [rate, level] of [[.085, .55], [.13, .35]]) {
      const low = filter(c, 'lowpass', 650), swell = gain(c, level);
      chain(noise(c, true), low, swell, to); lfo(c, rate, 450, low.frequency); lfo(c, rate, level * .85, swell.gain);
    }
    const foam = gain(c, .06); chain(noise(c, false), filter(c, 'highpass', 1800), foam, to); lfo(c, .085, .055, foam.gain);
  },
  forest(c, to) {
    const wind = gain(c, .28), low = filter(c, 'lowpass', 520);
    chain(noise(c, true), low, wind, to); lfo(c, .07, .12, wind.gain); lfo(c, .11, 180, low.frequency);
    chain(noise(c, false), filter(c, 'highpass', 3500), gain(c, .025), to);
    let wait = 0;
    timers.push(setInterval(() => {
      if (wait-- > 0) return; wait = Math.random() * 3 | 0;
      const base = 2100 + Math.random() * 2200, n = 2 + (Math.random() * 5 | 0), gap = .09 + Math.random() * .09, up = Math.random() > .5 ? 1.3 : .75, level = .03 + Math.random() * .07;
      for (let i = 0; i < n; i++) blip(c, to, base, base * up, c.currentTime + .05 + i * gap, gap * .75, level);
    }, 900));
  },
};
function silence() {
  timers.forEach(clearInterval); timers = [];
  const old = nodes, bus = out; nodes = []; out = null;
  if (ctx && bus) { bus.gain.setTargetAtTime(0, ctx.currentTime, .08); setTimeout(() => { old.forEach(n => { try { n.stop(); } catch { /* already stopped */ } }); bus.disconnect(); }, 500); }
}
export function playSound(kind: SoundKind) {
  try {
    if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); }
    void ctx.resume(); silence();
    out = ctx.createGain(); out.gain.value = 0; out.connect(master!); out.gain.setTargetAtTime(1, ctx.currentTime, .4);
    BUILD[kind](ctx, out); nodes.forEach(n => n.start()); current = kind;
  } catch { silence(); current = ''; }
  emit();
}
export function stopSound() { silence(); current = ''; emit(); }
export function setVolume(v: number) { volume = Math.min(1, Math.max(0, v)); if (ctx && master) master.gain.setTargetAtTime(volume, ctx.currentTime, .05); emit(); }
