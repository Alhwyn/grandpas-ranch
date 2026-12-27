// The WebGPU version of the picture. src/gpu.js loads it only where it can run. The game asks it for its materials
// (src/models.js, src/produce.js, src/beast.js, src/valley.js, src/world.js, src/air.js) and it draws them to look the
// same as the WebGL ones. Every material ends by turning its light into the screen's colors itself, as WebGL does, so
// nothing needs a second pass over the whole picture.
import * as THREE from 'three';
import { WebGPURenderer, NodeMaterial, MeshStandardNodeMaterial, MeshLambertNodeMaterial, MeshBasicNodeMaterial, PMREMGenerator } from 'three/webgpu';
import {
  Fn, uniform, renderGroup, wgsl, wgslFn, attribute, varying, texture, vec2, vec3, vec4, float, step, mix,
  positionGeometry, normalGeometry, normalLocal, positionLocal, positionWorld, positionView, positionViewDirection, normalView, normalViewGeometry, normalWorldGeometry, transformNormalToView,
  cameraPosition, cameraViewMatrix, cameraProjectionMatrix, modelWorldMatrix, modelViewMatrix, diffuseColor, instanceColor, referenceAttribute, screenUV, uv,
  neutralToneMapping, sRGBTransferOETF,
} from 'three/tsl';
import * as code from './wgsl.js';

export { PumpkinCloud } from './pumpkins.js';

const { Vector2, Vector3, Vector4, Matrix4, Color } = THREE;
const lib = (...names) => names.map((name) => wgsl(code[name]));
const basics = wgsl(code.basics);
// Calls the last function in a piece of code from wgsl.js.
const call = (text, ...before) => {
  const at = text.lastIndexOf('\nfn ');
  const rest = text.slice(0, at);
  return wgslFn(text.slice(at + 1), [basics, ...before, ...(rest.trim() ? [wgsl(rest)] : [])]);
};

// ---- What every material shares: set once before each picture ----

const shared = (value) => uniform(value).setGroup(renderGroup);
const sun = shared(new Vector3()); // towards it
const glare = shared(new Color()); // its color times its strength
const hazeColor = shared(new Color());
const hazeReach = shared(new Vector2(60, 400));
const wakeAt = shared(new Vector4(0, 0, 1e4, 0));
const vale = shared(new Vector4());
const more = shared(new Vector2()); // the ring's light, and the fifth farm
const exposure = shared(1);
const live = []; // uniforms that follow a { value } of the game's
function follow(source, first = source.value) {
  const node = shared(first?.clone?.() ?? first);
  live.push(first?.copy ? () => node.value.copy(source.value) : () => { node.value = source.value; });
  return node;
}
// Two lists of numbers for the ground, packed in fours: see `land` in wgsl.js.
const lists = { open: shared(new Matrix4()), beds: shared(new Matrix4()) };
export function followLand({ open, beds, free }) {
  live.push(() => {
    open.value.forEach((v, i) => { lists.open.value.elements[i] = v; });
    free.value.forEach((v, i) => { lists.open.value.elements[open.value.length + i] = v; });
    beds.value.forEach((v, i) => { lists.beds.value.elements[i] = v; });
  });
}

const intoAir = call(code.air, ...lib('haze'));
const plain = NodeMaterial.prototype.setupOutput;
NodeMaterial.prototype.setupOutput = function setupOutput(builder, light) {
  if (builder.renderer.getRenderTarget() !== null || this.userData.raw) return plain.call(this, builder, light);
  const toned = this.toneMapped ? neutralToneMapping(light.rgb, exposure) : light.rgb;
  let color = sRGBTransferOETF(toned);
  if (this.fog && builder.fogNode) color = intoAir(color, positionWorld, cameraPosition, sun, hazeColor, hazeReach, wakeAt, vale, more);
  return vec4(color, light.a);
};

// ---- The renderer, with the parts of WebGLRenderer that the game uses ----

const flats = new Map();
// A color that reaches the screen as it is.
const flat = (color) => {
  const key = color.getHex();
  if (!flats.has(key)) { const { r, g, b } = color.clone().convertLinearToSRGB(); flats.set(key, new Color().setRGB(r, g, b, THREE.LinearSRGBColorSpace)); }
  return flats.get(key);
};
const suns = new WeakMap();
function sunOf(scene) {
  let found = suns.get(scene);
  if (!found?.parent) {
    const all = [];
    scene.traverse((o) => { if (o.isDirectionalLight) all.push(o); });
    found = all.find((o) => o.castShadow) ?? all[0];
    if (found) suns.set(scene, found);
  }
  return found;
}
const a = new Vector3();
const b = new Vector3();
let now = null; // where the land is awake, see src/wake.js
export const wakeUp = (wake) => { now = wake; };

export async function createRenderer({ device, canvas, antialias }) {
  const renderer = new WebGPURenderer({ device, canvas, antialias, alpha: true });
  await renderer.init();
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // see setupOutput above
  const { render, setClearColor } = renderer;
  renderer.setClearColor = (color, alpha) => setClearColor.call(renderer, flat(new Color(color)), alpha);
  renderer.render = (scene, camera) => {
    if (renderer.getRenderTarget() !== null || !scene.isScene) { for (const one of live) one(); render.call(renderer, scene, camera); return; }
    const light = sunOf(scene);
    if (light) {
      light.updateWorldMatrix(true, false);
      light.target.updateWorldMatrix(true, false);
      sun.value.subVectors(a.setFromMatrixPosition(light.matrixWorld), b.setFromMatrixPosition(light.target.matrixWorld)).normalize();
      glare.value.copy(light.color).multiplyScalar(light.intensity);
      if (light.castShadow) {
        light.shadow.autoUpdate = false;
        if (renderer.shadowsDue) light.shadow.needsUpdate = true;
      }
    } else { sun.value.set(0, 0, 0); glare.value.setRGB(0, 0, 0); }
    renderer.shadowsDue = false;
    if (scene.fog) { hazeColor.value.copy(scene.fog.color); hazeReach.value.set(scene.fog.near, scene.fog.far); }
    if (now) {
      wakeAt.value.set(now.x, now.z, now.reach, now.grey);
      vale.value.set(...now.vale);
      more.value.set(now.ring, now.vale[4]);
    }
    exposure.value = renderer.toneMappingExposure;
    for (const one of live) one();
    const { background } = scene;
    if (background?.isColor) scene.background = flat(background);
    render.call(renderer, scene, camera);
    scene.background = background;
  };
  return renderer;
}

// Draws the sky into the map that shiny things reflect.
export function surroundings(renderer, sky) {
  const scene = new THREE.Scene();
  const copy = new THREE.Mesh(sky.geometry, skyMaterial(sky.material.uniforms, true));
  scene.add(copy);
  const generator = new PMREMGenerator(renderer);
  const { texture: map } = generator.fromScene(scene, 0.02, 1, 2000);
  generator.dispose();
  return map;
}

// ---- Materials ----

const eye = positionViewDirection;
const toSun = cameraViewMatrix.mul(vec4(sun, 0)).xyz;
const far = positionView.length();
// The first instances' place, for things that sway or differ by where they stand.
const origin = Fn((_, builder) => (builder.object.isInstancedMesh ? referenceAttribute('instanceMatrix', 'mat4').element(3).xyz : vec3(0)))();
// Moves the points before bones and instances do.
const grow = (material, node) => {
  const { setupPosition } = material;
  material.setupPosition = function setup(builder) { positionLocal.assign(node(builder)); return setupPosition.call(this, builder); };
};

const pores = call(code.pores);
const plates = call(code.plates);
const tilted = call(code.tilt);
const cropLib = lib('crop');
const from = (all, name, libs) => {
  const at = all.indexOf(`fn ${name}(`);
  const end = all.indexOf('\n}', at) + 2;
  return wgslFn(all.slice(at, end), [basics, ...libs]);
};
const cropMarks = from(code.crop, 'cropMarks', []);
const cropColor = from(code.crop, 'cropColor', []);
const cropGlow = from(code.crop, 'cropGlow', []);
const hairColor = from(code.hair, 'hairColor', []);
const hairLean = from(code.hair, 'hairLean', []);

const own = positionGeometry;
const base = attribute('color', 'vec3');

// See skinMaterial in src/models.js. `kind` is a crop ({ sway }), fur ({ longest, hairs, cover }) or 'scales'.
// `seat` puts each of many where a list on the graphics card says ({ at, turn, size }).
export function skinMaterial({ crop, fur, scales, seat, wind, ...settings }) {
  const material = new MeshStandardNodeMaterial({ vertexColors: false, envMapIntensity: 0.4, ...settings });
  const skin = attribute('skin', 'vec3');
  const close = fur ? float(0) : far.smoothstep(1.5, 7).oneMinus();
  const much = skin.y.mul(close);
  const tall = fur ? float(0.5) : (scales ? plates : pores)(own, much);
  let color = base;
  let glow = null;
  let normal = null;
  if (crop) {
    const time = follow(wind);
    const luck = attribute('luck', 'float');
    const spot = varying(own.add(origin));
    const told = cropMarks(own, luck, normalWorldGeometry.y);
    color = cropColor(color, luck, spot, own, time, told);
    glow = cropGlow(diffuseColor.rgb, luck, spot, own, time, told, normalView, eye, toSun);
    if (crop.sway) grow(material, () => positionGeometry.add(vec3(time.mul(1.7).add(origin.x).add(origin.z.mul(0.6)).sin().mul(0.035).mul(own.y).mul(own.y), 0, 0)));
  }
  if (seat) {
    const spun = (v) => { const twice = seat.turn.xyz.cross(v).mul(2); return v.add(twice.mul(seat.turn.w)).add(seat.turn.xyz.cross(twice)); };
    grow(material, () => { normalLocal.assign(spun(normalGeometry)); return spun(positionGeometry.sub(vec3(0, 0.25, 0))).mul(seat.at.w).mul(seat.size).add(seat.at.xyz); });
  }
  if (fur) {
    const comb = attribute('comb', 'vec4'); // and how long the hair is
    const layer = attribute('layer', 'float');
    const { hairs = 470, cover = 1, longest } = fur;
    grow(material, () => positionGeometry.add(normalGeometry.normalize().mul(layer).mul(layer.mul(-0.35).add(1)).add(comb.xyz.mul(layer).mul(layer).mul(0.75)).mul(comb.w).mul(longest)));
    const across = positionView.x.dFdx().abs().min(positionView.y.dFdy().abs());
    color = hairColor(color, own, layer, comb.w, across, float(hairs), float(cover));
    normal = normalView.add(hairLean(own, across, float(hairs)).mul(0.55)).normalize();
    glow = diffuseColor.rgb.mul(normalView.dot(eye).clamp().oneMinus().pow(2)).mul(layer).mul(0.35);
  } else normal = tilted(positionView, normalView, tall, much.mul(scales ? 0.0024 : 0.0011));
  material.colorNode = color.mul(tall.sub(0.5).mul(scales ? 0.55 : 0.26).mul(much).add(1));
  material.roughnessNode = mix(0.95, 0.22, skin.x).add(tall.oneMinus().sub(0.5).mul(0.22).mul(much)).clamp(0.12, 1);
  material.normalNode = normal;
  const behind = normalView.negate().dot(toSun).max(0);
  const rim = normalView.dot(eye).clamp().oneMinus().pow(3);
  const light = diffuseColor.rgb.mul(glare).mul(skin.z).mul(behind.mul(0.16).add(eye.negate().dot(toSun).max(0).pow(3).mul(0.12)))
    .add(diffuseColor.rgb.add(skin.x.mul(0.12)).mul(rim).mul(0.45).mul(skin.x));
  material.emissiveNode = glow ? light.add(glow) : light;
  return material;
}

const leafColor = call(code.leaf);
export function leafMaterial(sway, wind) {
  const material = new MeshLambertNodeMaterial();
  const leaf = attribute('leaf', 'float');
  const tone = origin.xz.mul(7).floor().dot(vec2(12.99, 78.23)).sin().mul(43758.5).fract();
  const tinted = Fn((_, builder) => {
    const color = base.toVar();
    if (builder.object.instanceColor) color.mulAssign(mix(vec3(1), instanceColor, leaf.max(0)));
    if (builder.object.isInstancedMesh) color.mulAssign(mix(vec3(1), mix(vec3(0.72, 0.7, 0.72), vec3(1.22, 1.12, 0.98), varying(tone)), step(leaf, -0.5)));
    return color;
  })();
  // The tint of each tree is for its leaves alone, so it must not be put over everything afterwards.
  material.setupDiffuseColor = () => { diffuseColor.assign(vec4(leafColor(tinted, own, leaf, far), 1)); };
  const edge = normalView.dot(eye).clamp().oneMinus().pow(2.6);
  const through = eye.negate().dot(toSun).clamp().pow(2);
  material.emissiveNode = diffuseColor.rgb.mul(vec3(1, 0.82, 0.5)).mul(edge).mul(leaf.max(0)).mul(through.mul(1.5).add(0.28));
  if (sway) {
    const time = follow(wind);
    grow(material, (builder) => (builder.object.isInstancedMesh ? positionGeometry.add(vec3(time.mul(1.4).add(origin.x.mul(0.12)).add(origin.z.mul(0.07)).sin().mul(0.0032).mul(own.y).mul(own.y), 0, 0)) : positionGeometry));
  }
  return material;
}

// One of the neighboring farms: `amount.value` is how much color it has.
export function farmMaterial(amount) {
  const material = new MeshLambertNodeMaterial();
  material.colorNode = mix(vec3(base.dot(vec3(0.3, 0.5, 0.2))).mul(vec3(0.5, 0.48, 0.56)), base, follow(amount));
  return material;
}

const skyColor = call(code.sky, ...lib('haze'));
export function skyMaterial(uniforms, raw = false) {
  const material = new MeshBasicNodeMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false });
  material.userData.raw = raw;
  // Not one of the things that decide which program it gets.
  Object.defineProperty(material, 'uniforms', { value: uniforms, enumerable: false });
  const { uSun, uHaze, uGrey, uBow, uDusk, uFlash, uTime } = uniforms;
  material.colorNode = skyColor(own, follow(uSun), follow(uHaze), follow(uGrey), follow(uBow), follow(uDusk), follow(uFlash), follow({ get value() { return raw ? 0 : now?.sky ?? 0; } }), follow(uTime));
  return material;
}

const { open, beds } = lists;
const landLib = [wgsl(code.land)];
const brushes = {
  land: wgslFn('fn paintLand(p: vec2f, open: mat4x4f, beds: mat4x4f) -> vec4f { return vec4f(landColor(p, open, beds), fieldAt(p, open, beds).x); }', [basics, ...landLib]),
  lawn: wgslFn('fn paintLawn(p: vec2f, open: mat4x4f, beds: mat4x4f) -> vec4f { return vec4f(lawnAt(p, open, beds), 0.0, 1.0); }', [basics, ...landLib]),
};
// Paints one of the two maps of the land.
export function brushMaterial(name, { x, z, size }) {
  const material = new NodeMaterial();
  Object.assign(material, { depthTest: false, depthWrite: false, fog: false, lights: false });
  material.vertexNode = vec4(positionGeometry.xy, 0, 1);
  material.fragmentNode = brushes[name](screenUV.sub(0.5).mul(size).add(vec2(x, z)), open, beds);
  return material;
}
const mapAt = (p, { x, z, size }) => p.sub(vec2(x, z)).div(size).add(0.5);

const heights = wgsl(code.height);
const landHeight = wgslFn('fn heightOf(p: vec2f) -> f32 { return landHeight(p); }', [basics, heights]);
const landNormal = wgslFn('fn normalOf(p: vec2f) -> vec3f { return landNormal(p); }', [basics, heights]);
const groundColor = call(code.ground, ...landLib);
export function groundMaterial({ map, land, lawn, white }) {
  const material = new MeshLambertNodeMaterial();
  const at = own.xz;
  const spot = mapAt(at, map);
  material.positionNode = vec3(own.x, landHeight(at), own.z);
  material.normalNode = transformNormalToView(varying(landNormal(at))).normalize();
  material.colorNode = groundColor(texture(land.value, spot), texture(lawn.value, spot), at, spot, far, open, beds, follow(white));
  return material;
}

const grassBlade = call(code.blade, heights);
const landHere = wgslFn('fn landOf(map: vec4f, p: vec2f, uv: vec2f, open: mat4x4f, beds: mat4x4f) -> vec4f { return landHere(map, p, uv, open, beds); }', [basics, ...landLib]);
const lawnHere = wgslFn('fn lawnOf(map: vec4f, p: vec2f, uv: vec2f, open: mat4x4f, beds: mat4x4f) -> vec2f { return lawnHere(map, p, uv, open, beds); }', [basics, ...landLib]);
const snowOn = wgslFn('fn snowOf(color: vec3f, p: vec2f, bare: f32, snow: f32) -> vec3f { return snowOn(color, p, bare, snow); }', [basics, ...landLib]);
export function grassMaterial({ map, land, lawn, white, centre, tall, wind, cell, reach }) {
  const material = new MeshLambertNodeMaterial({ side: THREE.DoubleSide });
  const spot = attribute('spot', 'vec4');
  const middle = modelWorldMatrix.element(3).xyz;
  const at = middle.xz.add(spot.xy.mul(cell)).toVar();
  const place = mapAt(at, map).toVar();
  const soil = landHere(texture(land.value, place).level(0), at, place, open, beds).toVar();
  const stands = lawnHere(texture(lawn.value, place).level(0), at, place, open, beds).toVar();
  material.positionNode = grassBlade(own, spot, at, follow(centre), follow(tall), stands.x, follow(wind), vec2(...reach), middle);
  material.colorNode = varying(snowOn(soil.rgb, at, stands.y, follow(white)).mul(mix(0.82, 1.45, own.y.mul(3))).add(vec3(0.05, 0.035, 0).mul(own.y).mul(3)));
  // Both sides of a blade take the light of the ground beneath it.
  material.normalNode = cameraViewMatrix.mul(vec4(0, 1, 0, 0)).xyz;
  return material;
}

const dropAt = from(code.drop, 'dropAt', []);
const dropColor = from(code.drop, 'dropColor', []);
// A material with `uniforms`, as a ShaderMaterial has.
const custom = (uniforms, settings) => {
  const material = new NodeMaterial();
  Object.assign(material, { fog: false, lights: false, toneMapped: false, ...settings });
  Object.defineProperty(material, 'uniforms', { value: uniforms, enumerable: false });
  return material;
};
export function rainMaterial(uniforms) {
  const material = custom(uniforms, { transparent: true, depthWrite: false, side: THREE.DoubleSide });
  material.userData.raw = true; // its colors are the screen's already
  const drop = attribute('drop', 'vec3');
  const snow = follow(uniforms.uSnow);
  const at = vec2(own.x.div(0.007), own.y.div(0.275).sub(1));
  const view = cameraViewMatrix.mul(vec4(dropAt(drop, follow(uniforms.uEye), follow(uniforms.uTime), snow), 1));
  material.vertexNode = cameraProjectionMatrix.mul(view.add(vec4(mix(own.xy, at.mul(drop.z.mul(0.022).add(0.022)), snow), 0, 0)));
  material.fragmentNode = dropColor(varying(at), varying(own.y.div(0.55)), follow(uniforms.uAmount), snow);
  return material;
}

const storySky = call(code.night);
export function nightMaterial(uniforms) {
  const material = custom(uniforms, { depthWrite: false, toneMapped: true });
  const { high, low, stars, time } = uniforms;
  material.colorNode = storySky(uv(), follow(high), follow(low), follow(stars), follow(time));
  return material;
}
const beamColor = call(code.beam);
export function beamMaterial(uniforms) {
  const material = custom(uniforms, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  material.userData.raw = true; // its colors are the screen's already
  const { color, much, time, seed } = uniforms;
  material.vertexNode = cameraProjectionMatrix.mul(modelViewMatrix).mul(vec4(own.x.mul(mix(1.7, 0.55, uv().y)), own.y, own.z, 1));
  material.fragmentNode = beamColor(uv(), follow(color), follow(much), follow(time), follow(seed));
  return material;
}
