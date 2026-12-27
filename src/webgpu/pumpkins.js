// Pumpkins by the thousand, falling, bumping and rolling. All of it happens on the graphics card: it moves them, finds
// which are in sight, and fills in by itself how many of each model to draw. Only WebGPU can do this.
import * as THREE from 'three';
import { storage, instanceIndex, uniform } from 'three/tsl';
import { StorageBufferAttribute, IndirectStorageBufferAttribute } from 'three/webgpu';
import { basics, height } from './wgsl.js';

const R = 0.3; // metres from the middle to the skin
const SIDE = 128, UP = 40, FULL = 6; // cells along and up, each as wide as a pumpkin, and how many fit in one
const EDGE = SIDE * R - 2;
const STEP = 1 / 240;
export const THINGS = 48; // that stand in the way

const shader = (n) => `
struct Now { base: vec4f, you: vec4f, eye: vec4f, planes: array<vec4f, 6>, things: array<vec4f, ${THINGS}> };
@group(0) @binding(0) var<uniform> now: Now;
@group(0) @binding(1) var<storage, read_write> p: array<vec4f>; // where, and how big
@group(0) @binding(2) var<storage, read_write> v: array<vec4f>;
@group(0) @binding(3) var<storage, read_write> q: array<vec4f>;
@group(0) @binding(4) var<storage, read_write> next: array<vec4f>;
@group(0) @binding(5) var<storage, read_write> count: array<atomic<u32>>;
@group(0) @binding(6) var<storage, read_write> inside: array<u32>;
@group(0) @binding(7) var<storage, read_write> lists: array<u32>;
@group(0) @binding(8) var<storage, read_write> draw: array<atomic<u32>>;
${basics}
${height}
const R = ${R}; const D = ${2 * R}; const TOP = ${(UP - 1) * 2 * R};
fn cell(a: vec3f) -> vec3i { let b = floor((a - now.base.xyz) / D); return clamp(vec3i(b) + vec3i(${SIDE / 2}, 0, ${SIDE / 2}), vec3i(0), vec3i(${SIDE - 1}, ${UP - 1}, ${SIDE - 1})); }
fn slot(c: vec3i) -> u32 { return u32(c.x + c.z * ${SIDE} + c.y * ${SIDE * SIDE}); }
@compute @workgroup_size(64) fn empty(@builtin(global_invocation_id) g: vec3u) { if (g.x < ${SIDE * SIDE * UP}u) { atomicStore(&count[g.x], 0u); } }
@compute @workgroup_size(64) fn sort(@builtin(global_invocation_id) g: vec3u) {
  if (g.x >= ${n}u || p[g.x].y - now.base.y > TOP) { return; }
  let k = slot(cell(p[g.x].xyz));
  let i = atomicAdd(&count[k], 1u);
  if (i < ${FULL}u) { inside[k * ${FULL}u + i] = g.x; }
}
// Falls, pushes away from whatever it touches, and rubs against it.
@compute @workgroup_size(64) fn bump(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= ${n}u) { return; }
  let a = p[i].xyz; let u = v[i].xyz; let r0 = R * p[i].w;
  var f = vec3f(0.0, -9.8, 0.0);
  var touch = 0.0;
  if (a.y - now.base.y < TOP) {
    let c = cell(a);
    for (var x = -1; x <= 1; x++) { for (var y = -1; y <= 1; y++) { for (var z = -1; z <= 1; z++) {
      let o = c + vec3i(x, y, z);
      if (any(o < vec3i(0)) || o.x >= ${SIDE} || o.y >= ${UP} || o.z >= ${SIDE}) { continue; }
      let k = slot(o);
      let n = min(atomicLoad(&count[k]), ${FULL}u);
      for (var j = 0u; j < n; j++) {
        let m = inside[k * ${FULL}u + j];
        if (m == i) { continue; }
        let r = a - p[m].xyz; let far = length(r); let reach = r0 + R * p[m].w;
        if (far < reach && far > 0.0001) {
          let w = r / far; let rel = u - v[m].xyz; let near = dot(rel, w);
          f += w * (min(reach - far, 0.2) * 5200.0 - near * 26.0) - (rel - near * w) * 16.0;
          touch = 1.0;
        }
      }
    } } }
  }
  let low = r0 + landHeight(a.xz) - a.y;
  if (low > 0.0) {
    let up = landNormal(a.xz);
    f += up * (min(low, 0.25) * 6500.0 - dot(u, up) * 34.0) - (u - dot(u, up) * up) * 5.0;
    touch = 1.0;
  }
  // You wade through them, and houses, trees and fences stand firm.
  let to = vec2f(a.x - now.you.x, a.z - now.you.z); let off = length(to);
  if (off < now.you.w + r0 && off > 0.001 && a.y < now.you.y + 2.0 + r0) { let w = vec3f(to.x, 0.0, to.y) / off; f += w * (min(now.you.w + r0 - off, 0.15) * 3000.0 - min(dot(u, w), 0.0) * 30.0); touch = 1.0; }
  for (var s = 0; s < i32(now.base.w); s++) {
    let o = now.things[s];
    if (o.z + r0 <= abs(a.x - o.x) || a.y > o.w) { continue; }
    let e = a.xz - o.xy; let d = length(e);
    if (d < o.z + r0 && d > 0.001) { let w = vec3f(e.x, 0.0, e.y) / d; f += w * (min(o.z + r0 - d, 0.1) * 3000.0 - dot(u, w) * 24.0); touch = 1.0; }
  }
  let out = a.xz - now.base.xz; // and none get out of the grid
  f.x -= sign(out.x) * max(abs(out.x) - ${EDGE.toFixed(1)}, 0.0) * 400.0;
  f.z -= sign(out.y) * max(abs(out.y) - ${EDGE.toFixed(1)}, 0.0) * 400.0;
  var speed = (u + f * ${STEP}) * (1.0 - ${STEP} * mix(0.1, 0.9, touch));
  let s = length(speed);
  if (s > 17.0) { speed *= 17.0 / s; }
  next[i] = vec4f(a + speed * ${STEP}, p[i].w);
  // It rolls the way it goes once it touches something.
  let spin = vec3f(speed.z, 0.0, -speed.x) / r0 * touch * ${STEP};
  let h = vec4f(spin * 0.5, 1.0); let e = q[i];
  q[i] = normalize(vec4f(h.w * e.xyz + e.w * h.xyz + cross(h.xyz, e.xyz), h.w * e.w - dot(h.xyz, e.xyz)));
}
@compute @workgroup_size(64) fn take(@builtin(global_invocation_id) g: vec3u) { let i = g.x; if (i >= ${n}u) { return; } v[i] = vec4f((next[i].xyz - p[i].xyz) / ${STEP}, 0.0); p[i] = next[i]; }
// Which are in sight, and how finely each is drawn.
@compute @workgroup_size(64) fn pick(@builtin(global_invocation_id) g: vec3u) {
  let i = g.x;
  if (i >= ${n}u) { return; }
  let a = p[i].xyz;
  for (var k = 0; k < 6; k++) { if (dot(now.planes[k], vec4f(a, 1.0)) < -0.45) { return; } }
  let far = distance(a, now.eye.xyz);
  let kind = select(select(2u, 1u, far < 13.0), 0u, far < 4.5);
  lists[kind * ${n}u + atomicAdd(&draw[kind * 5u + 1u], 1u)] = i;
}`;

// The furthest ones: a squashed ball with ribs and a stub of a stem.
function speck() {
  const g = new THREE.SphereGeometry(R * 1.1, 12, 6);
  const { position } = g.attributes;
  const color = [], skin = [];
  const skinColor = new THREE.Color('#f27a22'), stem = new THREE.Color('#5f7a35'), c = new THREE.Color();
  for (let i = 0; i < position.count; i++) {
    const rib = i % 13 % 2;
    const top = position.getY(i) > R;
    position.setXYZ(i, position.getX(i) * (rib ? 0.93 : 1), position.getY(i) * (top ? 0.9 : 0.72) + 0.24, position.getZ(i) * (rib ? 0.93 : 1));
    c.copy(top ? stem : skinColor).multiplyScalar(rib ? 0.8 : 1);
    color.push(c.r, c.g, c.b);
    skin.push(120, 40, 40);
  }
  g.computeVertexNormals();
  g.deleteAttribute('uv');
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3));
  g.setAttribute('skin', new THREE.BufferAttribute(Uint8Array.from(skin), 3, true));
  return g;
}

export class PumpkinCloud extends THREE.Group {
  #left = 0; // seconds not yet stepped through
  #planes = new THREE.Frustum();
  #view = new THREE.Matrix4();

  // `shapes` are the pumpkin's two finer models; `material` makes the material that seats each in its place.
  constructor(renderer, n, shapes, material, shadowOnly) {
    super();
    Object.assign(this, { renderer, n, device: renderer.backend.device });
    const lists = { p: 4, v: 4, q: 4, next: 4 };
    for (const id in lists) this[id] = new StorageBufferAttribute(n, 4);
    this.lists = new StorageBufferAttribute(new Uint32Array(n * 3), 1);
    this.size = uniform(1);
    const all = [...shapes, speck()];
    this.first = Uint32Array.from(all.flatMap((g) => [g.index.count, 0, 0, 0, 0]));
    this.draw = new IndirectStorageBufferAttribute(new Uint32Array(this.first), 5);
    const place = (index) => material({ at: storage(this.p, 'vec4', n).toReadOnly().element(index), turn: storage(this.q, 'vec4', n).toReadOnly().element(index), size: this.size });
    const list = storage(this.lists, 'uint', n * 3).toReadOnly();
    all.forEach((shape, k) => {
      const g = new THREE.BufferGeometry();
      g.setIndex(shape.index);
      for (const id of ['position', 'normal', 'color', 'skin']) g.setAttribute(id, shape.attributes[id]);
      g.setIndirect(this.draw, k * 20);
      const m = new THREE.Mesh(g, place(list.element(instanceIndex.add(k * n))));
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.add(m);
    });
    // All of them darken the ground, in sight or not.
    const cast = new THREE.Mesh(all[2].clone(), place(instanceIndex));
    cast.count = n;
    cast.frustumCulled = false;
    this.add(shadowOnly(cast));
    this.#prepare();
  }

  #prepare() {
    const { device, n, renderer: { backend } } = this;
    const buffer = (attribute) => { if (!backend.get(attribute).buffer) { if (attribute === this.draw) backend.createIndirectStorageAttribute(attribute); else backend.createStorageAttribute(attribute); } return backend.get(attribute).buffer; };
    const make = (size, usage) => device.createBuffer({ size, usage });
    this.now = new Float32Array((3 + 6 + THINGS) * 4);
    const cells = SIDE * SIDE * UP;
    this.buffers = { now: make(this.now.byteLength, GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST), count: make(cells * 4, GPUBufferUsage.STORAGE), inside: make(cells * FULL * 4, GPUBufferUsage.STORAGE) };
    for (const id of ['p', 'v', 'q', 'next', 'lists', 'draw']) this.buffers[id] = buffer(this[id]);
    const module = device.createShaderModule({ code: shader(n) });
    const names = ['now', 'p', 'v', 'q', 'next', 'count', 'inside', 'lists', 'draw'];
    // Two sets, as a stage may only have eight lists at a time.
    const kit = (jobs, uses) => {
      const layout = device.createBindGroupLayout({ entries: uses.map((id) => ({ binding: names.indexOf(id), visibility: GPUShaderStage.COMPUTE, buffer: { type: id === 'now' ? 'uniform' : 'storage' } })) });
      const pipelines = device.createPipelineLayout({ bindGroupLayouts: [layout] });
      return { group: device.createBindGroup({ layout, entries: uses.map((id) => ({ binding: names.indexOf(id), resource: { buffer: this.buffers[id] } })) }), pipes: jobs.map(([entryPoint, many]) => [device.createComputePipeline({ layout: pipelines, compute: { module, entryPoint } }), Math.ceil(many / 64)]) };
    };
    this.move = kit([['empty', cells], ['sort', n], ['bump', n], ['take', n]], ['now', 'p', 'v', 'q', 'next', 'count', 'inside']);
    this.choose = kit([['pick', n]], ['now', 'p', 'lists', 'draw']);
  }

  // High above a spot, spread out so that they come down one after the other.
  start(x, y, z, height, wide = 23) {
    const { n } = this;
    const p = new Float32Array(n * 4), v = new Float32Array(n * 4), q = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const px = x + (Math.random() * 2 - 1) * wide, pz = z + (Math.random() * 2 - 1) * wide, turn = Math.random() * Math.PI;
      p.set([px, height(px, pz) + 10 + Math.random() * n * 0.011, pz, 0.8 + Math.random() * 0.3], i * 4);
      v.set([Math.random() - 0.5, -9, Math.random() - 0.5, 0], i * 4);
      q.set([Math.sin(turn) * 0.3, Math.sin(turn) * 0.9, 0, Math.cos(turn)], i * 4);
    }
    const { queue } = this.device;
    queue.writeBuffer(this.buffers.p, 0, p);
    queue.writeBuffer(this.buffers.v, 0, v);
    queue.writeBuffer(this.buffers.q, 0, q);
    this.now.set([x, y - 3, z], 0);
  }

  // Once it is out of the scene.
  dispose() {
    for (const buffer of Object.values(this.buffers)) buffer.destroy();
    for (const { material } of this.children) material.dispose(); // the shapes are shared with the crops
  }

  // `things` are { x, z, r } that stand in the way, nearest first.
  update(dt, you, camera, things) {
    const { now, device, buffers } = this;
    const near = things.slice(0, THINGS);
    now[3] = near.length;
    now.set([you.x, you.y, you.z, 0.55], 4);
    now.set(camera.matrixWorld.elements.slice(12, 15), 8);
    camera.updateMatrixWorld();
    this.#planes.setFromProjectionMatrix(this.#view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    this.#planes.planes.forEach(({ normal, constant }, k) => now.set([normal.x, normal.y, normal.z, constant], 12 + k * 4));
    near.forEach(({ x, z, r, top }, k) => now.set([x, z, r, top], 36 + k * 4));
    this.#left = Math.min(this.#left + dt, STEP * 9); // a slow computer sees them fall slowly
    const steps = Math.floor(this.#left / STEP);
    this.#left -= steps * STEP;
    device.queue.writeBuffer(buffers.now, 0, now);
    device.queue.writeBuffer(buffers.draw, 0, this.first);
    const encoder = device.createCommandEncoder();
    const pass = encoder.beginComputePass();
    const run = ({ group, pipes }) => { pass.setBindGroup(0, group); for (const [pipe, many] of pipes) { pass.setPipeline(pipe); pass.dispatchWorkgroups(many); } };
    for (let k = 0; k < steps; k++) run(this.move);
    run(this.choose);
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
}
