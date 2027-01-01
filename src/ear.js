const files = import.meta.glob(['./sound/{bird,coin,coins,splash,chime,pop,pluck,pull,plant,tear,basket,drop,grab,golden,cheer}-*.mp3', './sound/machine/*.mp3'], { query: '?url', import: 'default', eager: true });

const SCENES = {
  plow: { lift: 0.9, motor: 'engine', work: 'soil', loud: 0.62, enter: ['clunk', 'drop', 'plant'], rumble: 0.42, beat: [['plant', 0.62, 0.92], ['pull', 0.5, 0.8], ['plant', 0.5, 1.04], ['pop', 0.4, 0.62]] },
  sow: { lift: 1.6, motor: 'engine', work: 'seeds', loud: 0.42, enter: ['clunk', 'drop'], rumble: 0.1, beat: [['pop', 0.3, 1.5], ['plant', 0.3, 1.25], ['pop', 0.24, 1.7], ['plant', 0.26, 1.35]] },
  pick: { lift: 1.35, motor: 'engine', work: 'leaves', loud: 0.42, enter: ['clunk', 'grab'], pitch: 1.05, rumble: 0.16, beat: [['pluck', 0.62, 1.1], ['pop', 0.34, 1.2], ['pluck', 0.55, 1.22], ['basket', 0.34, 1.25]] },
  cut: { lift: 1.3, motor: 'engine', work: 'corn', loud: 0.5, enter: ['clunk', 'tear'], pitch: 0.86, rumble: 0.1, beat: [['tear', 0.5, 1.15], ['pluck', 0.5, 0.82], ['tear', 0.44, 1.3], ['basket', 0.42, 1.05]] },
  load: { lift: 1.0, motor: 'engine', work: 'belt', loud: 0.3, enter: ['whistle'], pitch: 0.78, rumble: 0.1, beat: [['basket', 0.7, 0.72], ['pull', 0.42, 0.9], ['basket', 0.6, 0.8], ['pop', 0.36, 0.7]] },
  float: { lift: 1.0, motor: 'engine', work: 'water', loud: 0.6, enter: ['splash'], pitch: 0.94, rumble: 0, beat: [['pop', 0.6, 0.7], ['splash', 0.2, 1.25], ['pop', 0.55, 0.82], ['pluck', 0.3, 0.8]] },
  bloom: { lift: 1.8, motor: 'plane', work: 'seeds', loud: 0.22, enter: ['grab'], pitch: 1, rumble: 0, beat: [['grab', 0.36, 1.2], ['pop', 0.32, 1.35], ['grab', 0.3, 1.35], ['pop', 0.3, 1.6]] },
};
const CHORDS = [[0, 4, 7], [-3, 0, 4], [-7, -3, 0], [-5, -1, 2]];
const ROLL = [0, 1, 2, 1, 3, 2, 4, 3];
const HOME = 261.63;
const CLIMB = [0, 2, 4, 5, 7, 9, 11, 12];
const NOTES = { 'pop-1': 1056, 'pop-2': 667 };
const HITS = { berry: [0.2, 0.07], cob: [0.13, 0.09], thump: [0.45, 0.1], plop: [0.32, 0.09], coin: [0.3, 0.05], coins: [0.7, 0], clunk: [0.6, 0], whistle: [0.32, 0.5], splash: [0.6, 0], fanfare: [0.55, 0], chime: [0.55, 0], bird: [0.3, 0] };
const FROM = { cob: 'thump' };

export class Ear {
  on = false;
  now = SCENES.plow;
  lift = 1;
  #next = 3;
  #last = {};
  #due = 0;
  #count = 0;
  #along = 0;
  #used = {};

  start({ context: ctx, master }) {
    if (this.ctx || !ctx) return;
    this.ctx = ctx;
    this.out = ctx.createGain();
    this.out.gain.value = 0;
    const soft = ctx.createDynamicsCompressor();
    soft.threshold.value = -14;
    soft.ratio.value = 5;
    soft.attack.value = 0.004;
    soft.release.value = 0.16;
    this.out.connect(soft).connect(master);
    this.bed = ctx.createGain();
    const low = ctx.createBiquadFilter();
    low.type = 'highpass';
    low.frequency.value = 38;
    this.veil = ctx.createBiquadFilter();
    this.veil.type = 'lowpass';
    this.veil.frequency.value = 9000;
    this.bed.connect(low).connect(this.veil).connect(this.out);
    this.hits = ctx.createGain();
    this.hits.connect(this.out);
    const air = ctx.createConvolver();
    const tail = ctx.createBuffer(2, ctx.sampleRate * 1.1, ctx.sampleRate);
    for (let side = 0; side < 2; side++) {
      const w = tail.getChannelData(side);
      let v = 0;
      for (let i = 0; i < w.length; i++) { const k = i / w.length; v += (Math.random() * 2 - 1 - v) * (0.6 - 0.5 * k); w[i] = v * (1 - k) ** 3.2; }
    }
    air.buffer = tail;
    this.send = ctx.createGain();
    this.send.gain.value = 0.2;
    this.send.connect(air).connect(this.out);
    this.loops = {};
    this.takes = {};
    const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const d = noise.getChannelData(0);
    let v = 0;
    for (let i = 0; i < d.length; i++) { v = v * 0.985 + (Math.random() * 2 - 1) * 0.06; d[i] = v; }
    this.#loop('rumble', noise);
    Promise.all(Object.entries(files).map(async ([path, url]) => {
      const data = url.startsWith('data:') ? Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer : await (await fetch(url)).arrayBuffer();
      const sound = await ctx.decodeAudioData(data);
      const [, name, take] = path.match(/([a-z]+)(-\d+)?\.mp3$/);
      if (take) { sound.called = `${name}${take}`; (this.takes[name] ??= []).push(sound); } else this.#loop(name, sound);
    })).catch(() => {});
  }

  #loop(name, buffer) {
    const { ctx } = this;
    const gain = ctx.createGain();
    gain.gain.value = 0;
    gain.connect(this.bed);
    const sources = [1, 0.91].map((drift) => {
      const source = ctx.createBufferSource();
      const part = ctx.createGain();
      part.gain.value = 0.7;
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0.06;
      source.loopEnd = buffer.duration - 0.06;
      source.connect(part).connect(gain);
      source.start(0, Math.random() * buffer.duration);
      source.drift = drift;
      return source;
    });
    this.loops[name] = { sources, gain };
  }

  open(on) {
    if (!this.ctx || on === this.on) return;
    this.on = on;
    this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.ctx.currentTime, 0.08);
  }

  scene(verb) { this.now = SCENES[verb]; this.lift = this.now.lift; this.#count = 0; }
  enter() { this.now.enter?.forEach((name, i) => (HITS[name] && name !== 'splash' ? this.hit(name) : this.#play(name, { loud: 0.8, rate: name === 'drop' ? 0.8 : 0.9, wait: i * 0.05 }))); this.#due = 0; }

  struck() {
    this.#play('golden', { loud: 0.95 });
    this.#play('coins', { loud: 0.6, wait: 0.12 });
    [0, 7, 12, 16, 19].forEach((n, i) => this.#note(12 + n, 0.42 + i * 0.05, i * 0.06));
  }

  leave(streak) {
    const up = CLIMB[Math.min(streak, CLIMB.length) - 1];
    [0, 4, 7, 12].forEach((n, i) => this.#note(12 + up + n, 0.62 + i * 0.08, i * 0.08));
    this.#play('golden', { loud: 0.8, wait: 0.28 });
    this.#play('coins', { loud: 0.62, wait: 0.32 });
  }

  finish(paid) {
    this.hit('fanfare');
    [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => this.#note(n, 0.3 + i * 0.03, i * 0.09));
    [0, 7, 12, 16].forEach((n) => this.#note(12 + n, 0.3, 0.72));
    this.#play('golden', { loud: 0.7, wait: 0.7 });
    this.#play('cheer', { loud: 0.4, wait: 0.75 });
    if (paid) for (let i = 0; i < 12; i++) this.#play(i % 4 ? 'coin' : 'coins', { loud: 0.3 - i * 0.012, rate: 0.95 + i * 0.03, wait: 0.9 + i * 0.09 + Math.random() * 0.03, pan: Math.random() - 0.5 });
  }

  #play(name, { loud = 1, rate = 1, wait = 0, pan = 0, at, take } = {}) {
    if (!this.on || !this.ctx) return;
    const some = this.takes?.[name];
    if (!some) return;
    const picks = some.length > 1 ? some.filter((b) => b !== this.#used[name]) : some;
    const buffer = take ?? picks[Math.floor(Math.random() * picks.length)];
    this.#used[name] = buffer;
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    const p = this.ctx.createStereoPanner();
    s.buffer = buffer;
    s.playbackRate.value = rate;
    g.gain.value = loud;
    p.pan.value = pan;
    s.connect(g).connect(p);
    p.connect(this.hits);
    p.connect(this.send);
    s.start((at ?? this.ctx.currentTime) + wait);
  }

  #note(step, loud, wait = 0, at) {
    const some = this.takes?.pop;
    if (!some) return;
    const pitch = HOME * 2 ** (step / 12);
    const take = some.find((b) => b.called === (pitch > 760 ? 'pop-1' : 'pop-2'));
    if (take) this.#play('pop', { loud, rate: pitch / NOTES[take.called], wait, at, take, pan: Math.sin(step) * 0.25 });
  }

  #beat(at, go) {
    const n = this.#count++;
    const [name, loud, rate] = this.now.beat[n % 4];
    const lean = n % 4 === 0 ? 1.15 : 0.88 + Math.random() * 0.14;
    this.#play(name, { at, loud: loud * this.lift * lean * (0.5 + go * 0.5), rate: rate * (0.97 + Math.random() * 0.06), pan: (n % 2 ? 0.38 : -0.38) * (0.6 + Math.random() * 0.6) });
    if (n % 2) return;
    const along = Math.min(0.999, this.#along);
    const chord = CHORDS[Math.floor(along * 8) % 4];
    const k = ROLL[(n / 2) % 8];
    this.#note(chord[k % 3] + 12 * Math.floor(k / 3) + 12 + (along > 0.5 ? 12 : 0), (0.2 + along * 0.08) * Math.sqrt(this.lift), 0, at);
  }

  hit(name, gain = 1, rate = 1) {
    if (!this.on) return;
    const [loud, gap] = HITS[name];
    const t = this.ctx.currentTime;
    if (t - (this.#last[name] ?? -9) < gap * (0.7 + Math.random() * 0.6)) return;
    const some = this.takes?.[FROM[name] ?? name];
    if (!some) return;
    this.#last[name] = t;
    const pitch = rate * (name === 'cob' ? 1.9 + Math.random() * 0.5 : 0.96 + Math.random() * 0.08);
    const s = this.ctx.createBufferSource();
    const g = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = gap ? Math.random() * 1.2 - 0.6 : 0;
    g.gain.value = loud * gain * (gap ? 0.75 + Math.random() * 0.4 : 1);
    s.buffer = some[Math.floor(Math.random() * some.length)];
    s.playbackRate.value = pitch * (gap ? 0.98 + Math.random() * 0.04 : 1);
    s.connect(g).connect(pan);
    pan.connect(this.hits);
    pan.connect(this.send);
    s.start();
  }

  update(dt, speed, dig, along = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const go = Math.min(1, Math.abs(speed));
    const { motor, work, loud, pitch = 1, rumble } = this.now;
    for (const [name, { sources, gain }] of Object.entries(this.loops)) {
      const level = name === motor ? 0.24 + go * 0.2 - dig * 0.1 : name === work ? dig * loud * (0.35 + go * 0.65) : name === 'rumble' ? dig * go * rumble : 0;
      gain.gain.setTargetAtTime(level, t, name === work ? 0.07 : 0.14);
      const pace = (name === motor ? pitch * (0.72 + go * 0.4 - dig * 0.07) : name === work ? 0.82 + go * 0.2 : 1);
      for (const source of sources) source.playbackRate.setTargetAtTime(pace * (name === motor ? 1 - (1 - source.drift) * 0.06 : source.drift), t, 0.14);
    }
    this.veil.frequency.setTargetAtTime(dig ? 5200 : 9000, t, 0.2);
    this.#along = along;
    if (dig && go > 0.15 && this.on) {
      if (this.#due < t) this.#due = t + 0.02;
      while (this.#due < t + 0.09) { this.#beat(this.#due, go); this.#due += 1 / (3.2 + go * 3.6); }
    }
    this.#next -= dt;
    if (this.#next < 0) { this.#next = 6 + Math.random() * 10; this.hit('bird'); }
  }
}
