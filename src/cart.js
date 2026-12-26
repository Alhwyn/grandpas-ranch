// The seed store by the path: who runs it, and today's fruit in its baskets.
import * as THREE from 'three';
import { CROPS, isNight } from './economy.js';
import { CART } from './place.js';
import { light, cropMesh } from './produce.js';
import { sculpture } from './models.js';
import { art } from './art.js';
import { Person } from './ranch.js';

const SELLER = 38; // which of the fifty looks
const SHELVES = [[0.98, 0.3], [1.24, -0.02], [1.5, -0.34]]; // height and depth, as in art/machines.py
const EACH = 4; // fruit to a basket
// How big one of each looks in a basket.
export const SHOWN = { blueberry: 0.62, lemon: 0.62, apple: 0.6, banana: 0.52, pineapple: 0.42, grapes: 0.5, mango: 0.55, dragonfruit: 0.5, starfruit: 0.52,
  raspberry: 0.5, orange: 0.58, pear: 0.5, cherry: 0.52, peach: 0.56, kiwi: 0.5, coconut: 0.48, papaya: 0.44, pomegranate: 0.52 };

export class SeedCart {
  #dummy = new THREE.Object3D();
  #spot = new THREE.Vector3();

  // `on.fresh()` hears of a new morning.
  constructor(scene, game, material, on) {
    Object.assign(this, { game, on });
    this.model = sculpture(art.cart, art['cart-far']);
    this.model.position.set(CART.x, 0, CART.z);
    this.model.rotation.y = CART.turn;
    this.model.updateMatrixWorld();
    this.seller = new Person(SELLER);
    this.seller.position.set(CART.x + Math.cos(CART.turn) * 1.75 + Math.sin(CART.turn) * 0.35, 0, CART.z - Math.sin(CART.turn) * 1.75 + Math.cos(CART.turn) * 0.35);
    this.seller.rotation.y = CART.turn;
    scene.add(this.model, this.seller);
    this.fruit = CROPS.map((crop) => {
      if (!crop.price) return null;
      const mesh = cropMesh(light[crop.id][0], EACH, material);
      mesh.castShadow = false;
      scene.add(mesh);
      return mesh;
    });
    this.draw();
  }

  get open() { return this.game.stand; }

  update(dt, player) {
    const night = isNight(this.game);
    this.model.visible = this.open;
    this.seller.visible = this.open && !night; // gone home until the morning
    if (!this.open) return;
    if (night !== this.night) {
      if (this.night) this.on.fresh();
      this.night = night;
      this.draw();
    }
    if (night) return;
    const dx = player.x - this.seller.position.x;
    const dz = player.z - this.seller.position.z;
    const near = Math.hypot(dx, dz) < 7;
    this.seller.wave = near && Math.hypot(dx, dz) > 3.4 ? 1 : 0;
    this.seller.face(near ? dx : Math.sin(CART.turn), near ? dz : Math.cos(CART.turn), dt);
    this.seller.animate(dt, 0);
  }

  // Lays out what is left of each kind.
  draw() {
    this.fruit.forEach((mesh) => mesh?.done(0));
    if (!this.open || isNight(this.game)) return;
    const d = this.#dummy;
    this.game.cart.goods.filter((g) => g.left > 0).slice(-9).forEach(({ id, left }, k) => {
      const mesh = this.fruit[CROPS.findIndex((crop) => crop.id === id)];
      const [y, z] = SHELVES[Math.floor(k / 3)];
      const many = Math.min(EACH, left);
      for (let i = 0; i < many; i++) {
        this.#spot.set(-0.51 + (k % 3) * 0.51 + (i % 2 ? 0.075 : -0.075) * (many > 1), y + 0.055, z + (i < 2 ? 0.045 : -0.05));
        d.position.copy(this.#spot).applyMatrix4(this.model.matrixWorld);
        d.rotation.set(0.35 * Math.sin(i * 2.3 + k), CART.turn + i * 1.7, 0.4 * Math.cos(i * 1.9 + k));
        d.scale.setScalar(SHOWN[id]);
        d.updateMatrix();
        mesh.setMatrixAt(i, d.matrix);
        mesh.setLuck(i, 0);
      }
      mesh.done(many);
    });
  }
}
