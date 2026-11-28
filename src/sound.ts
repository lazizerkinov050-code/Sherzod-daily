// Background sounds for focus time: real nature recordings played as seamless loops (credits in assets/SOUNDS.md).
export type SoundKind = 'rain'|'storm'|'waves'|'forest';
type File = 'rain'|'thunder'|'waves'|'birds'|'stream';
// Each file holds the loop followed by a copy of its first second, so the window [PAD, PAD + seconds] repeats without a seam.
const PAD = .5, SECONDS: Record<File, number> = { rain: 45, thunder: 0, waves: 70, birds: 70, stream: 24 };
const MIX: Record<SoundKind, [File, number][]> = { rain: [['rain', 1]], storm: [['rain', .85]], waves: [['waves', 1]], forest: [['birds', 1], ['stream', .7]] };

let ctx: AudioContext | null = null, master: GainNode | null = null, current: SoundKind | '' = '', volume = .6;
let nodes: AudioScheduledSourceNode[] = [], timer: ReturnType<typeof setTimeout> | undefined, out: GainNode | null = null, turn = 0;
const subs = new Set<() => void>();
export const soundState = () => current;
export const soundVolume = () => volume;
export const onSound = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
const emit = () => subs.forEach(f => f());

// The single page carries the files inside itself; the installed app loads them from its own folder.
async function load(c: AudioContext, name: File) {
  const src: string = (window as any).SD_SND[name];
  let bytes: ArrayBuffer;
  if (src.startsWith('data:')) bytes = Uint8Array.from(atob(src.slice(src.indexOf(',') + 1)), x => x.charCodeAt(0)).buffer;
  else { const r = await fetch(src); if (!r.ok) throw new Error('sound ' + r.status); bytes = await r.arrayBuffer(); }
  return c.decodeAudioData(bytes);
}
const gain = (c: AudioContext, v: number) => { const g = c.createGain(); g.gain.value = v; return g; };
// Thunder rolls at uneven intervals, each time nearer or further away.
function thunder(c: AudioContext, to: AudioNode, buffer: AudioBuffer, wait: number) {
  timer = setTimeout(() => {
    const near = Math.random(), src = c.createBufferSource(), tone = c.createBiquadFilter(), side = c.createStereoPanner(), g = gain(c, .55 + near * .6);
    src.buffer = buffer; src.playbackRate.value = .8 + Math.random() * .22;
    tone.type = 'lowpass'; tone.frequency.value = near > .55 ? 16000 : 900 + near * 3000;
    side.pan.value = Math.random() * 1.2 - .6;
    src.connect(tone).connect(side).connect(g).connect(to); src.start(); nodes.push(src);
    src.onended = () => { nodes = nodes.filter(n => n !== src); g.disconnect(); };
    thunder(c, to, buffer, 14000 + Math.random() * 18000);
  }, wait);
}
function silence() {
  turn++; clearTimeout(timer);
  const old = nodes, bus = out; nodes = []; out = null;
  if (ctx && bus) { bus.gain.setTargetAtTime(0, ctx.currentTime, .08); setTimeout(() => { old.forEach(n => { try { n.stop(); } catch { /* already stopped */ } }); bus.disconnect(); }, 500); }
}
// Resolves false when the sound could not be loaded (for example the very first time without internet).
export async function playSound(kind: SoundKind): Promise<boolean> {
  let mine = 0;
  try {
    // The audio context has to be woken directly inside the tap, before anything is awaited.
    if (!ctx) { ctx = new AudioContext(); master = ctx.createGain(); master.gain.value = volume; master.connect(ctx.destination); }
    const c = ctx; void c.resume(); silence(); mine = turn; current = kind; emit();
    const [beds, roll] = await Promise.all([Promise.all(MIX[kind].map(([name]) => load(c, name))), kind === 'storm' ? load(c, 'thunder') : null]);
    if (mine !== turn) return true;
    const bus = out = gain(c, 0); bus.connect(master!); bus.gain.setTargetAtTime(1, c.currentTime, .4);
    MIX[kind].forEach(([name, level], i) => {
      const src = c.createBufferSource(); src.buffer = beds[i]; src.loop = true; src.loopStart = PAD; src.loopEnd = PAD + SECONDS[name];
      src.connect(gain(c, level)).connect(bus); src.start(0, PAD); nodes.push(src);
    });
    if (roll) thunder(c, bus, roll, 1500);
    return true;
  } catch {
    if (mine !== turn) return true;
    silence(); current = ''; emit(); return false;
  }
}
export function stopSound() { silence(); current = ''; emit(); }
export function setVolume(v: number) { volume = Math.min(1, Math.max(0, v)); if (ctx && master) master.gain.setTargetAtTime(volume, ctx.currentTime, .05); emit(); }
