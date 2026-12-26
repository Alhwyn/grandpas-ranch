import * as THREE from 'three';

const dummy = new THREE.Object3D();
const white = new THREE.Color('#fff');
const WATER = new THREE.Color('#cfeef8');

// Small pieces that fly off: soil, leaves, water and dust.
export class Bits {
  #next = 0;

  // `shape` is one piece; soft pieces swell as they fade, hard ones shrink.
  constructor(scene, count, shape, soft = false) {
    this.soft = soft;
    this.bits = Array.from({ length: count }, () => ({ life: 0, span: 1, size: 0, float: 0, position: new THREE.Vector3(), velocity: new THREE.Vector3() }));
    this.mesh = new THREE.InstancedMesh(shape, new THREE.MeshLambertMaterial({ flatShading: !soft, transparent: soft, opacity: soft ? 0.4 : 1, depthWrite: !soft }), count);
    for (let i = 0; i < count; i++) this.mesh.setColorAt(i, white);
    this.mesh.frustumCulled = false;
    scene.add(this.mesh);
  }

  burst(x, y, z, count, { color, size = 0.06, speed = 6, lift = 1, float = 0, span = 0.7, spread = 0 }) {
    for (let i = 0; i < count; i++) {
      const slot = this.#next++ % this.bits.length;
      const bit = this.bits[slot];
      bit.span = bit.life = span * (0.7 + Math.random() * 0.6);
      bit.size = size * (0.6 + Math.random() * 0.8);
      bit.float = float;
      bit.position.set(x + (Math.random() - 0.5) * spread, y, z + (Math.random() - 0.5) * spread);
      bit.velocity.set(Math.random() - 0.5, Math.random() * lift, Math.random() - 0.5).multiplyScalar(speed);
      this.mesh.setColorAt(slot, color);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  // One drop of a jet that is thrown out along (dx, dz) and rains down along the way.
  spray(x, y, z, dx, dz, color = WATER) {
    for (let k = 0; k < 2; k++) {
      const slot = this.#next++ % this.bits.length;
      const bit = this.bits[slot];
      const throw_ = 2 + Math.random() * 4.6;
      bit.span = bit.life = 0.95;
      bit.size = 0.016 + Math.random() * 0.014;
      bit.float = 0;
      bit.position.set(x, y, z);
      bit.velocity.set(dx * throw_ + (Math.random() - 0.5) * 0.5, 4.9 + Math.random() * 1.2, dz * throw_ + (Math.random() - 0.5) * 0.5);
      this.mesh.setColorAt(slot, color);
    }
    this.mesh.instanceColor.needsUpdate = true;
  }

  // One drop poured from a can, thrown a little along (dx, dz).
  fall(x, y, z, dx, dz, color = WATER) {
    const slot = this.#next++ % this.bits.length;
    const bit = this.bits[slot];
    bit.span = bit.life = 0.42;
    bit.size = 0.012 + Math.random() * 0.010;
    bit.float = 0;
    bit.position.set(x + (Math.random() - 0.5) * 0.07, y, z + (Math.random() - 0.5) * 0.07);
    bit.velocity.set(dx + (Math.random() - 0.5) * 0.7, 0.4 + Math.random() * 0.5, dz + (Math.random() - 0.5) * 0.7);
    this.mesh.setColorAt(slot, color);
    this.mesh.instanceColor.needsUpdate = true;
  }

  // One drop from `from` that lands on (x, y, z) after `time` seconds.
  pour(from, x, y, z, time) {
    const slot = this.#next++ % this.bits.length;
    const bit = this.bits[slot];
    bit.span = bit.life = time * 1.02;
    bit.size = 0.006 + Math.random() * 0.007;
    bit.float = 0;
    bit.position.copy(from).x += (Math.random() - 0.5) * 0.06;
    bit.velocity.set((x - from.x) / time, (y - from.y) / time + 8 * time, (z - from.z) / time);
    this.mesh.setColorAt(slot, WATER);
    this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt) {
    this.bits.forEach((bit, i) => {
      bit.life = Math.max(0, bit.life - dt);
      bit.velocity.y -= 16 * (1 - bit.float) * dt;
      bit.velocity.multiplyScalar(1 - bit.float * 2.5 * dt);
      bit.position.addScaledVector(bit.velocity, dt);
      dummy.position.copy(bit.position);
      dummy.rotation.set(bit.life * 9, bit.life * 7 + i, 0);
      const left = bit.life / bit.span;
      dummy.scale.setScalar(bit.life > 0 ? bit.size * (this.soft ? Math.sin(Math.PI * Math.sqrt(left)) : Math.min(1, left * 2)) : 0);
      dummy.updateMatrix();
      this.mesh.setMatrixAt(i, dummy.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// Produce and coins that hop up and fly somewhere: to the basket, the stand or the truck.
export class Pickups {
  #items = [];

  constructor(scene, shapes, material, limit = 90) {
    this.limit = limit;
    this.meshes = shapes.map((geometry) => {
      const mesh = new THREE.InstancedMesh(geometry, material, limit);
      mesh.frustumCulled = false;
      mesh.castShadow = true;
      mesh.count = 0;
      scene.add(mesh);
      return mesh;
    });
  }

  // `to` may be a moving point, such as the camera.
  add(kind, from, to, { delay = 0, size = 1, high = 1.3, arrive } = {}) {
    if (this.#items.length >= this.limit) { arrive?.(); return; }
    this.#items.push({ kind, time: -delay, from: from.clone(), to, size, high, arrive, side: (Math.random() - 0.5) * 1.6 });
  }

  update(dt) {
    const counts = this.meshes.map(() => 0);
    this.#items = this.#items.filter((item) => {
      item.time += dt;
      const t = Math.max(0, item.time / 0.5);
      if (t >= 1) { item.arrive?.(); return false; }
      if (item.time < 0) return true;
      dummy.position.lerpVectors(item.from, item.to, t * t * (3 - 2 * t));
      dummy.position.y += Math.sin(t * Math.PI) * item.high;
      dummy.position.x += Math.sin(t * Math.PI) * item.side;
      dummy.rotation.set(t * 5, t * 7, 0);
      dummy.scale.setScalar(item.size * (1 - t * 0.6));
      dummy.updateMatrix();
      this.meshes[item.kind].setMatrixAt(counts[item.kind]++, dummy.matrix);
      return true;
    });
    this.meshes.forEach((mesh, i) => { mesh.count = counts[i]; mesh.visible = counts[i] > 0; mesh.instanceMatrix.needsUpdate = counts[i] > 0; });
  }
}
