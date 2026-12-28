import { STAND, barnAt, plotX, plotZ, height } from '../place.js';
import { ROBOTS, supply } from '../economy.js';
import { EMPTY, GROWING } from './beds.js';
import { walk } from './people.js';

const HOME = [[-0.9, 6.9], [0.9, 7.4], [-2.3, 7.6], [2.5, 8.2], [0.1, 8.9]];
const HOLDS = 24;
const PATIENCE = 20;
const FIRST = ROBOTS.old;

export class Robots {
  all = [];

  constructor(bodies, game, garden, on) { Object.assign(this, { bodies, game, garden, on }); }

  sync(ready) {
    while (this.all.length < this.game.robots) {
      const n = this.all.length;
      const robot = this.bodies.robot(n >= FIRST);
      Object.assign(robot, { n, name: ROBOTS.who[n], load: [], target: -1, rest: ready ? 0.5 : 4.5, busy: ready ? 0 : 4 });
      robot.home = barnAt(HOME[n][0], HOME[n][1]);
      const { x, z } = ready ? robot.home : barnAt(0.3 * (n % 2 ? -1 : 1), 3.4);
      robot.position.set(x, height(x, z), z);
      robot.rotation.y = Math.PI / 2 - 0.2;
      this.bodies.add(robot);
      this.all.push(robot);
    }
  }

  clear() {
    for (const robot of this.all) { this.#drop(robot); this.bodies.remove(robot); }
    this.all.length = 0;
  }

  update(dt, near) {
    const quick = supply(this.game, 'tune');
    for (const robot of this.all) this.#work(robot, dt, quick, near(robot));
  }

  #work(robot, dt, quick, player) {
    const { garden } = this;
    robot.rest -= dt;
    if (robot.busy > 0) {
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
      robot.target = garden.find(robot.position.x, robot.position.z, ripe);
      if (robot.target < 0) robot.target = garden.find(robot.position.x, robot.position.z, wants);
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
          robot.pack(robot.load);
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
    const i = robot.target;
    const doing = garden.state(i);
    robot.moving = false;
    if (!robot.done) this.on.starts?.(robot);
    robot.done = Math.min(1, (robot.done ?? 0) + dt * quick / 1.05);
    if (robot.done < 0.9) robot.reach = 0.5 + 0.3 * Math.sin(robot.done * 22);
    if (doing === EMPTY) garden.plots[i].hole = robot.done; else if (doing !== GROWING) garden.plots[i].pull = robot.done; else this.on.pouring(i, robot);
    robot.animate(dt, 0);
    if (robot.done < 1) return;
    robot.done = 0;
    this.#drop(robot);
    for (const k of garden.around(i, robot.sleek ? 1.8 : 0)) {
      const plot = garden.plots[k];
      if ((plot.busy && k !== i) || !wants(k, plot)) continue;
      const state = garden.state(k);
      this.on[state === GROWING ? 'water' : state === EMPTY ? 'plant' : 'pick'](k, robot);
    }
    robot.pack(robot.load);
  }

  #drop(robot) {
    if (this.garden.plots[robot.target]?.busy === robot) this.garden.plots[robot.target].busy = null;
    robot.target = -1;
  }
}
