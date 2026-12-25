// The barn, and what it grows into: a workshop that builds robots, then a factory that cooks.
import * as THREE from 'three';
import { BARN, height } from './place.js';
import { art } from './art.js';
import { sculpture } from './models.js';

const { PI, sin, cos } = Math;
const TURN = PI / 2 - 0.2;
const FAR = 24; // metres beyond which the light versions do
// Which pieces stand at each stage.
const PIECES = [['barn', 'barn-doors'], ['barn', 'barn-inside', 'barn-patches', 'barn-workshop'], ['barn', 'barn-inside', 'barn-patches', 'barn-factory']];
export const BELT = { x: 5.75, y: 0.93, from: 1.3, to: 6.9 };
export const KETTLE = { x: 8.35, z: 5.3 };
const LAMPS = [[-2.35, 3.34, 5.0], [2.35, 3.34, 5.0], [0, 2.6, 3.0]];
const COGS = [[-1.98, 4.45, 4.74, 0.8, 1], [-1.28, 4.86, 4.74, 0.62, -1.29]]; // x, y, z, size, speed

// Circles that keep you out: x, z, radius, and the first and last stage they count for.
const BLOCKS = [[0, 0, 4.4], [-2, 2.4, 2.4], [2, 2.4, 2.4], [0, 2.8, 2], [0, -2.5, 4], [-3.2, 5.4, 1.1], [5, 2, 1.9, 1, 1], [5, 0.2, 1.6, 1, 1],
  [6.4, -1.6, 3.4, 2], [5.2, 1.6, 2.2, 2], [7.8, 1.6, 2.2, 2], [-4.75, 2.2, 1.1, 2], [5.75, 4.4, 0.9, 2], [5.75, 5.6, 0.9, 2], [5.75, 6.7, 0.8, 2], [4.5, 6.3, 0.6, 2], [KETTLE.x, KETTLE.z, 1.15, 2]];

// From the barn's own directions to the ranch's.
export const fromBarn = (x, y, z, to = new THREE.Vector3()) => to.set(BARN.x + x * cos(TURN) + z * sin(TURN), height(BARN.x, BARN.z) + y, BARN.z - x * sin(TURN) + z * cos(TURN));

export class Barn extends THREE.Group {
  stage = 0;
  blocks = BLOCKS.map(([x, z, r]) => { const at = fromBarn(x, 0, z); return { x: at.x, z: at.z, r }; }); // what you cannot walk through
  #time = 0;

  constructor() {
    super();
    this.position.set(BARN.x, height(BARN.x, BARN.z) - 0.02, BARN.z);
    this.rotation.y = TURN;
    this.pieces = Object.fromEntries([...new Set(PIECES.flat())].map((name) => [name, sculpture(art[name], art[`${name}-far`], FAR)]));
    this.cogs = COGS.map(([x, y, z, size]) => { const cog = sculpture(art['barn-gear'], art['barn-gear-far'], 14); cog.position.set(x, y, z); cog.scale.setScalar(size); return cog; });
    this.kettle = new THREE.Group();
    this.ladle = sculpture(art['barn-ladle']);
    this.kettle.add(sculpture(art['barn-kettle'], art['barn-kettle-far'], 14), this.ladle);
    this.kettle.position.set(KETTLE.x, 0, KETTLE.z);
    this.kettle.rotation.y = 0.12;
    const bulb = new THREE.MeshBasicMaterial({ color: '#ffe3a0', fog: false });
    this.bulbs = LAMPS.map((at) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10), bulb); m.position.set(...at); return m; });
    // The string of little lights over the door.
    this.string = new THREE.InstancedMesh(new THREE.SphereGeometry(0.05, 10, 8), bulb, 9);
    for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; this.string.setMatrixAt(i, new THREE.Matrix4().makeTranslation(-1.9 + 3.8 * t, 3.54 - 0.22 * sin((t * PI * 2) % PI), 4.8)); }
    // Lit windows: the round one, and the glass teeth of the factory roof.
    const lit = new THREE.MeshBasicMaterial({ color: '#ffd68a', transparent: true, opacity: 0.75, depthWrite: false, fog: false });
    const round = new THREE.Mesh(new THREE.CircleGeometry(0.49, 28), lit);
    round.position.set(0, 4.72, 4.565);
    this.glass = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.8, 1.0), lit, 18);
    for (let i = 0; i < 18; i++) this.glass.setMatrixAt(i, new THREE.Matrix4().makeTranslation(3.72 + (i % 6 + 0.5) * 0.9167, 3.98, -4 + (Math.floor(i / 6) + 1) * 2.4667 + 0.02));
    this.add(round, this.glass);
    this.add(...Object.values(this.pieces), ...this.cogs, this.kettle, ...this.bulbs, this.string);
    this.show(0);
  }

  show(stage) {
    this.stage = stage;
    for (const [name, piece] of Object.entries(this.pieces)) piece.visible = PIECES[stage].includes(name);
    for (const one of [...this.cogs, ...this.bulbs, this.string]) one.visible = stage > 0;
    this.kettle.visible = this.glass.visible = stage > 1;
    this.blocks.forEach((block, i) => { block.r = stage >= (BLOCKS[i][3] ?? 0) && stage <= (BLOCKS[i][4] ?? 2) ? BLOCKS[i][2] : 0; });
  }

  update(dt) {
    this.#time += dt;
    this.cogs.forEach((cog, i) => { cog.rotation.z = this.#time * 0.7 * COGS[i][4] + i * 0.2; });
    this.ladle.rotation.y = this.#time * 1.1;
  }
}
