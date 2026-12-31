// A small synthesised music box. No samples.
import { noteForRow } from './strip.js';

// Struck steel is inharmonic: these partials sit away from the whole-number overtones.
const PARTIALS = [
  { ratio: 1, gain: 1, decay: 1.9 },
  { ratio: 2.76, gain: 0.22, decay: 0.7 },
  { ratio: 5.4, gain: 0.12, decay: 0.22 },
];
const LOUDNESS = { commit: 0.2, pr: 0.15, release: 0.26, fork: 0.1 };

export class MusicBoxSound {
  #ctx = null;
  #out = null;

  /** Browsers only allow this after a click, tap or key press. */
  wake() {
    if (!this.#ctx) this.#build();
    if (this.#ctx.state !== 'running') this.#ctx.resume();
  }

  #build() {
    const ctx = new AudioContext();
    const out = ctx.createDynamicsCompressor();
    const room = ctx.createConvolver();
    const wet = ctx.createGain();
    room.buffer = woodenBox(ctx);
    wet.gain.value = 0.35;
    out.connect(ctx.destination);
    out.connect(room).connect(wet).connect(ctx.destination);
    this.#ctx = ctx;
    this.#out = out;
  }

  pluck({ row, kind }) {
    if (this.#ctx?.state !== 'running') return;
    this.#strike(noteForRow(row), LOUDNESS[kind]);
    if (kind === 'release') this.#strike(noteForRow(row) - 12, LOUDNESS[kind] * 0.7, 2);
  }

  #strike(note, loudness, ring = 1) {
    const now = this.#ctx.currentTime;
    const frequency = 440 * 2 ** ((note - 69) / 12);
    for (const { ratio, gain, decay } of PARTIALS) {
      const osc = this.#ctx.createOscillator();
      const env = this.#ctx.createGain();
      const length = decay * ring;
      osc.frequency.value = frequency * ratio;
      env.gain.setValueAtTime(0, now);
      env.gain.linearRampToValueAtTime(loudness * gain, now + 0.003);
      env.gain.exponentialRampToValueAtTime(0.0001, now + length);
      osc.connect(env).connect(this.#out);
      osc.start(now);
      osc.stop(now + length);
    }
  }
}

/** A short burst of fading noise, used as the echo of the box around the comb. */
function woodenBox(ctx) {
  const length = ctx.sampleRate * 0.9;
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** 4;
  }
  return buffer;
}
