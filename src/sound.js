// The sounds: real recordings cut by art/sounds.py, played with a little variation so no two are quite the same.
import { settings } from './settings.js';

const files = import.meta.glob('./sound/*.mp3', { query: '?url', import: 'default', eager: true });
// Lines read aloud, one file each, and when each word of them begins, in seconds.
const voices = import.meta.glob('./voice/*.mp3', { query: '?url', import: 'default', eager: true });
export { default as wordTimes } from './voice/times.json';
const LOOPS = ['day', 'rain', 'snow', 'tin-roll', 'pod-hover', 'drone-fly'];
// How loud each thing in the story is.
const TOLD = { chuckle: 0.55, blossom: 0.8, sign: 0.45, drain: 0.5, cups: 0.6, letter: 0.7, ember: 0.45, falling: 0.9, maw: 0.7, inhale: 0.5, gulp: 0.8, burp: 0.75 };
const EDGE = 0.1; // seconds at each end of a loop that are only there to spare its seam
const any = (list) => list[Math.floor(Math.random() * list.length)];

async function bytes(url) {
  // The one-file build carries its files as data addresses, which some hosts will not fetch.
  if (url.startsWith('data:')) return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;
  return (await fetch(url)).arrayBuffer();
}

export class Sound {
  #takes = {}; // name: decoded takes
  #last = {};
  #recent = 0;
  #heard = {}; // how loud each loop that follows something is

  resume() {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = new GainNode(this.context, { gain: settings.volume });
      this.master.connect(new DynamicsCompressorNode(this.context, { threshold: -14, ratio: 3 })).connect(this.context.destination);
      this.tunes = new GainNode(this.context, { gain: settings.music });
      this.tunes.connect(this.master);
      this.#load();
    }
    this.context.resume().catch(() => {});
  }

  #load() {
    for (const [path, url] of Object.entries(files)) {
      const name = path.match(/([^/]+)\.mp3$/)[1];
      bytes(url).then((data) => this.context.decodeAudioData(data)).then((take) => {
        if (LOOPS.includes(name) || name.startsWith('tale-')) this.#loop(name, take);
        else (this.#takes[name.replace(/-\d+$/, '')] ??= []).push(take);
      }).catch((error) => console.warn(`No sound for ${name}`, error));
    }
  }

  #loop(name, buffer) {
    const gain = this[name] = new GainNode(this.context, { gain: 0 });
    const source = new AudioBufferSourceNode(this.context, { buffer, loop: true, loopStart: EDGE, loopEnd: buffer.duration - EDGE });
    const side = this[`side ${name}`] = new StereoPannerNode(this.context);
    source.connect(gain).connect(side).connect(this.master);
    source.start();
    if (name === 'day' && !this.told) gain.gain.setTargetAtTime(0.5, this.context.currentTime, 1.5);
    if (name === `tale-${this.told}`) this.scene(this.told); // the story began before it was ready
  }

  // Turns a loop up or down and to one side, as what makes it moves about.
  follow(name, volume, pan) {
    if (!this[name] || (Math.abs(volume - (this.#heard[name] ?? 0)) < 0.01 && (volume || !this.#heard[name]))) return;
    this.#heard[name] = volume;
    this[name].gain.setTargetAtTime(volume, this.context.currentTime, 0.12);
    this[`side ${name}`].pan.setTargetAtTime(pan, this.context.currentTime, 0.12);
  }

  suspend() { this.context?.suspend().catch(() => {}); }

  setVolume() {
    if (!this.master) return;
    this.master.gain.value = settings.volume;
  }

  update(dt) { this.#recent = Math.max(0, this.#recent - dt * 24); }

  // Plays one take, never the same twice in a row. `vary` is how far the speed may drift.
  play(name, { volume = 1, rate = 1, vary = 0.06, delay = 0, pan = 0, to = this.master } = {}) {
    const takes = this.#takes[name];
    if (!takes) return null;
    const take = takes.length > 1 ? any(takes.filter((t) => t !== this.#last[name])) : takes[0];
    this.#last[name] = take;
    const source = new AudioBufferSourceNode(this.context, { buffer: take, playbackRate: rate * (1 + (Math.random() - 0.5) * 2 * vary) });
    const loud = source.connect(new GainNode(this.context, { gain: volume }));
    (pan ? loud.connect(new StereoPannerNode(this.context, { pan })) : loud).connect(to);
    source.start(this.context.currentTime + delay);
    return source;
  }

  // ---- The field ----

  plant() { this.play('plant', { volume: 0.8 }); }
  dig() { this.play('plant', { volume: 1.3, rate: 0.85 }); this.play('tear', { volume: 0.7, rate: 0.75, delay: 0.12 }); }
  scoop() { this.play('plant', { volume: 0.55, rate: 0.95, vary: 0.12 }); }
  seed() { this.play('pop', { volume: 0.35, rate: 1.5 }); }
  pat() { this.play('step', { volume: 0.45, rate: 1.25, vary: 0.12 }); }
  knock() { this.play('thump', { volume: 0.6, rate: 1.5, vary: 0.15 }); this.play('drop', { volume: 0.7, rate: 0.8 }); }
  water() { this.play('splash', { volume: 0.8 }); }
  // A hand closes round the leaves and pulls.
  strain() { this.play('tug', { volume: 0.8 }); }
  grab() { this.play('grab', { volume: 0.7 }); }
  // It comes away: out of the earth with its roots, or off the stem. A bigger one sounds deeper.
  pick(root, grown = 0) {
    const rate = 1.08 - grown * 0.22;
    this.play(root ? 'pull' : 'pluck', { volume: 1.1 + grown * 0.2, rate });
  }
  // It lands in the basket.
  drop(grown = 0) { if (this.#allow()) this.play('basket', { volume: 0.8, rate: 1.1 - grown * 0.25, vary: 0.1 }); }
  ripe() { this.play('grab', { volume: 0.5, rate: 1.25 }); this.play('chime', { volume: 0.22, rate: 1.3 }); }
  tug() { this.play('tug', { volume: 1.1, rate: 0.85 }); }
  giant() { this.play('giant', { volume: 1.2, vary: 0.03 }); }
  lucky(level) { this.play('golden', { volume: 0.5 + level * 0.2, rate: 1 + level * 0.04, vary: 0.02 }); }
  glint(step) { this.play('chime', { volume: 0.16, rate: 0.9 + (step % 8) * 0.07 }); }
  // Reads a line aloud and quiets the guitar under it. One line at a time: a new one, or null, stops the last.
  async read(id) {
    const turn = this.turn = (this.turn ?? 0) + 1;
    this.reading?.fade.gain.setTargetAtTime(0, this.context.currentTime, 0.06);
    this.reading?.source.stop(this.context.currentTime + 0.4);
    this.reading = null;
    const url = id && voices[`./voice/${id}.mp3`];
    if (!url || !this.context) { this.tunes?.gain.setTargetAtTime(settings.music, this.context.currentTime, 0.5); return; }
    const buffer = await this.context.decodeAudioData(await bytes(url));
    if (turn !== this.turn) return;
    const source = new AudioBufferSourceNode(this.context, { buffer });
    const fade = new GainNode(this.context, { gain: 1.25 });
    source.connect(fade).connect(this.master);
    source.start(this.context.currentTime + 0.2);
    this.tunes.gain.setTargetAtTime(settings.music * 0.3, this.context.currentTime, 0.4);
    source.onended = () => { if (turn === this.turn) { this.reading = null; this.tunes.gain.setTargetAtTime(settings.music, this.context.currentTime, 0.8); this.#under(); } };
    this.reading = { source, fade };
    this.#under();
  }
  // The sound of a place in the story, under the voice. One melts into the next; null brings back the ranch.
  scene(name) {
    if (name === 'turn') name = 'bloom'; // the same quiet garden
    this.place = name ? this[`tale-${name}`] : null;
    if (!this.context) return;
    const now = this.context.currentTime;
    for (const [id, loop] of Object.entries(this)) if (id.startsWith('tale-') && loop !== this.place) loop.gain.setTargetAtTime(0, now, 0.55);
    this.day?.gain.setTargetAtTime(name ? 0 : 0.5, now, 0.6);
    this.told = name;
    this.#under();
  }
  #under() { this.place?.gain.setTargetAtTime(this.reading ? 0.36 : 0.62, this.context.currentTime, this.reading ? 0.3 : 0.9); }
  // One thing that happens in the story. `or` is played if there is no recording of it.
  tale(name, or) {
    if (!this.#takes[name]) return or?.();
    if (name !== 'inhale') return this.play(name, { volume: TOLD[name], vary: 0.02 });
    // This one lasts until `breathed`.
    const breath = this.breath = new GainNode(this.context, { gain: 1 });
    breath.connect(this.master);
    this.play(name, { volume: TOLD.inhale, vary: 0, to: breath });
  }
  breathed() { this.breath?.gain.setTargetAtTime(0, this.context.currentTime, 0.08); }
  // Quiets the guitar while something loud goes on.
  hush(quiet) { this.tunes?.gain.setTargetAtTime(quiet ? 0 : settings.music, this.context.currentTime, 0.35); }
  step(path) { this.play(path ? 'path' : 'step', { volume: 0.42, vary: 0.1 }); }

  // ---- Weather ----

  raining(amount) {
    if (!this.rain) return;
    this.rain.gain.setTargetAtTime(amount * 0.9, this.context.currentTime, 0.8);
    if (!this.told) this.day?.gain.setTargetAtTime(0.5 * (1 - Math.min(1, amount) * 0.7), this.context.currentTime, 2);
  }
  snowing(amount) { this.snow?.gain.setTargetAtTime(amount * 0.8, this.context.currentTime, 1.5); }
  // Louder and sooner the closer it hit.
  thunder(far) { this.play(far < 22 ? 'strike' : 'thunder', { volume: Math.max(0.2, 1.2 - far / 70), rate: far < 22 ? 1 : 0.85, delay: Math.min(1.4, far / 60) }); }
  // It starts as the star sets off, and is loudest as it lands.
  star() { this.play('star', { vary: 0 }); }
  ice() { if (this.#allow()) this.play('frost', { volume: 0.7 }); }
  bird() { this.play('bird', { volume: 0.5 + Math.random() * 0.5, vary: 0.08 }); }

  // ---- Everything else ----

  stamp() { this.play('stamp'); this.play('thump', { volume: 0.5 }); }
  plop() { this.play('pop', { volume: 1.1, rate: 0.8 }); }
  // What an animal says. A rabbit only rustles, and a dragon breathes out.
  call(kind) {
    this.play(kind);
  }
  bell() { for (const delay of [0, 0.28, 0.56]) this.play('bell', { delay, vary: 0.01 }); }
  home() { this.play('cheer', { vary: 0 }); this.play('chime', { volume: 0.5, delay: 0.5 }); }
  bought() { this.play('coins'); this.play('stamp', { volume: 0.4, delay: 0.08 }); }
  till() { this.play('coins', { volume: 1.1 }); }
  coin() { if (this.#allow()) this.play('coin'); }
  burner() { this.play('fire', { volume: 1.2 }); }
  no() { this.play('no'); }
  page() { this.play('page', { volume: 0.8 }); }
  click() { this.play('drop', { volume: 0.5, rate: 1.3 }); }

  free() { return this.#allow(); }
  // A few sounds a moment is plenty when the whole crew is busy.
  #allow() { return this.#recent < 5 && Boolean(++this.#recent); }
}

// Two guitar tunes, taking turns, with room in between to hear the birds.
const TUNES = ['morning', 'porch'];
const REST = [14, 30]; // seconds

export class Music {
  #next = 0;
  #wait = 2.5;

  update(dt, sound) {
    this.#wait -= dt;
    if (this.#wait > 0) return;
    const playing = sound.play(TUNES[this.#next % TUNES.length], { vary: 0, volume: 1.6, to: sound.tunes });
    if (!playing) { this.#wait = 0.5; return; } // still being read
    this.#next++;
    this.#wait = playing.buffer.duration + REST[0] + Math.random() * (REST[1] - REST[0]);
  }
}
