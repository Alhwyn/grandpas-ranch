import * as THREE from 'three';
import { settings } from './settings.js';

const dummy = new THREE.Object3D();
const white = new THREE.Color('#fff');
const WATER = new THREE.Color('#cfeef8');

// Small pieces that fly off: soil, leaves, water and dust.
export class Bits {
  #next = 0;

  // `shape` is one piece; soft pieces swell as they fade, hard ones shrink.
  constructor(scene, count, shape, soft = false) {
    this.soft = soft;
    this.bits = Array.from({ length: count }, () => ({ life: 0, span: 1, size: 0, float: 0, position: new THREE.Vector3(), velocity: new THREE.Vector3() }));
    this.mesh = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial({ flatShading: !soft, transparent: soft, opacity: soft ? 0.4 : 1, depthWrite: !soft }), count);
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, white);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  burst(x, y, z, count, { color, size = 0.06, speed = 6, lift = 1, float = 0, span = 0.7, spread = 0 }) {
    for (let i = 0; i < count; i++) {
      const slot = this.#next++ % this.bits.length;
      const bit = this.bits[slot];
      bit.span = bit.life = span * (0.7 + Math.random() * 0.6);
      bit.size = size * (0.6 + Math.random() * 0.8);
      bit.float = float;
      bit.position.set(x + (Math.random() - 0.5) * spread, y, z + (Math.random() - 0.5) * spread);
      bit.velocity.set(Math.random() - 0.5, Math.random() * lift, Math.random() - 0.5).multiplyScalar(speed);
      this.mesh.setColorAt(slot, color);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  // One drop of a jet that is thrown out along (dx, dz) and rains down along the way.
  spray(x, y, z, dx, dz, color = WATER) {
    for (let k = 0; k < 2; k++) {
      const slot = this.#next++ % this.bits.length;
      const bit = this.bits[slot];
      const throw_ = 2 + Math.random() * 4.6;
      bit.span = bit.life = 0.95;
      bit.size = 0.016 + Math.random() * 0.014;
      bit.float = 0;
      bit.position.set(x, y, z);
      bit.velocity.set(dx * throw_ + (Math.random() - 0.5) * 0.5, 4.9 + Math.random() * 1.2, dz * throw_ + (Math.random() - 0.5) * 0.5);
      this.mesh.setColorAt(slot, color);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.bits.forEach((bit, i) => {
      bit.life = Math.max(0, bit.life - dt);
      bit.velocity.y -= 16 * (1 - bit.float) * dt;
      bit.velocity.multiplyScalar(1 - bit.float * 2.5 * dt);
      bit.position.addScaledVector(bit.velocity, dt);
      dummy.position.copy(bit.position);
      dummy.rotation.set(bit.life * 9, bit.life * 7 + i, 0);
      const left = bit.life / bit.span;
      dummy.scale.setScalar(bit.life > 0 ? bit.size * (this.soft ? Math.sin(Math.PI * Math.sqrt(left)) : Math.min(1, left * 2)) : 0);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Produce and coins that hop up and fly somewhere: to the basket, the stand or the truck.
export class Pickups {
  #items = [];

  constructor(scene, shapes, material, limit = 90) {
    this.limit = limit;
    this.meshes = shapes.map((geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, limit);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    });
  }

  // `to` may be a moving point, such as the camera.
  add(kind, from, to, { delay = 0, size = 1, arrive } = {}) {
    if (this.#items.length >= this.limit) { arrive?.(); return; }
    this.#items.push({ kind, time: -delay, from: from.clone(), to, size, arrive, side: (Math.random() - 0.5) * 1.6 });
  }

  update(dt) {
    const counts = this.meshes.map(() => 0);
    this.#items = this.#items.filter((item) => {
      item.time += dt;
      const t = Math.max(0, item.time / 0.5);
      if (t >= 1) { item.arrive?.(); return false; }
      if (item.time < 0) return true;
      dummy.position.lerpVectors(item.from, item.to, t * t * (3 - 2 * t));
      dummy.position.y += Math.sin(t * Math.PI) * 1.3;
      dummy.position.x += Math.sin(t * Math.PI) * item.side;
      dummy.rotation.set(t * 5, t * 7, 0);
      dummy.scale.setScalar(item.size * (1 - t * 0.6));
      dummy.updateMatrix();
      this.meshes[item.kind].setMatrixAt(counts[item.kind]++, dummy.matrix);
      return true;
    });
    this.meshes.forEach((mesh, i) => { mesh.count = counts[i]; mesh.visible = counts[i] > 0; mesh.instanceMatrix.needsUpdate = counts[i] > 0; });
  }
}

const SCALE = [0, 2, 4, 7, 9]; // pentatonic, so chains always sound right

// Sounds are made in code, so the game ships no audio files.
export class Sound {
  #recent = 0;

  resume() {
    if (!this.context) {
      this.context = new AudioContext();
      this.master = new GainNode(this.context, { gain: settings.volume });
      this.master.connect(new DynamicsCompressorNode(this.context)).connect(this.context.destination);
      const length = this.context.sampleRate;
      this.noise = this.context.createBuffer(1, length, length);
      const data = this.noise.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;

      this.rainGain = new GainNode(this.context, { gain: 0 });
      const rain = new AudioBufferSourceNode(this.context, { buffer: this.noise, loop: true });
      rain.connect(new BiquadFilterNode(this.context, { type: 'bandpass', frequency: 2600, Q: 0.4 })).connect(this.rainGain).connect(this.master);
      rain.start();

      const wind = new AudioBufferSourceNode(this.context, { buffer: this.noise, loop: true, playbackRate: 0.4 });
      wind.connect(new BiquadFilterNode(this.context, { type: 'lowpass', frequency: 350 })).connect(new GainNode(this.context, { gain: 0.05 })).connect(this.master);
      wind.start();
    }
    this.context.resume().catch(() => {});
  }

  suspend() { this.context?.suspend().catch(() => {}); }

  setVolume() { if (this.master) this.master.gain.value = settings.volume; }

  update(dt) { this.#recent = Math.max(0, this.#recent - dt * 24); }

  rain(amount) { if (this.context) this.rainGain.gain.setTargetAtTime(amount * 0.12, this.context.currentTime, 0.6); }

  plant() {
    this.#tone(150 + Math.random() * 30, 70, 0.09, 0.4, 'triangle');
    this.#hiss(0.07, 0.28, 900, 'lowpass');
  }
  water() { for (let i = 0; i < 3; i++) this.#hiss(0.13, 0.09, 1800 + Math.random() * 1400, 'bandpass', i * 0.05); }

  // Each one picked in a run rings a step higher; a bigger one lands deeper.
  pick(run, grown = 0) {
    this.#hiss(0.05, 0.2, 2400, 'bandpass');
    this.#tone(260 - grown * 90, 520 - grown * 160, 0.07 + grown * 0.05, 0.3);
    if (grown >= 1) this.#tone(120, 62, 0.12, 0.32, 'triangle', 0.03);
    this.chain(run % 12);
  }
  lucky(level) { [0, 4, 7, 12, 16, 19, 24].slice(0, 4 + level * 2).forEach((n, i) => this.#tone(523 * 2 ** (n / 12), 523 * 2 ** (n / 12), 0.5, 0.13, 'triangle', i * 0.06)); }
  tug() { this.#tone(90, 150, 0.16, 0.4, 'triangle'); this.#hiss(0.18, 0.25, 600, 'lowpass'); }
  giant() {
    this.#tone(80, 38, 0.5, 0.6, 'triangle');
    this.#hiss(0.4, 0.4, 500, 'lowpass');
    this.lucky(2);
  }
  // Louder and sooner the closer it hit.
  thunder(far) {
    const near = Math.max(0.12, 1 - far / 70);
    const delay = Math.min(1.4, far / 60);
    if (far < 22) this.#hiss(0.09, 0.6 * near, 5200, 'highpass', delay);
    this.#hiss(0.95, 0.75 * near, 260, 'lowpass', delay + 0.03);
    this.#hiss(0.95, 0.45 * near, 130, 'lowpass', delay + 0.55);
    this.#tone(70, 32, 0.9, 0.5 * near, 'triangle', delay + 0.03);
  }
  star() { this.#tone(1800, 420, 0.35, 0.10, 'sine'); [0, 7, 12, 19].forEach((n, i) => this.#tone(784 * 2 ** (n / 12), 784 * 2 ** (n / 12), 0.8, 0.07, 'sine', 0.08 + i * 0.07)); }
  ice() { [0, 5, 9].forEach((n, i) => this.#tone(1900 * 2 ** (n / 12), 1900 * 2 ** (n / 12), 0.22, 0.05, 'sine', i * 0.04)); }
  stamp() { this.#tone(110, 55, 0.12, 0.5, 'triangle'); this.#hiss(0.06, 0.3, 700, 'lowpass'); }
  plop() { this.#tone(240, 520, 0.10, 0.3, 'sine'); this.#hiss(0.12, 0.10, 900, 'lowpass', 0.05); }
  // What an animal says.
  call(kind) {
    const say = { hen: () => [0, 0.13, 0.26].forEach((d, i) => this.#tone(i === 2 ? 620 : 470, i === 2 ? 880 : 420, i === 2 ? 0.22 : 0.08, 0.16, 'triangle', d)), duck: () => [0, 0.17].forEach((d) => this.#tone(330, 210, 0.13, 0.16, 'sawtooth', d)), rabbit: () => [0, 0.09].forEach((d) => this.#tone(1100, 1500, 0.06, 0.09, 'sine', d)), pig: () => [0, 0.14, 0.26].forEach((d) => this.#tone(150, 105, 0.10, 0.22, 'sawtooth', d)), sheep: () => [0, 0.07, 0.14, 0.21, 0.28, 0.35].forEach((d, i) => this.#tone(i % 2 ? 430 : 390, i % 2 ? 400 : 420, 0.08, 0.13, 'sawtooth', d)), cow: () => this.#tone(175, 118, 0.85, 0.22, 'sawtooth'), dragon: () => { this.#hiss(0.5, 0.2, 700, 'lowpass'); this.#tone(300, 620, 0.35, 0.10, 'triangle'); } };
    say[kind]?.();
  }
  bell() { for (const d of [0, 0.16, 0.32, 0.5]) { this.#tone(1480, 1470, 0.45, 0.07, 'sine', d); this.#tone(2960, 2940, 0.2, 0.03, 'sine', d); } }
  home() { [0, 7, 12, 16, 19, 24, 28].forEach((n, i) => this.#tone(262 * 2 ** (n / 12), 262 * 2 ** (n / 12), 1.6, 0.12, 'triangle', i * 0.16)); }
  till() {
    this.#tone(1250, 1250, 0.35, 0.09, 'sine');
    this.#tone(1870, 1870, 0.5, 0.07, 'sine', 0.05);
    this.#hiss(0.05, 0.16, 4000, 'bandpass');
  }
  burner() { this.#hiss(1, 0.5, 520, 'lowpass'); this.#hiss(1, 0.12, 1700, 'bandpass'); }
  no() { this.#tone(180, 140, 0.12, 0.14, 'triangle'); }
  page() { this.#hiss(0.16, 0.14, 3200, 'highpass'); }

  // One soft plucked note of the music.
  pluck(note, volume, delay = 0) {
    const f = 220 * 2 ** (note / 12);
    this.#tone(f, f, 1.8, volume * settings.music, 'triangle', delay);
    this.#tone(f * 2, f * 2, 0.7, volume * 0.3 * settings.music, 'sine', delay);
  }

  chain(step) {
    const note = SCALE[step % 5] + 12 * Math.min(3, Math.floor(step / 5));
    const f = 330 * 2 ** (note / 12);
    this.#tone(f, f, 0.22, 0.1, 'triangle');
  }

  coin() { if (this.#allow()) this.#tone(880, 1320, 0.09, 0.06, 'square'); }

  bought() { [0, 4, 7, 12].forEach((n, i) => this.#tone(440 * 2 ** (n / 12), 440 * 2 ** (n / 12), 0.25, 0.16, 'triangle', i * 0.07)); }

  bird() {
    const f = 2200 + Math.random() * 1400;
    for (let i = 0; i < 2 + Math.random() * 3; i++) this.#tone(f, f * 1.25, 0.08, 0.025, 'sine', i * 0.13);
  }

  // A few sounds a moment is plenty when the whole crew is busy.
  #allow() { return this.#recent < 5 && Boolean(++this.#recent); }

  #tone(from, to, seconds, volume, type = 'sine', delay = 0) {
    if (!this.context) return;
    const start = this.context.currentTime + delay;
    const oscillator = new OscillatorNode(this.context, { type, frequency: from });
    oscillator.frequency.setValueAtTime(from, start);
    oscillator.frequency.exponentialRampToValueAtTime(to, start + seconds);
    oscillator.connect(this.#fade(start, seconds, volume));
    oscillator.start(start);
    oscillator.stop(start + seconds);
  }

  #hiss(seconds, volume, frequency, type, delay = 0) {
    if (!this.context) return;
    const now = this.context.currentTime + delay;
    const source = new AudioBufferSourceNode(this.context, { buffer: this.noise });
    source.connect(new BiquadFilterNode(this.context, { type, frequency })).connect(this.#fade(now, seconds, volume));
    source.start(now, Math.random() * 0.5, seconds);
  }

  #fade(start, seconds, volume) {
    const gain = new GainNode(this.context, { gain: 0 });
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
    gain.connect(this.master);
    return gain;
  }
}

// A slow music box: four chords, picked a note at a time, never quite the same twice.
const CHORDS = [[0, 7, 12, 16, 19], [-3, 4, 12, 16, 21], [5, 9, 12, 17, 21], [-5, 2, 11, 14, 19]];

export class Music {
  #beat = 0;
  #wait = 1;

  update(dt, sound) {
    this.#wait -= dt;
    if (this.#wait > 0) return;
    this.#wait += 0.42;
    const chord = CHORDS[Math.floor(this.#beat / 16) % 4];
    const step = this.#beat++ % 16;
    if (step === 0) sound.pluck(chord[0] - 12, 0.075);
    if (step % 2 === 0 || Math.random() < 0.25) {
      if (Math.random() < 0.82) sound.pluck(chord[1 + Math.floor(Math.random() * 4)], 0.03 + Math.random() * 0.02);
    }
  }
}
