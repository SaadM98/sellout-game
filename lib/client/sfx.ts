/** Little original sound effects, synthesized so there are no audio files. */

export type Sound = "join" | "lock" | "drum" | "cash" | "fanfare";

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

/** Browsers only allow sound after a tap or click, so call this from one. */
export function unlockAudio(): void {
  try {
    context ??= new AudioContext();
    void context.resume();
  } catch {
    context = null;
  }
}

export function play(sound: Sound): void {
  if (!context || context.state !== "running") return;
  const start = context.currentTime;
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
