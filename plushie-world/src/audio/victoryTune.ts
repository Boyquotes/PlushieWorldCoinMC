/** One note: its pitch (MIDI number, 60 is middle C), and when it starts and how long it lasts, in beats. */
export interface Note {
  pitch: number;
  start: number;
  length: number;
}

/** Seconds. */
export const BEAT = 0.15;

/** Four notes climbing, a step back, and a long last one. */
export const MELODY: readonly Note[] = [
  { pitch: 67, start: 0, length: 1 },
  { pitch: 72, start: 1, length: 1 },
  { pitch: 76, start: 2, length: 1 },
  { pitch: 79, start: 3, length: 2 },
  { pitch: 76, start: 5, length: 1 },
  { pitch: 79, start: 6, length: 2 },
  { pitch: 81, start: 8, length: 1 },
  { pitch: 83, start: 9, length: 1 },
  { pitch: 84, start: 10, length: 8 },
];

/** The chords under it: C, F with the climb to the end, and C. */
export const CHORDS: readonly Note[] = [
  { pitch: 48, start: 0, length: 5 },
  { pitch: 64, start: 3, length: 4 },
  { pitch: 72, start: 3, length: 4 },
  { pitch: 53, start: 8, length: 2 },
  { pitch: 69, start: 8, length: 2 },
  { pitch: 48, start: 10, length: 8 },
  { pitch: 67, start: 10, length: 8 },
  { pitch: 72, start: 10, length: 8 },
  { pitch: 76, start: 10, length: 8 },
];
