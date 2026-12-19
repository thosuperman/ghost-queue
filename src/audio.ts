// All sound is synthesised at runtime with WebAudio. No audio files, no third-party music.
let ctx: AudioContext | null = null;
let muted = false;

export function unlockAudio(): void {
  try {
    if (!ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    ctx = null;
  }
}

export function toggleMute(): boolean {
  muted = !muted;
  return muted;
}
export function isMuted(): boolean {
  return muted;
}

function tone(freq: number, dur: number, type: OscillatorType, vol: number, delay = 0, slideTo?: number): void {
  if (!ctx || muted || ctx.state !== 'running') return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(ctx.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

export const sfx = {
  tick: () => tone(440, 0.12, 'square', 0.08),
  go: () => tone(880, 0.35, 'square', 0.1),
  /** Bright rising arpeggio: "someone left this for you". */
  gift: () => {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.28, 'triangle', 0.16, i * 0.07));
    tone(1568, 0.5, 'sine', 0.08, 0.3);
  },
  hit: () => tone(140, 0.25, 'sawtooth', 0.14, 0, 50),
  block: () => tone(700, 0.18, 'square', 0.1, 0, 300),
  warp: () => tone(300, 0.3, 'sine', 0.12, 0, 1200),
  boost: () => tone(200, 0.5, 'sawtooth', 0.07, 0, 600),
  place: () => {
    tone(660, 0.12, 'triangle', 0.14);
    tone(990, 0.2, 'triangle', 0.14, 0.08);
  },
  end: () => [392, 494, 587, 784].forEach((f, i) => tone(f, 0.35, 'triangle', 0.14, i * 0.12)),
};
