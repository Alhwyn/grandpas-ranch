import * as THREE from 'three';
import { LOOK, glsl, noiseGLSL } from './look.js';
import { part, join, box, cylinder, mesh, sculpture, trees, leafMaterial, skinMaterial, solid, wind } from './models.js';
import { skyShader } from './sky.js';
import { art } from './art.js';
import { Person, cottage } from './ranch.js';
import { cropMaterial } from './produce.js';
import { crops, ear as sheaf } from './rows.js';
import { ACRES, DRIVE, FLOW, GROW, LONG, SIDE, VINES, WIDE, growsOf } from './acres.js';
import { CELL, COLUMNS, LINES, blade, goldsOf, toolOf } from './rules/acres.js';
import { Outfit } from './fleet.js';
import { Ear } from './ear.js';

const { sin, cos, abs, min, max, PI, hypot, atan2, floor } = Math;
const clamp = (v, a, b) => min(b, max(a, v));
const rand = (n, s = 0) => { const v = sin(n * 127.1 + s * 311.7) * 43758.5453; return v - floor(v); };
const bend = (a) => atan2(sin(a), cos(a));

const FURROWS = 24;
const TURN = 1.75;
const FULL = [12, 30, 46, 74, 150, Infinity];
const LIGHT = [0, 11, 21, 38, 64, Infinity];
const BARE = [0, 0, 12, 22, 34, Infinity];
const CHEER = 1.8;
const VIEWS = ['high', 'behind', 'front'];
const KERNELS = { carrot: ['#b98f55', '#8d6a3a'], strawberry: ['#e2b04a', '#c9762f'], corn: ['#f6c22e', '#ffe08a'], tomato: ['#ecd9a4', '#d2b36c'], pumpkin: ['#f8ecc8', '#e2cf98'], wheat: ['#e9bd62', '#b98236'], sunflower: ['#2c2a30', '#efe9dc'], watermelon: ['#3a2119', '#6b3f28'], greengrapes: ['#b9dc4c', '#e4f79a'] };

export async function openLongField({ canvas, sound, small, tag, cheered = () => {}, revived = () => {} }) {
  const land = { meadowA: { value: new THREE.Color('#4f9130') }, meadowB: { value: new THREE.Color('#94bf4a') }, fieldA: { value: new THREE.Color('#dba62c') }, fieldB: { value: new THREE.Color('#f6d55c') }, straw: { value: 0 }, press: { value: 1 }, water: { value: 0 }, gather: { value: 0 }, quick: { value: 1 }, big: { value: 0 }, vines: { value: 0 }, grain: { value: 0 }, maize: { value: 0 }, shake: { value: 0 }, golds: { value: Array.from({ length: 4 }, () => new THREE.Vector2(0, 999)) } };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 0.3, 2200);
  const air = { ...Object.fromEntries(Object.entries(skyShader.uniforms).map(([name, { value }]) => [name, { value: value?.isColor || value?.isVector3 ? value.clone() : 0 }])), uTime: wind };
  const plain = solid.clone();
  const smooth = skinMaterial({ apart: true });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), new THREE.ShaderMaterial({ ...skyShader, uniforms: air }));
  sky.frustumCulled = false;
  sky.renderOrder = 5;
  const sunward = air.uSun.value.set(-0.62, 0.72, 0.36).normalize();
  air.uHaze.value.set('#d3e6ef');
  function reflect() {
    const around = new THREE.Scene();
    around.add(sky);
    const maker = new THREE.PMREMGenerator(renderer);
    plain.envMap = smooth.envMap = maker.fromScene(around, 0.02, 1, 2000).texture;
    maker.dispose();
    scene.add(sky);
  }
  reflect();
  scene.fog = new THREE.Fog('#d3e6ef', 240, 1100);
  scene.add(new THREE.HemisphereLight(LOOK.fillSky, LOOK.fillGround, 1.75));
  const sunColor = '#fff0d2';
  const sun = new THREE.DirectionalLight('#fff0d2', 4.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(small ? 2048 : 4096, small ? 2048 : 4096);
  Object.assign(sun.shadow.camera, { left: -95, right: 95, top: 95, bottom: -95, near: 1, far: 420 });
  sun.shadow.normalBias = 0.08;
  sun.shadow.bias = -0.0012;
  scene.add(sun, sun.target);
  const FINE = small ? 5 : 10;
  const sheet = new THREE.WebGLRenderTarget(WIDE * FINE, LONG * FINE, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const mask = { value: sheet.texture };
  const clock = { value: 0 };
  const maskGLSL = `
  uniform sampler2D uMask;
  uniform float uClock;
  uniform float uQuick;
  vec2 maskUv(vec2 p) { return vec2(p.x / ${WIDE.toFixed(1)} + 0.5, -p.y / ${LONG.toFixed(1)}); }
  vec4 turned(vec2 p) { vec4 m = texture2D(uMask, maskUv(p)); return vec4(m.r, m.g, m.b > 0.5 ? clamp((uClock - 900.0 + m.b) * uQuick / ${GROW.toFixed(1)}, 0.0, 1.0) : 0.0, step(0.5, m.b)); }`;

  const brush = (() => {
    const stage = new THREE.Scene();
    const eye = new THREE.OrthographicCamera(-WIDE / 2, WIDE / 2, LONG, 0, -1, 1);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3));
    g.setAttribute('across', new THREE.BufferAttribute(new Float32Array([0, 1, 0, 1]), 1));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    const quad = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: 'attribute float across; varying float vAcross; void main() { vAcross = across; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vAcross; void main() { gl_FragColor = vec4(1.0, vAcross, 0.0, 1.0); }',
    }));
    const digs = quad.material;
    const when = { value: 0 };
    const sows = new THREE.ShaderMaterial({
      side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, uniforms: { uWhen: when },
      blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
      vertexShader: 'void main() { gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uWhen; void main() { gl_FragColor = vec4(0.0, 0.0, 900.0 - uWhen, 0.0); }',
    });
    quad.frustumCulled = false;
    stage.add(quad);
    return {
      clear() { renderer.setRenderTarget(sheet); renderer.setClearColor(0, 0); renderer.clear(); renderer.setRenderTarget(null); },
      paint(a, b, seed = false, from = 0, to = 1) {
        quad.material = seed ? sows : digs;
        when.value = min(clock.value, 850);
        const { position, across } = g.attributes;
        [a.l, a.r, b.l, b.r].forEach(([x, z], i) => position.setXYZ(i, x, -z, 0));
        position.needsUpdate = true;
        [from, to, from, to].forEach((v, i) => across.setX(i, v));
        across.needsUpdate = true;
        const was = renderer.autoClear;
        renderer.autoClear = false;
        renderer.setRenderTarget(sheet);
        renderer.render(stage, eye);
        renderer.setRenderTarget(null);
        renderer.autoClear = was;
      },
    };
  })();
  brush.clear();

  const groundMaterial = new THREE.MeshLambertMaterial();
  groundMaterial.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uMask: mask, uClock: clock, uMeadowA: land.meadowA, uMeadowB: land.meadowB, uFieldA: land.fieldA, uFieldB: land.fieldB, uStraw: land.straw, uWater: land.water, uTime: wind, uQuick: land.quick, uVines: land.vines, uGrain: land.grain, uMaize: land.maize, uSkyTint: air.uHaze });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vLand;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLand = position.xz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vLand;
        uniform vec3 uMeadowA, uMeadowB, uFieldA, uFieldB;
        uniform float uStraw, uWater, uTime, uVines, uGrain, uMaize;
        uniform vec3 uSkyTint;
        ${noiseGLSL}
        ${maskGLSL}
        float line(float v, float w) { float f = fwidth(v); return mix(smoothstep(-w, w, sin(v * 6.28318)), 0.5, smoothstep(0.25, 0.7, f)); }
        vec3 country(vec2 p) {
          float n = noise2(p * 0.05) * 0.6 + noise2(p * 0.3) * 0.25 + noise2(p * 1.7) * 0.15;
          vec3 meadow = mix(uMeadowA, uMeadowB, n);
          vec3 c = meadow;
          if (p.x > 85.0 && p.x < 260.0 && p.y > -520.0) {
            vec3 wheat = mix(uFieldA, uFieldB, noise2(p * 0.12) * 0.6 + line(p.x * 0.55, 0.9) * 0.4);
            c = mix(c, wheat, smoothstep(85.0, 85.6, p.x + noise2(p * 0.8) * 0.8));
          } else if (p.y < -346.0 && p.x > -75.0 && p.x < 85.0 && p.y > -520.0) {
            vec3 young = mix(${glsl('#6fae35')}, ${glsl('#aedb58')}, line(p.x * 0.45, 0.8) * 0.5 + line(p.y * 0.45, 0.8) * 0.5);
            c = mix(c, young, step(p.y, -346.0));
          } else if (p.x > 260.0 || p.y < -520.0 || p.y > 110.0 || p.x < -155.0) {
            vec2 cell = floor(p / vec2(118.0, 92.0) + vec2(0.3, 0.1));
            vec2 in1 = fract(p / vec2(118.0, 92.0) + vec2(0.3, 0.1));
            float own = hash21(cell);
            float rows = own > 0.5 ? line(p.x * 0.35, 0.9) : line(p.y * 0.35, 0.9);
            vec3 crop = own < 0.25 ? ${glsl('#e2b53c')} : own < 0.5 ? ${glsl('#7db53e')} : own < 0.68 ? ${glsl('#8a5f3e')} : own < 0.85 ? ${glsl('#a5cf55')} : ${glsl('#5f9a38')};
            float edge = min(min(in1.x, 1.0 - in1.x) * 118.0, min(in1.y, 1.0 - in1.y) * 92.0);
            c = mix(c, crop * (0.86 + rows * 0.24), smoothstep(1.5, 3.0, edge));
          }
          float road = abs(p.x + 134.0 + sin(p.y * 0.018) * 7.0);
          c = mix(c, mix(${glsl('#b48a5c')}, ${glsl('#dcb884')}, noise2(p * 1.1)), smoothstep(3.0, 2.2, road + noise2(p) * 0.5));
          c = mix(c, meadow, smoothstep(0.5, 0.2, road) * 0.7);
          return c;
        }`)
      .replace('#include <color_fragment>', `
        vec2 inside = vec2(${(WIDE / 2).toFixed(1)} - abs(vLand.x), min(-vLand.y, vLand.y + ${LONG.toFixed(1)}));
        float off = length(vViewPosition);
        float dug = 0.0;
        vec3 bump = vec3(0.0);
        if (inside.x > 0.0 && inside.y > 0.0) {
          vec4 m = turned(vLand);
          float gone = 1.0 - smoothstep(0.12, 0.7, m.b);
          dug = smoothstep(0.5 - 0.12, 0.5 + 0.12, m.r + (noise2(vLand * 6.0) - 0.5) * 0.35) * gone;
          float row = line(vLand.x / (25.0 / 21.0) + 0.25, 0.8);
          vec3 under = mix(${glsl('#3f7a24')}, ${glsl('#6fae35')}, row * 0.7 + noise2(vLand * 0.4) * 0.3);
          under = mix(under, mix(${glsl('#9a7426')}, ${glsl('#d9ab45')}, noise2(vLand * 3.0) * 0.6 + row * 0.4), uGrain * (1.0 - step(0.001, m.b) * (1.0 - smoothstep(0.45, 0.95, m.b))));
          if (uMaize > 0.5) {
            float lane = abs(fract((vLand.x + ${SIDE.toFixed(1)}) * ${(9 / 15).toFixed(4)}) - 0.5);
            under = mix(${glsl('#2f5a1e')}, mix(${glsl('#5a3823')}, ${glsl('#8a5c3b')}, noise2(vLand * 4.0)), smoothstep(0.14, 0.3, lane + (noise2(vLand * 2.4) - 0.5) * 0.12));
          }
          if (uVines > 0.5) {
            float lane = abs(fract(vLand.x / ${VINES.toFixed(2)}) - 0.5) * ${VINES.toFixed(2)};
            float bare = 1.0 - smoothstep(0.55, 0.8, lane + (noise2(vLand * 2.4) - 0.5) * 0.4);
            vec3 lawn = mix(${glsl('#5f9f35')}, ${glsl('#a3d257')}, noise2(vLand * 0.5) * 0.5 + noise2(vLand * 5.0) * 0.5);
            lawn = mix(lawn, mix(${glsl('#b99a52')}, ${glsl('#dcc27a')}, noise2(vLand * 3.0)), step(0.5, texture2D(uMask, maskUv(vLand)).b) * (1.0 - smoothstep(0.15, 0.9, m.b)) * 0.75);
            under = mix(lawn, mix(${glsl('#5d3b25')}, ${glsl('#8e6140')}, noise2(vLand * 4.0)), bare);
          }
          float v = m.g * ${FURROWS.toFixed(1)};
          float f = fwidth(v);
          float show = 1.0 - smoothstep(0.35, 0.9, f);
          float wobble = (noise2(vLand * 1.6) - 0.5) * 0.25;
          float ridge = 0.5 + 0.5 * sin((v + wobble) * 6.28318);
          float clods = noise2(vLand * 4.2) * 0.5 + noise2(vLand * 11.0) * 0.3 + noise2(vLand * 27.0) * 0.2;
          vec3 soil = mix(${glsl('#2f1c12')}, ${glsl('#7a4f33')}, mix(0.42, ridge, show * 0.85) * 0.75 + (clods - 0.5) * 0.55 + 0.06);
          float stalk = line(vLand.x / (25.0 / 21.0) + 0.25, 0.35);
          float bits = noise2(vLand * vec2(9.0, 2.2)) * 0.6 + noise2(vLand * 17.0) * 0.4;
          vec3 straw = mix(${glsl('#a8742c')}, ${glsl('#ffe08a')}, stalk * 0.5 + bits * 0.55);
          soil = mix(soil, straw, uStraw);
          soil *= 0.93 + 0.14 * step(0.5, fract(m.g * 2.0)) ;
          float lee = turned(vLand + vec2(-0.55, 0.32)).r;
          soil *= mix(0.55, 1.0, lee);
          soil *= mix(1.0, 0.66 - uStraw * 0.1, m.a);
          diffuseColor.rgb = mix(under, soil, dug);
          float slope = cos((v + wobble) * 6.28318) * show * dug;
          if (uWater > 0.001) {
            vec2 drift = vec2(uTime * 0.35, uTime * -0.22);
            float swell = noise2(vLand * 0.55 + drift) * 0.55 + noise2(vLand * 1.9 - drift * 1.7) * 0.3 + noise2(vLand * 6.0 + drift * 2.0) * 0.15;
            float deep = noise2(vLand * 0.06 + 3.0);
            vec3 below = mix(mix(${glsl('#1d6f78')}, ${glsl('#3fa7a4')}, deep), diffuseColor.rgb, 0.12);
            float flatness = 1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0);
            vec3 lake = mix(below, uSkyTint, 0.12 + 0.6 * pow(flatness, 2.0));
            lake += (swell - 0.5) * 0.22;
            lake = mix(lake, mix(below, uSkyTint, 0.3), smoothstep(90.0, 260.0, off) * 0.8);
            lake = mix(lake, vec3(1.0), smoothstep(0.7, 0.8, swell) * 0.35 * (1.0 - smoothstep(60.0, 170.0, off)));
            diffuseColor.rgb = mix(diffuseColor.rgb, lake, uWater);
          }
          bump = vec3(slope * 0.5 * (1.0 - uWater), 0.0, (noise2(vLand * 5.0 + 9.0) - 0.5) * 0.7 * dug * (1.0 - smoothstep(30.0, 90.0, off)));
        } else {
          diffuseColor.rgb = country(vLand);
          diffuseColor.rgb *= 1.0 + (noise2(vLand * 3.0) * 0.6 + noise2(vLand * 9.0) * 0.4 - 0.5) * 0.4 * (1.0 - smoothstep(20.0, 90.0, off));
        }`)
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(normal + (viewMatrix * vec4(bump, 0.0)).xyz);');
  };
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400).rotateX(-PI / 2), groundMaterial);
  ground.receiveShadow = true;
  scene.add(ground);

  const rigAt = { value: new THREE.Vector3() };
  const crop = (() => {
    const material = cropMaterial(true, true);
    const inner = material.onBeforeCompile;
    material.onBeforeCompile = (shader, r) => {
      inner.call(material, shader, r);
      Object.assign(shader.uniforms, { uMask: mask, uClock: clock, uRig: rigAt, uPress: land.press, uWater: land.water, uGather: land.gather, uBig: land.big, uQuick: land.quick, uShake: land.shake, uGrain: land.grain, uVines: land.vines, uGolds: land.golds });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nuniform vec3 uRig;\nuniform float uPress;\nuniform float uWater;\nuniform float uGather;\nuniform float uBig;\nuniform float uShake;\nuniform float uGrain;\nuniform float uVines;\nuniform vec2 uGolds[4];\nattribute float borne;\n${maskGLSL}`)
        .replace('#include <project_vertex>', `
          vec2 spot = instanceMatrix[3].xz;
          float post = step(1.5, borne);
          float ripe = borne * (1.0 - post);
          vec4 bed = turned(spot);
          float stands = 1.0 - smoothstep(0.4, 0.6, bed.r);
          transformed = mix(transformed, vec3(0.0, 1.78, 0.04) + (transformed - vec3(0.0, 1.72, 0.04)) * 1.5, ripe * uBig);
          float held = max(stands, smoothstep(0.02, 0.06, bed.b) * mix(0.14, 1.0, smoothstep(0.04, 0.85, bed.b)));
          float loose = uWater * (1.0 - stands) * (1.0 - bed.a);
          transformed *= mix(mix(held, max(held, loose), ripe), 1.0, post);
          float again = stands * bed.a;
          transformed *= 1.0 - ripe * again * (1.0 - smoothstep(0.15, 0.9, bed.b));
          vLuck = -(1.0 - post) * (1.0 - max(stands * (1.0 - bed.a * ripe), max(smoothstep(0.72, 1.0, bed.b), step(0.01, loose) * ripe)));
          float rich = 0.0;
          for (int n = 0; n < 4; n++) rich = max(rich, step(distance(spot, uGolds[n]), 5.5));
          rich *= step(0.5, stands) * (1.0 - bed.a) * (1.0 - post);
          if (rich > 0.5) { vLuck = 1.0; vColor.rgb = vColor.rgb * 1.6 + 0.12; transformed *= 1.3; }
          vec2 off = spot - uRig.xy;
          vec2 ahead = vec2(-sin(uRig.z), -cos(uRig.z));
          float along = dot(off, ahead);
          float under = (1.0 - smoothstep(1.7, 2.5, abs(dot(off, vec2(-ahead.y, ahead.x))))) * smoothstep(-6.5, -5.0, along) * (1.0 - smoothstep(2.2, 3.6, along));
          transformed.y *= 1.0 - 0.93 * under * uPress * (1.0 - post);
          float across = dot(off, vec2(-ahead.y, ahead.x));
          float inside = (1.0 - smoothstep(14.8, 15.2, abs(across))) * (1.0 - smoothstep(1.6, 3.4, abs(along))) * uShake * (1.0 - post);
          transformed.z += sin(uTime * 34.0 + spot.x * 2.0 + position.x * 3.0) * 0.13 * inside * position.y;
          float young = (1.0 - stands) * (1.0 - smoothstep(0.45, 0.95, bed.b));
          vColor.rgb *= mix(vec3(1.0), vec3(0.5, 0.56, 0.62), uVines * stands * bed.a * (1.0 - smoothstep(0.15, 0.9, bed.b)) * (1.0 - post));
          float wave = sin(spot.x * 0.11 + spot.y * 0.05 + uTime * 1.5 + sin(spot.y * 0.045 + uTime * 0.4) * 1.6);
          vColor.rgb = mix(vColor.rgb, vColor.rgb * vec3(0.42, 0.95, 0.55), young * uGrain) * mix(vec3(1.0), vec3(1.26, 1.18, 0.98), uGrain) * (1.0 + 0.16 * wave * uGrain * smoothstep(0.3, 1.0, position.y));
          #include <project_vertex>
          float blow = uGrain * transformed.y * transformed.y * (0.10 + 0.13 * wave + 0.03 * sin(uTime * 4.0 + spot.x * 2.1 + spot.y * 1.3));
          mvPosition.xyz += (viewMatrix * vec4(-blow, -abs(blow) * 0.25, -blow * 0.35, 0.0)).xyz;
          vec2 sway = vec2(sin(uTime * 0.7 + spot.x * 0.9 + spot.y * 0.3), cos(uTime * 0.6 + spot.y * 0.8)) * 0.3;
          float bob = sin(uTime * 1.9 + spot.x * 1.3 + spot.y * 0.7) * 0.07;
          vec2 even = (spot - vec2(0.0, -160.0)) / vec2(75.0, 160.0);
          vec2 raft = (vec2(0.0, -160.0) + 62.0 * even * sqrt(1.0 - even.yx * even.yx * 0.5) - spot) * uGather;
          mvPosition.xyz += (viewMatrix * vec4(vec3((sway.x + raft.x) * loose, -(0.28 + ripe * (1.0 - loose) * 1.1) * uWater + (0.26 + bob) * loose, (sway.y + raft.y) * loose), 0.0)).xyz;
          gl_Position = projectionMatrix * mvPosition;`);
    };
    material.customProgramCacheKey = () => 'long-field-crop';
    const [PX, PZ] = [10, 20];
    const [w, l] = [WIDE / PX, LONG / PZ];
    const [cols, rows] = [9, 11];
    const many = cols * rows;
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const patches = [];
    for (let px = 0; px < PX; px++) for (let pz = 0; pz < PZ; pz++) {
      const one = new THREE.InstancedMesh(new THREE.BufferGeometry(), material, many);
      one.places = Array.from({ length: many }, (_, i) => i).sort((a, b) => rand(a, 5) - rand(b, 5)).map((k) => {
        const key = k + (px * PZ + pz) * many;
        return [-SIDE + px * w + (k % cols + 0.5) * w / cols + (rand(key, 1) - 0.5) * 0.2, -pz * l - (floor(k / cols) + 0.4 + rand(key, 2) * 0.2) * l / rows, rand(key, 3) * 6.28, 0.88 + rand(key, 4) * 0.28];
      });
      one.vines = Array.from({ length: 36 }, (_, i) => i).sort((a, b) => rand(a, 5) - rand(b, 5)).map((k) => {
        const key = k + (px * PZ + pz) * many;
        return [-SIDE + px * w + (k % 4 + 0.5) * VINES, -pz * l - (floor(k / 4) + 0.5) * l / 9, PI / 2 + (rand(key, 1) < 0.5 ? PI : 0), 0.97 + rand(key, 4) * 0.06];
      });
      one.sheaves = one.places.map(([x, z, turn, s]) => [x, z, floor(turn / 1.57) * PI / 2, s]);
      one.at = new THREE.Vector3(-SIDE + (px + 0.5) * w, 0, -(pz + 0.5) * l);
      one.receiveShadow = true;
      one.boundingSphere = new THREE.Sphere(one.at.clone().setY(1), 13);
      one.boundingBox = new THREE.Box3().setFromCenterAndSize(one.at, new THREE.Vector3(w, 6, l));
      scene.add(one);
      patches.push(one);
    }
    const made = {
      steps: small ? LIGHT : FULL, now: null, material,
      set(id) {
        if (this.now === id) return;
        this.now = id;
        const { size, near } = crops.find((one) => one.id === id);
        for (const old of this.levels ?? []) old.dispose();
        this.levels = near;
        const vines = id === 'greengrapes';
        for (const one of patches) {
          one.level = -1;
          one.count = vines ? 36 : many;
          const places = vines ? one.vines : id === 'wheat' ? one.sheaves : one.places;
          places.forEach(([x, z, turn, s], i) => one.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0, z), q.setFromAxisAngle(up, turn), new THREE.Vector3().setScalar(size * s))));
          one.instanceMatrix.needsUpdate = true;
        }
        this.look();
      },
      look() {
        for (const one of patches) {
          const d = camera.position.distanceTo(one.at);
          const level = this.steps.findIndex((far) => d < far);
          if (level !== one.level) { one.level = level; one.geometry = this.levels[level]; }
        }
      },
      thin() { const last = this.steps === BARE; this.steps = this.steps === FULL ? LIGHT : BARE; return !last; },
    };
    return made;
  })();

  {
    const tints = ['#8fce3f', '#6fb546', '#a9d64a', '#c2d94e'].map((c) => new THREE.Color(c));
    const list = [];
    const kinds = ['round', 'pine', 'birch', 'round'];
    const add = (x, z, i, big = 1) => list.push({ x, z, kind: kinds[floor(rand(i, 4) * 4)], turn: rand(i, 6) * 6, size: big * (0.85 + rand(i, 5) * 0.65), tint: tints[floor(rand(i, 7) * 4)], far: hypot(x, z + 160) > 300 });
    for (let i = 0; i < 150; i++) add(-SIDE - 18 - rand(i, 1) ** 1.4 * 32, 44 - i * 2.7, i, 1.35);
    for (let i = 0; i < 40; i++) add(-SIDE + i * 6 + rand(i, 8) * 3, 62 + rand(i, 9) * 14, i + 200, 1.3);
    for (let i = 0; i < 640; i++) {
      const a = rand(i, 11) * PI * 2;
      const r = 330 + rand(i, 12) * 420;
      const [x, z] = [cos(a) * r, -160 + sin(a) * r];
      if (sin(x * 0.021 + 1.3) * sin(z * 0.024) + rand(i, 13) * 0.5 > 0.3) add(x, z, i + 400, 1.35);
    }
    const material = leafMaterial(true, true);
    const dummy = new THREE.Object3D();
    for (const kind of new Set(kinds)) for (const far of [false, true]) {
      const some = list.filter((t) => t.kind === kind && t.far === far);
      if (!some.length || !trees[kind]) continue;
      const m = new THREE.InstancedMesh(trees[kind][far ? 'far' : 'mid'], material, some.length);
      some.forEach((t, i) => {
        dummy.position.set(t.x, -0.1, t.z);
        dummy.rotation.y = t.turn;
        dummy.scale.setScalar(t.size);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        m.setColorAt(i, t.tint);
      });
      m.castShadow = m.receiveShadow = !far;
      m.frustumCulled = false;
      scene.add(m);
    }
  }

  const barn = sculpture(art.barn, art['barn-far'], 60);
  const doors = sculpture(art['barn-doors'], art['barn-doors-far'], 60);
  const yard = new THREE.Group();
  yard.add(barn, doors);
  yard.position.set(-SIDE - 4, 0, 40);
  yard.rotation.y = 2.5;
  yard.scale.setScalar(1.5);
  scene.add(yard);

  const turbines = [[SIDE + 16, -70, 1.1], [SIDE + 19, -190, 1.05], [SIDE + 15, -300, 1.1], [-190, -260, 1.2]].map(([x, z, s], i) => {
    const group = new THREE.Group();
    const white = ['#dfe6ea', '#ffffff'];
    group.add(mesh(join(
      part(cylinder(0.55, 1.05, 34, 20), white, { at: [0, 17, 0] }),
      part(cylinder(1.12, 1.2, 1.6, 20), ['#3c8c3f', '#59b04e'], { at: [0, 0.8, 0] }),
      part(box(1.5, 1.5, 4, 0.5), white, { at: [0, 34.4, -0.2] }),
    )));
    const blades = [0, 1, 2].map((k) => {
      const a = k * PI * 2 / 3;
      return part(new THREE.SphereGeometry(1, 16, 12), white, { at: [cos(a) * 7.6, sin(a) * 7.6, 0], turn: [0, 0, a], scale: [7.6, 0.55, 0.14] });
    });
    const spin = mesh(join(part(new THREE.SphereGeometry(0.85, 16, 12), white), ...blades));
    spin.position.set(0, 34.4, 2.4);
    spin.rotation.z = i;
    group.add(spin);
    group.position.set(x, 0, z);
    group.rotation.y = 0.5;
    group.scale.setScalar(s);
    scene.add(group);
    return spin;
  });

  const grandpaOnly = turbines.map((t) => t.parent);
  const neighbors = Object.fromEntries(ACRES.filter((f) => f.who).map((f) => {
    const group = new THREE.Group();
    const home = mesh(join(cottage.clone(), part(box(6.6, 0.35, 0.3), [f.paint, f.paint], { at: [0, 3.05, 2.9] })));
    home.scale.setScalar(1.9);
    home.position.set(-SIDE - 6, 0, 44);
    home.rotation.y = 0.9;
    const person = new Person(f.who);
    person.scale.multiplyScalar(1.5);
    person.position.set(-SIDE - 5.5, 0, -6);
    person.rotation.y = 0.75;
    group.add(home, person);
    if (f.verb === 'float') group.add(mesh(join(
      ...[-1, 1].map((s) => part(box(2.6, 1.1, LONG + 5, 0.5), ['#7a5a36', '#8fbf4e'], { at: [s * (SIDE + 1.3), 0.1, -LONG / 2] })),
      ...[0, 1].map((k) => part(box(WIDE + 5, 0.5, 2.6, 0.24), ['#7a5a36', '#8fbf4e'], { at: [0, 0.1, k ? -LONG - 1.3 : 1.3] })),
    )));
    group.visible = false;
    scene.add(group);
    return [f.id, { group, person }];
  }));

  const loose = (color, size, fall) => {
    const many = 260;
    const m = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(size, 0), new THREE.MeshLambertMaterial({ color }), many);
    m.castShadow = true;
    m.frustumCulled = false;
    scene.add(m);
    const all = Array.from({ length: many }, () => ({ x: 0, y: -9, z: 0, vx: 0, vy: 0, vz: 0, s: 0, a: Math.random() * 6 }));
    const dummy = new THREE.Object3D();
    let next = 0;
    return {
      m,
      throw(x, z, yaw, high = 0) {
        const c = all[next = (next + 1) % many];
        const side = (Math.random() - 0.5) * 2.2;
        Object.assign(c, fall ? { x, y: 0.9 + high, z, vx: cos(yaw) * side * 0.4, vy: 0.4, vz: -sin(yaw) * side * 0.4, s: 0.8 + Math.random() * 0.5 } : { x, y: 0.25, z, vx: sin(yaw) * 2.4 + cos(yaw) * side, vy: 2 + Math.random() * 2.8, vz: cos(yaw) * 2.4 - sin(yaw) * side, s: 0.5 + Math.random() * 1.3 });
      },
      burst(x, z) {
        const a = Math.random() * 6.28;
        const out = 2 + Math.random() * 7;
        Object.assign(all[next = (next + 1) % many], { x, y: 3, z, vx: cos(a) * out, vy: 7 + Math.random() * 7, vz: sin(a) * out, s: 0.6 + Math.random() * 0.7 });
      },
      update(dt) {
        m.count = 0;
        for (const c of all) {
          if (c.s <= 0) continue;
          c.vy -= 13 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.a += dt * 7;
          if (c.y < 0.04) { c.y = 0.04; c.vx = c.vz = c.vy = 0; c.s -= dt * 0.35; }
          dummy.position.set(c.x, c.y, c.z);
          dummy.rotation.set(c.a, c.a * 0.7, 0);
          dummy.scale.setScalar(max(0.0001, c.s));
          dummy.updateMatrix();
          m.setMatrixAt(m.count++, dummy.matrix);
        }
        m.instanceMatrix.needsUpdate = true;
      },
    };
  };
  const clods = loose('#5f3c28', 0.13, false);
  const chaff = loose('#f0c95c', 0.1, false);
  const splash = loose('#eafcff', 0.12, false);
  const grains = loose('#f8ecc8', 0.11, true);
  const gleam = loose('#ffc52e', 0.17, true);

  const glow = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: wind },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec2 vAt; uniform float uTime; void main() { float fade = pow(1.0 - vAt.y, 1.8) * smoothstep(0.0, 0.16, vAt.y); float rays = 0.72 + 0.28 * sin(vAt.x * 75.4 + uTime * 0.9) * sin(vAt.x * 31.4 - uTime * 0.6); gl_FragColor = vec4(${glsl('#ffc02a')} * fade * rays * (0.34 + 0.07 * sin(uTime * 2.4)), 1.0);\n#include <colorspace_fragment>\n}`,
  });

  const dust = (() => {
    const many = 90;
    const g = new THREE.BufferGeometry();
    const at = new THREE.BufferAttribute(new Float32Array(many * 3).fill(-50), 3);
    const age = new THREE.BufferAttribute(new Float32Array(many).fill(1), 1);
    const tone = new THREE.BufferAttribute(new Float32Array(many), 1);
    g.setAttribute('position', at); g.setAttribute('age', age); g.setAttribute('tone', tone);
    const tall = { value: 900 };
    const points = new THREE.Points(g, new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTall: tall },
      vertexShader: 'attribute float age; attribute float tone; uniform float uTall; varying float vAge; varying float vTone; void main() { vAge = age; vTone = tone; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = (0.9 + age * 2.6) * uTall / -p.z; }',
      fragmentShader: `varying float vAge; varying float vTone; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; float a = smoothstep(1.0, 0.1, d) * (1.0 - vAge) * smoothstep(0.0, 0.12, vAge) * 0.26; gl_FragColor = vec4(mix(${glsl('#c9a27a')}, ${glsl('#e9d9c4')}, vTone), a * (1.0 - vTone * 0.35));\n#include <colorspace_fragment>\n}`,
    }));
    points.frustumCulled = false;
    scene.add(points);
    let next = 0;
    return {
      tall,
      puff(x, y, z, smoke = 0) { next = (next + 1) % many; at.setXYZ(next, x, y, z); age.setX(next, 0); tone.setX(next, smoke); },
      update(dt) {
        for (let i = 0; i < many; i++) if (age.getX(i) < 1) { age.setX(i, min(1, age.getX(i) + dt * 0.7)); at.setXYZ(i, at.getX(i) + dt * 0.8, at.getY(i) + dt * (0.7 + tone.getX(i) * 1.6), at.getZ(i)); }
        at.needsUpdate = age.needsUpdate = tone.needsUpdate = true;
      },
    };
  })();

  const gulls = Array.from({ length: 11 }, (_, i) => {
    const bird = new THREE.Group();
    bird.add(mesh(part(new THREE.SphereGeometry(1, 10, 8), ['#c9d2da', '#ffffff'], { scale: [0.13, 0.12, 0.4] })));
    const wings = [-1, 1].map((s) => {
      const w = mesh(part(new THREE.SphereGeometry(1, 10, 6), ['#dfe6ea', '#ffffff'], { at: [s * 0.52, 0, 0], scale: [0.55, 0.025, 0.16] }));
      bird.add(w);
      return w;
    });
    scene.add(bird);
    return { bird, wings, n: i, p: new THREE.Vector3(rand(i) * 40 - 20, 9, 20 + rand(i, 2) * 20), v: new THREE.Vector3() };
  });

  const narrowed = new Map();
  function narrow(wide) {
    if (!narrowed.has(wide)) {
      const { itemSize, array } = wide.attributes.skinIndex;
      narrowed.set(wide, wide.clone().setAttribute('skinIndex', new THREE.BufferAttribute(Uint16Array.from(array), itemSize)));
    }
    return narrowed.get(wide);
  }
  const outfits = {};
  const outfit = (kind) => (outfits[kind] ??= dress(new Outfit(kind)));
  function dress(one) {
    for (const part of one.parts ?? [one]) {
      part.traverse((m) => {
        if (!m.isMesh || !(m.material.isMeshStandardMaterial || m.material.isMeshStandardNodeMaterial) || m.material === crop.material) return;
        m.material = m.material === solid ? plain : smooth;
        if (m.isSkinnedMesh && m.geometry.attributes.skinIndex.array instanceof Uint32Array) m.geometry = narrow(m.geometry);
      });
      if (one.parts) { part.visible = false; scene.add(part); }
    }
    return one;
  }
  crop.material.envMap = smooth.envMap;
  dress(scene);

  const pals = new Map();
  const state = { x: 0, z: 11, yaw: 0, speed: 0, steer: 0, down: 0, rolled: 0, row: 0, idle: 0, look: 0, zoom: 1, view: 0, acre: 0, phase: 'stand', moving: false, note: false, digging: false, dug: false, raft: 0, last: 0, drove: false, busy: false, flow: 0, fresh: 0, cheer: 0, streak: 0 };
  let tool = toolOf(0, 'stand');
  let mine = null;
  let edge = null;
  const ear = new Ear();
  const here = () => ACRES[state.acre];
  const soft = () => here().verb === 'pick' || here().verb === 'bloom';
  const work = () => state.phase === 'stand' || state.phase === 'sow';
  const lanes = () => Math.round(WIDE / tool.wide);
  const laneX = (i) => -SIDE + tool.wide * (i + 0.5);
  const hear = (name, gain, rate) => ear.hit(name, gain, rate);

  function fillAll(seed) {
    const { wide } = ACRES[state.acre].tool;
    for (let x = -SIDE; x < SIDE; x += wide) brush.paint({ l: [x, 1], r: [x + wide, 1] }, { l: [x, -LONG - 1], r: [x + wide, -LONG - 1] }, seed);
  }
  function paintCells(cells, seed) {
    const { wide } = tool;
    for (let c = 0; c < COLUMNS; c++) {
      for (let l = 0, from = -1; l <= LINES; l++) {
        const on = l < LINES && cells[l * COLUMNS + c];
        if (on && from < 0) from = l;
        if (on || from < 0) continue;
        const x = -SIDE + c * CELL;
        const u = ((x + SIDE) % wide) / wide;
        brush.paint({ l: [x, -from * CELL], r: [x + CELL, -from * CELL] }, { l: [x, -l * CELL], r: [x + CELL, -l * CELL] }, seed, u, u + CELL / wide);
        from = -1;
      }
    }
  }

  function equip() {
    const { uses, sows = 'seeder' } = here();
    tool = toolOf(state.acre, state.phase);
    const kind = state.phase === 'sow' ? sows : uses;
    if (mine?.kind !== kind) { if (mine) mine.visible = false; mine = outfit(kind); }
    mine.visible = true;
    land.press.value = tool.press;
  }

  function soil(cells, left) {
    const { phase } = state;
    brush.clear();
    clock.value = 0;
    state.last = 0;
    const { verb } = here();
    if (phase === 'stand') {
      if (verb === 'bloom') fillAll(false);
      paintCells(cells, soft());
      if (verb === 'bloom') clock.value = 20;
    } else if (phase === 'sow') { fillAll(false); paintCells(cells, true); }
    else if (phase === 'bare') { if (verb === 'pick') fillAll(true); else fillAll(false); }
    else if (phase === 'done') { fillAll(false); fillAll(true); clock.value = 20; }
    else { if (state.sown) fillAll(false); fillAll(true); clock.value = growsOf(state.acre) - left; }
  }

  function scenery() {
    const f = here();
    const [a, b] = f.meadow ?? ['#4f9130', '#94bf4a'];
    const [c, d] = f.field ?? ['#dba62c', '#f6d55c'];
    land.meadowA.value.set(a); land.meadowB.value.set(b); land.fieldA.value.set(c); land.fieldB.value.set(d);
    land.straw.value = Number(f.verb === 'cut');
    if (f.sun) sunward.set(...f.sun).normalize(); else sunward.copy(homeSun);
    sun.color.set(f.light ?? sunColor);
    air.uHaze.value.set(f.haze ?? '#d3e6ef');
    scene.fog.color.set(f.haze ?? '#d3e6ef');
    yard.visible = !f.who;
    for (const [id, { group }] of Object.entries(neighbors)) group.visible = id === f.id;
    for (const g of grandpaOnly) g.visible = !f.who;
    land.vines.value = Number(f.sows === 'planter');
    land.quick.value = f.verb === 'bloom' ? 4 : GROW / growsOf(state.acre);
    land.big.value = Number(f.verb === 'bloom');
    land.water.value = Number(f.verb === 'float' && state.phase === 'stand');
    land.gather.value = 0;
    state.raft = 0;
  }
  const homeSun = sunward.clone();

  const beams = land.golds.value.map(() => {
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(7, 4.6, 15, 28, 1, true).translate(0, 7.5, 0), glow);
    beam.visible = false;
    beam.renderOrder = 6;
    scene.add(beam);
    return beam;
  });
  function gild(acre, cells) {
    const golds = goldsOf(state.acre, acre);
    beams.forEach((beam, n) => {
      const gold = golds[n];
      beam.visible = Boolean(gold && !cells?.[gold.k]);
      beam.k = gold?.k;
      if (gold) beam.position.set(gold.x, 0, gold.z);
      land.golds.value[n].set(gold?.x ?? 0, gold?.z ?? 999);
    });
  }

  function plant(id) {
    crop.set(id);
    land.grain.value = Number(id === 'wheat');
    land.maize.value = Number(id === 'corn');
    const [seed, dark] = KERNELS[id];
    outfits.seeder?.machine.fill([seed, dark]);
    grains.m.material.color.set(here().verb === 'bloom' ? '#ffd257' : seed);
    chaff.m.material.color.set(id === 'greengrapes' ? '#6fae35' : '#f0c95c');
  }

  function drive(dt, { go, turn }) {
    const quick = tool.quick ?? 1;
    const high = tool.high ?? 0;
    const half = tool.wide / 2;
    if (!turn && state.speed > 2) {
      const straight = Math.round(state.yaw / (PI / 2)) * (PI / 2);
      if (abs(bend(straight - state.yaw)) < 0.26) {
        let lean = 0;
        if (abs(cos(straight)) > 0.5) {
          const lane = laneX(clamp(Math.round((state.x + SIDE) / tool.wide - 0.5), 0, lanes() - 1));
          if (abs(lane - state.x) < tool.wide * 0.3) lean = clamp((lane - state.x) * 0.16, -0.24, 0.24) * -cos(straight);
        }
        state.yaw += bend(straight + lean - state.yaw) * min(1, dt * 2.4);
      }
    }
    if (state.note && state.speed > 1) state.note = false;
    if (go) state.drove = true;
    const load = (1 - state.down * 0.12 + state.flow * FLOW) * quick;
    state.speed += (go * DRIVE * load - state.speed) * min(1, dt * (go ? 1.7 : 2.4));
    state.yaw += -turn * TURN * (quick > 1 ? 1.25 : 1) * clamp(state.speed / 5, -1, 1) * dt;
    state.steer += (-turn * 0.45 - state.steer) * min(1, dt * 7);
    state.x = clamp(state.x - sin(state.yaw) * state.speed * dt, -SIDE - 9, SIDE + 8);
    state.z = clamp(state.z - cos(state.yaw) * state.speed * dt, -LONG - 22, 30);
    state.rolled += abs(state.speed) * dt;

    const b = bladeAt();
    const inField = abs(b.cx) < SIDE + half && b.cz < 3 && b.cz > -LONG - 3;
    const touching = b.cz < 0.2 && b.cz > -LONG - 0.2 && abs(b.cx) < SIDE + half - 0.5;
    state.down += (Number(inField && state.speed > -0.2) - state.down) * min(1, dt * 7);
    state.digging = touching && state.speed > 0.4;
    state.fresh = max(0, state.fresh - max(0, state.speed) * dt);
    state.busy = state.digging && state.fresh > 0;
    if (state.busy) state.row += state.speed * dt;
    const held = min(0.6, state.streak * 0.15);
    state.flow = state.busy && !turn ? min(1, state.flow + dt / 7) : max(min(state.flow, held), state.flow - dt * (state.busy ? 0.6 : 1.4));
    if (state.digging && edge) {
      brush.paint(edge, b, state.phase === 'sow' || soft());
      if (state.busy) crumbs(dt, b, state, tool, high);
    }
    if (state.digging !== state.dug) {
      state.dug = state.digging;
      if (state.digging) ear.enter();
      else {
        if (state.row > LONG * 0.88) { state.streak++; ear.leave(state.streak); confetti(30 + min(6, state.streak) * 12); cheered(state.streak); }
        else if (state.row > 30) state.streak = 0;
        state.row = 0;
      }
    }
    edge = state.speed > 0 ? b : null;
  }

  const confetti = (many) => { for (let i = 0; i < many; i++) (i % 2 ? chaff : grains).burst(state.x, state.z); };

  function crumbs(dt, b, { speed, yaw }, { wide }, high) {
    const sowing = state.phase === 'sow';
    const picking = !sowing && soft();
    const flying = high > 0;
    const many = picking && !flying ? 0 : speed * dt * (sowing ? 22 : 14);
    for (let n = floor(many + Math.random()); n > 0; n--) {
      const u = (Math.random() - 0.5) * wide;
      ((sowing && !land.vines.value) || flying ? grains : land.water.value ? splash : land.straw.value || (land.grain.value && !sowing && n % 2) ? chaff : clods).throw(b.cx + b.rx * u, b.cz + b.rz * u, yaw, flying ? high - 1.6 : 0);
    }
    if (!picking && !land.water.value && Math.random() < dt * speed * 2.2) { const u = (Math.random() - 0.5) * wide; dust.puff(b.cx + b.rx * u, 0.4, b.cz + b.rz * u); }
  }

  function fumes(dt, one, { x, z, yaw, speed, digging }) {
    const { pipe, straw } = one.machine;
    if (speed > 1 && pipe && Math.random() < dt * 7) {
      const [side, high, ahead] = pipe;
      dust.puff(x - sin(yaw) * ahead - cos(yaw) * side, high, z - cos(yaw) * ahead + sin(yaw) * side, 1);
    }
    if (straw && digging) for (let n = 0; n < 2; n++) chaff.throw(x - sin(yaw) * straw + (Math.random() - 0.5) * 3, z - cos(yaw) * straw + (Math.random() - 0.5) * 2, yaw);
  }

  const bladeAt = () => blade(tool, state);

  function friendsIn(dt, list, share, cover) {
    const seen = new Set();
    for (const { id, name, number, now } of list) {
      seen.add(id);
      const kind = state.phase === 'sow' ? here().sows ?? 'seeder' : here().uses;
      let pal = pals.get(id);
      if (!pal) { pal = { made: {}, at: { x: now.x, z: now.z, yaw: now.yaw, speed: 0, steer: 0, down: 0, rolled: 0 }, last: null }; pals.set(id, pal); }
      if (pal.one?.kind !== kind) {
        if (pal.one) pal.one.visible = false;
        pal.one = pal.made[kind] ??= dress(new Outfit(kind, number));
        pal.last = null;
        if (kind === 'seeder') pal.one.machine.fill(KERNELS[crop.now]);
      }
      pal.one.visible = true;
      if (pal.name !== name) {
        pal.label?.removeFromParent();
        pal.name = name;
        pal.label = tag(name);
        pal.size = pal.label.scale.clone();
        scene.add(pal.label);
      }
      const { at } = pal;
      const [ox, oz, oy] = [at.x, at.z, at.yaw];
      const k = min(1, dt * 14);
      if (hypot(now.x - at.x, now.z - at.z) > 14) { Object.assign(at, { x: now.x, z: now.z, yaw: now.yaw }); pal.last = null; }
      else { at.x += (now.x - at.x) * k; at.z += (now.z - at.z) * k; at.yaw += bend(now.yaw - at.yaw) * min(1, dt * 7); }
      const went = -(at.x - ox) * sin(at.yaw) - (at.z - oz) * cos(at.yaw);
      at.speed += (clamp(went / max(dt, 0.004), -10, 30) - at.speed) * min(1, dt * 6);
      at.steer += (clamp(bend(at.yaw - oy) / max(dt, 0.004) * 0.3, -0.45, 0.45) - at.steer) * min(1, dt * 5);
      at.rolled += abs(at.speed) * dt;
      const b = blade(tool, at);
      const touching = b.cz < 0.2 && b.cz > -LONG - 0.2 && abs(b.cx) < SIDE + tool.wide / 2 - 0.5;
      at.down += (Number(touching && at.speed > -0.2) - at.down) * min(1, dt * 7);
      const digging = work() && touching && at.speed > 0.4;
      if (digging && pal.last) {
        brush.paint(blade(tool, pal.last), b, state.phase === 'sow' || soft());
        crumbs(dt, b, at, tool, tool.high ?? 0);
      }
      if (digging) { if (!pal.mark) pal.mark = { ...at }; else if (hypot(at.x - pal.mark.x, at.z - pal.mark.z) > CELL * 0.5) { cover(pal.mark, at); pal.mark = { ...at }; } } else pal.mark = null;
      pal.last = at.speed > 0 ? { x: at.x, z: at.z, yaw: at.yaw } : null;
      pal.one.pose(dt, { ...at, high: tool.high, busy: digging, share }, wind.value);
      fumes(dt, pal.one, { ...at, digging });
      pal.label.position.set(at.x, 9 + (tool.high ?? 0), at.z);
      pal.label.scale.copy(pal.size).multiplyScalar(clamp(camera.position.distanceTo(pal.label.position) * 0.17, 4, 18));
    }
    for (const [id, pal] of pals) if (!seen.has(id)) { if (pal.one) pal.one.visible = false; pal.last = pal.mark = null; if (pal.label) { pal.label.removeFromParent(); pal.label = pal.name = null; } }
  }

  const eyeAt = new THREE.Vector3();
  const lookAt = new THREE.Vector3();
  const wantEye = new THREE.Vector3();
  const wantLook = new THREE.Vector3();
  function film(dt, now = false) {
    const wide = camera.aspect > 1;
    const { far, high = 0 } = tool;
    state.look += bend(state.yaw - state.look) * (now ? 1 : 1 - Math.exp(-dt * 1.7));
    const [fx, fz] = [-sin(state.look), -cos(state.look)];
    const z = state.zoom;
    const [behind, up, ahead] = state.view ? [13 * z * far, 6.5 * z * far ** 2, 7 * far] : wide ? [36 * z, 52 * z, 14 * z] : [40 * z, 74 * z, 14 * z];
    wantEye.set(state.x - fx * behind, up + (state.view ? high * 0.5 : 0), state.z - fz * behind);
    wantLook.set(state.x + fx * ahead, 0.8 + (state.view ? high * 0.6 : 0), state.z + fz * ahead);
    if (state.view === 2 || (state.note && !state.view) || state.cheer > 0) {
      const off = (wide ? 15 : 27) * z * (mine.own ? 0.8 : 1 + (far - 1) * 0.5);
      const side = off * 0.42;
      wantEye.set(state.x + fx * off - fz * side, off * 0.42 + high, state.z + fz * off + fx * side);
      wantLook.set(state.x, 2.4 + high, state.z);
    }
    if (!state.moving && state.cheer <= 0) {
      wantEye.set(0, wide ? 215 : 400, wide ? 75 : 150);
      wantLook.set(0, 0, wide ? -135 : -150);
    }
    const k = now ? 1 : 1 - Math.exp(-dt * (state.cheer > 0 ? 3.2 : !state.moving ? 1.1 : state.drove ? 7 : 2.5));
    eyeAt.lerp(wantEye, k);
    lookAt.lerp(wantLook, k);
    const fov = 50 + state.flow * 5;
    if (abs(fov - camera.fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
    camera.position.copy(eyeAt);
    camera.lookAt(lookAt);
    sun.target.position.set(state.x + fx * 12, 0, state.z + fz * 12);
    sun.position.copy(sun.target.position).addScaledVector(sunward, 200);
    sky.position.copy(camera.position).setY(0);
  }
  const goal = new THREE.Vector3();
  function fly(dt, t) {
    const b = bladeAt();
    for (const { bird, wings, n, p, v } of gulls) {
      const a = t * (0.5 + rand(n, 3) * 0.35) * (n % 2 ? 1 : -1) + n * 2.1;
      const r = 4 + rand(n, 4) * 7;
      const far = 7 + rand(n, 5) * 9;
      goal.set(b.cx - b.fx * far + cos(a) * r, 3 + rand(n, 6) * 5 + sin(a * 1.7) * 1.4, b.cz - b.fz * far + sin(a) * r);
      v.addScaledVector(goal.sub(p), dt * 2.2).multiplyScalar(Math.exp(-dt * 1.5));
      if (v.length() > 17) v.setLength(17);
      p.addScaledVector(v, dt);
      bird.position.copy(p);
      bird.rotation.set(0, atan2(v.x, v.z), clamp(-(goal.x * v.z - goal.z * v.x) * 0.004, -0.6, 0.6));
      const beat = sin(t * (7 + n % 3) + n) * (0.25 + 0.4 * (sin(t * 0.6 + n * 1.9) > -0.2));
      wings[0].rotation.z = -beat - 0.1;
      wings[1].rotation.z = beat + 0.1;
    }
  }
  let ratio = min(devicePixelRatio, small ? 1.5 : 2);
  function size() {
    renderer.setPixelRatio(ratio);
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    dust.tall.value = innerHeight * ratio / (2 * Math.tan(camera.fov * PI / 360));
  }

  let slow = 0;
  let beat = false;
  function pace(real) {
    if (real < 0.5) slow = slow * 0.97 + (real > 0.024 ? 0.03 : 0);
    if (slow <= 0.75) return;
    slow = 0;
    if (ratio > 1) { ratio = max(1, ratio - 0.5); size(); } else if (crop.thin()) return; else if (ratio > 0.7) { ratio = 0.7; size(); }
  }

  canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
  canvas.addEventListener('webglcontextrestored', () => {
    reflect();
    crop.material.envMap = smooth.envMap;
    revived();
  });

  const portraits = {};
  function shoot() {
    const stage = new THREE.Scene();
    stage.add(new THREE.HemisphereLight('#ffffff', '#c9a27a', 2.4));
    const lamp = new THREE.DirectionalLight('#fff0d2', 3.4);
    lamp.position.set(-3, 5, 4);
    stage.add(lamp);
    const eye = new THREE.PerspectiveCamera(28, 1.6, 0.1, 80);
    renderer.setPixelRatio(1);
    renderer.setSize(320, 200, false);
    renderer.setClearColor(0, 0);
    for (const { uses } of ACRES) {
      const one = outfit(uses);
      const [group] = one.parts;
      const long = { picker: 15, combine: 14.5 }[uses] ?? one.machine.long;
      const [x, y, z] = one.own ? [0.8, 0.75, 1] : [0.75, 0.55, 1];
      group.visible = true;
      stage.add(group);
      eye.position.set(x * long * 1.6, y * long * 1.6 + 2, z * long * 1.6);
      eye.lookAt(0, 1.6, one.own ? -1.6 : 0.8);
      renderer.render(stage, eye);
      portraits[uses] = canvas.toDataURL('image/webp', 0.9);
      scene.add(group);
      group.visible = false;
    }
    const wheat = new THREE.Mesh(sheaf(), skinMaterial());
    stage.add(wheat);
    eye.position.set(0, 0.86, 1.75);
    eye.lookAt(0, 0.8, 0);
    renderer.setSize(256, 256, false);
    eye.aspect = 1;
    eye.updateProjectionMatrix();
    renderer.render(stage, eye);
    portraits.wheat = canvas.toDataURL('image/webp', 0.9);
    size();
  }

  shoot();
  outfit('seeder');
  crop.set('wheat');
  equip();
  scenery();
  film(0, true);
  crop.look();
  await renderer.compileAsync(scene, camera);

  return {
    portraits, state, ear, camera, renderer, scene, clock, land, outfits, crop,
    get tool() { return tool; },
    size,
    pace,
    draw() { renderer.shadowMap.needsUpdate = crop.steps === FULL || !(beat = !beat); renderer.render(scene, camera); },
    turnCamera() { state.view = (state.view + 1) % VIEWS.length; state.zoom = 1; if (state.view !== 1) film(0, true); return VIEWS[state.view]; },
    get view() { return VIEWS[state.view]; },
    zoom(by) { state.zoom = clamp(state.zoom * (1 + by * 0.12), 0.3, 2.2); },
    lift() { edge = null; },
    fresh() { state.fresh = 4; },
    struck({ x, z, k }) { ear.struck(); for (const beam of beams) if (beam.k === k) beam.visible = false; for (let i = 0; i < 70; i++) gleam.burst(x, z); },
    quiet() { ear.open(false); },
    show(i, acre, cells, left, sown) {
      Object.assign(state, { acre: i, phase: acre.phase, sown, moving: false, note: false, digging: false, dug: false, busy: false, speed: 0, row: 0, flow: 0, fresh: 0, cheer: 0, streak: 0 });
      equip();
      gild(acre, cells);
      scenery();
      plant(acre.crop);
      soil(cells, left);
      edge = null;
      ear.start(sound);
      ear.scene(state.phase === 'sow' ? 'sow' : here().verb);
      for (const pal of pals.values()) pal.last = pal.mark = null;
      film(0, true);
    },
    repaint(cells) { soil(cells, 0); for (const beam of beams) if (cells[beam.k]) beam.visible = false; },
    revive(acre, cells, left, sown) { state.sown = sown; soil(cells, left); edge = null; },
    begin(spot = 0, note = false) {
      const lane = floor(spot * lanes() / 4) % lanes();
      Object.assign(state, { x: laneX(lane), z: 11, yaw: 0, speed: 0, steer: 0, down: 0, look: 0, row: 0, flow: 0, fresh: 0, cheer: 0, streak: 0, moving: true, note, drove: false });
      edge = null;
      film(0, true);
    },
    turned(acre, sown) {
      const was = state.phase;
      state.phase = acre.phase;
      gild(acre);
      state.digging = state.dug = state.busy = false;
      state.row = 0;
      edge = null;
      const paid = was === 'stand' && here().worth > 0;
      if (acre.phase === 'stand' || acre.phase === 'sow') {
        state.sown = false;
        equip();
        plant(acre.crop);
        brush.clear();
        clock.value = state.last = 0;
        if (acre.phase === 'sow' || here().verb === 'bloom') fillAll(false);
        land.gather.value = 0;
        ear.scene(acre.phase === 'sow' ? 'sow' : here().verb);
        ear.hit(acre.phase === 'sow' ? 'coins' : 'chime');
        return;
      }
      if (state.moving) { state.cheer = CHEER; confetti(150); }
      state.moving = false;
      state.flow = 0;
      state.sown = sown;
      ear.finish(paid);
      if (acre.phase === 'bare') fillAll(here().verb === 'pick');
      else if (acre.phase === 'grow') {
        if (!sown) clock.value = 0;
        fillAll(true);
        state.last = min(clock.value, 850);
      } else fillAll(true);
    },
    grown() { return state.phase === 'grow' ? clamp((clock.value - state.last) / growsOf(state.acre), 0, 0.99) : 0; },
    where() { return state.moving ? { x: state.x, z: state.z, yaw: state.yaw, speed: abs(state.speed) } : { x: -SIDE - 9, z: 24, yaw: 0, speed: 0 }; },
    update(dt, push, { share, friends, cover }) {
      wind.value += dt;
      ear.open(true);
      const driving = state.moving && work();
      if (driving) drive(dt, push);
      else { state.speed += -state.speed * min(1, dt * 2.4); state.digging = state.busy = false; }
      state.cheer = max(0, state.cheer - dt);
      rigAt.value.set(state.x, state.z, state.yaw);
      const { high } = tool;
      mine.pose(dt, { ...state, high, busy: state.busy, share: work() ? share : 1 }, wind.value, hear);
      land.shake.value += (Number(land.vines.value > 0 && state.phase === 'stand' && state.busy) - land.shake.value) * min(1, dt * 6);
      if (driving) fumes(dt, mine, { ...state, digging: state.busy });
      const pal = neighbors[here().id]?.person;
      if (pal) { pal.arms[1].rotation.set(0, 0, 2.5 + sin(wind.value * 6) * 0.35); pal.elbows[1].rotation.z = sin(wind.value * 6 + 0.6) * 0.3; pal.top.rotation.z = sin(wind.value * 3) * 0.04; }
      for (const t of turbines) t.rotation.z -= dt * 0.8;
      friendsIn(dt, friends, share, cover);
      for (const some of [clods, grains, chaff, splash, gleam, dust]) some.update(dt);
      fly(dt, wind.value);
      film(dt);
      crop.look();
      ear.update(dt, state.speed / DRIVE / (tool.quick ?? 1), state.busy ? 1 : 0, state.row / LONG);
      if (state.phase === 'sow' || state.phase === 'grow' || here().verb === 'bloom') clock.value += dt;
      const float = here().verb === 'float';
      const wet = Number(float && (state.phase === 'stand' || (state.phase === 'bare' && state.raft < 1)));
      land.water.value += clamp(wet - land.water.value, -dt * 0.7, dt * 0.7);
      if (float && state.phase === 'bare') { state.raft = min(1, state.raft + dt / 6); land.gather.value = state.raft ** 2 * (3 - 2 * state.raft); } else state.raft = 0;
    },
  };
}
