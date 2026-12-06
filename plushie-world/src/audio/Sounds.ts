// Every sound is made here, from tones and noise: no files to load.
import { BEAT, CHORDS, MELODY, type Note } from './victoryTune.ts';

const MASTER_VOLUME = 0.5;
/** Seconds. */
const NOISE_LENGTH = 0.2;
/** After the sound of the last coin. */
const VICTORY_DELAY = 0.4;

/** Each kind of sound has its own volume. */
export type SoundKind = 'steps' | 'coins' | 'music';
const KINDS: readonly SoundKind[] = ['steps', 'coins', 'music'];

export type Volumes = Readonly<Record<SoundKind | 'master', number>>;

interface Tone {
  kind: SoundKind;
  from: number;
  to: number;
  /** Seconds. */
  start: number;
  length: number;
  volume: number;
  type: OscillatorType;
}

/** The game's sounds; silent until `enable`. Volumes go from 0 to 1. */
export class Sounds {
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private readonly kinds = new Map<SoundKind, GainNode>();
  private volumes: Volumes = { master: 1, steps: 1, coins: 1, music: 1 };
  private muted = false;
  private noise: AudioBuffer | null = null;

  /** Browsers only let a page make sound after a click. */
  enable() {
    this.context ??= new AudioContext();
    void this.context.resume();
    if (this.output) return;
    // Some browsers (on phones above all) still wait for the next press.
    window.addEventListener('pointerup', () => void this.context?.resume());
    const master = this.context.createGain();
    master.connect(this.context.destination);
    this.output = master;
    for (const kind of KINDS) {
      const gain = this.context.createGain();
      gain.connect(master);
      this.kinds.set(kind, gain);
    }
    this.applyVolumes();
    this.noise = createNoise(this.context);
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    this.applyVolumes();
  }

  /** From 0 to 1. */
  setVolumes(volumes: Volumes) {
    this.volumes = volumes;
    this.applyVolumes();
  }

  private applyVolumes() {
    if (this.output) this.output.gain.value = this.muted ? 0 : MASTER_VOLUME * this.volumes.master;
    for (const [kind, gain] of this.kinds) gain.gain.value = this.volumes[kind];
  }

  /** A soft foot on the grass: duller and quieter walking than running. */
  step(running: boolean, volume = 1) {
    const pitch = 0.9 + Math.random() * 0.2;
    if (running) this.thud(520 * pitch, 0.11, 0.55 * volume);
    else this.thud(330 * pitch, 0.09, 0.35 * volume);
  }

  /** A natural springy rise; on double jump, a higher airy two-note rebound so it feels like a fresh launch. */
  jump(volume = 1, isDouble = false) {
    if (isDouble) {
      this.tone({ kind: 'steps', from: 330, to: 820, start: 0, length: 0.17, volume: 0.28 * volume, type: 'sine' });
      this.tone({ kind: 'steps', from: 520, to: 1080, start: 0.025, length: 0.17, volume: 0.16 * volume, type: 'triangle' });
      this.thud(1350, 0.11, 0.24 * volume);
      return;
    }
    this.tone({ kind: 'steps', from: 205, to: 520, start: 0, length: 0.17, volume: 0.28 * volume, type: 'sine' });
    this.thud(560, 0.08, 0.28 * volume);
  }

  /** A soft muffled cushion when the plushie lands back on the ground. */
  land(impact = 0.6, volume = 1) {
    const strength = Math.min(1, Math.max(0.25, impact));
    this.thud(220 + strength * 190, 0.095, (0.16 + strength * 0.24) * volume);
    this.tone({
      kind: 'steps',
      from: 125 + strength * 25,
      to: 64,
      start: 0,
      length: 0.08,
      volume: (0.08 + strength * 0.1) * volume,
      type: 'sine',
    });
  }

  /** Two bright notes. */
  coin(volume = 1) {
    this.tone({ kind: 'coins', from: 988, to: 988, start: 0, length: 0.08, volume: 0.18 * volume, type: 'triangle' });
    this.tone({ kind: 'coins', from: 1319, to: 1319, start: 0.08, length: 0.35, volume: 0.22 * volume, type: 'triangle' });
  }

  /** A cheerful cascading sparkle when arrival coins rain from the sky. */
  coinShower(volume = 1) {
    const notes = [1046.5, 1318.5, 1568, 2093];
    notes.forEach((freq, index) => {
      this.tone({
        kind: 'coins',
        from: freq,
        to: freq,
        start: index * 0.065,
        length: 0.24,
        volume: 0.13 * volume,
        type: 'triangle',
      });
    });
  }

  /** A little tune, for the end of the round. */
  victory() {
    const play = (notes: readonly Note[], volume: number, type: OscillatorType) => {
      for (const { pitch, start, length } of notes) {
        const frequency = 440 * 2 ** ((pitch - 69) / 12);
        const begin = VICTORY_DELAY + start * BEAT;
        const tone = { from: frequency, to: frequency, start: begin, length: length * BEAT * 1.4, volume, type };
        this.tone({ kind: 'music', ...tone });
      }
    };
    play(MELODY, 0.3, 'triangle');
    play(CHORDS, 0.11, 'triangle');
  }

  private tone({ kind, from, to, start, length, volume, type }: Tone) {
    if (!this.context || !this.output) return;
    const begin = this.context.currentTime + start;
    const oscillator = this.context.createOscillator();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(from, begin);
    oscillator.frequency.exponentialRampToValueAtTime(to, begin + length);
    oscillator.connect(this.fade(kind, begin, length, volume));
    oscillator.start(begin);
    oscillator.stop(begin + length);
  }

  /** A foot: noise with its high part cut off. */
  private thud(cutoff: number, length: number, volume: number) {
    if (!this.context || !this.output) return;
    const begin = this.context.currentTime;
    const source = this.context.createBufferSource();
    source.buffer = this.noise;
    const filter = this.context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    source.connect(filter).connect(this.fade('steps', begin, length, volume));
    source.start(begin);
    source.stop(begin + length);
  }

  /** From the volume down to nothing. */
  private fade(kind: SoundKind, begin: number, length: number, volume: number): AudioNode {
    const gain = this.context!.createGain();
    gain.gain.setValueAtTime(Math.max(0.0001, volume), begin);
    gain.gain.exponentialRampToValueAtTime(0.0001, begin + length);
    gain.connect(this.kinds.get(kind)!);
    return gain;
  }
}

function createNoise(context: AudioContext): AudioBuffer {
  const buffer = context.createBuffer(1, context.sampleRate * NOISE_LENGTH, context.sampleRate);
  const samples = buffer.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  return buffer;
}

/** How loud something is from that far away: 1 right here, 0 beyond what can be heard. */
export function volumeAt(distance: number): number {
  const REACH = 25;
  return Math.max(0, 1 - distance / REACH) ** 2;
}
