import { settings, saveSettings } from './settings.js';

const STEPS = [
  { pixels: 2, shadow: 2048, every: 2, grass: 1, near: 9 },
  { pixels: 1.5, shadow: 2048, every: 2, grass: 1, near: 9 },
  { pixels: 1.25, shadow: 2048, every: 2, grass: 0.8, near: 8 },
  { pixels: 1, shadow: 1536, every: 2, grass: 0.7, near: 7 },
  { pixels: 0.85, shadow: 1024, every: 3, grass: 0.5, near: 6 },
  { pixels: 0.7, shadow: 1024, every: 3, grass: 0.35, near: 5 },
];
const CHOSEN = { low: 4, medium: 3, high: 1 };
const ULTRA = { pixels: 2, shadow: 4096, every: 1, grass: 1, near: 16 };
const SLOW = 1000 / 52;
const FINE = 1000 / 58;
const WATCH = 45;

export class Pace {
  #times = [];
  #skip = 60;
  #good = 0;
  #failed = new Map();
  #before = null;
  #failedBefore = null;
  fps = 60;

  constructor(apply, start, tooMuch = () => {}) {
    this.apply = apply;
    this.tooMuch = tooMuch;
    this.step = settings.step ?? start;
  }

  get now() { return settings.looks === 'ultra' ? ULTRA : STEPS[this.step]; }
  get #best() { return devicePixelRatio > 1.5 ? 0 : devicePixelRatio > 1.25 ? 1 : devicePixelRatio > 1 ? 2 : 1; }

  start() {
    const { looks } = settings;
    this.go(CHOSEN[looks] ?? Math.max(this.#best, settings.step ?? this.step));
  }
  go(step) {
    this.step = Math.min(STEPS.length - 1, Math.max(0, step));
    this.#times = [];
    this.#skip = 20;
    this.#good = 0;
    this.apply(this.now);
  }
  rest(frames = 30) { this.#times = []; this.#skip = frames; }

  set brief(on) {
    if (on === (this.#before !== null)) return;
    if (on) { this.#before = this.step; this.#failedBefore = new Map(this.#failed); return; }
    const step = this.#before;
    this.#failed = this.#failedBefore;
    this.#before = null;
    if (step !== this.step && settings.looks === 'auto') this.go(step);
  }

  frame(ms) {
    if (this.#skip-- > 0 || ms > 400) return;
    this.#skip = 0;
    this.#times.push(ms);
    if (this.#times.length < WATCH) return;
    const total = this.#times.reduce((a, b) => a + b, 0);
    const middle = this.#times.sort((a, b) => a - b)[Math.floor(WATCH * 0.6)];
    this.#times = [];
    this.fps = 1000 * WATCH / total;
    if (settings.looks !== 'auto') return;
    if (middle > SLOW) {
      this.#failed.set(this.step, (this.#failed.get(this.step) ?? 0) + 1);
      if (this.step < STEPS.length - 1) { this.go(this.step + (middle > 30 ? 2 : 1)); this.#keep(); }
      else if (this.#before === null && this.#failed.get(this.step) === 3) this.tooMuch();
    } else if (middle < FINE) {
      this.#good += total / 1000;
      if (this.#good > 14 && this.step > this.#best && (this.#failed.get(this.step - 1) ?? 0) < 2) { this.go(this.step - 1); this.#keep(); }
    } else this.#good = 0;
  }
  #keep() { if (this.#before !== null) return; settings.step = this.step; saveSettings(); }
}
