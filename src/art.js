// Reads the models made in Blender for A Million Trees.
import * as THREE from 'three';
import left from './art/left.bin?url';
import right from './art/right.bin?url';

const SCALE = 1.3 / 32767; // as written by the script

async function bytes(url) {
  // The one-file build carries its files as data addresses, which some hosts will not fetch.
  if (url.startsWith('data:')) return Uint8Array.from(atob(url.slice(url.indexOf(',') + 1)), (c) => c.charCodeAt(0)).buffer;
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`Could not load ${url}`);
  return answer.arrayBuffer();
}

async function read(url) {
  const data = await bytes(url);
  const [count, corners] = new Uint32Array(data, 0, 2);
  let at = 8;
  const packed = new Int16Array(data, at, count * 3);
  at += count * 6;
  const index = new Uint16Array(data, at, corners);
  at += corners * 2;
  const normal = new Int8Array(data, at, count * 3);
  at += count * 3;
  const srgb = new Uint8Array(data, at, count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setIndex(new THREE.BufferAttribute(index, 1));
  geometry.setAttribute('position', new THREE.BufferAttribute(Float32Array.from(packed, (v) => v * SCALE), 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3, true));
  geometry.setAttribute('color', new THREE.BufferAttribute(Float32Array.from(srgb, (v) => (v / 255) ** 2.2), 3));
  return geometry;
}

const names = Object.entries({ left, right });
export const art = Object.fromEntries(await Promise.all(names.map(async ([name, url]) => [name, await read(url)])));
