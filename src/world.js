// The sky, the weather, the ground, the grass and everything that stands around the ranch.
import * as THREE from 'three';
import { FIELDS, LANDS, FIELD, ROWS, GAP, HOUSE, BARN, MILL, STAND, TRUCK, MAILBOX, HILL, ROAD, FARMS, FARM, height, heightGLSL, pathGLSL, wild, random, CART, TREE } from './place.js';
import { LOOK, glsl, hazeGLSL, noiseGLSL } from './look.js';
import { tune } from './tuning.js';
import { cabin, sign, cloud, reflect, mesh, trees, props, leafMaterial, wind, Scatter } from './models.js';
import { Valley, farmGLSL } from './valley.js';
import { Barn } from './barn.js';
import { gpu } from './gpu.js';
import { windmill, truck, mailbox, stand, fence, cottage, balloon } from './ranch.js';

const skyShader = {
  uniforms: { uSun: { value: new THREE.Vector3() }, uHaze: { value: new THREE.Color() }, uGrey: { value: 0 }, uBow: { value: 0 }, uDusk: { value: 0 }, uFlash: { value: 0 }, uTime: wind },
  side: THREE.BackSide,
  depthWrite: false,
  vertexShader: 'varying vec3 vDirection; void main() { vDirection = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    varying vec3 vDirection;
    uniform vec3 uSun;
    uniform vec3 uHaze;
    uniform float uGrey;
    uniform float uBow;
    uniform float uDusk;
    uniform float uFlash;
    uniform float uSleep; // the color gone out of it, see src/wake.js
    uniform float uTime;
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
      if (uDusk > 0.0) { // a violet evening full of stars
        vec3 night = mix(vec3(0.42, 0.16, 0.42), vec3(0.015, 0.02, 0.10), smoothstep(0.0, 0.55, d.y));
        float land = smoothstep(max(h1, max(h2, h3)) + soft, max(h1, max(h2, h3)) - soft, d.y);
        vec3 far = mix(night, vec3(0.10, 0.08, 0.22), land);
        vec2 grid = vec2(a * 34.0, d.y * 60.0);
        vec2 cell = floor(grid);
        float own = hash21(cell);
        vec2 off = fract(grid) - vec2(0.5) - 0.62 * (vec2(hash21(cell + 3.1), hash21(cell + 9.7)) - 0.5);
        float star = step(0.84, own) * smoothstep(0.05 + 0.13 * hash21(cell + 5.3), 0.0, length(off * vec2(sqrt(max(0.0, 1.0 - d.y * d.y)), 1.0))) * (0.55 + 0.45 * sin(uTime * 2.0 + own * 90.0));
        float milky = smoothstep(0.35, 0.0, abs(dot(d, normalize(vec3(0.7, -0.45, 0.35))))) * noise2(d.xz * 7.0 + d.y * 3.0);
        far += (1.0 - land) * (vec3(1.0, 0.95, 0.85) * star * 1.3 * smoothstep(0.95, 0.7, d.y) + vec3(0.30, 0.16, 0.45) * milky * 0.6);
        color = mix(color, far, uDusk);
      }
      color += vec3(0.55, 0.62, 0.85) * uFlash * (0.4 + 0.6 * d.y);
      gl_FragColor = vec4(mix(color, vec3(dot(color, vec3(0.3, 0.55, 0.15))) * vec3(0.9, 0.9, 0.98), uSleep), 1.0);
      #include <colorspace_fragment>
    }`,
};

// ---- Ground colour, shared by the ground and the grass so they blend ----

const landColorGLSL = `
uniform float uOpen[${FIELDS.length + LANDS.length}];
uniform float uBeds[${ROWS * ROWS}]; // of the first field, which is dug bed by bed
uniform float uSnow;
${heightGLSL}
${pathGLSL}
${noiseGLSL}
${farmGLSL}
float pathAt(vec2 p) { return 1.0 - smoothstep(0.9, 1.5, pathDistance(p) + noise2(p * 1.3) * 0.7 - 0.35); }
// How much a spot is dug, and how much it has gone wild.
vec2 fieldAt(vec2 p) {
  vec2 found = vec2(0.0);
  ${FIELDS.map(([x, z], i) => (i ? '' : `{
    vec2 at = p - vec2(${x.toFixed(1)}, ${z.toFixed(1)});
    if (max(abs(at.x), abs(at.y)) < ${(FIELD + 0.6).toFixed(1)}) {
      float dug = 0.0;
      for (int k = 0; k < ${ROWS * ROWS}; k++) {
        vec2 bed = (vec2(float(k % ${ROWS}), float(k / ${ROWS})) - ${((ROWS - 1) / 2).toFixed(1)}) * ${GAP.toFixed(2)};
        float d = max(abs(at.x - bed.x), abs(at.y - bed.y)) - ${(GAP / 2 + 0.3).toFixed(2)};
        dug = max(dug, uBeds[k] * (1.0 - smoothstep(-0.25, 0.15, d + noise2(p * 2.1) * 0.35 - 0.17)));
      }
      float d = max(abs(at.x), abs(at.y)) - ${FIELD.toFixed(1)};
      float in_ = 1.0 - smoothstep(-0.25, 0.15, d + noise2(p * 2.1) * 0.35 - 0.17);
      found += vec2(dug, max(0.0, in_ - dug));
    }
  }`)).join('')}
  ${FIELDS.map(([x, z], i) => !i ? '' : `{ float d = max(abs(p.x - ${x.toFixed(1)}), abs(p.y - ${z.toFixed(1)})) - ${FIELD.toFixed(1)}; float in_ = 1.0 - smoothstep(-0.25, 0.15, d + noise2(p * 2.1) * 0.35 - 0.17); found += vec2(uOpen[${i}], 1.0 - uOpen[${i}]) * in_; }`).join('\n  ')}
  ${LANDS.map(([x, z], i) => `{ float d = max(abs(p.x - ${x.toFixed(1)}), abs(p.y - ${z.toFixed(1)})) - ${FIELD.toFixed(1)}; float in_ = 1.0 - smoothstep(-0.25, 0.15, d + noise2(p * 2.1) * 0.35 - 0.17); float open = uOpen[${FIELDS.length + i}]; found += vec2(open, (1.0 - open) * uFree[${i}]) * in_; }`).join('\n  ')}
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
const CELLS = 6; // patches along each side, so that those out of sight can be left out
const CELL = LAWN / CELLS;
// The land's colours are painted once into a map of this many metres, which the ground and the grass then read.
const MAP = { x: 0, z: -12, size: 132, pixels: 2048 };
const landMapGLSL = `
uniform sampler2D uLand;
uniform sampler2D uLawn;
vec2 mapAt(vec2 p) { return (p - vec2(${MAP.x.toFixed(1)}, ${MAP.z.toFixed(1)})) / ${MAP.size.toFixed(1)} + 0.5; }
bool onMap(vec2 uv) { return uv.x > 0.002 && uv.y > 0.002 && uv.x < 0.998 && uv.y < 0.998; }`;
const lawnGLSL = `
// How tall the grass stands, and how trodden the spot is.
vec2 lawnAt(vec2 at) {
  vec2 field = fieldAt(at);
  float path = pathAt(at);
  float size = (0.55 + noise2(at * 0.35) * 0.8) * (1.0 - path) * (1.0 - field.x) * (1.0 + field.y * 0.9) * (1.0 - farmAt(at).x * 0.8);
  // Trodden down where the seed cart stands.
  size *= mix(0.12, 1.0, smoothstep(1.6, 3.0, distance(at, vec2(${CART.x.toFixed(1)}, ${CART.z.toFixed(1)}) + vec2(0.4, 0.7))));
  size *= mix(0.1, 1.0, smoothstep(0.7, 1.6, distance(at, vec2(${TREE.x.toFixed(1)}, ${TREE.z.toFixed(1)}))));
  return vec2(size, path);
}
// Snow settles in drifts, not on the paths or the dug soil.
vec3 snowOn(vec3 color, vec2 p, float bare) {
  if (uSnow <= 0.0) return color;
  float drift = smoothstep(1.0 - uSnow, 1.35 - uSnow, noise2(p * 0.45) * 0.55 + noise2(p * 1.9) * 0.3 + 0.3);
  return mix(color, vec3(0.80, 0.87, 0.97), drift * 0.85 * (1.0 - bare));
}`;
const SPHERE = new THREE.Sphere();
const VIEW = new THREE.Matrix4();
const CLOUDS = 13;
const DROPS = 1400;

export class World {
  beds = { value: Array(ROWS * ROWS).fill(0) }; // the same for each bed of the first field
  open = { value: [...FIELDS, ...LANDS].map(() => 0) }; // 0 while a field is wild, 1 once cleared
  free = { value: FARMS.map(() => 0) }; // 1 once a neighboring farm is home
  turning = 1; // the windmill
  grey = 0; // 1 in the rain
  snow = 0; // 1 while it snows; lies on the ground
  dusk = 0; // 1 under the falling stars
  gold = 0; // 1 in the light above the clouds, see src/heaven.js
  ground = 0; // how high the ground is that shadows fall on
  flash = 0; // of lightning
  white = { value: 0 };
  land = { value: null };
  lawn = { value: null };
  frustum = new THREE.Frustum();
  scatters = [];
  #frames = 0;
  bow = 0;
  far = 420; // how far you can see
  #dummy = new THREE.Object3D();
  #time = 0;
  #sunColor = new THREE.Color();

  constructor(scene, renderer, level) {
    this.scene = scene;
    this.renderer = renderer;
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), gpu?.skyMaterial(skyShader.uniforms) ?? new THREE.ShaderMaterial(skyShader));
    this.sky.renderOrder = 5; // last, so nothing hidden is coloured in
    this.sky.frustumCulled = false;
    this.sunward = this.sky.material.uniforms.uSun.value;
    scene.fog = new THREE.Fog(tune.hazeColor, 60, 400);
    this.fill = new THREE.HemisphereLight(LOOK.fillSky, LOOK.fillGround);
    this.sun = new THREE.DirectionalLight();
    this.relight();

    if (gpu) reflect(gpu.surroundings(renderer, this.sky));
    else {
      const surroundings = new THREE.Scene();
      surroundings.add(this.sky);
      const generator = new THREE.PMREMGenerator(renderer);
      reflect(generator.fromScene(surroundings, 0.02, 1, 2000).texture);
      generator.dispose();
    }
    scene.add(this.sky);

    Object.assign(this.sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 260 });
    this.sun.shadow.normalBias = 0.1;
    this.sun.shadow.bias = -0.0015;
    this.sun.shadow.radius = 3;
    scene.add(this.fill, this.sun, this.sun.target);

    this.clouds = new THREE.InstancedMesh(cloud, new THREE.MeshLambertMaterial({ vertexColors: true, fog: false, emissive: LOOK.cloud[0], emissiveIntensity: 0.55 }), CLOUDS);
    this.clouds.frustumCulled = false;
    scene.add(this.clouds);

    this.#paintLand();
    this.#ground();
    this.#buildings();
    this.#growth(level);
    this.#grass(17000);
    this.#rain();
  }

  relight() {
    const up = THREE.MathUtils.degToRad(tune.sunHeight);
    this.sunward.set(-0.86 * Math.cos(up), Math.sin(up), 0.51 * Math.cos(up)).normalize();
    this.#sunColor.set(tune.hazeColor).lerp(new THREE.Color('#aab4b8'), Math.min(1, this.grey) * 0.8).lerp(new THREE.Color('#ffdca4'), this.gold * 0.8).lerp(new THREE.Color('#4b3a72'), this.dusk);
    this.white.value = this.snow;
    const { uniforms } = this.sky.material;
    uniforms.uHaze.value.copy(this.#sunColor);
    uniforms.uGrey.value = this.grey;
    uniforms.uDusk.value = this.dusk;
    uniforms.uFlash.value = this.flash;
    uniforms.uBow.value = this.bow;
    this.scene.fog.color.copy(this.#sunColor);
    this.scene.fog.near = this.far * tune.hazeStart * (1 - this.grey * 0.6);
    this.scene.fog.far = this.far * (1 - this.grey * 0.45);
    this.sun.color.set(tune.sunColor).lerp(new THREE.Color('#ffc987'), this.gold).lerp(new THREE.Color('#9fb0ff'), this.dusk);
    this.sun.intensity = tune.sunPower * (1 - Math.min(1, this.grey) * 0.75) * (1 - this.dusk * 0.62) + this.flash * 3.5;
    this.fill.intensity = tune.shade * (1 - this.grey * 0.12) * (1 - this.dusk * 0.25) + this.flash * 1.2;
    this.fill.color.set(LOOK.fillSky).lerp(new THREE.Color('#ffe3c4'), this.gold).lerp(new THREE.Color('#8a7be0'), this.dusk);
    if (this.clouds) this.clouds.material.emissiveIntensity = 0.55 * (1 - this.dusk * 0.85) * (1 - Math.max(0, this.grey - 0.4) * 0.4);
  }

  #paintLand() {
    const paper = () => {
      const target = new THREE.WebGLRenderTarget(MAP.pixels, MAP.pixels, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
      target.texture.anisotropy = 4;
      return target;
    };
    gpu?.followLand(this);
    const brush = (result, name) => gpu?.brushMaterial(name, MAP) ?? new THREE.ShaderMaterial({
      uniforms: { uOpen: this.open, uBeds: this.beds, uFree: this.free, uSnow: { value: 0 } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: `varying vec2 vAt;\n${landColorGLSL}\n${lawnGLSL}\nvoid main() { vec2 p = (vAt - 0.5) * ${MAP.size.toFixed(1)} + vec2(${MAP.x.toFixed(1)}, ${MAP.z.toFixed(1)}); gl_FragColor = ${result}; }`,
    });
    this.sheets = [[paper(), brush('vec4(landColor(p), fieldAt(p).x)', 'land'), this.land], [paper(), brush('vec4(lawnAt(p), 0.0, 1.0)', 'lawn'), this.lawn]];
    this.easel = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.sheets[0][1]);
    this.easel.frustumCulled = false;
    for (const [target, , uniform] of this.sheets) uniform.value = target.texture;
    this.painted = '';
  }

  // Paints the map again once a field is cleared or a farm comes home; every few frames while it is still changing.
  #repaint() {
    const now = [...this.open.value, ...this.beds.value, ...this.free.value].map((v) => v.toFixed(2)).join();
    if (now === this.painted || (this.painted && this.#frames % 5)) return;
    this.painted = now;
    const { renderer } = this;
    const camera = new THREE.OrthographicCamera();
    for (const [target, brush] of this.sheets) {
      this.easel.material = brush;
      renderer.setRenderTarget(target);
      renderer.render(this.easel, camera);
    }
    renderer.setRenderTarget(null);
  }

  #ground() {
    const geometry = new THREE.PlaneGeometry(1100, 1100, 190, 190).rotateX(-Math.PI / 2);
    // Finer in the middle, where the hill and the paths are.
    const { position } = geometry.attributes;
    for (let i = 0; i < position.count; i++) for (const get of ['X', 'Z']) {
      const v = position[`get${get}`](i) / 550;
      position[`set${get}`](i, 550 * (v * 0.32 + v * v * v * 0.68));
    }
    const material = gpu?.groundMaterial({ map: MAP, ...this }) ?? new THREE.MeshLambertMaterial();
    if (!gpu) material.onBeforeCompile = (shader) => {
      shader.uniforms.uOpen = this.open;
      shader.uniforms.uBeds = this.beds;
      shader.uniforms.uFree = this.free;
      Object.assign(shader.uniforms, { uSnow: this.white, uLand: this.land, uLawn: this.lawn });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vLand;\n${heightGLSL}`)
        .replace('#include <beginnormal_vertex>', `
          vec2 land = position.xz;
          vec3 objectNormal = normalize(vec3(
            landHeight(land - vec2(1.0, 0.0)) - landHeight(land + vec2(1.0, 0.0)), 2.0,
            landHeight(land - vec2(0.0, 1.0)) - landHeight(land + vec2(0.0, 1.0))));`)
        .replace('#include <begin_vertex>', 'vLand = land;\nvec3 transformed = vec3(position.x, landHeight(land), position.z);');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\nvarying vec2 vLand;\n${landColorGLSL}\n${landMapGLSL}\n${lawnGLSL}`)
        .replace('#include <color_fragment>', `
          float off = length(vViewPosition);
          float close = 1.0 - smoothstep(15.0, 80.0, off);
          vec2 uv = mapAt(vLand);
          vec4 land = texture2D(uLand, uv);
          float path = texture2D(uLawn, uv).g;
          if (!onMap(uv)) { land = vec4(landColor(vLand), 0.0); path = pathAt(vLand); }
          float dug = land.a;
          float furrow = 0.5 + 0.5 * sin(vLand.y * 3.6960 + 0.9);
          diffuseColor.rgb = snowOn(land.rgb, vLand, max(path, dug));
          if (close > 0.0) diffuseColor.rgb *= 1.0 + (noise2(vLand * 3.1) * 0.6 + noise2(vLand * 9.0) * 0.4 - 0.5) * 0.3 * close;
          diffuseColor.rgb *= mix(1.0, 0.8 + furrow * 0.3, dug);
          // Crumbs of soil close up.
          float bare = max(dug, path * 0.35);
          if (off < 18.0 && bare > 0.0) {
            float crumbs = noise2(vLand * 13.0) * 0.45 + noise2(mat2(0.8, 0.6, -0.6, 0.8) * vLand * 31.0) * 0.35 + noise2(mat2(0.6, 0.8, -0.8, 0.6) * vLand * 70.0) * 0.2;
            diffuseColor.rgb *= 1.0 + (smoothstep(0.25, 0.75, crumbs) - 0.55) * 0.75 * bare * (1.0 - smoothstep(3.0, 18.0, off));
          }`);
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
    this.barn = new Barn();
    this.scene.add(this.barn);
    this.mill = put(windmill(), MILL, 0.7);
    put(truck(), TRUCK, 0.35);
    put(mailbox(), MAILBOX, -0.5);
    this.stand = put(stand(), STAND, Math.PI / 2);
    this.stand.updateMatrixWorld();
    this.stalls = [5.6, -5.6, 0].map((d) => ({ x: STAND.x + 1, z: STAND.z + d, r: 0 })); // in the way once they are built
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
    this.scatters.push(new Scatter(this.scene, fence, new THREE.MeshLambertMaterial({ vertexColors: true }), rails.map(([x, z, turn]) => this.#place(x, height(x, z), z, turn, 1)), { shade: fence }));

    this.obstacles = [
      { ...HOUSE, r: 4.2 }, ...this.barn.blocks, { ...MILL, r: 1.6 }, { x: TRUCK.x, z: TRUCK.z + 1.1, r: 1.35 }, { x: TRUCK.x - 0.3, z: TRUCK.z - 1.1, r: 1.35 },
      { ...MAILBOX, r: 0.5 }, ...[-4.4, -3.5, -2, -1, 0, 1, 2, 3.5, 4.4].map((d) => ({ x: STAND.x + 0.65, z: STAND.z + d, r: 0.95 })), { x: HILL.x, z: HILL.z, r: 1.5 }, ...this.stalls,
      ...FARMS.flatMap((f) => [{ x: f.x + 3.5, z: f.z - 9.5, r: 4.2 }, { x: f.x - 8.6, z: f.z - 8.5, r: 3.4 }]),
    ];
  }

  #place(x, y, z, turn, size, color) {
    this.#dummy.position.set(x, y, z);
    this.#dummy.rotation.set(0, turn, 0);
    this.#dummy.scale.setScalar(size);
    this.#dummy.updateMatrix();
    return { matrix: this.#dummy.matrix.clone(), color };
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
    const plant = (list, geometry, mat, shade) => {
      if (!list.length) return;
      this.scatters.push(new Scatter(this.scene, geometry, mat, list.map((t) => this.#place(t.x, height(t.x, t.z) - 0.1, t.z, t.turn, t.size, tints[Math.floor(t.tint * (t.tint > 0.8 ? 5 : 3.7))])), { shade }));
    };
    for (const kind of Object.keys(trees)) {
      plant(near.filter((t) => t.kind === kind), trees[kind].near, material, trees[kind].mid);
      plant(far.filter((t) => t.kind === kind && !t.far), trees[kind].mid, still);
      plant(far.filter((t) => t.kind === kind && t.far), trees[kind].far, still);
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
      const petals = LOOK.flowers.map((c) => new THREE.Color(c));
      const places = list.map((t) => this.#place(t.x, height(t.x, t.z), t.z, t.turn, t.size * (name === 'flower' ? 1.3 : 1), name === 'flower' ? petals[Math.floor(t.tint * petals.length)] : tints[Math.floor(t.tint * 3)]));
      this.scatters.push(new Scatter(this.scene, props[name], name === 'flower' ? material : still, places, { shade: ['bush', 'rock'].includes(name) ? props[name] : undefined, reach: { flower: 45, mushroom: 24, rock: 80 }[name] }));
    }
    const homes = [[98, 74], [-95, -30], [-80, 75], [40, -130], [-60, -140], [130, -110], [150, 20], [-160, 40], [20, 140], [-20, -210], [95, 170]];
    this.scatters.push(new Scatter(this.scene, cottage, new THREE.MeshLambertMaterial({ vertexColors: true }), homes.map(([x, z], i) => this.#place(x, height(x, z) - 0.2, z, i * 1.7, 1.1))));
  }

  #grass(count) {
    const blades = [];
    const index = [];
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
      for (const corner of at) blades.push(...corner);
      for (const k of [0, 1, 2, 2, 1, 3, 2, 3, 4]) index.push(i * 5 + k);
    }
    this.centre = { value: new THREE.Vector2() };
    this.tall = { value: 1 };
    const material = gpu?.grassMaterial({ map: MAP, ...this, wind, cell: CELL, reach: [LAWN * 0.29, LAWN / 2 - CELL / 2] }) ?? new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    if (!gpu) material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, { uOpen: this.open, uBeds: this.beds, uFree: this.free, uSnow: this.white, uLand: this.land, uLawn: this.lawn, uCentre: this.centre, uTime: wind, uHeight: this.tall });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\nattribute vec4 spot;\nuniform vec2 uCentre;\nuniform float uHeight;\nuniform float uTime;\nvarying vec3 vGrass;\n${landColorGLSL}\n${landMapGLSL}\n${lawnGLSL}`)
        .replace('#include <begin_vertex>', `
          vec2 at = modelMatrix[3].xz + spot.xy * ${CELL.toFixed(4)};
          vec2 uv = mapAt(at);
          vec4 land = textureLod(uLand, uv, 0.0);
          vec2 lawn = textureLod(uLawn, uv, 0.0).xy;
          if (!onMap(uv)) { land = vec4(landColor(at), 0.0); lawn = lawnAt(at); }
          float size = uHeight * (0.75 + spot.z * 0.9) * (1.0 - smoothstep(${(LAWN * 0.29).toFixed(1)}, ${(LAWN / 2 - CELL / 2).toFixed(1)}, distance(at, uCentre))) * lawn.x;
          float turn = spot.w * 6.28;
          vec2 blade = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * position.xz * size;
          float gust = sin(uTime * 1.6 + at.x * 0.35 + at.y * 0.2) * 0.5 + sin(uTime * 3.1 + at.x * 1.1) * 0.2;
          blade += vec2(0.9, 0.3) * gust * position.y * position.y * size * 0.9;
          vec3 transformed = vec3(at.x + blade.x, landHeight(at + blade) + position.y * size - 0.02, at.y + blade.y) - modelMatrix[3].xyz;
          vGrass = snowOn(land.rgb, at, lawn.y) * mix(0.82, 1.45, position.y * 3.0) + vec3(0.05, 0.035, 0.0) * position.y * 3.0;`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vGrass;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vGrass;')
        // Both sides of a blade take the light of the ground beneath it.
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);');
    };
    const position = new THREE.Float32BufferAttribute(blades, 3);
    const normal = new THREE.Float32BufferAttribute(blades.map((_, i) => Number(i % 3 === 1)), 3);
    this.each = Math.round(count / CELLS ** 2);
    this.patches = Array.from({ length: CELLS ** 2 }, () => {
      const geometry = new THREE.InstancedBufferGeometry();
      geometry.setIndex(index);
      geometry.setAttribute('position', position);
      geometry.setAttribute('normal', normal);
      geometry.setAttribute('spot', new THREE.InstancedBufferAttribute(Float32Array.from({ length: this.each * 4 }, () => Math.random()), 4));
      geometry.instanceCount = this.each;
      const patch = new THREE.Mesh(geometry, material);
      patch.frustumCulled = false;
      patch.receiveShadow = true;
      this.scene.add(patch);
      return patch;
    });
  }

  #rain() {
    const geometry = new THREE.InstancedBufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute([-0.007, 0, 0, 0.007, 0, 0, 0.007, 0.55, 0, -0.007, 0, 0, 0.007, 0.55, 0, -0.007, 0.55, 0], 3));
    geometry.setAttribute('drop', new THREE.InstancedBufferAttribute(Float32Array.from({ length: DROPS * 3 }, () => Math.random()), 3));
    geometry.instanceCount = DROPS;
    const uniforms = { uTime: wind, uEye: { value: new THREE.Vector3() }, uAmount: { value: 0 }, uSnow: { value: 0 } };
    this.drops = new THREE.Mesh(geometry, gpu?.rainMaterial(uniforms) ?? new THREE.ShaderMaterial({
      uniforms,
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      vertexShader: `attribute vec3 drop; uniform float uTime; uniform vec3 uEye; uniform float uSnow; varying float vUp; varying vec2 vAt;
        void main() {
          vec3 room = vec3(24.0, 13.0, 24.0);
          vec3 p = drop * room - vec3(0.0, uTime * mix(15.0 + drop.x * 4.0, 1.5 + drop.x, uSnow), 0.0);
          p.xz += uSnow * vec2(sin(uTime * 0.9 + drop.y * 40.0), cos(uTime * 0.7 + drop.x * 40.0)) * 0.6;
          p = uEye + mod(p - uEye, room) - room * vec3(0.5, 0.4, 0.5);
          vec4 view = viewMatrix * vec4(p, 1.0);
          vUp = position.y / 0.55;
          vAt = vec2(position.x / 0.007, position.y / 0.275 - 1.0);
          view.xy += mix(position.xy, vAt * (0.022 + drop.z * 0.022), uSnow);
          gl_Position = projectionMatrix * view;
        }`,
      fragmentShader: 'uniform float uAmount; uniform float uSnow; varying float vUp; varying vec2 vAt; void main() { gl_FragColor = mix(vec4(0.86, 0.92, 0.96, uAmount * 0.42 * (1.0 - vUp * 0.7)), vec4(1.0, 1.0, 1.0, uAmount * smoothstep(1.0, 0.35, length(vAt))), uSnow); }',
    }));
    this.drops.frustumCulled = false;
    this.drops.visible = false;
    this.scene.add(this.drops);
  }

  // `share` of the grass to draw.
  detail(share) { for (const { geometry } of this.patches) geometry.instanceCount = Math.round(this.each * share); }

  #mow(focus, eye) {
    this.patches.forEach((patch, i) => {
      // Each patch jumps ahead as a whole once it falls behind the player.
      const wrap = (k, c) => { const at = k * CELL; return at + Math.round((c - CELL / 2 - at) / LAWN) * LAWN; };
      const { position } = patch;
      position.set(wrap(i % CELLS, focus.x), 0, wrap(Math.floor(i / CELLS), focus.z));
      SPHERE.center.set(position.x + CELL / 2, height(position.x + CELL / 2, position.z + CELL / 2), position.z + CELL / 2);
      SPHERE.radius = CELL * 0.75 + 0.5;
      patch.visible = eye.y - SPHERE.center.y < 40 && Math.hypot(SPHERE.center.x - focus.x, SPHERE.center.z - focus.z) < LAWN / 2 + 2 && this.frustum.intersectsSphere(SPHERE);
    });
  }

  // What the camera can see. Call it once the camera stands where it will be drawn from.
  look(camera) {
    camera.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(VIEW.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    return this.frustum;
  }

  update(dt, camera, focus) {
    this.#time += dt;
    this.#frames++;
    this.#repaint();
    for (const scatter of this.scatters) scatter.update(this.frustum, camera.position);
    this.#mow(focus, camera.position);
    wind.value += dt * tune.wind;
    this.sky.position.copy(camera.position);
    this.mill.userData.spin.rotation.z += dt * (0.9 + this.grey * 2.4) * tune.wind * this.turning;
    this.centre.value.set(focus.x, focus.z);
    this.tall.value = tune.grass;
    // Snow falls softly; rain only starts once the last flakes are gone.
    const snowing = this.snow > 0.05 && this.snowing;
    const amount = snowing ? Math.min(1, this.snow * 2) : Math.min(1, this.grey);
    this.drops.visible = amount > 0.05 && (snowing || this.raining);
    this.drops.material.uniforms.uSnow.value = Number(snowing);
    this.drops.material.uniforms.uEye.value.copy(camera.position);
    this.drops.material.uniforms.uAmount.value = amount;
    // Step the shadow with the player in whole metres so its edges stay still.
    this.sun.target.position.set(Math.round(focus.x), this.ground, Math.round(focus.z));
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

