// The robots from the barn. The first is made of old farm parts and rolls on a wheel; later ones float.
import * as THREE from 'three';
import { art } from './art.js';
import { figure } from './ranch.js';
import { walk } from './people.js';
import { fromBarn } from './barn.js';
import { STAND, plotX, plotZ, height } from './place.js';
import { CROPS, ROBOTS, supply } from './economy.js';
import { EMPTY, GROWING } from './garden.js';
import { light } from './produce.js';

const { PI, sin, cos, abs } = Math;
const NEAR = 9; // metres within which they are drawn in full
const both = (name) => figure([art[name], art[`${name}-far`]], NEAR);
const soft = (rate, dt) => Math.min(1, dt * rate);

// The lit eyes. They look about, blink, and close into happy arcs.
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
  if (look === OLD) { // an enamel lid that comes down over the lamp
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

export class Robot extends THREE.Group {
  phase = Math.random() * 6;
  reach = 0; // 1 just after doing something with the hands
  cheer = 0; // seconds of joy left
  #speed = 0;
  #lean = 0;
  #turned = 0; // how fast it has been turning
  #blink = 2;
  #glance = 0;
  #aim = 0;

  // `sleek` is the later kind.
  constructor(sleek = false) {
    super();
    this.sleek = sleek;
    const kind = sleek ? 'pod' : 'robot';
    this.trunk = new THREE.Group(); // everything that sways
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

  // Where what it carries lies.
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
    // It leans into its speed and back as it stops, like something kept up on one wheel.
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
      // Rings of light wander down to the ground, wider and thinner.
      this.waves.forEach((one, i) => {
        const f = (t * 0.9 + i / 3) % 1;
        one.position.y = 0.36 - f * 0.33 + hop * (1 - f);
        one.scale.set(1 + f * 0.6, 1.6 * sin(f * PI), 1 + f * 0.6);
      });
    } else {
      this.wheel.rotation.x += going * dt / 0.3;
      this.wheel.position.y = 0.298 + hop;
      // The old engine shakes the churn, and rough ground bounces it.
      trunk.position.y = hop + sin(t * 31) * 0.0016 + abs(sin(t * 8.5)) * 0.018 * Math.min(1, going / 2);
      this.hat.position.y = 0.385 + Math.max(0, sin(this.cheer * 9 - 0.6)) * (this.cheer ? 0.09 : 0);
    }
    // The head keeps level, glances about, and tips to one side when it is curious.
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
}

const HOME = [[-0.9, 6.9], [0.9, 7.4], [-2.3, 7.6], [2.5, 8.2], [0.1, 8.9]]; // in front of the barn, in its own directions
const HOLDS = 24;
const PATIENCE = 20; // seconds they leave a golden or giant one for you
const FIRST = ROBOTS.old; // how many are of the old kind
const goods = new THREE.MeshLambertMaterial({ vertexColors: true });

// The robots at work. Each goes to what is ripe first, then to the nearest bed to plant or water.
export class Robots {
  all = [];

  // `on` is what the helpers use to carry out their work: water, pick, plant, unload.
  constructor(scene, game, garden, on) { Object.assign(this, { scene, game, garden, on }); }

  // Brings out any new one. It comes from inside the barn, unless `ready`.
  sync(ready) {
    while (this.all.length < this.game.robots) {
      const n = this.all.length;
      const robot = new Robot(n >= FIRST);
      Object.assign(robot, { n, name: ROBOTS.who[n], load: [], target: -1, rest: ready ? 0.5 : 4.5, busy: ready ? 0 : 4, held: [] });
      robot.home = fromBarn(HOME[n][0], 0, HOME[n][1]);
      robot.position.copy(ready ? robot.home : fromBarn(0.3 * (n % 2 ? -1 : 1), 0, 3.4));
      robot.position.y = height(robot.position.x, robot.position.z);
      robot.rotation.y = PI / 2 - 0.2;
      this.scene.add(robot);
      this.all.push(robot);
    }
  }

  clear() {
    for (const robot of this.all) { this.#drop(robot); this.scene.remove(robot); }
    this.all.length = 0;
  }

  update(dt, player) {
    const quick = supply(this.game, 'tune');
    for (const robot of this.all) this.#work(robot, dt, quick, player);
  }

  #work(robot, dt, quick, player) {
    const { garden } = this;
    robot.rest -= dt;
    if (robot.busy > 0) { // its first steps, out through the door
      robot.busy -= dt;
      const there = walk(robot, robot.home.x, robot.home.z, 1.7, dt);
      robot.moving = !there;
      if (there) { robot.face(player.x - robot.position.x, player.z - robot.position.z, dt); if (!robot.greeted) { robot.greeted = true; this.on.beeps?.(robot, true); robot.cheer = 2.4; robot.busy = 2.6; } }
      return;
    }
    robot.moving = true;
    const speed = (robot.sleek ? 5.4 : 3.9) * (0.7 + 0.3 * quick);
    const wants = (i, plot) => { const s = garden.state(i); return s === GROWING ? !plot.wet && !garden.raining : s === EMPTY ? this.on.canPlant() : garden.spare(i, PATIENCE) || (robot.eager && garden.plain(i)); };
    const ripe = (i, plot) => garden.state(i) !== GROWING && garden.state(i) !== EMPTY && wants(i, plot);
    const full = robot.load.length >= HOLDS;
    if (robot.target >= 0 && !wants(robot.target, garden.plots[robot.target])) this.#drop(robot);
    if (robot.target < 0 && !full) {
      // What is ripe comes before planting and watering.
      robot.target = garden.find(robot.position.x, robot.position.z, ripe);
      if (robot.target < 0) robot.target = garden.find(robot.position.x, robot.position.z, wants);
      // With nothing else to do it takes what is ripe but could still swell a little.
      robot.eager = robot.target < 0;
      if (robot.eager) robot.target = garden.find(robot.position.x, robot.position.z, ripe);
      if (robot.target >= 0) garden.plots[robot.target].busy = robot;
    }
    if (robot.target < 0) {
      if (robot.load.length) {
        if (walk(robot, STAND.x - 2.5, STAND.z - 0.4 + robot.n * 0.95, speed, dt)) {
          if (robot.load.some((item) => item.luck || item.marks)) robot.cheer = 1;
          this.on.unload(robot);
          robot.load = [];
          this.#pack(robot);
          robot.reach = 1;
          robot.rest = 0.5;
        }
      } else if (walk(robot, robot.home.x, robot.home.z, speed * 0.7, dt)) {
        robot.moving = false;
        const near = Math.hypot(player.x - robot.position.x, player.z - robot.position.z) < 6;
        if (near) robot.face(player.x - robot.position.x, player.z - robot.position.z, dt); else robot.face(1, 0.2, dt);
        if (near && !robot.met) { robot.cheer = 1.1; this.on.beeps?.(robot); }
        robot.met = near;
      }
      return;
    }
    const x = plotX(robot.target);
    const z = plotZ(robot.target);
    const dx = robot.position.x - x || 0.01;
    const dz = robot.position.z - z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > 0.95) { robot.done = 0; walk(robot, x + dx / d * 0.85, z + dz / d * 0.85, speed, dt); return; }
    robot.face(-dx, -dz, dt);
    // Its arms go up and down while it works, and the bed shows how far it is.
    const i = robot.target;
    const doing = garden.state(i);
    robot.moving = false;
    if (!robot.done) this.on.starts?.(robot);
    robot.done = Math.min(1, (robot.done ?? 0) + dt * quick / 1.05);
    if (robot.done < 0.9) robot.reach = 0.5 + 0.3 * sin(robot.done * 22);
    if (doing === EMPTY) garden.plots[i].hole = robot.done; else if (doing !== GROWING) garden.plots[i].pull = robot.done; else this.on.pouring(i, robot);
    robot.animate(dt, 0);
    if (robot.done < 1) return;
    robot.done = 0;
    this.#drop(robot);
    // The floating kind reaches the plants around it too.
    for (const k of garden.around(i, robot.sleek ? 1.8 : 0)) {
      const plot = garden.plots[k];
      if ((plot.busy && k !== i) || !wants(k, plot)) continue;
      const state = garden.state(k);
      this.on[state === GROWING ? 'water' : state === EMPTY ? 'plant' : 'pick'](k, robot);
    }
    this.#pack(robot);
  }

  // Shows the last few things it picked in its crate.
  #pack(robot) {
    const show = robot.load.slice(-5);
    show.forEach((item, i) => {
      const { id } = CROPS[item.crop];
      robot.held[i] ??= robot.trunk.add(new THREE.Mesh(light[id][0], goods)) && robot.trunk.children.at(-1);
      const thing = robot.held[i];
      thing.geometry = light[id][0];
      const [x, y, z] = robot.bin;
      thing.position.set(x + ((i % 3) - 1) * 0.11, y + 0.09 + Math.floor(i / 3) * 0.09, z + (i % 2 ? 0.05 : -0.05));
      thing.rotation.set(0.5 * sin(i * 2), i * 1.9, 0.5);
      thing.scale.setScalar(({ pumpkin: 0.26, watermelon: 0.26, sunflower: 0.3 }[id] ?? 0.5) * item.size);
    });
    robot.held.forEach((thing, i) => { thing.visible = i < show.length; });
  }

  #drop(robot) {
    if (this.garden.plots[robot.target]?.busy === robot) this.garden.plots[robot.target].busy = null;
    robot.target = -1;
  }
}
