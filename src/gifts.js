import * as THREE from 'three';
import { GIFTS, MAILBOX } from './place.js';
import { sculpture } from './models.js';
import { art } from './art.js';
import { glow } from './tree.js';

const OPEN = -1.95;
const HINGE = [0, 0.75, -0.43];
const spring = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 - Math.exp(-6 * t) * Math.cos(t * 15));

export class Gifts {
  time = 0;
  lifted = 0;
  raised = 1;

  constructor(scene) {
    const put = (thing, { x, z, turn }) => { thing.position.set(x, 0, z); thing.rotation.y = turn; scene.add(thing); return thing; };
    this.lid = sculpture(art['gift-lid']);
    this.lid.position.set(...HINGE);
    this.crate = put(new THREE.Group().add(sculpture(art['gift-crate']), this.lid), GIFTS.crate);
    this.parcel = put(new THREE.Group().add(sculpture(art['gift-parcel'])), GIFTS.parcel);
    this.scarecrow = put(sculpture(art.scarecrow, art['scarecrow-far'], 14), GIFTS.scarecrow);
    this.lights = [[this.crate, 2.6, 0.6], [this.parcel, 1.5, 0.3]].map(([thing, size, y]) => {
      const light = glow(size, '#ffcf6e', 0.35);
      light.position.y = y;
      thing.add(light);
      return light;
    });
    this.blocks = [{ ...GIFTS.crate, r: 0 }, { ...GIFTS.scarecrow, r: 0 }];
  }

  near({ x, z }) {
    const within = ({ x: a, z: b }, reach) => Math.hypot(x - a, z - b) < reach;
    if (this.crate.visible && within(GIFTS.crate, 2.4) && Math.hypot(x - GIFTS.crate.x, z - GIFTS.crate.z) < Math.hypot(x - GIFTS.parcel.x, z - GIFTS.parcel.z)) return 'welcome';
    return this.parcel.visible && within(MAILBOX, 2.6) ? 'daily' : null;
  }

  update(dt, { crate, parcel, scarecrow }) {
    this.time += dt;
    this.crate.visible = crate;
    this.parcel.visible = parcel;
    this.scarecrow.visible = scarecrow && this.raised > 0;
    this.blocks[0].r = crate ? 0.95 : 0;
    this.blocks[1].r = this.scarecrow.visible ? 0.4 : 0;
    this.lid.rotation.x = OPEN * spring(this.lifted);
    this.scarecrow.position.y = -1.9 * (1 - spring(this.raised));
    this.scarecrow.rotation.z = Math.sin(this.time * 1.1) * 0.012;
    this.lights.forEach((light, i) => { light.material.opacity = 0.3 + 0.12 * Math.sin(this.time * 2.2 + i * 2); });
  }
}
