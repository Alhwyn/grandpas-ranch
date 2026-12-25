// The tree that grows from grandpa's last seed. It gets bigger as the valley wakes, and carries a light for every farm.
import * as THREE from 'three';
import { TREE, FARMS, height } from './place.js';
import { trees, leafMaterial, sculpture, foliage, join, part, puff } from './models.js';
import { art } from './art.js';

const BLOSSOM = ['#ffb92e', '#ff6f91', '#ffe08a'].map((c) => new THREE.Color(c));

// A soft round glow that always faces you.
let halo = null;
export function glow(size, color = '#ffd98a', opacity = 0.8) {
  if (!halo) {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const fade = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [at, a] of [[0, 1], [0.18, 0.62], [0.45, 0.2], [1, 0]]) fade.addColorStop(at, `rgba(255,255,255,${a})`);
    g.fillStyle = fade;
    g.fillRect(0, 0, 128, 128);
    halo = new THREE.CanvasTexture(c);
  }
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color, opacity, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
  sprite.scale.setScalar(size);
  return sprite;
}

export function lastSeed(size = 1) {
  const group = new THREE.Group();
  const model = sculpture(art.seed);
  const light = glow(3.2, '#ffcf6e', 0.75);
  light.position.y = 0.4;
  group.add(model, light);
  group.scale.setScalar(size);
  group.userData = { light };
  return group;
}

export class Tree extends THREE.Group {
  size = 0; // what is shown, on its way to what it should be
  time = 0;

  constructor(scene) {
    super();
    // The trunk of the round trees, under many small blossoms.
    const bark = trees.round.near.clone();
    const own = bark.attributes.leaf;
    const index = [...bark.index.array];
    bark.setIndex(index.filter((_, i) => own.getX(index[i - i % 3]) < 0.5));
    const CROWN = [[1.8, [0, 4.6, 0], 2300], [1.25, [1.45, 4.05, 0.5], 1150], [1.2, [-1.35, 4.2, -0.6], 1100], [1.15, [0.1, 5.75, 0.1], 950], [0.95, [-0.5, 4.0, 1.35], 700], [0.9, [0.5, 4.2, -1.4], 650]];
    const g = join(bark, ...CROWN.flatMap(([r, at, n], i) => [part(puff(r * 0.95, 3, i), ['#8f6a74', '#d9b9a8'], { at, leaf: 1 }), foliage(r, n, at, [1, 1, 1], 0.2)]));
    const { leaf, position, color } = g.attributes;
    const tint = new THREE.Color();
    for (let i = 0; i < color.count; i++) {
      if (leaf.getX(i) < 0.5) continue;
      const k = Math.sin(position.getX(i) * 2.1) * Math.sin(position.getZ(i) * 2.4 + 1) + Math.sin(position.getY(i) * 1.9);
      tint.lerpColors(BLOSSOM[0], BLOSSOM[k > 0 ? 1 : 2], Math.min(1, Math.abs(k)));
      color.setXYZ(i, color.getX(i) * tint.r * 1.25, color.getY(i) * tint.g * 1.2, color.getZ(i) * tint.b * 1.1);
    }
    this.wood = new THREE.Mesh(g, leafMaterial(false));
    this.wood.castShadow = this.wood.receiveShadow = true;
    this.add(this.wood);
    this.lights = FARMS.map((_, i) => {
      const a = i * 2.4 + 0.6;
      const lamp = new THREE.Group();
      lamp.position.set(Math.cos(a) * 1.95, 3.5 + (i % 3) * 0.75, Math.sin(a) * 1.95);
      lamp.add(new THREE.Mesh(new THREE.SphereGeometry(0.21, 20, 14).scale(1, 1.2, 1), new THREE.MeshBasicMaterial({ color: '#ffe9a8', fog: false })), glow(2.1, '#ffc85a', 0.7));
      this.add(lamp);
      return lamp;
    });
    this.position.set(TREE.x, height(TREE.x, TREE.z), TREE.z);
    this.block = { x: TREE.x, z: TREE.z, r: 0 };
    this.visible = false;
    scene.add(this);
  }

  // `woke`: planted. `won` farms awake, from 0 to 5.
  #aim({ woke, debt }) { return woke ? 0.34 + debt.won * 0.075 + (debt.done ? 0.2 : 0) : 0; }

  settle(game) { this.size = this.#aim(game); this.#show(game, 1); }

  update(dt, game) {
    this.time += dt;
    const aim = this.#aim(game);
    this.size += (aim - this.size) * Math.min(1, dt * 1.3);
    this.#show(game, dt * 1.5);
  }

  #show(game, step) {
    this.visible = this.size > 0.004;
    this.block.r = this.size * 1.2;
    // Springs up a little, as things do that have waited long.
    this.scale.set(this.size, this.size * (1 + 0.02 * Math.sin(this.time * 1.7)), this.size);
    this.wood.rotation.z = 0.012 * Math.sin(this.time * 0.9);
    this.lights.forEach((lamp, i) => {
      const on = i < game.debt.won ? 1 : 0;
      const now = lamp.userData.on ?? 0;
      lamp.userData.on = now + Math.max(-step, Math.min(step, on - now));
      lamp.visible = lamp.userData.on > 0.02;
      lamp.scale.setScalar(lamp.userData.on * (1 + 0.1 * Math.sin(this.time * 2 + i * 1.3)));
    });
  }
}
