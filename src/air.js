// The air round the storybook: a sky behind the table, beams of light, mist, fireflies, petals and dust.
// Each scene has a mood of its own, and one melts into the next as the page turns.
import * as THREE from 'three';
import { glow } from './tree.js';
import { gpu } from './gpu.js';

const { PI, sin, cos, min, max, abs } = Math;
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

// Sky: high and low. Then how much there is of each thing, from 0 to 1.
const MOODS = {
  gold: { high: '#1d0d22', low: '#7d4326', stars: 0.25, beam: 0.55, light: '#ffc869', mist: 0, flies: 0, petals: 0, wind: 0, birds: 1 },
  bloom: { high: '#2c1636', low: '#955445', stars: 0.2, beam: 0.85, light: '#ffd9a0', mist: 0, flies: 0, petals: 1, wind: 0, birds: 0 },
  dry: { high: '#190c0d', low: '#5a3320', stars: 0, beam: 0.2, light: '#e08a4a', mist: 0, flies: 0, petals: 0, wind: 1, birds: 0 },
  porch: { high: '#060920', low: '#2a3a72', stars: 1, beam: 0.42, light: '#a9c4ff', mist: 0.8, flies: 1, petals: 0, wind: 0, birds: 0 },
  gifts: { high: '#0b0b26', low: '#3b2a63', stars: 0.9, beam: 0.3, light: '#b9b4ff', mist: 1, flies: 0.55, petals: 0, wind: 0, birds: 0 },
  turn: { high: '#2b2350', low: '#d08a58', stars: 0.35, beam: 0.8, light: '#ffd694', mist: 0.45, flies: 0.5, petals: 0, wind: 0, birds: 1 },
  taken: { high: '#090306', low: '#3a1210', stars: 0, beam: 0, light: '#ff5a3a', mist: 0.35, flies: 0, petals: 0, wind: 0.35, birds: 0 },
};
const AMOUNTS = ['stars', 'beam', 'mist', 'flies', 'petals', 'wind', 'birds'];

function sky() {
  const uniforms = { high: { value: new THREE.Color(MOODS.gold.high) }, low: { value: new THREE.Color(MOODS.gold.low) }, stars: { value: 0 }, time: { value: 0 } };
  const material = gpu?.nightMaterial(uniforms) ?? new THREE.ShaderMaterial({
    uniforms, depthWrite: false, fog: false, toneMapped: true,
    vertexShader: 'varying vec2 at; void main() { at = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec2 at;
      uniform vec3 high, low;
      uniform float stars, time;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float cloud(vec2 p) { return noise(p) * 0.5 + noise(p * 2.1) * 0.28 + noise(p * 4.3) * 0.15 + noise(p * 9.0) * 0.07; }
      // One star in some of the cells, never cut off at an edge.
      float field(vec2 p, float share) {
        vec2 i = floor(p), f = fract(p);
        float one = hash(i);
        if (one > share) return 0.0;
        vec2 c = 0.25 + 0.5 * vec2(hash(i + 3.1), hash(i + 7.7));
        float d = length(f - c), size = 0.05 + 0.07 * hash(i + 1.9);
        float blink = 0.65 + 0.35 * sin(time * (0.8 + 2.4 * hash(i + 5.0)) + one * 90.0);
        return (smoothstep(size, 0.0, d) + 0.22 * smoothstep(size * 3.5, 0.0, d)) * blink;
      }
      void main() {
        vec2 p = (at - vec2(0.5, 0.0)) * vec2(2.6, 1.0);
        vec3 color = mix(low, high, smoothstep(0.11, 0.30, at.y + 0.05 * (cloud(p * 3.0 + time * 0.01) - 0.5)));
        // The Milky Way leans across it.
        float across = p.y - 0.235 - p.x * 0.10;
        float band = exp(-across * across * 420.0);
        float milk = band * (0.25 + 0.95 * cloud(p * 5.0 + 4.0));
        color += stars * milk * mix(vec3(0.16, 0.17, 0.38), vec3(0.42, 0.26, 0.42), cloud(p * 3.0 + 9.0)) * 0.75;
        float lights = field(p * 26.0, 0.30) + 0.75 * field(p * 47.0 + 11.0, 0.24 + 0.35 * band) + 0.5 * field(p * 80.0 + 5.0, 0.16 + 0.45 * band);
        color += stars * smoothstep(0.02, 0.22, at.y) * lights * mix(vec3(1.0, 0.90, 0.74), vec3(0.72, 0.84, 1.0), noise(p * 17.0));
        gl_FragColor = vec4(color, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(120, 46), material);
  plane.position.set(0, 14, -40);
  plane.renderOrder = -10;
  return plane;
}

// A shaft of light, soft at every edge.
function shaft(wide, long) {
  const uniforms = { color: { value: new THREE.Color('#ffffff') }, much: { value: 0 }, time: { value: 0 }, seed: { value: wide * 7 } };
  const material = gpu?.beamMaterial(uniforms) ?? new THREE.ShaderMaterial({
    uniforms,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec2 at; void main() { at = uv; vec3 p = position; p.x *= mix(1.7, 0.55, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }',
    fragmentShader: `varying vec2 at; uniform vec3 color; uniform float much, time, seed;
      void main() {
        float side = smoothstep(0.0, 0.5, at.x) * smoothstep(1.0, 0.5, at.x);
        float ray = 0.62 + 0.38 * sin(at.x * 21.0 + seed + sin(time * 0.23 + seed) * 2.0) * sin(at.x * 9.0 - time * 0.17);
        gl_FragColor = vec4(color * much * side * ray * smoothstep(0.0, 0.35, at.y) * smoothstep(1.0, 0.55, at.y) * 0.30, 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.PlaneGeometry(wide, long), material);
}

function many(geometry, material, count) {
  const mesh = new THREE.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  return mesh;
}

export class Air extends THREE.Group {
  now = Object.fromEntries(AMOUNTS.map((k) => [k, 0]));
  #dummy = new THREE.Object3D();

  constructor() {
    super();
    this.sky = sky();
    this.shafts = [[4.6, 17, -5.6, -0.42], [3.2, 16, -2.4, -0.38], [5.4, 18, 1.4, -0.34]].map(([wide, long, x, lean]) => { const m = shaft(wide, long); m.position.set(x, 6.4, -2.6 - wide * 0.2); m.rotation.z = lean; return m; });
    this.mists = Array.from({ length: 12 }, (_, i) => { const g = glow(5.2 + (i % 4) * 1.3, '#8fa6e6', 0.1); g.scale.y *= 0.24; g.userData = { x: -9 + i * 1.6, z: -4.6 + (i * 5 % 9) * 0.95, high: 0.9 + (i % 3) * 0.28 }; return g; });
    this.flies = Array.from({ length: 26 }, (_, i) => { const g = glow(0.42, i % 4 ? '#dfff7a' : '#ffe07a', 1); g.userData = { a: i * 2.4, r: 1.6 + (i * 29 % 50) / 10, y: 1.1 + (i * 17 % 30) / 11 }; return g; });
    this.streak = glow(1, '#ffffff', 0);
    const petal = new THREE.CircleGeometry(0.11, 10).scale(0.62, 1, 1);
    this.petals = many(petal, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, fog: false }), 54);
    for (let i = 0; i < 54; i++) this.petals.setColorAt(i, new THREE.Color(['#ffc4d4', '#fff0e0', '#ffd98a'][i % 3]));
    this.grit = many(new THREE.PlaneGeometry(0.34, 0.022), new THREE.MeshBasicMaterial({ color: '#f0bd84', transparent: true, opacity: 0.5, side: THREE.DoubleSide, fog: false, depthWrite: false }), 90);
    // A few birds, a long way off.
    const wing = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.07, 0, 0, -0.07, 0.42, 0.10, -0.05], 3));
    this.birds = Array.from({ length: 7 }, (_, i) => { const g = new THREE.Group(); const ink = new THREE.MeshBasicMaterial({ color: '#3a1822', side: THREE.DoubleSide, fog: false, transparent: true }); const l = new THREE.Mesh(wing, ink), r = new THREE.Mesh(wing, ink); r.scale.x = -1; g.add(l, r); g.userData = { l, r, ink, i }; return g; });
    this.add(this.sky, ...this.shafts, ...this.mists, ...this.flies, this.streak, this.petals, this.grit, ...this.birds);
  }

  reset() { this.fresh = true; }

  update(time, dt, name, here) {
    const mood = MOODS[name] ?? MOODS.gold;
    const k = this.fresh ? 1 : min(1, dt * 1.5);
    this.fresh = false;
    const { now } = this;
    for (const id of AMOUNTS) now[id] += (mood[id] - now[id]) * k;
    const { uniforms } = this.sky.material;
    uniforms.high.value.lerp(new THREE.Color(mood.high), k);
    uniforms.low.value.lerp(new THREE.Color(mood.low), k);
    uniforms.stars.value = now.stars;
    uniforms.time.value = time;
    for (const { material: { uniforms: u } } of this.shafts) { u.color.value.lerp(new THREE.Color(mood.light), k); u.much.value = now.beam; u.time.value = time; }
    for (const g of this.mists) {
      const { x, z, high } = g.userData;
      g.position.set(((x + 10 + time * 0.16) % 20) - 10, high + 0.1 * sin(time * 0.4 + x), z);
      g.material.opacity = 0.17 * now.mist * smooth(10, 6.5, abs(g.position.x));
      g.visible = now.mist > 0.01;
    }
    this.flies.forEach((g, i) => {
      const { a, r, y } = g.userData;
      const t = time * 0.16 + a;
      g.visible = i / 26 < now.flies;
      g.position.set(cos(t + sin(t * 1.7)) * r * 1.15, y + 0.45 * sin(time * 0.6 + a * 3), sin(t * 1.3) * r * 0.42 - 0.2);
      // On for a moment, then dark, each in its own time.
      g.material.opacity = smooth(0.1, 0.85, sin(time * 1.1 + a * 5));
    });
    // Every eight seconds or so a star falls.
    const run = (time % 8.5) / 0.9;
    this.streak.visible = now.stars > 0.6 && run < 1;
    if (this.streak.visible) {
      const way = Math.floor(time / 8.5) % 2 ? 1 : -1;
      this.streak.position.set(way * (9 - run * 9), 13.2 - run * 2.6, -20);
      this.streak.scale.set(3.4 * sin(run * PI) + 0.1, 0.16, 1);
      this.streak.material.rotation = way * 0.28;
      this.streak.material.opacity = sin(run * PI);
    }
    const d = this.#dummy;
    for (let i = 0; i < 54; i++) {
      const u = (time * 0.075 + i * 0.6180339) % 1;
      d.position.set(-8 + (i * 37 % 54) / 54 * 15 + u * 2.6 + 0.5 * sin(time * 0.9 + i), 7.4 - u * 7.0, -3.4 + (i * 23 % 54) / 54 * 6);
      d.rotation.set(time * 1.3 + i, i * 2 + time * 0.7, sin(time + i));
      d.scale.setScalar(i / 54 < now.petals && u < 0.98 ? 1 : 0);
      d.updateMatrix();
      this.petals.setMatrixAt(i, d.matrix);
    }
    this.petals.instanceMatrix.needsUpdate = true;
    this.petals.visible = now.petals > 0.02;
    for (let i = 0; i < 90; i++) {
      const u = (time * (0.22 + (i % 5) * 0.05) + i * 0.6180339) % 1;
      d.position.set(-11 + u * 22, 0.9 + (i * 31 % 90) / 90 * 3.6 + 0.2 * sin(u * 14 + i), -4 + (i * 53 % 90) / 90 * 7);
      d.rotation.set(0, 0, 0.16 * cos(u * 14 + i));
      d.scale.setScalar(i / 90 < now.wind ? 0.6 + (i % 4) * 0.3 : 0);
      d.updateMatrix();
      this.grit.setMatrixAt(i, d.matrix);
    }
    this.grit.instanceMatrix.needsUpdate = true;
    this.grit.visible = now.wind > 0.02;
    for (const { position, userData: { l, r, ink, i }, scale } of this.birds) {
      const u = (time * 0.028 + 0.18) % 1;
      position.set(-15 + u * 30 - (i + 1 >> 1) * 0.9, 9.6 + sin(u * 5) * 0.8 - (i + 1 >> 1) * 0.28 * (i % 2 ? 1 : -0.6), -16);
      scale.setScalar(1.3);
      l.rotation.z = 0.45 * sin(time * 6 + i); r.rotation.z = -l.rotation.z;
      ink.opacity = now.birds;
    }
    for (const g of this.birds) g.visible = now.birds > 0.02;
  }
}
