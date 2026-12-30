import * as THREE from 'three';
import { restore } from './squeeze.js';

const files = import.meta.glob(['./art/*.bin', '!./art/fleet-*.bin'], { query: '?url', import: 'default', eager: true });
const machines = import.meta.glob('./art/fleet-*.bin', { query: '?url', import: 'default', eager: true });
const HANDS = 1.3;

async function bytes(url) {
  if (url.startsWith('data:')) {
    const data = Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0));
    if (!data[2]) return data.buffer;
    const opened = await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    return restore(new Uint8Array(opened)).buffer;
  }
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`Could not load ${url}`);
  return answer.arrayBuffer();
}

async function read(url, plain, beast) {
  const data = await bytes(url);
  const [count, corners] = new Uint32Array(data, 0, 2);
  let at = plain ? 8 : 12;
  const scale = (plain ? HANDS : new Float32Array(data, 8, 1)[0]) / 32767;
  const packed = new Int16Array(data, at, count * 3);
  at += count * 6;
  const index = new Uint16Array(data, at, corners);
  at += corners * 2;
  const normal = new Int8Array(data, at, count * 3);
  at += count * 3;
  const srgb = new Uint8Array(data, at, count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(packed, (v) => v * scale), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(srgb, (v) => (v / 255) ** 2.2), 3));
  if (!plain) geometry.setAttribute('skin', new THREE.BufferAttribute(new Uint8Array(data, at + count * 3, count * 3), 3, true));
  if (beast) {
    at += count * 6;
    const next = (Kind, each, whole) => { const part = new THREE.BufferAttribute(new Kind(data.slice(at, at + count * each)), each, whole); at += count * each; return part; };
    geometry.setAttribute('fur', next(Uint8Array, 1, true));
    geometry.setAttribute('comb', next(Int8Array, 3, true));
    geometry.setAttribute('skinIndex', next(Uint8Array, 4, false));
    geometry.setAttribute('skinWeight', next(Uint8Array, 4, true));
    geometry.userData = JSON.parse(new TextDecoder().decode(new Uint8Array(data, at)));
  }
  return geometry;
}

const unpack = async (some) => Object.fromEntries(await Promise.all(Object.entries(some).map(async ([path, url]) => {
  const name = path.match(/([^/]+)\.bin$/)[1];
  return [name, await read(url, name === 'left' || name === 'right', name.startsWith('beast-'))];
})));

export const art = await unpack(files);

let fetched = null;
export const fetchMachines = () => (fetched ??= unpack(machines).then((more) => Object.assign(art, more), (error) => { fetched = null; throw error; }));
