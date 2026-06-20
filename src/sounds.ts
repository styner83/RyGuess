let ctx: AudioContext | null = null;

function ac(): AudioContext {
  if (!ctx) ctx = new AudioContext();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(
  freq: number,
  vol: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  startDelaySec = 0,
) {
  const c = ac();
  const osc  = c.createOscillator();
  const gain = c.createGain();
  osc.connect(gain);
  gain.connect(c.destination);
  osc.type = type;
  osc.frequency.value = freq;
  const t = c.currentTime + startDelaySec;
  gain.gain.setValueAtTime(vol, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + durationSec);
  osc.start(t);
  osc.stop(t + durationSec);
}

/** Short blip when a digit key is pressed. */
export function playKey() {
  tone(520, 0.08, 0.06);
}

/** Pleasant ding for a correct slot. Call with delayMs to stagger. */
export function playHit(delayMs = 0) {
  const d = delayMs / 1000;
  tone(1046.5, 0.18, 0.55, 'sine', d);   // C6 fundamental
  tone(1568.0, 0.08, 0.45, 'sine', d);   // G6 harmonic — adds sparkle
}

/** Soft low thud for a missed slot. */
export function playMiss(delayMs = 0) {
  tone(180, 0.07, 0.18, 'sine', delayMs / 1000);
}

/** Ascending 4-note fanfare for a win. */
export function playWin() {
  const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
  notes.forEach((freq, i) => {
    tone(freq, 0.22 + i * 0.04, 0.5, 'sine', i * 0.13);
  });
}
