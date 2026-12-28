import * as THREE from 'three';
import { FIELDS, GAP, height, plotX, plotZ } from './place.js';
import { sculpture } from './models.js';
import { art } from './art.js';
import { Person } from './ranch.js';

const { sin, cos } = Math;
const PARK = { x: 0.2, z: 4.6, yaw: -1.2 };
const SPEED = 8.5;
const TURN = 1.9;
const WIDE = GAP * 1.1;
const REEL = GAP * 1.75;
const BROAD = 1.45;
const AHEAD = 0.9;
const SEAT = 0.66;

export class Sprinklers {
  #time = 0;

  constructor(scene, game, on) {
    Object.assign(this, { game, on });
    this.all = FIELDS.map(([x, z]) => {
      const group = new THREE.Group();
      const head = sculpture(art['sprinkler-head']);
      head.position.y = 1.1;
      group.add(sculpture(art.sprinkler), head);
      group.position.set(x, 0, z);
      group.rotation.y = x;
      group.head = head;
      group.visible = false;
      scene.add(group);
      return group;
    });
  }

  update(dt, player, wet) {
    this.#time += dt;
    this.all.forEach((one, i) => {
      one.visible = i < this.game.machines.sprinkler;
      if (!one.visible || wet) return;
      const t = this.#time * 5 + i;
      const angle = (Math.floor(t) + Math.min(1, (t % 1) * 3)) * 0.33;
      one.head.rotation.y = angle;
      if (Math.hypot(player.x - one.position.x, player.z - one.position.z) > 34) return;
      const a = angle + one.rotation.y;
      this.on.drop(one.position.x + sin(a) * 0.24, 1.24, one.position.z + cos(a) * 0.24, sin(a), cos(a));
    });
  }
}

export class Tractor {
  riding = false;
  led = null;
  speed = 0;
  yaw = PARK.yaw;
  #rolled = 0;
  #time = 0;

  constructor(scene, game, garden, on) {
    Object.assign(this, { game, garden, on });
    this.model = new THREE.Group();
    this.body = new THREE.Group();
    this.body.add(sculpture(art.tractor, art['tractor-far'], 13));
    this.reel = sculpture(art.reel, art['reel-far'], 13);
    this.reel.position.set(0, 0.52, 2.35);
    this.front = new THREE.Group();
    const header = sculpture(art.header);
    header.position.set(0, 0, 2.35);
    this.front.add(header, this.reel);
    this.front.scale.x = BROAD;
    this.body.add(this.front);
    this.model.add(this.body);
    this.wheels = [['wheel-back', 0.76, 0.74, -0.72], ['wheel-front', 0.66, 0.42, 1.15]].flatMap(([name, x, r, z]) => [-1, 1].map((s) => {
      const hub = new THREE.Group();
      const wheel = sculpture(art[name], art[`${name}-far`], 13);
      if (s < 0) wheel.scale.x = -1;
      hub.position.set(s * x, r, z);
      hub.add(wheel);
      hub.r = r;
      hub.wheel = wheel;
      hub.steers = name === 'wheel-front';
      this.model.add(hub);
      return hub;
    }));
    this.driver = new Person(1, 'driver');
    this.driver.position.set(0, 0.44, -0.66);
    this.driver.legs.forEach((leg, i) => { leg.rotation.set(-1.12, 0, i ? 0.16 : -0.16); });
    this.driver.arms.forEach((arm, i) => { arm.rotation.set(-1.02, 0, i ? -0.1 : 0.1); });
    this.body.add(this.driver);
    scene.add(this.model);
    this.park();
  }

  get owned() { return this.game.machines.tractor > 0; }

  park() {
    const { x, z, yaw } = this.game.tractor ?? PARK;
    this.model.position.set(x, height(x, z), z);
    this.yaw = yaw;
    this.speed = 0;
    this.riding = false;
  }

  near(p) { return this.owned && !this.riding && !this.led && Math.hypot(p.x - this.model.position.x, p.z - this.model.position.z) < 3.4; }

  drive(dt, input, player) {
    const { x, y } = input.move;
    this.speed += (y * (y < 0 ? 0.45 : 1) * (input.held('run') ? 1.35 : 1) * SPEED - this.speed) * Math.min(1, dt * 2.6);
    const turn = -x * TURN * Math.max(-1, Math.min(1, this.speed / 3)) * dt;
    this.yaw += turn;
    player.yaw += turn;
    this.steer = (this.steer ?? 0) + (-x * 0.45 - (this.steer ?? 0)) * Math.min(1, dt * 8);
    player.velocity.set(-sin(this.yaw) * this.speed, 0, -cos(this.yaw) * this.speed);
    player.roll(dt);
    this.model.position.copy(player.position);
    this.game.tractor = { x: player.position.x, z: player.position.z, yaw: this.yaw };
    this.#rolled += Math.abs(this.speed) * dt;
    if (Math.abs(this.speed) > 0.6) this.#work();
  }

  follow({ position, rotation }, dt) {
    const yaw = rotation.y - Math.PI;
    const turn = Math.atan2(sin(yaw - this.yaw), cos(yaw - this.yaw));
    const [fx, fz] = [sin(rotation.y), cos(rotation.y)];
    const [x, z] = [position.x + fx * SEAT, position.z + fz * SEAT];
    const went = this.led ? (x - this.model.position.x) * fx + (z - this.model.position.z) * fz : 0;
    this.speed += (went / Math.max(dt, 0.001) - this.speed) * Math.min(1, dt * 8);
    this.steer = (this.steer ?? 0) + (Math.max(-0.45, Math.min(0.45, turn / Math.max(dt, 0.001) * 0.24)) - (this.steer ?? 0)) * Math.min(1, dt * 6);
    this.model.position.set(x, height(x, z), z);
    this.yaw = yaw;
    this.#rolled += Math.abs(this.speed) * dt;
  }

  #work() {
    const { x, z } = this.model.position;
    const fx = -sin(this.yaw);
    const fz = -cos(this.yaw);
    const wide = this.game.machines.harvester ? REEL : WIDE;
    for (const i of this.garden.in(null)) {
      const dx = plotX(i) - x;
      const dz = plotZ(i) - z;
      const along = dx * fx + dz * fz;
      if (Math.abs(dx * fz - dz * fx) < wide && along > -1.8 && along < AHEAD + 1.8) this.on.over(i, along);
    }
  }

  update(dt) {
    this.model.visible = this.owned;
    if (!this.owned) return;
    this.#time += dt;
    const runs = this.riding || Boolean(this.led);
    if (!runs) this.speed = 0;
    this.driver.visible = this.riding;
    this.driver.top.rotation.z = -(this.steer ?? 0) * 0.12;
    this.front.visible = this.game.machines.harvester > 0;
    this.model.rotation.y = this.yaw + Math.PI;
    const shiver = runs ? 1 : 0;
    this.body.position.y = shiver * sin(this.#time * 46) * 0.006 + sin(this.#rolled * 2.1) * 0.016;
    this.body.rotation.z = sin(this.#rolled * 1.3) * 0.012 + (this.steer ?? 0) * this.speed * 0.006;
    this.body.rotation.x = shiver * sin(this.#time * 39) * 0.0025;
    this.reel.rotation.x += runs ? (1.2 + Math.abs(this.speed) * 0.9) * dt : 0;
    for (const hub of this.wheels) {
      hub.wheel.rotation.x += this.speed * dt / hub.r;
      if (hub.steers) hub.rotation.y = this.steer ?? 0;
    }
  }

  chimney(out) { return out.set(-0.17, 2.2, 0.86).applyMatrix4(this.model.matrixWorld); }
}
