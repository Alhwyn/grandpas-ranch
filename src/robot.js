import * as THREE from 'three';
import { art } from './art.js';
import { figure } from './ranch.js';
import { CROPS } from './economy.js';
import { light } from './produce.js';

const { PI, sin, cos, abs } = Math;
const NEAR = 9;
const both = (name) => figure([art[name], art[`${name}-far`]], NEAR);
const soft = (rate, dt) => Math.min(1, dt * rate);

const lens = new THREE.SphereGeometry(1, 20, 12).scale(1, 1, 0.42);
const lid = new THREE.SphereGeometry(1.07, 22, 8, 0, PI * 2, 0, PI / 2);
const enamel = new THREE.MeshStandardMaterial({ color: '#e9d9b8', roughness: 0.35, side: THREE.DoubleSide });
const arc = new THREE.TorusGeometry(0.72, 0.24, 8, 18, PI);
const OLD = { lit: new THREE.MeshBasicMaterial({ color: '#ffd77a', fog: false }), core: new THREE.MeshBasicMaterial({ color: '#fff8df', fog: false }) };
const NEW = { lit: new THREE.MeshBasicMaterial({ color: '#5ff0ff', fog: false }), core: new THREE.MeshBasicMaterial({ color: '#e6fdff', fog: false }) };
const wave = new THREE.TorusGeometry(0.13, 0.008, 6, 36).rotateX(PI / 2);
const glow = new THREE.MeshBasicMaterial({ color: '#8ff4ff', transparent: true, opacity: 0.55, fog: false, depthWrite: false });

function eye(x, y, z, size, look) {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const ball = new THREE.Mesh(lens, look.lit);
  const core = new THREE.Mesh(lens, look.core);
  core.scale.setScalar(0.52);
  core.position.set(0, 0, 0.26);
  const happy = new THREE.Mesh(arc, look.lit);
  happy.position.set(0, -0.3, 0.1);
  group.add(ball, core, happy);
  if (look === OLD) {
    const socket = new THREE.Group();
    socket.scale.set(1, 1, 0.5);
    group.lid = new THREE.Mesh(lid, enamel);
    socket.add(group.lid);
    group.add(socket);
  }
  group.scale.setScalar(size);
  Object.assign(group, { ball, core, happy });
  return group;
}

const goods = new THREE.MeshLambertMaterial({ vertexColors: true });

export class Robot extends THREE.Group {
  phase = Math.random() * 6;
  reach = 0;
  cheer = 0;
  held = [];
  #speed = 0;
  #lean = 0;
  #turned = 0;
  #blink = 2;
  #glance = 0;
  #aim = 0;

  constructor(sleek = false) {
    super();
    this.sleek = sleek;
    const kind = sleek ? 'pod' : 'robot';
    this.trunk = new THREE.Group();
    this.head = new THREE.Group();
    this.head.position.y = sleek ? 1.095 : 1.125;
    this.head.add(both(`${kind}-head`));
    if (sleek) {
      this.eyes = [-1, 1].map((s) => eye(s * 0.082, 0.222, 0.166, 0.040, NEW));
      this.eyes.forEach((one, i) => { one.rotation.y = (i ? 1 : -1) * 0.38; one.scale.y *= 1.35; });
      this.ring = both('pod-ring');
      this.ring.position.y = 0.36;
      this.waves = [0, 1, 2].map(() => new THREE.Mesh(wave, glow));
      this.trunk.add(this.ring);
      this.add(...this.waves);
    } else {
      this.eyes = [-1, 1].map((s) => eye(s * 0.105, 0.225, 0.172, 0.066, OLD));
      const hat = both('robot-hat');
      hat.position.set(-0.01, 0.385, -0.015);
      hat.rotation.set(-0.10, 0.4, 0.09);
      this.hat = hat;
      this.head.add(hat);
      this.wheel = both('robot-wheel');
      this.wheel.position.y = 0.298;
      this.add(this.wheel);
    }
    this.head.add(...this.eyes);
    this.arms = [-1, 1].map((s) => {
      const arm = both(`${kind}-arm`);
      arm.position.set(s * (sleek ? 0.235 : 0.285), sleek ? 0.915 : 0.945, 0);
      if (s < 0) arm.scale.x = -1;
      return arm;
    });
    this.trunk.add(both(`${kind}-body`), this.head, ...this.arms);
    this.add(this.trunk);
  }

  get bin() { return this.sleek ? [0, 0.76, -0.345] : [0, 0.73, -0.38]; }

  face(dx, dz, dt) {
    const aim = Math.atan2(dx, dz);
    const turn = Math.atan2(sin(aim - this.rotation.y), cos(aim - this.rotation.y)) * soft(10, dt);
    this.rotation.y += turn;
    this.#turned += (turn / Math.max(dt, 0.001) - this.#turned) * soft(8, dt);
  }

  animate(dt, speed) {
    this.phase += dt;
    const t = this.phase;
    const faster = (speed - this.#speed) * soft(7, dt);
    this.#speed += faster;
    const going = this.#speed;
    this.reach = Math.max(0, this.reach - dt * 2.4);
    this.cheer = Math.max(0, this.cheer - dt);
    this.#turned *= 1 - soft(4, dt);
    const bend = sin(Math.min(1, this.reach) * PI);
    const want = going * 0.045 + faster / Math.max(dt, 0.001) * 0.028;
    this.#lean += (want - this.#lean) * soft(9, dt);
    const rest = 1 - Math.min(1, going / 1.5);
    const { trunk, head, arms } = this;
    trunk.rotation.set(this.#lean + bend * 0.5 + sin(t * 2.3) * 0.022 * rest, 0, -this.#turned * 0.035 * Math.min(1, going) + sin(t * 1.7) * 0.018 * rest);
    const hop = this.cheer ? abs(sin(this.cheer * 9)) * 0.14 : 0;
    if (this.sleek) {
      trunk.position.y = 0.05 + sin(t * 2.1) * 0.03 + hop;
      this.ring.rotation.y = t * (1.5 + going * 2);
      this.ring.position.y = 0.36 - sin(t * 2.1 - 0.7) * 0.012;
      this.waves.forEach((one, i) => {
        const f = (t * 0.9 + i / 3) % 1;
        one.position.y = 0.36 - f * 0.33 + hop * (1 - f);
        one.scale.set(1 + f * 0.6, 1.6 * sin(f * PI), 1 + f * 0.6);
      });
    } else {
      this.wheel.rotation.x += going * dt / 0.3;
      this.wheel.position.y = 0.298 + hop;
      trunk.position.y = hop + sin(t * 31) * 0.0016 + abs(sin(t * 8.5)) * 0.018 * Math.min(1, going / 2);
      this.hat.position.y = 0.385 + Math.max(0, sin(this.cheer * 9 - 0.6)) * (this.cheer ? 0.09 : 0);
    }
    this.#glance -= dt;
    if (this.#glance < 0) { this.#glance = 1.2 + Math.random() * 2.6; this.#aim = (Math.random() - 0.5) * 1.3 * rest; }
    head.rotation.y += (this.#aim + this.#turned * 0.12 - head.rotation.y) * soft(6, dt);
    head.rotation.x = -this.#lean * 0.7 + bend * 0.25;
    head.rotation.z = head.rotation.y * -0.22 + sin(t * 1.3) * 0.02;
    arms.forEach((arm, i) => {
      const s = i ? 1 : -1;
      const swing = sin(t * 8.5 + i * PI) * 0.10 * Math.min(1, going / 2);
      const up = this.cheer ? 2.5 + sin(this.cheer * 20 + i) * 0.25 : 0;
      arm.rotation.set(swing + this.#lean * 1.1 - bend * 1.5 - up, 0, s * (0.10 + 0.05 * sin(t * 1.9 + i)) + s * (this.cheer ? 0.35 : 0));
    });
    this.#blink -= dt;
    if (this.#blink < -0.14) this.#blink = 1.5 + Math.random() * 3.5;
    const shut = this.#blink < 0 ? 0.12 : 1;
    for (const one of this.eyes) {
      const glad = this.cheer > 0;
      one.ball.visible = one.core.visible = !glad;
      one.happy.visible = glad;
      if (one.lid) one.lid.rotation.x = glad ? -PI / 2 : shut < 1 ? 1.45 : -0.42 + 0.25 * bend;
      else { one.ball.scale.y = shut; one.core.scale.y = 0.52 * shut; }
      one.core.position.x = Math.max(-0.35, Math.min(0.35, head.rotation.y * 0.5));
    }
  }

  pack(load) {
    const show = load.slice(-5);
    show.forEach((item, i) => {
      const { id } = CROPS[item.crop];
      this.held[i] ??= this.trunk.add(new THREE.Mesh(light[id][0], goods)) && this.trunk.children.at(-1);
      const thing = this.held[i];
      thing.geometry = light[id][0];
      const [x, y, z] = this.bin;
      thing.position.set(x + ((i % 3) - 1) * 0.11, y + 0.09 + Math.floor(i / 3) * 0.09, z + (i % 2 ? 0.05 : -0.05));
      thing.rotation.set(0.5 * sin(i * 2), i * 1.9, 0.5);
      thing.scale.setScalar(({ pumpkin: 0.26, watermelon: 0.26, sunflower: 0.3 }[id] ?? 0.5) * item.size);
    });
    this.held.forEach((thing, i) => { thing.visible = i < show.length; });
  }
}
