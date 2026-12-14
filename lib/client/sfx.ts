/** Little original sound effects, synthesized so there are no audio files. */

export type Sound = "join" | "lock" | "drum" | "cash" | "fanfare" | "boom" | "tomato" | "coin";

interface Note {
  freq: number;
  at: number;
  length: number;
  type?: OscillatorType;
  volume?: number;
}

const SONGS: Record<Sound, Note[]> = {
  join: [
    { freq: 392, at: 0, length: 0.1 },
    { freq: 659, at: 0.09, length: 0.16 },
  ],
  lock: [{ freq: 880, at: 0, length: 0.09, type: "square", volume: 0.08 }],
  drum: Array.from({ length: 34 }, (_, i) => ({
    freq: 90 + (i % 2) * 25,
    at: i * 0.07,
    length: 0.06,
    type: "triangle" as const,
    volume: 0.05 + i * 0.006,
  })),
  boom: [
    { freq: 60, at: 0, length: 0.5, type: "triangle", volume: 0.35 },
    { freq: 90, at: 0, length: 0.25, type: "sawtooth", volume: 0.12 },
  ],
  // The classic 8-bit coin: a short square-wave note that jumps up and rings.
  coin: [
    { freq: 988, at: 0, length: 0.09, type: "square", volume: 0.08 },
    { freq: 1319, at: 0.075, length: 0.55, type: "square", volume: 0.08 },
  ],
  // A small plop under the splash; the wet part is made of noise, below.
  tomato: [{ freq: 110, at: 0, length: 0.09, volume: 0.06 }],
  cash: [
    { freq: 988, at: 0, length: 0.08, type: "square", volume: 0.1 },
    { freq: 1319, at: 0.08, length: 0.4, type: "square", volume: 0.1 },
  ],
  fanfare: [523, 523, 523, 698, 880, 784, 880, 1047].map((freq, i) => ({
    freq,
    at: i * 0.14,
    length: i === 7 ? 0.7 : 0.13,
    type: "sawtooth" as const,
    volume: 0.08,
  })),
};

let context: AudioContext | null = null;

const listeners = new Set<() => void>();
const changed = () => listeners.forEach((listener) => listener());

/** False while the browser is holding sound back, which it does after a reload until a click. */
export function audioReady(): boolean {
  return context?.state === "running";
}

export function subscribeAudio(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Browsers only allow sound after a tap or click, so call this from one. */
export async function unlockAudio(): Promise<void> {
  try {
    if (!context) {
      context = new AudioContext();
      context.onstatechange = changed;
    }
    await context.resume();
  } catch (error) {
    console.warn("Sound is not available", error);
  }
  changed();
}

let effectsOn = true;

export function setEffects(on: boolean): void {
  effectsOn = on;
}

/** A burst of hiss that gets duller as it fades, which the ear hears as something wet. */
function squelch(at: number, length: number, from: number, to: number, volume: number): void {
  if (!context) return;
  const buffer = context.createBuffer(1, Math.floor(context.sampleRate * length), context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i += 1) samples[i] = (Math.random() * 2 - 1) * (1 - i / samples.length) ** 2;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  source.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(from, at);
  filter.frequency.exponentialRampToValueAtTime(to, at + length);
  // Eases in over a few milliseconds, so there is no sharp crack at the start.
  gain.gain.setValueAtTime(0.001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(at);
}

/** One soft splash, then a light spatter of drops landing around it. */
function splash(at: number): void {
  squelch(at, 0.24, 1600, 300, 0.2);
  for (let drop = 0; drop < 7; drop += 1) {
    squelch(at + 0.06 + drop * 0.035 + Math.random() * 0.02, 0.04, 1200 + Math.random() * 1200, 500, 0.04 + Math.random() * 0.04);
  }
}

/** A volley of tomatoes should not turn into a racket. */
const SPLASH_GAP = 0.3;
let lastSplash = -SPLASH_GAP;

export function play(sound: Sound): void {
  if (!effectsOn || !context || context.state !== "running") return;
  const start = context.currentTime;
  if (sound === "tomato") {
    if (start - lastSplash < SPLASH_GAP) return;
    lastSplash = start;
    splash(start);
  }
  for (const note of SONGS[sound]) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = note.type ?? "sine";
    oscillator.frequency.value = note.freq;
    gain.gain.setValueAtTime(note.volume ?? 0.15, start + note.at);
    gain.gain.exponentialRampToValueAtTime(0.001, start + note.at + note.length);
    oscillator.connect(gain).connect(context.destination);
    oscillator.start(start + note.at);
    oscillator.stop(start + note.at + note.length);
  }
}

/*
 * Background music: an original four-bar bounce, scheduled a little ahead so it
 * keeps time even when the browser slows timers down in a hidden tab.
 */
const STEP = 60 / 112 / 2; // one eighth note at 112 beats a minute
const AHEAD = 1.5;
const MUSIC_VOLUME = 0.35;
const BASS = [130.81, 110, 87.31, 98];
const CHORDS = [
  [261.63, 329.63, 392],
  [220, 261.63, 329.63],
  [174.61, 220, 261.63],
  [196, 246.94, 293.66],
];
/** One bar per row, eight steps each. Zero is a rest. */
const MELODY = [
  [659.25, 0, 783.99, 659.25, 0, 523.25, 0, 0],
  [440, 0, 523.25, 0, 659.25, 0, 587.33, 0],
  [523.25, 0, 440, 523.25, 0, 698.46, 0, 0],
  [587.33, 0, 493.88, 0, 587.33, 0, 783.99, 0],
];

let musicGain: GainNode | null = null;
let musicTimer: ReturnType<typeof setInterval> | undefined;
let nextStepAt = 0;
let step = 0;

function pluck(out: GainNode, freq: number, at: number, length: number, type: OscillatorType, volume: number) {
  if (!context) return;
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  oscillator.type = type;
  oscillator.frequency.value = freq;
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.001, at + length);
  oscillator.connect(gain).connect(out);
  oscillator.start(at);
  oscillator.stop(at + length);
}

function schedule(): void {
  if (!context || context.state !== "running") return;
  if (!musicGain) {
    musicGain = context.createGain();
    musicGain.gain.value = MUSIC_VOLUME;
    musicGain.connect(context.destination);
  }
  if (nextStepAt < context.currentTime) nextStepAt = context.currentTime + 0.05;
  while (nextStepAt < context.currentTime + AHEAD) {
    const bar = Math.floor(step / 8) % 4;
    const beat = step % 8;
    if (beat === 0 || beat === 4) pluck(musicGain, BASS[bar], nextStepAt, 0.34, "triangle", 0.2);
    if (beat === 2 || beat === 6) {
      for (const freq of CHORDS[bar]) pluck(musicGain, freq, nextStepAt, 0.16, "sine", 0.05);
    }
    if (MELODY[bar][beat]) pluck(musicGain, MELODY[bar][beat], nextStepAt, 0.22, "triangle", 0.06);
    nextStepAt += STEP;
    step += 1;
  }
}

export function startMusic(): void {
  if (musicTimer !== undefined) return;
  void unlockAudio();
  schedule();
  musicTimer = setInterval(schedule, 250);
}

export function stopMusic(): void {
  clearInterval(musicTimer);
  musicTimer = undefined;
  // Dropping the output silences notes already scheduled.
  musicGain?.disconnect();
  musicGain = null;
}

/** Turns the music down while something needs to be heard. */
export function duckMusic(quiet: boolean): void {
  if (!context || !musicGain) return;
  musicGain.gain.setTargetAtTime(quiet ? MUSIC_VOLUME * 0.3 : MUSIC_VOLUME, context.currentTime, 0.2);
}
