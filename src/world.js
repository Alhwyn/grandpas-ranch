// The sky, the weather, the ground, the grass and everything that stands around the ranch.
import * as THREE from 'three';
import { FIELDS, FIELD, HOUSE, BARN, MILL, STAND, TRUCK, MAILBOX, HILL, ROAD, FARMS, FARM, height, heightGLSL, pathGLSL, wild, random, GATE, CART } from './place.js';
import { LOOK, glsl, hazeGLSL, noiseGLSL } from './look.js';
import { tune } from './tuning.js';
import { cabin, sign, cloud, reflect, mesh, trees, props, leafMaterial, wind } from './models.js';
import { Valley, farmGLSL } from './valley.js';
import { barn, windmill, truck, mailbox, stand, fence, cottage, balloon } from './ranch.js';

const skyShader = {
  uniforms: { uSun: { value: new THREE.Vector3() }, uHaze: { value: new THREE.Color() }, uGrey: { value: 0 }, uBow: { value: 0 } },
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying vec3 vDirection;
    uniform vec3 uSun;
    uniform vec3 uHaze;
    uniform float uGrey;
    uniform float uBow;
    ${hazeGLSL}
    ${noiseGLSL}
    float ridge(float a, float n, float seed) {
      // Runs around the whole circle without a seam.
      vec2 p = vec2(cos(a), sin(a)) * n + seed;
      return noise2(p) * 0.6 + noise2(p * 2.3) * 0.28 + noise2(p * 5.1) * 0.12;
    }
    void main() {
      vec3 d = normalize(vDirection);
      float s = max(dot(d, uSun), 0.0) * (1.0 - uGrey);
      vec3 haze = hazeToward(uHaze, s);
      vec3 color = mix(haze, ${glsl(LOOK.skyMid)}, smoothstep(0.03, 0.26, d.y));
      color = mix(color, ${glsl(LOOK.skyHigh)}, smoothstep(0.2, 0.85, d.y));
      color = mix(color, mix(haze, vec3(0.36, 0.42, 0.48), smoothstep(0.0, 0.5, d.y)), uGrey * 0.85);
      color += ${glsl(LOOK.hazeSun)} * (pow(s, 7.0) * 0.32 + pow(s, 60.0) * 0.4);
      color = mix(color, vec3(1.0, 0.95, 0.8), smoothstep(0.9982, 0.9988, s));
      // The rainbow stands over the hill.
      float arc = acos(clamp(dot(d, normalize(vec3(0.16, -0.12, -1.0))), -1.0, 1.0));
      float band = (arc - 0.55) / 0.075;
      vec3 bow = clamp(vec3(1.6 - abs(band - 1.0) * 3.2, 1.35 - abs(band - 0.55) * 3.4, 1.45 - abs(band - 0.12) * 3.4), 0.0, 1.0) + vec3(0.5, 0.0, 0.5) * smoothstep(0.12, 0.0, abs(band + 0.02));
      color += bow * uBow * 0.42 * smoothstep(0.02, 0.2, d.y);
      float a = atan(d.z, d.x);
      float soft = 0.0015;
      float h1 = 0.10 + ridge(a, 3.2, 3.0) * 0.13;
      float h2 = 0.06 + ridge(a, 4.6, 17.0) * 0.11;
      float h3 = 0.02 + ridge(a, 7.0, 41.0) * 0.09;
      vec3 r1 = mix(${glsl(LOOK.ridges[0])}, vec3(1.0, 0.96, 0.9), smoothstep(h1 - 0.035 - noise2(vec2(a * 40.0, 1.0)) * 0.03, h1 - 0.02, d.y) * smoothstep(0.158, 0.178, h1) * 0.6);
      color = mix(color, mix(haze, r1, 0.75), smoothstep(h1 + soft, h1 - soft, d.y));
      color = mix(color, mix(haze, ${glsl(LOOK.ridges[1])}, smoothstep(-0.02, h2, d.y) * 0.8), smoothstep(h2 + soft, h2 - soft, d.y));
      color = mix(color, mix(haze, ${glsl(LOOK.ridges[2])}, smoothstep(-0.03, h3, d.y) * 0.75), smoothstep(h3 + soft, h3 - soft, d.y));
      color = mix(haze, color, smoothstep(-0.01, 0.035, d.y));
      gl_FragColor = vec4(color, 1.0);
      #include <colorspace_fragment>
    }`,
};

// ---- Ground colour, shared by the ground and the grass so they blend ----

const landColorGLSL = `
uniform float uOpen[${FIELDS.length}];
${heightGLSL}
${pathGLSL}
${noiseGLSL}
${farmGLSL}
float pathAt(vec2 p) { return 1.0 - smoothstep(0.9, 1.5, pathDistance(p) + noise2(p * 1.3) * 0.7 - 0.35); }
// How much a spot is dug, and how much it has gone wild.
vec2 fieldAt(vec2 p) {
  vec2 found = vec2(0.0);
  ${FIELDS.map(([x, z], i) => `{ float d = max(abs(p.x - ${x.toFixed(1)}), abs(p.y - ${z.toFixed(1)})) - ${FIELD.toFixed(1)}; float in_ = 1.0 - smoothstep(-0.25, 0.15, d + noise2(p * 2.1) * 0.35 - 0.17); found += vec2(uOpen[${i}], 1.0 - uOpen[${i}]) * in_; }`).join('\n  ')}
  return found;
}
vec3 landColor(vec2 p) {
  float broad = noise2(p * 0.07) * 0.6 + noise2(p * 0.31) * 0.4;
  vec3 color = mix(${glsl(LOOK.meadow[0])}, ${glsl(LOOK.meadow[1])}, smoothstep(0.2, 0.8, broad));
  // The neighbours' fields: a quilt that shows from above.
  float away = smoothstep(62.0, 80.0, length(p - vec2(3.0, -5.0)));
  if (away > 0.0) {
    vec2 bent = p + vec2(sin(p.y * 0.013) * 16.0, sin(p.x * 0.011) * 16.0);
    vec2 cell = floor(bent / vec2(44.0, 36.0));
    vec2 inside = abs(fract(bent / vec2(44.0, 36.0)) - 0.5) * vec2(44.0, 36.0);
    float pick = hash21(cell + 7.3);
    float rows = 0.5 + 0.5 * sin((pick > 0.5 ? bent.x : bent.y) * 2.2);
    vec3 crop = pick < 0.25 ? ${glsl('#d9b04e')} : pick < 0.45 ? ${glsl('#7f9a42')} : pick < 0.62 ? ${glsl('#a98457')} : pick < 0.78 ? ${glsl('#b9b85a')} : ${glsl('#8fa84a')};
    crop *= 0.9 + rows * 0.16;
    float hedge = 1.0 - smoothstep(0.6, 1.6, min(22.0 - inside.x, 18.0 - inside.y));
    color = mix(color, mix(crop, ${glsl('#5d7436')}, hedge), away * 0.85);
  }
  vec2 farm = farmAt(p);
  if (farm.x > 0.0) color = mix(color, farmColor(p, farm.y / farm.x), farm.x);
  vec2 field = fieldAt(p);
  color = mix(color, mix(${glsl(LOOK.weeds[0])}, ${glsl(LOOK.weeds[1])}, noise2(p * 0.9)), field.y * 0.8);
  color = mix(color, mix(${glsl(LOOK.path[0])}, ${glsl(LOOK.path[1])}, noise2(p * 0.9)), pathAt(p));
  return mix(color, mix(${glsl(LOOK.soil[0])}, ${glsl(LOOK.soil[1])}, 0.35 + noise2(p * 1.7) * 0.65), field.x);
}`;

const LAWN = 46; // metres on a side; the grass wraps around the player
const CLOUDS = 13;
const DROPS = 1400;

export class World {
  open = { value: FIELDS.map(() => 0) }; // 0 while a field is wild, 1 once cleared
  free = { value: FARMS.map(() => 0) }; // 1 once a neighboring farm is home
  turning = 1; // the windmill
  grey = 0; // 1 in the rain
  bow = 0;
  far = 420; // how far you can see
  #dummy = new THREE.Object3D();
  #time = 0;
  #sunColor = new THREE.Color();

  constructor(scene, renderer, level) {
    this.scene = scene;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), new THREE.ShaderMaterial(skyShader));
    this.sky.renderOrder = -1;
    this.sky.frustumCulled = false;
    this.sunward = this.sky.material.uniforms.uSun.value;
    scene.fog = new THREE.Fog(tune.hazeColor, 60, 400);
    this.fill = new THREE.HemisphereLight(LOOK.fillSky, LOOK.fillGround);
    this.sun = new THREE.DirectionalLight();
    this.relight();

    const surroundings = new THREE.Scene();
    surroundings.add(this.sky);
    const generator = new THREE.PMREMGenerator(renderer);
    reflect(generator.fromScene(surroundings, 0.02, 1, 2000).texture);
    generator.dispose();
    scene.add(this.sky);

    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 });
    this.sun.shadow.normalBias = 0.1;
    this.sun.shadow.bias = -0.0015;
    this.sun.shadow.radius = 3;
    scene.add(this.fill, this.sun, this.sun.target);

    this.clouds = new THREE.InstancedMesh(cloud, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: LOOK.cloud[0], emissiveIntensity: 0.55 }), CLOUDS);
    this.clouds.frustumCulled = false;
    scene.add(this.clouds);

    this.#ground();
    this.#buildings();
    this.#growth(level);
    this.#grass({ low: 4000, medium: 11000, high: 17000 }[level]);
    this.#rain();
  }

  relight() {
    const up = THREE.MathUtils.degToRad(tune.sunHeight);
    this.sunward.set(-0.86 * Math.cos(up), Math.sin(up), 0.51 * Math.cos(up)).normalize();
    this.#sunColor.set(tune.hazeColor).lerp(new THREE.Color('#aab4b8'), this.grey * 0.8);
    const { uniforms } = this.sky.material;
    uniforms.uHaze.value.copy(this.#sunColor);
    uniforms.uGrey.value = this.grey;
    uniforms.uBow.value = this.bow;
    this.scene.fog.color.copy(this.#sunColor);
    this.scene.fog.near = this.far * tune.hazeStart * (1 - this.grey * 0.6);
    this.scene.fog.far = this.far * (1 - this.grey * 0.45);
    this.sun.color.set(tune.sunColor);
    this.sun.intensity = tune.sunPower * (1 - this.grey * 0.75);
    this.fill.intensity = tune.shade * (1 - this.grey * 0.1);
  }

  #ground() {
    const geometry = new THREE.PlaneGeometry(1100, 1100, 260, 260).rotateX(-Math.PI / 2);
    // Finer in the middle, where the hill and the paths are.
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) for (const get of ['X', 'Z']) {
      const v = position[`get${get}`](i) / 550;
      position[`set${get}`](i, 550 * (v * 0.32 + v * v * v * 0.68));
    }
    const material = new THREE.MeshLambertMaterial();
    material.onBeforeCompile = (shader) => {
      shader.uniforms.uOpen = this.open;
      shader.uniforms.uFree = this.free;
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vLand;\n${heightGLSL}`)
        .replace('#include <beginnormal_vertex>', `
          vec2 land = position.xz;
          vec3 objectNormal = normalize(vec3(
            landHeight(land - vec2(1.0, 0.0)) - landHeight(land + vec2(1.0, 0.0)), 2.0,
            landHeight(land - vec2(0.0, 1.0)) - landHeight(land + vec2(0.0, 1.0))));`)
        .replace('#include <begin_vertex>', 'vLand = land;\nvec3 transformed = vec3(position.x, landHeight(land), position.z);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vLand;\n${landColorGLSL}`)
        .replace('#include <color_fragment>', `
          float close = 1.0 - smoothstep(15.0, 80.0, length(vViewPosition));
          float dug = fieldAt(vLand).x;
          float furrow = 0.5 + 0.5 * sin(vLand.y * 3.6960 + 0.9);
          diffuseColor.rgb = landColor(vLand) * (1.0 + (noise2(vLand * 3.1) * 0.6 + noise2(vLand * 9.0) * 0.4 - 0.5) * 0.3 * close) * mix(1.0, 0.8 + furrow * 0.3, dug);
          // Crumbs of soil close up.
          float crumbs = noise2(vLand * 13.0) * 0.45 + noise2(mat2(0.8, 0.6, -0.6, 0.8) * vLand * 31.0) * 0.35 + noise2(mat2(0.6, 0.8, -0.8, 0.6) * vLand * 70.0) * 0.2;
          diffuseColor.rgb *= 1.0 + (smoothstep(0.25, 0.75, crumbs) - 0.55) * 0.75 * max(dug, pathAt(vLand) * 0.35) * (1.0 - smoothstep(3.0, 18.0, length(vViewPosition)));`);
    };
    const ground = new THREE.Mesh(geometry, material);
    ground.receiveShadow = true;
    ground.frustumCulled = false;
    this.scene.add(ground);
  }

  #buildings() {
    const put = (object, { x, z }, turn = 0, sink = 0) => {
      object.position.set(x, height(x, z) - sink, z);
      object.rotation.y = turn;
      this.scene.add(object);
      return object;
    };
    put(cabin(), HOUSE, Math.PI - 0.95, 0.1);
    put(barn(), BARN, Math.PI / 2 - 0.2, 0.05);
    this.mill = put(windmill(), MILL, 0.7);
    put(truck(), TRUCK, 0.35);
    put(mailbox(), MAILBOX, -0.5);
    this.stand = put(stand(), STAND, Math.PI / 2);
    this.stand.updateMatrixWorld();
    this.balloon = put(balloon(), HILL);
    this.valley = new Valley(this.scene, this.free.value);
    const board = document.createElement('canvas');
    board.width = 1024;
    board.height = 380;
    const g = board.getContext('2d');
    g.fillStyle = LOOK.cream[1];
    g.fillRect(0, 0, 1024, 380);
    g.fillStyle = LOOK.red[0];
    g.textAlign = 'center';
    g.font = '900 190px "Fraunces Variable", serif';
    g.fillText('Someday', 512, 250);
    const texture = new THREE.CanvasTexture(board);
    texture.colorSpace = THREE.SRGBColorSpace;
    const someday = put(sign(texture), { x: HILL.x - 5, z: HILL.z + 7 }, 0.35);
    someday.scale.setScalar(0.85);

    const rails = [];
    const run = (x, z, n, turn) => { for (let i = 0; i < n; i++) rails.push([x + Math.cos(turn) * i * 3, z - Math.sin(turn) * i * 3, turn]); };
    run(-30, 24, 17, 0); // south
    run(-30, 24, 19, Math.PI / 2); // west
    run(-30, -33, 9, 0); // north, with a gap for the path
    run(3, -33, 6, 0);
    run(21, -9, 8, Math.PI / 2); // east, with gaps for the truck and the stand
    run(21, 24, 5, Math.PI / 2);
    const fences = new THREE.InstancedMesh(fence, new THREE.MeshLambertMaterial({ vertexColors: true }), rails.length);
    rails.forEach(([x, z, turn], i) => {
      this.#dummy.position.set(x, height(x, z), z);
      this.#dummy.rotation.set(0, turn, 0);
      this.#dummy.scale.setScalar(1);
      this.#dummy.updateMatrix();
      fences.setMatrixAt(i, this.#dummy.matrix);
    });
    fences.castShadow = fences.receiveShadow = true;
    this.scene.add(fences);

    this.obstacles = [
      { ...HOUSE, r: 4.2 }, { x: BARN.x, z: BARN.z, r: 5 }, { x: BARN.x + 3, z: BARN.z, r: 4 }, { ...MILL, r: 1.6 }, { x: TRUCK.x, z: TRUCK.z + 1.1, r: 1.35 }, { x: TRUCK.x - 0.3, z: TRUCK.z - 1.1, r: 1.35 },
      { ...MAILBOX, r: 0.5 }, ...[-4.4, -3.5, -2, -1, 0, 1, 2, 3.5, 4.4].map((d) => ({ x: STAND.x + 0.65, z: STAND.z + d, r: 0.95 })), { x: HILL.x, z: HILL.z, r: 1.5 },
      ...FARMS.flatMap((f) => [{ x: f.x + 3.5, z: f.z - 9.5, r: 4.2 }, { x: f.x - 8.6, z: f.z - 8.5, r: 3.4 }]),
    ];
  }

  #growth(level) {
    // Trees close by in full, further ones simpler.
    const near = [];
    const far = [];
    const add = (x, z, i, big = 1) => {
      const d = Math.hypot(x - 3, z + 5);
      const list = d < 62 ? near : far;
      const pick = random(i, 4);
      list.push({ x, z, kind: pick < 0.16 ? 'birch' : pick < (d > 110 ? 0.55 : 0.85) ? 'round' : 'pine', size: big * (0.8 + random(i, 5) * 0.6), turn: random(i, 6) * 6, tint: random(i, 7), far: d > 130 });
    };
    for (let i = 0; near.length < 46 && i < 4000; i++) {
      const x = (random(i, 1) - 0.5) * 104;
      const z = (random(i, 2) - 0.5) * 112;
      if (Math.abs(x + 4) < 24 && Math.abs(z - 2) < 24) continue;
      if (wild(x, z, 1.5) && near.every((t) => Math.hypot(t.x - x, t.z - z) > 5)) add(x, z, i);
    }
    for (const [x, z, s] of [[-22, 8, 1.35], [8, 18.5, 1.25], [-4, 22, 1.1], [15, 17, 1]]) add(x, z, near.length, s);
    const many = { low: 600, medium: 900, high: 1500 }[level];
    for (let i = 0; far.length < many && i < 60000; i++) {
      const a = random(i, 11) * Math.PI * 2;
      const r = 66 + random(i, 12) ** 1.4 * 380;
      const x = 3 + Math.cos(a) * r;
      const z = -5 + Math.sin(a) * r;
      const wood = Math.sin(x * 0.021 + 1.3) * Math.sin(z * 0.024 + 0.4) + Math.sin(x * 0.051 - z * 0.043) * 0.45;
      if (wood < 0.32 + random(i, 13) * 0.3 || Math.abs(x - ROAD) < 7) continue;
      if (FARMS.some((f) => Math.max(Math.abs(x - f.x), Math.abs(z - f.z)) < FARM + 4)) continue;
      add(x, z, i, 1.15);
    }
    this.obstacles.push(...near.map((t) => ({ x: t.x, z: t.z, r: 0.75 * t.size })));
    const tints = ['#8fce3f', '#6fb546', '#a9d64a', '#c2d94e', '#f0b04a'].map((c) => new THREE.Color(c));
    const material = leafMaterial();
    const still = leafMaterial(false);
    const plant = (list, geometry, mat, shadow) => {
      if (!list.length) return;
      const m = new THREE.InstancedMesh(geometry, mat, list.length);
      list.forEach((t, i) => {
        this.#dummy.position.set(t.x, height(t.x, t.z) - 0.1, t.z);
        this.#dummy.rotation.set(0, t.turn, 0);
        this.#dummy.scale.setScalar(t.size);
        this.#dummy.updateMatrix();
        m.setMatrixAt(i, this.#dummy.matrix);
        m.setColorAt(i, tints[Math.floor(t.tint * (t.tint > 0.8 ? 5 : 3.7))]);
      });
      m.castShadow = shadow;
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.scene.add(m);
    };
    for (const kind of Object.keys(trees)) {
      plant(near.filter((t) => t.kind === kind), trees[kind].near, material, true);
      plant(far.filter((t) => t.kind === kind && !t.far), trees[kind].mid, still, false);
      plant(far.filter((t) => t.kind === kind && t.far), trees[kind].far, still, false);
    }
    const small = { bush: 46, flower: 210, rock: 20, mushroom: 22 };
    let salt = 100;
    for (const [name, count] of Object.entries(small)) {
      const list = [];
      for (let i = 0; list.length < count && i < 5000; i++) {
        const x = (random(i, salt) - 0.5) * 100;
        const z = (random(i, salt + 1) - 0.5) * 108;
        if (wild(x, z, name === 'bush' ? 0.5 : 0)) list.push({ x, z, turn: i, size: 0.8 + random(i, salt + 2) * 0.7, tint: random(i, salt + 3) });
      }
      salt += 4;
      const m = new THREE.InstancedMesh(props[name], name === 'flower' ? material : still, count);
      const petals = LOOK.flowers.map((c) => new THREE.Color(c));
      list.forEach((t, i) => {
        this.#dummy.position.set(t.x, height(t.x, t.z), t.z);
        this.#dummy.rotation.set(0, t.turn, 0);
        this.#dummy.scale.setScalar(t.size * (name === 'flower' ? 1.3 : 1));
        this.#dummy.updateMatrix();
        m.setMatrixAt(i, this.#dummy.matrix);
        m.setColorAt(i, name === 'flower' ? petals[Math.floor(t.tint * petals.length)] : tints[Math.floor(t.tint * 3)]);
      });
      m.count = list.length;
      m.castShadow = name === 'bush' || name === 'rock';
      m.receiveShadow = true;
      m.frustumCulled = false;
      this.scene.add(m);
    }
    const homes = [[98, 74], [-95, -30], [-80, 75], [40, -130], [-60, -140], [130, -110], [150, 20], [-160, 40], [20, 140], [-20, -210], [95, 170]];
    const houses = new THREE.InstancedMesh(cottage, new THREE.MeshLambertMaterial({ vertexColors: true }), homes.length);
    homes.forEach(([x, z], i) => {
      this.#dummy.position.set(x, height(x, z) - 0.2, z);
      this.#dummy.rotation.set(0, i * 1.7, 0);
      this.#dummy.scale.setScalar(1.1);
      this.#dummy.updateMatrix();
      houses.setMatrixAt(i, this.#dummy.matrix);
    });
    houses.frustumCulled = false;
    this.scene.add(houses);
  }

  #grass(count) {
    const blades = [];
    for (let i = 0; i < 6; i++) {
      const a = i * 2.4;
      const lean = 0.1 + (i % 3) * 0.07;
      const x = Math.cos(a) * 0.09 * (1 + (i % 2));
      const z = Math.sin(a) * 0.09 * (1 + (i % 2));
      const h = 0.2 + (i * 7 % 5) * 0.035;
      const sx = -Math.sin(a) * 0.022;
      const sz = Math.cos(a) * 0.022;
      const mx = x + Math.cos(a) * lean * 0.35;
      const mz = z + Math.sin(a) * lean * 0.35;
      const at = [[x - sx, 0, z - sz], [x + sx, 0, z + sz], [mx - sx * 0.8, h * 0.6, mz - sz * 0.8], [mx + sx * 0.8, h * 0.6, mz + sz * 0.8], [x + Math.cos(a) * lean, h, z + Math.sin(a) * lean]];
      for (const k of [0, 1, 2, 2, 1, 3, 2, 3, 4]) blades.push(...at[k]);
    }
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
    geometry.setAttribute('normal', new THREE.Float32BufferAttribute(blades.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, () => Math.random()), 4));
    geometry.instanceCount = count;
    this.centre = { value: new THREE.Vector2() };
    this.tall = { value: 1 };
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uOpen: this.open, uFree: this.free, uCentre: this.centre, uTime: wind, uHeight: this.tall });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 spot;\nuniform vec2 uCentre;\nuniform float uHeight;\nuniform float uTime;\nvarying vec3 vGrass;\n${landColorGLSL}`)
        .replace('#include <begin_vertex>', `
          vec2 at = spot.xy * ${LAWN.toFixed(1)};
          at = uCentre + mod(at - uCentre + ${(LAWN / 2).toFixed(1)}, ${LAWN.toFixed(1)}) - ${(LAWN / 2).toFixed(1)};
          vec2 field = fieldAt(at);
          float size = uHeight * (0.75 + spot.z * 0.9) * (1.0 - smoothstep(${(LAWN * 0.3).toFixed(1)}, ${(LAWN * 0.49).toFixed(1)}, distance(at, uCentre)));
          size *= (0.55 + noise2(at * 0.35) * 0.8) * (1.0 - pathAt(at)) * (1.0 - field.x) * (1.0 + field.y * 0.9) * (1.0 - farmAt(at).x * 0.8);
          // Trodden down where the desk stands.
          size *= mix(0.25, 1.0, smoothstep(0.7, 1.5, length((at - vec2(${GATE.x.toFixed(1)}, ${GATE.z.toFixed(1)})) * vec2(0.8, 1.0))));
          size *= mix(0.12, 1.0, smoothstep(1.6, 3.0, distance(at, vec2(${CART.x.toFixed(1)}, ${CART.z.toFixed(1)}) + vec2(0.4, 0.7))));
          float turn = spot.w * 6.28;
          vec2 blade = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xz * size;
          float gust = sin(uTime * 1.6 + at.x * 0.35 + at.y * 0.2) * 0.5 + sin(uTime * 3.1 + at.x * 1.1) * 0.2;
          blade += vec2(0.9, 0.3) * gust * position.y * position.y * size * 0.9;
          vec3 transformed = vec3(at.x + blade.x, landHeight(at + blade) + position.y * size - 0.02, at.y + blade.y);
          vGrass = landColor(at) * mix(0.82, 1.45, position.y * 3.0) + vec3(0.05, 0.035, 0.0) * position.y * 3.0;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGrass;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vGrass;')
        // Both sides of a blade take the light of the ground beneath it.
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
    };
    this.grass = new THREE.Mesh(geometry, material);
    this.grass.frustumCulled = false;
    this.grass.receiveShadow = true;
    this.scene.add(this.grass);
  }

  #rain() {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.007, 0, 0, 0.007, 0, 0, 0.007, 0.55, 0, -0.007, 0, 0, 0.007, 0.55, 0, -0.007, 0.55, 0], 3));
    geometry.setAttribute('drop', new THREE.InstancedBufferAttribute(Float32Array.from({ length: DROPS * 3 }, () => Math.random()), 3));
    geometry.instanceCount = DROPS;
    this.drops = new THREE.Mesh(geometry, new THREE.ShaderMaterial({
      uniforms: { uTime: wind, uEye: { value: new THREE.Vector3() }, uAmount: { value: 0 } },
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 drop; uniform float uTime; uniform vec3 uEye; varying float vUp;
        void main() {
          vec3 room = vec3(24.0, 13.0, 24.0);
          vec3 p = drop * room - vec3(0.0, uTime * (15.0 + drop.x * 4.0), 0.0);
          p = uEye + mod(p - uEye, room) - room * vec3(0.5, 0.4, 0.5);
          vec4 view = viewMatrix * vec4(p, 1.0);
          vUp = position.y / 0.55;
          view.xy += position.xy;
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: 'uniform float uAmount; varying float vUp; void main() { gl_FragColor = vec4(0.86, 0.92, 0.96, uAmount * 0.42 * (1.0 - vUp * 0.7)); }',
    }));
    this.drops.frustumCulled = false;
    this.drops.visible = false;
    this.scene.add(this.drops);
  }

  update(dt, camera, focus) {
    this.#time += dt;
    wind.value += dt * tune.wind;
    this.sky.position.copy(camera.position);
    this.mill.userData.spin.rotation.z += dt * (0.9 + this.grey * 2.4) * tune.wind * this.turning;
    this.centre.value.set(focus.x, focus.z);
    this.tall.value = tune.grass;
    this.drops.visible = this.grey > 0.05;
    this.drops.material.uniforms.uEye.value.copy(camera.position);
    this.drops.material.uniforms.uAmount.value = this.grey;
    // Step the shadow with the player in whole metres so its edges stay still.
    this.sun.target.position.set(Math.round(focus.x), 0, Math.round(focus.z));
    this.sun.position.copy(this.sunward).multiplyScalar(140).add(this.sun.target.position);
    for (let i = 0; i < CLOUDS; i++) {
      const a = i * 2.4 + this.#time * 0.0016;
      const far = 520 + (i % 4) * 90;
      this.#dummy.position.set(Math.cos(a) * far, 170 + (i * 53 % 130), Math.sin(a) * far);
      this.#dummy.rotation.set(0, -a - Math.PI / 2, 0);
      this.#dummy.scale.set(1.15, 1, 1).multiplyScalar(26 + (i * 17 % 22));
      this.#dummy.updateMatrix();
      this.clouds.setMatrixAt(i, this.#dummy.matrix);
    }
    this.clouds.instanceMatrix.needsUpdate = true;
  }
}

