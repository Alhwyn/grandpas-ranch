// Cooking at the factory: three things from your basket and crates go into the copper pot, the dish rides
// out on the belt, and a drone flies it to the table at the stand.
import * as THREE from 'three';
import { STAND } from './place.js';
import { art } from './art.js';
import { sculpture } from './models.js';
import { figure, dressed } from './ranch.js';
import { BELT, KETTLE, fromBarn } from './barn.js';
import { DISHES, POT, brew, fill, has, worth } from './economy.js';

const { PI, sin, cos, min, max, hypot, atan2 } = Math;
const COOK = 15; // seconds in the pot
const HOP = 0.8; // seconds from the pot to the belt
const BELT_SPEED = 0.75;
const FAST = 11; // metres a second, for the drone
const SIZE = 1.3;
const TABLE = { x: 0, z: 1.85 }; // in the stand's own directions
// Where dishes stand on the table: x, y, z from its middle.
const PLACES = [...Array.from({ length: 6 }, (_, i) => [cos(i * PI / 3 + 0.5) * 0.47, 0.80, sin(i * PI / 3 + 0.5) * 0.47]), [-0.15, 1.13, 0.02], [0.15, 1.13, -0.02]];
export const ROOMY = PLACES.length;
const at = new THREE.Vector3();

// The look of one dish, with the colour of what went in.
export const dishModel = ({ id, tint }) => {
  const plain = `dish-${id}`;
  const make = (end) => (art[`${plain}-in`] ? dressed([[plain], [`${plain}-in`, tint ?? '#ffffff']], end) : art[plain + end]);
  const model = figure([make(''), make('-far')], 7);
  model.scale.setScalar(SIZE);
  return model;
};

export class Kitchen {
  cooking = 0; // seconds the front dish has been in the pot
  moving = []; // on the belt or under the drone
  #time = 0;
  #shown = [];

  // `on`: steam(point), done(dish), landed(dish).
  constructor(scene, game, stand, on) {
    Object.assign(this, { scene, game, on });
    this.table = sculpture(art['dish-table'], art['dish-table-far'], 14);
    this.table.position.set(TABLE.x, 0, TABLE.z);
    stand.add(this.table);
    this.drone = new THREE.Group();
    this.rotors = Array.from({ length: 4 }, (_, k) => {
      const m = sculpture(art['drone-rotor']);
      const a = PI / 4 + k * PI / 2;
      m.position.set(cos(a) * 0.36, 0.098, sin(a) * 0.36);
      m.castShadow = false;
      return m;
    });
    this.drone.add(sculpture(art.drone, art['drone-far'], 16), ...this.rotors);
    this.slats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 0.012, 0.03), new THREE.MeshLambertMaterial({ color: '#4a4f55' }), 15);
    scene.add(this.drone, this.slats);
    this.home = fromBarn(BELT.x + 0.2, 2.3, BELT.to + 0.5);
    this.pot = fromBarn(KETTLE.x, 1.5, KETTLE.z);
    this.drone.position.copy(this.home);
    this.drone.carries = null;
  }

  get open() { return this.game.barn > 1; }

  // Puts a dish in the pot. `items` have been taken from the crates already.
  cook(id, items) {
    this.game.pot.push(brew(this.game, id, items));
  }

  // What the cook would make next: the best of the dishes you have made before, leaving something in the crates.
  best(stock) {
    const spare = stock.flatMap((list) => { const sorted = [...list].sort((a, b) => worth(b) - worth(a)); return sorted.slice(0, max(list.filter((item) => item.luck).length, list.length - 5)); });
    let top = null;
    for (const { id } of DISHES) {
      if (!this.game.cooked[id]) continue;
      const items = fill(id, spare);
      if (!items) continue;
      const { pays } = brew(this.game, id, items);
      if (!top || pays > top.pays) top = { id, items, pays };
    }
    return top;
  }

  clear() {
    for (const { model } of this.moving) this.scene.remove(model);
    this.moving.length = 0;
    this.cooking = 0;
    this.drone.carries = null;
    this.drone.position.copy(this.home);
    this.draw();
  }

  // The dishes on the table.
  draw() {
    this.game.dishes.slice(0, ROOMY).forEach((dish, i) => {
      if (this.#shown[i]?.dish === dish) return;
      if (this.#shown[i]) this.table.remove(this.#shown[i]);
      const model = dishModel(dish);
      model.dish = dish;
      model.position.set(...PLACES[i]);
      model.rotation.y = 0.3 * sin(i * 3);
      this.table.add(model);
      this.#shown[i] = model;
    });
    for (const extra of this.#shown.splice(Math.min(ROOMY, this.game.dishes.length))) this.table.remove(extra);
  }

  update(dt) {
    this.table.visible = this.drone.visible = this.slats.visible = this.open;
    if (!this.open) return;
    this.#time += dt;
    const { pot } = this.game;
    this.slats.count = 15;
    for (let i = 0; i < 15; i++) {
      const t = (i / 15 + this.#time * BELT_SPEED / (BELT.to - BELT.from)) % 1;
      fromBarn(BELT.x, BELT.y + 0.004, BELT.from + t * (BELT.to - BELT.from), at);
      turned.compose(at, this.#turn, one);
      this.slats.setMatrixAt(i, turned);
    }
    this.slats.instanceMatrix.needsUpdate = true;

    // The pot holds the first of game.pot that is not on its way yet.
    const waiting = pot.length - this.moving.length;
    if (waiting > 0 && this.moving.length < 4) {
      this.cooking += dt;
      if (Math.random() < dt * 5) this.on.steam(this.pot);
      if (this.cooking > COOK) {
        this.cooking = 0;
        const dish = pot[this.moving.length];
        const model = dishModel(dish);
        model.rotation.y = this.#facing + PI / 2;
        this.scene.add(model);
        this.moving.push({ dish, model, time: 0, z: 5.0 });
        this.game.cooked[dish.id] = (this.game.cooked[dish.id] ?? 0) + 1;
        this.on.done(dish);
      }
    }
    this.moving.forEach((one, i) => {
      one.time += dt;
      if (one === this.drone.carries) return;
      const hop = min(1, one.time / HOP);
      if (hop < 1) {
        one.model.position.copy(this.pot).lerp(fromBarn(BELT.x, BELT.y, one.z, at), hop);
        one.model.position.y += sin(hop * PI) * 1.1;
        one.model.scale.setScalar(SIZE * (0.4 + 0.6 * hop));
        return;
      }
      const ahead = this.moving[i - 1];
      const end = ahead && ahead !== this.drone.carries ? ahead.z - 0.55 : BELT.to - 0.25;
      one.z = max(one.z, min(end, one.z + BELT_SPEED * dt));
      one.model.scale.setScalar(SIZE);
      fromBarn(BELT.x, BELT.y + 0.01, one.z, one.model.position);
    });
    this.#fly(dt);
  }

  #facing = atan2(fromBarn(0, 0, 1).x - fromBarn(0, 0, 0).x, fromBarn(0, 0, 1).z - fromBarn(0, 0, 0).z);
  #turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), this.#facing);

  #fly(dt) {
    const { drone, moving } = this;
    const first = moving[0];
    const ready = first && !drone.carries && first.time > HOP && first.z > BELT.to - 0.3 && this.game.dishes.length < ROOMY;
    let goal = this.home;
    let low = 0;
    if (drone.carries) {
      const [x, y, z] = PLACES[min(ROOMY - 1, this.game.dishes.length)];
      goal = this.table.localToWorld(to.set(x, y + 0.56, z));
    } else if (ready) goal = to.copy(first.model.position).setY(first.model.position.y + 0.56);
    const dx = goal.x - drone.position.x;
    const dz = goal.z - drone.position.z;
    const flat = hypot(dx, dz);
    low = goal.y + min(2.6, flat * 0.5); // high on the way, down at the end
    const speed = min(FAST, 0.6 + flat * 2.2);
    const step = min(flat, speed * dt);
    if (flat > 0.001) { drone.position.x += dx / flat * step; drone.position.z += dz / flat * step; }
    drone.position.y += (low - drone.position.y) * min(1, dt * (flat < 0.4 ? 5 : 2.4)) + sin(this.#time * 2.3) * 0.0012;
    if (flat > 0.6) {
      const turn = atan2(dx, dz) - drone.rotation.y;
      drone.rotation.y += atan2(sin(turn), cos(turn)) * min(1, dt * 4);
    }
    drone.rotation.x += ((flat > 0.6 ? 0.03 * speed : 0) - drone.rotation.x) * min(1, dt * 4);
    this.rotors.forEach((rotor, i) => { rotor.rotation.y = this.#time * 31 * (i % 2 ? 1 : -1); });
    const close = flat < 0.05 && Math.abs(drone.position.y - goal.y) < 0.07;
    if (ready && close) drone.carries = first;
    else if (drone.carries) {
      const { model, dish } = drone.carries;
      model.position.set(0, -0.56, 0).applyQuaternion(drone.quaternion).add(drone.position);
      model.rotation.y = drone.rotation.y;
      if (close) {
        this.scene.remove(model);
        drone.carries = null;
        moving.shift();
        this.game.pot.shift();
        this.game.dishes.push(dish);
        this.draw();
        this.on.landed(dish);
      }
    }
  }

  get left() { return POT - (this.game.pot.length - this.moving.length); } // room in the queue
  get auto() { return has(this.game, 'pepper'); }
}
const to = new THREE.Vector3();
const one = new THREE.Vector3(1, 1, 1);
const turned = new THREE.Matrix4();
