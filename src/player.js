import * as THREE from 'three';
import { START, height } from './place.js';
import { settings } from './settings.js';
import { tune } from './tuning.js';

const EYE = 1.7;
const JUMP = 7;
const GRAVITY = -20;
const EDGE = 74;

export class Player {
  position = new THREE.Vector3();
  velocity = new THREE.Vector3();
  yaw = 0;
  pitch = 0;
  grounded = true;
  lift = 0; // how much higher you sit on a horse
  obstacles = []; // { x, z, r }
  onStep = () => {}; // hears every footfall
  #bob = 0;
  #kick = new THREE.Vector2();
  #shake = 0;
  #jumpBuffer = 0;
  #coyote = 0;

  constructor() { this.reset(); }

  reset() {
    this.position.set(START.x, height(START.x, START.z), START.z);
    this.velocity.set(0, 0, 0);
    this.yaw = 0;
    this.pitch = -0.08;
    this.#shake = 0;
  }

  turn(look) {
    this.yaw -= look.x * settings.sensitivity;
    this.pitch = THREE.MathUtils.clamp(this.pitch - look.y * settings.sensitivity, -1.5, 1.5);
  }

  // Nudges the view, as when an axe bites.
  kick(pitch, roll) {
    this.#kick.x += pitch;
    this.#kick.y += roll;
  }

  shake(amount) { this.#shake = Math.min(0.12, Math.max(this.#shake, amount)); }

  jump() { this.#jumpBuffer = 0.12; }

  step(dt, input, boost) {
    const speed = (input.held('run') ? tune.runSpeed : tune.walkSpeed) * boost;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const wishX = (input.move.x * cos - input.move.y * sin) * speed;
    const wishZ = (-input.move.x * sin - input.move.y * cos) * speed;
    const grip = 1 - Math.exp(-(this.grounded ? 14 : 4) * dt);
    const v = this.velocity;
    v.x += (wishX - v.x) * grip;
    v.z += (wishZ - v.z) * grip;
    v.y += GRAVITY * dt;

    this.#coyote = this.grounded ? 0.1 : this.#coyote - dt;
    this.#jumpBuffer -= dt;
    if (this.#jumpBuffer > 0 && this.#coyote > 0) {
      v.y = JUMP;
      this.#jumpBuffer = this.#coyote = 0;
    }

    const p = this.position;
    p.addScaledVector(v, dt);
    p.x = THREE.MathUtils.clamp(p.x, -EDGE, EDGE);
    p.z = THREE.MathUtils.clamp(p.z, -EDGE, EDGE);
    for (const o of this.obstacles) this.#pushOut(o.x, o.z, o.r);

    const floor = height(p.x, p.z);
    // Stick to gentle slopes on the way down instead of hopping.
    this.grounded = p.y <= floor || (this.grounded && v.y <= 0 && p.y - floor < 0.3);
    if (this.grounded) {
      p.y = floor;
      v.y = 0;
      const before = Math.floor(this.#bob / Math.PI);
      this.#bob += Math.hypot(v.x, v.z) * dt * 1.7;
      if (Math.floor(this.#bob / Math.PI) !== before) this.onStep();
    }
  }

  // Moves at `velocity`, for something that is driven: no jumping, and kept off things a little further.
  roll(dt) {
    const p = this.position;
    p.addScaledVector(this.velocity, dt);
    p.x = THREE.MathUtils.clamp(p.x, -EDGE, EDGE);
    p.z = THREE.MathUtils.clamp(p.z, -EDGE, EDGE);
    for (const o of this.obstacles) this.#pushOut(o.x, o.z, o.r + 0.9);
    p.y = height(p.x, p.z);
    this.grounded = true;
  }

  // Looks at yourself from behind and above, `far` metres away.
  placeBehind(camera, far, up) {
    const p = this.position;
    const pitch = THREE.MathUtils.clamp(this.pitch - 0.42, -1.3, 0.0);
    camera.rotation.set(pitch, this.yaw, 0, 'YXZ');
    const back = Math.cos(pitch) * far;
    camera.position.set(p.x + Math.sin(this.yaw) * back, p.y + up - Math.sin(pitch) * far, p.z + Math.cos(this.yaw) * back);
    camera.position.y = Math.max(camera.position.y, height(camera.position.x, camera.position.z) + 0.6);
  }

  placeCamera(camera, dt) {
    const p = this.position;
    this.#shake *= Math.exp(-9 * dt);
    this.#kick.multiplyScalar(Math.exp(-11 * dt));
    const jitter = () => (Math.random() - 0.5) * this.#shake;
    camera.rotation.set(this.pitch + this.#kick.x + jitter(), this.yaw + jitter(), this.#kick.y + jitter(), 'YXZ');
    camera.position.set(p.x, p.y + EYE + this.lift + Math.sin(this.#bob) * 0.04, p.z);
  }

  #pushOut(x, z, radius) {
    const dx = this.position.x - x;
    const dz = this.position.z - z;
    const d = Math.hypot(dx, dz);
    if (d >= radius || d === 0) return;
    this.position.x = x + dx / d * radius;
    this.position.z = z + dz / d * radius;
  }
}
