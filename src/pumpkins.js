// It rains pumpkins, for fun: they bury the ranch, you wade through them, and after a while they are gone.
// With WebGPU there are up to 10,000 (src/webgpu/pumpkins.js). Without it a few hundred, moved here one by one.
import * as THREE from 'three';
import { gpu } from './gpu.js';
import { art } from './art.js';
import { height } from './place.js';
import { shadowOnly, skinMaterial } from './models.js';
import { cropMesh, cropMaterial } from './produce.js';

const STAY = 55; // seconds
const GONE = 2.5; // the last of them, while they shrink away
const FEW = 420;
const R = 0.3;
const TOP = 4.5; // how high the things in the way reach
const turned = new THREE.Quaternion();
const axis = new THREE.Vector3();

// The same rules as on the graphics card, only simpler.
class Handful extends THREE.Group {
  size = { value: 1 };
  #matrix = new THREE.Matrix4();
  #scale = new THREE.Vector3();
  #middle = new THREE.Vector3();

  constructor() {
    super();
    this.mesh = cropMesh(art['pumpkin-tiny'], FEW, cropMaterial(false));
    this.add(this.mesh);
  }

  start(x, y, z) {
    this.all = Array.from({ length: FEW }, () => {
      const px = x + (Math.random() * 2 - 1) * 11, pz = z + (Math.random() * 2 - 1) * 11;
      return { at: new THREE.Vector3(px, height(px, pz) + 9 + Math.random() * 60, pz), v: new THREE.Vector3(0, -9, 0), turn: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.random() * 6), s: 0.8 + Math.random() * 0.3 };
    });
  }

  update(dt, you, camera, things) {
    const { all } = this;
    const near = things.slice(0, 16);
    const step = Math.min(dt, 0.04) / 2;
    for (let k = 0; k < 2; k++) {
      for (const one of all) {
        one.v.y -= 9.8 * step;
        one.before = one.before?.copy(one.at) ?? one.at.clone();
        one.at.addScaledVector(one.v, step);
        one.touch = false;
      }
      for (let i = 0; i < all.length; i++) {
        const a = all[i];
        for (let j = i + 1; j < all.length; j++) {
          const b = all[j];
          const x = a.at.x - b.at.x, reach = R * (a.s + b.s);
          if (x > reach || x < -reach) continue;
          const z = a.at.z - b.at.z, y = a.at.y - b.at.y, d2 = x * x + y * y + z * z;
          if (d2 >= reach * reach || d2 < 1e-6) continue;
          const d = Math.sqrt(d2), push = (reach - d) / d * 0.45;
          a.at.x += x * push; a.at.y += y * push; a.at.z += z * push;
          b.at.x -= x * push; b.at.y -= y * push; b.at.z -= z * push;
          a.touch = b.touch = true;
        }
        const out = (ox, oz, r) => { const x = a.at.x - ox, z = a.at.z - oz, d = Math.hypot(x, z), reach = r + R * a.s; if (d < reach && d > 1e-3) { a.at.x += x / d * (reach - d) * 0.5; a.at.z += z / d * (reach - d) * 0.5; a.touch = true; } };
        if (a.at.y < you.y + 2) out(you.x, you.z, 0.55);
        for (const o of near) if (a.at.y < o.top) out(o.x, o.z, o.r);
        const floor = height(a.at.x, a.at.z) + R * a.s;
        if (a.at.y < floor) { a.at.y = floor; a.touch = true; }
      }
      for (const one of all) {
        one.v.copy(one.at).sub(one.before).divideScalar(step).clampLength(0, 17);
        if (!one.touch) continue;
        one.v.multiplyScalar(1 - 1.6 * step);
        const far = Math.hypot(one.v.x, one.v.z);
        if (far > 0.02) one.turn.premultiply(turned.setFromAxisAngle(axis.set(one.v.z / far, 0, -one.v.x / far), far / (R * one.s) * step));
      }
    }
    all.forEach(({ at, turn, s }, i) => {
      const size = s * this.size.value;
      this.#middle.set(0, -0.25 * size, 0).applyQuaternion(turn).add(at);
      this.mesh.setMatrixAt(i, this.#matrix.compose(this.#middle, turn, this.#scale.setScalar(size)));
      this.mesh.setLuck(i, 0);
    });
    this.mesh.done(all.length);
  }
}

export class PumpkinRain {
  left = 0; // seconds until the last is gone
  #things = [];

  constructor(scene, renderer) { Object.assign(this, { scene, renderer }); }

  get on() { return this.left > 0; }
  // How many there would be now. `step` is how much the computer can take, 0 is the most: see src/pace.js.
  many(step) { return gpu ? [10000, 10000, 7500, 5000, 3000, 2000][step] : FEW; }

  start({ x, y, z }, obstacles, step) {
    const n = this.many(step);
    if (this.cloud?.n !== n) {
      this.cloud?.removeFromParent();
      this.cloud?.dispose?.();
      this.cloud = gpu ? new gpu.PumpkinCloud(this.renderer, n, [art['pumpkin-far'], art['pumpkin-tiny']], (seat) => skinMaterial({ kind: { seat } }), shadowOnly) : new Handful();
      this.cloud.n = n;
      this.scene.add(this.cloud);
    }
    this.#things = obstacles;
    this.cloud.visible = true;
    this.cloud.start(x, y, z, height);
    this.left = STAY;
  }

  stop() { this.left = Math.min(this.left, GONE); }

  update(dt, you, camera) {
    if (!this.on) return;
    this.left -= dt;
    this.cloud.visible = this.on;
    this.cloud.size.value = Math.min(1, Math.max(0, this.left / GONE));
    if (!this.on) return;
    const near = this.#things.map((o) => ({ x: o.x, z: o.z, r: o.r, far: Math.hypot(o.x - you.x, o.z - you.z) - o.r })).filter((o) => o.r > 0 && o.far < 30).sort((a, b) => a.far - b.far);
    for (const o of near) o.top = height(o.x, o.z) + TOP;
    this.cloud.update(dt, you, camera, near);
  }
}
