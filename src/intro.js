// The opening: a magic book on a table, in which you tell the story of your grandpa. Each spread pops up from the
// game's own models. It ends when a desk lands on it.
import * as THREE from 'three';
import { LOOK } from './look.js';
import { art } from './art.js';
import { TALE, TAKEN, CLOSING } from './story.js';
import { part, join, puff, cloud, sculpture, cabin, sculpt, cylinder, trees, leafMaterial, props, mesh } from './models.js';
import { items, plants, cropMaterial, cropMesh } from './produce.js';
import { Person, balloon, basketShape, stand, windmill } from './ranch.js';
import { Bits } from './effects.js';
import { glow, lastSeed } from './tree.js';
import { FARMS, random } from './place.js';
import { Air } from './air.js';
import { POSE, act, between, walk } from './acting.js';
import letterPicture from './gui/letter.webp';
import tagPicture from './gui/tag.webp';

const { PI, sin, cos, min, max } = Math;
const smooth = (a, b, v) => { const t = min(1, max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
// Past the end and back, like a paper figure standing up.
const ease = (t) => smooth(0, 1, t);
const spring = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2);
const TOP = 0.56; // where the paper lies
const BED = [0.6, 0.33, 0.8]; // where the dead seed is planted
const TURN = 1.15; // seconds for a page
const PAGES = [...TALE, CLOSING];
const RAIN = 260; // drops in the air at once
const YOU = 5; // the number of a child in ranch.js
const tone = (hex) => new THREE.Color(hex);

const HUGE = 1.72;
const NECK = 1.18; // where his head turns
const LIP = 1.275; // his upper lip. Everything below it is jaw.

// His head, modeled with the mouth wide open. Shut, the jaw is folded up under the lip.
function gape() {
  const open = art['pinch-gape'].clone().translate(0, -NECK, 0);
  const shut = open.attributes.position.clone();
  const turned = new THREE.Float32BufferAttribute(new Float32Array(shut.count * 3), 3);
  const n = new THREE.Vector3();
  for (let i = 0; i < shut.count; i++) {
    const y = shut.getY(i) + NECK;
    const below = max(0, LIP - y);
    n.fromBufferAttribute(open.attributes.normal, i);
    if (below) {
      // The gap closes almost to nothing, and the chins stay as thick as they are.
      const gap = min(below, 0.34);
      shut.setY(i, LIP - gap * 0.05 - (below - gap) * 0.8 - NECK);
      shut.setZ(i, shut.getZ(i) - gap * 0.72 * smooth(-0.02, 0.2, shut.getZ(i)));
      n.y /= below < 0.34 ? 0.5 : 0.8;
      n.normalize();
    }
    turned.setXYZ(i, n.x, n.y, n.z);
  }
  open.morphAttributes.position = [shut];
  open.morphAttributes.normal = [turned];
  const jaw = sculpture(open);
  jaw.morphTargetInfluences = [1];
  jaw.frustumCulled = false;
  const rest = ['pinch-cold', 'pinch-hat'].map((name) => sculpture(art[name].clone().translate(0, -NECK, 0)));
  const head = new THREE.Group();
  head.add(jaw, ...rest);
  head.position.y = NECK;
  head.userData = { jaw, hat: rest[1] };
  return head;
}

export class Story {
  playing = false;
  page = -1;
  time = 0;

  // `on.done(skipped)` when it is over. `on.bill()` when it is time to sign.
  constructor(renderer, sound, on) {
    Object.assign(this, { renderer, sound, on });
    this.wake = { x: 0, z: 0, reach: 60, grey: 0, ring: 0, sky: 0, vale: FARMS.map(() => 0) };
  }

  #build() {
    const scene = this.scene = new THREE.Scene();
    scene.background = tone('#150c18');
    scene.fog = new THREE.Fog('#2a1626', 22, 46);
    // One sun and one sky, as on the ranch, so that no material has to be made anew.
    this.sun = new THREE.DirectionalLight('#ffd9a0', 3.3);
    this.sun.position.set(-9, 15, 10);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(2048);
    Object.assign(this.sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 44 });
    this.sun.shadow.normalBias = 0.05;
    this.sun.shadow.bias = -0.001;
    this.sun.shadow.radius = 3;
    this.fill = new THREE.HemisphereLight('#8a7fd0', '#8a4a30', 1.15);
    scene.add(this.sun, this.sun.target, this.fill);
    this.camera = new THREE.PerspectiveCamera(34, 1, 0.1, 200);

    const table = sculpture(art.planks);
    this.book = new THREE.Group();
    this.book.add(sculpture(art.tome));
    this.candles = [[-10.4, -3.4, 1.35], [10.9, -5.2, 1.1], [-12.6, 0.6, 0.8]].map(([x, z, s], i) => {
      const candle = sculpture(art.candle);
      candle.position.set(x, 0, z);
      candle.scale.setScalar(s);
      candle.rotation.y = i * 2 + 2.6;
      const flame = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12).scale(1, 2.2, 1), new THREE.MeshBasicMaterial({ color: '#fff0b8', fog: false }));
      flame.position.set(0.05, 2.16, 0);
      const light = glow(4.6, '#ff9d3f', 0.6);
      light.position.copy(flame.position);
      candle.add(flame, light);
      candle.userData = { flame, light };
      return candle;
    });
    scene.add(table, this.book, ...this.candles);

    this.leaf = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 22, 2), new THREE.MeshStandardMaterial({ color: '#a89570', emissive: '#d9bf8c', emissiveIntensity: 0.62, roughness: 0.85, side: THREE.DoubleSide }));
    this.leaf.castShadow = this.leaf.receiveShadow = true;
    this.leaf.visible = false;
    this.book.add(this.leaf);

    this.bits = new Bits(scene, 420, new THREE.OctahedronGeometry(1).scale(1, 0.6, 0.8));
    this.bits.mesh.material = new THREE.MeshBasicMaterial({ fog: false });
    this.puffs = new Bits(scene, 90, new THREE.IcosahedronGeometry(1, 2), true);
    // Gold dust that hangs over the book the whole time.
    this.dust = Array.from({ length: 34 }, (_, i) => { const d = glow(0.12 + (i % 5) * 0.045, i % 3 ? '#ffcf70' : '#ffb0d8', 0.9); d.userData = { a: i * 2.4, r: 2.5 + (i * 37 % 60) / 9, y: 1.2 + (i * 53 % 50) / 9, s: 0.05 + (i % 7) * 0.014 }; scene.add(d); return d; });
    this.air = new Air();
    scene.add(this.air);
    this.leafy = leafMaterial(false);
    this.crop = cropMaterial(false);
    this.sheets = PAGES.map(({ scene: name }) => this.#spread(name));
    this.book.add(...this.sheets.map((s) => s.group));
  }

  // ---- What stands on the pages ----

  #spread(name) {
    const group = new THREE.Group();
    group.position.y = TOP;
    group.visible = false;
    const sheet = { group, props: [], name, time: 0 };
    // `late` is how long after the page it stands up.
    sheet.add = (model, x, z, { s = 1, turn = 0, y = 0.22, late = 0 } = {}) => {
      const holder = new THREE.Group();
      holder.position.set(x, y, z);
      holder.rotation.y = turn;
      holder.add(model);
      holder.userData = { s, late, turn };
      group.add(holder);
      sheet.props.push(holder);
      return model;
    };
    sheet.crops = (id, spots, late = 0.35) => {
      const geometry = plants[id];
      const list = [cropMesh(geometry.plant[0], spots.length, this.crop), cropMesh(geometry.fruit[0], spots.length, this.crop)];
      const holder = new THREE.Group();
      for (const m of list) m.position.y = 0.22;
      holder.add(...list);
      holder.userData = { s: 1, late: 0, crops: true };
      group.add(holder);
      const field = { list, spots, late, luck: spots.map(() => 0), pop: spots.map(() => 0) };
      (sheet.fields ??= []).push(field);
      return field;
    };
    // A cut-out of land to stand on.
    const land = (grass, rx = 6, rz = 3.5, bare) => {
      const g = sculpt(new THREE.CylinderGeometry(1, 1.02, 0.26, 96, 3), (p) => {
        const a = Math.atan2(p.z, p.x);
        const k = 1 + 0.045 * sin(a * 5 + 1) + 0.03 * sin(a * 9);
        p.x *= rx * k; p.z *= rz * k;
        if (p.y > 0.1) p.y += 0.05 * sin(p.x * 1.1) * cos(p.z * 1.4);
      });
      const green = grass[0] === GRASS[0];
      const top = part(g, grass);
      const { position, color } = top.attributes;
      for (let i = 0; i < position.count; i++) { const k = 1 + 0.16 * sin(position.getX(i) * 2.3 + 1) * cos(position.getZ(i) * 2.9) + 0.1 * sin(position.getX(i) * 6.1 + position.getZ(i) * 4.7); color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k); }
      // Short grass all over it, thin where the ground is dry.
      const tufts = [];
      for (let i = 0; i < (green ? 1500 : 260); i++) {
        const a = i * 2.39996;
        const r = Math.sqrt((i + 0.5) / (green ? 1500 : 260)) * 0.965;
        const [x, z] = [cos(a) * r * rx, sin(a) * r * rz];
        if (bare?.(x, z - 0.9)) continue;
        const h = 0.13 + (i * 7 % 10) / 75;
        for (let k = 0; k < 3; k++) { const b = i + k * 2.1; const w = 0.022; const lean = 0.07; tufts.push(x + cos(b) * w, 0.14, z + sin(b) * w, x - cos(b) * w, 0.14, z - sin(b) * w, x + sin(b * 3) * lean, 0.14 + h, z + cos(b * 3) * lean); }
      }
      const lawn = new THREE.BufferGeometry();
      lawn.setAttribute('position', new THREE.Float32BufferAttribute(tufts, 3));
      lawn.setAttribute('normal', new THREE.Float32BufferAttribute(tufts.map((_, i) => Number(i % 3 === 1)), 3));
      const blade = [0, 1, 2].map((k) => tone(k === 2 ? (green ? '#b4dc5e' : '#e3c37c') : green ? '#5f9a38' : '#a87c42'));
      lawn.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: tufts.length / 9 }, (_, i) => blade.flatMap((c) => c.toArray().map((v) => v * (0.8 + (i * 13 % 17) / 40)))).flat(), 3));
      // Both ways round, so that either side of a blade is lit from above.
      const count = tufts.length / 3;
      lawn.setIndex(Array.from({ length: count / 3 }, (_, i) => [i * 3, i * 3 + 1, i * 3 + 2, i * 3, i * 3 + 2, i * 3 + 1]).flat());
      const blades = new THREE.Mesh(lawn, new THREE.MeshLambertMaterial({ vertexColors: true }));
      blades.receiveShadow = true;
      sheet.add(blades, 0, -0.9, { y: 0.06, late: 0.05 });
      const m = mesh(top);
      sheet.add(m, 0, -0.9, { y: 0.06 });
      return m;
    };
    const soil = (x, z, rx, rz) => sheet.add(mesh(join(part(sculpt(new THREE.SphereGeometry(1, 40, 12, 0, PI * 2, 0, PI / 2), (p) => { p.y *= 0.16 * (1 + 0.5 * sin(p.z * 11 * rz / 1.5)); p.x *= rx; p.z *= rz; }), LOOK.soil))), x, z, { late: 0.1, y: 0.18 });
    const tree = (kind, x, z, s, color, late = 0.15) => {
      const m = new THREE.InstancedMesh(trees[kind].near, this.leafy, 1);
      m.setMatrixAt(0, new THREE.Matrix4());
      m.setColorAt(0, tone(color));
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      return sheet.add(m, x, z, { s, turn: x * 3, late });
    };
    const bush = (kind, x, z, s, color) => { const m = new THREE.InstancedMesh(props[kind], this.leafy, 1); m.setMatrixAt(0, new THREE.Matrix4()); m.setColorAt(0, tone(color)); m.castShadow = true; m.frustumCulled = false; return sheet.add(m, x, z, { s, turn: x, late: 0.3 }); };
    // People act, see the `_` methods, and turn by themselves.
    const someone = (n, job, x, z, late, s = 1.12) => { const one = sheet.add(new Person(n, job).blinks(), x, z, { s, late }); one.calm = true; one.part = {}; one.animate(0, 0); (sheet.people ??= []).push(one); return one; };
    // You, years later, with everything you own.
    const grown = (x, z, late, s) => {
      const one = someone(YOU, undefined, x, z, late, s);
      one.young = false;
      one.scale.setScalar(0.94);
      // It hangs from the grip, which is in the palm.
      const box = mesh(join(part(new THREE.BoxGeometry(0.13, 0.27, 0.4, 2, 2, 2), '#8a4a2a'), ...[0.11, -0.11].map((z) => part(new THREE.BoxGeometry(0.137, 0.276, 0.035), '#e8c98a', { at: [0, 0, z] })), part(new THREE.TorusGeometry(0.075, 0.015, 10, 24, PI).scale(1, 0.85, 1), '#4a2a1c', { at: [0, 0.13, 0], turn: [0, PI / 2, 0] })));
      box.position.y = -0.19;
      const suitcase = new THREE.Group().add(box);
      suitcase.position.set(0, -0.215, 0.02);
      one.bring(suitcase);
      one.suitcase = suitcase;
      return one;
    };
    const GRASS = ['#3d7a2c', '#7fb044'];

    if (name === 'gold') {
      land(GRASS, 6, 3.5, (x, z) => Math.hypot((x - 1.2) / 3.4, (z - 0.25) / 1.6) < 1);
      sheet.add(sculpture(art.barn), -4.0, -2.6, { s: 0.43, turn: 0.5, late: 0.1 });
      sheet.add(sculpture(art['barn-doors']), -4.0, -2.6, { s: 0.43, turn: 0.5, late: 0.1 });
      const mill = sheet.add(windmill(), 4.6, -3.1, { s: 0.42, turn: -0.35, late: 0.2 });
      sheet.spin = mill.userData.spin;
      tree('round', 2.4, -3.7, 0.4, '#8fce3f'); tree('round', -1.7, -3.9, 0.36, '#a9d64a', 0.25); tree('pine', 5.9, -1.9, 0.3, '#6fb546', 0.3);
      bush('flower', -5.2, 0.6, 1.5, '#fff3d9'); bush('flower', 5.2, 0.7, 1.6, '#e77f7a'); bush('flower', -2.9, 1.7, 1.3, '#f2a65e');
      soil(1.2, 0.25, 3.5, 1.7);
      sheet.crops('pumpkin', [[-1.4, 0.75, 1.25], [0.35, 1.15, 1.4], [2.2, 0.85, 1.3], [-0.5, -0.55, 1.1], [1.3, -0.5, 1.2], [3.2, -0.35, 1.05]]);
      sheet.crops('sunflower', [[0.2, -2.3, 0.95], [1.1, -2.5, 1.05], [2.0, -2.3, 0.9]], 0.6);
      sheet.grandpa = someone(1, 'grandpa', -3.3, -0.6, 0.35, 1.35);
      sheet.you = someone(YOU, undefined, 5.0, 1.2, 0.4, 1.4);
      sheet.clouds = [[0.2, 4.3, -0.6, 0.85], [2.8, 4.6, -1.2, 0.7]].map(([x, y, z, s], i) => {
        const m = new THREE.Mesh(cloud, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: LOOK.cloud[0], emissiveIntensity: 0.3 }));
        m.castShadow = false;
        sheet.add(m, x, z, { s, y, late: 0.5 + i * 0.12 });
        return m;
      });
      // Thin streaks of water that thin out upwards, and a ring where each one lands.
      const streak = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.002, 0.0085, 0.42, 6, 1).translate(0, 0.21, 0), new THREE.MeshBasicMaterial({ color: '#cfeaff', transparent: true, opacity: 0.62, depthWrite: false, fog: false }), RAIN);
      const splash = new THREE.InstancedMesh(new THREE.RingGeometry(0.075, 0.1, 20).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#e2f3ff', transparent: true, opacity: 0.5, depthWrite: false, fog: false }), RAIN);
      sheet.rain = [streak, splash];
      for (const m of sheet.rain) { m.frustumCulled = false; group.add(m); }
      // The bow that comes with the second line.
      const bows = ['#e8503a', '#f59a2e', '#ffd84a', '#6cc04a', '#3f9fd8', '#9a62c8'];
      const arc = new THREE.Group();
      bows.forEach((c, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(5.3 - i * 0.2, 0.105, 10, 72, PI), new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.35 })); m.castShadow = false; arc.add(m); });
      arc.position.set(0.4, 0.1, -4.0);
      arc.scale.setScalar(0.001);
      group.add(arc);
      sheet.arc = arc;
    }
    if (name === 'bloom') {
      land(GRASS, 5.6, 3.3, (x, z) => Math.hypot((x - BED[0]) / 0.85, (z - BED[2]) / 0.6) < 1);
      soil(BED[0], BED[2], 0.72, 0.48);
      tree('round', -3.6, -2.7, 0.62, '#a9d64a', 0.1); tree('round', 3.9, -3.0, 0.5, '#8fce3f', 0.2); tree('birch', 5.0, -1.7, 0.42, '#c2d94e', 0.25); tree('birch', -5.0, -1.4, 0.4, '#c2d94e', 0.3);
      for (const [x, z, c] of [[-4.2, 0.7, '#e77f7a'], [-2.6, 1.3, '#fff3d9'], [2.9, 1.8, '#c9a4dc'], [4.4, 0.4, '#f2a65e'], [-0.9, 2.1, '#fff3d9'], [2.2, -2.0, '#e77f7a']]) bush('flower', x, z, 1.6, c);
      sheet.grandpa = someone(1, 'grandpa', -4.2, -0.9, 0.35, 1.7);
      sheet.you = someone(YOU, undefined, 1.2, 0.1, 0.4, 1.95);
      const flower = new THREE.Group();
      flower.add(lastSeed(0.34));
      const bloom = new THREE.Group();
      bloom.add(sculpture(art['sunflower-plant']), Object.assign(sculpture(items.sunflower), {}));
      bloom.children[1].position.set(0, 1.72, 0.04);
      bloom.children[1].rotation.x = 1.15;
      bloom.children[1].scale.setScalar(1.5);
      bloom.scale.setScalar(0.001);
      // It is planted, and comes up where it was planted.
      const bed = new THREE.Group();
      const [hole, mound, sprout] = ['hole', 'mound', 'sprout'].map((id) => sculpture(art[id]));
      bed.add(hole, mound, sprout, bloom);
      bed.position.set(...BED);
      flower.add(glow(2.6, '#ffc85a', 0.55));
      group.add(flower, bed);
      flower.visible = false;
      Object.assign(sheet, { flower, bloom, hole, mound, sprout });
    }
    if (name === 'dry') {
      land(['#6d4a26', '#c79a55']);
      sheet.add(sculpture(art.barn), -4.4, -3.1, { s: 0.36, turn: 0.5, late: 0.1 });
      const bare = (x, z, s, turn) => { const g = trees.round.near.clone(); const { leaf, position } = g.attributes; const index = []; for (let i = 0; i < g.index.count; i += 3) if (leaf.getX(g.index.getX(i)) < 0.5) index.push(g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)); g.setIndex(index); position.needsUpdate = true; const m = new THREE.Mesh(g, this.leafy); m.castShadow = true; sheet.add(m, x, z, { s, turn, late: 0.2 }); };
      bare(4.8, -2.9, 0.62, 1); bare(-1.7, -3.7, 0.5, 2.2); bare(1.9, -3.8, 0.45, 4);
      bush('rock', -5.0, 0.7, 1.1, '#fff'); bush('rock', 5.1, 0.6, 1.3, '#fff');
      sheet.five = FARMS.map((f, i) => someone(f.who, undefined, 5.2, -0.6, 0.35 + i * 0.07, 1.25));
      // What they could carry.
      sheet.five.forEach((one, i) => { if (i % 2) return; const sack = mesh(join(part(new THREE.SphereGeometry(0.15, 24, 16).scale(1, 1.1, 0.9), ['#a78355', '#dcbf8a']), part(new THREE.ConeGeometry(0.07, 0.1, 16), '#dcbf8a', { at: [0, 0.19, 0], turn: [PI, 0, 0] }))); sack.position.set(0, -0.42, 0.04); one.bring(sack); });
      sheet.grandpa = someone(1, 'grandpa', -1.45, 0.0, 0.3, 1.42);
      const quill = mesh(join(part(new THREE.SphereGeometry(1, 16, 12).scale(0.035, 0.24, 0.012), ['#cfd8e6', '#ffffff'], { at: [0, 0.2, 0] }), part(cylinder(0.008, 0.004, 0.22, 8), '#3a2a20', { at: [0, -0.06, 0] })));
      quill.position.set(0, -0.27, 0.07);
      quill.rotation.set(1.1, 0, -0.35);
      sheet.grandpa.elbows[1].add(quill);
      sheet.quill = quill;
      // The paper he signs, as long as the page.
      const paper = document.createElement('canvas');
      paper.width = 512; paper.height = 720;
      sheet.ink = paper.getContext('2d');
      sheet.map = new THREE.CanvasTexture(paper);
      sheet.map.colorSpace = THREE.SRGBColorSpace;
      sheet.map.anisotropy = 4;
      const scroll = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 2.4, 1, 14), new THREE.MeshStandardMaterial({ map: sheet.map, roughness: 0.9, side: THREE.DoubleSide }));
      const { position } = scroll.geometry.attributes;
      for (let i = 0; i < position.count; i++) { const y = position.getY(i) / 1.2; position.setZ(i, 0.16 * y ** 4 + 0.03 * sin(y * 5)); }
      scroll.geometry.computeVertexNormals();
      scroll.castShadow = scroll.receiveShadow = true;
      sheet.add(scroll, -3.55, 0.35, { y: 1.55, turn: 0.42, late: 0.45, s: 1.05 });
      sheet.write = (upTo) => {
        const g = sheet.ink;
        g.fillStyle = '#fdf1d2'; g.fillRect(0, 0, 512, 720);
        g.strokeStyle = '#c9a869'; g.lineWidth = 8; g.strokeRect(22, 22, 468, 676);
        g.fillStyle = '#5a2f2a'; g.textAlign = 'center';
        g.font = '900 74px "Fraunces Variable", serif';
        g.fillText('I promise', 256, 118);
        g.textAlign = 'left';
        FARMS.forEach(({ name: who }, i) => {
          const y = 206 + i * 82;
          g.font = '700 38px "Fraunces Variable", serif';
          g.fillStyle = '#5a2f2a';
          g.fillText(`for ${who}`, 56, y);
          g.strokeStyle = '#c9a869'; g.lineWidth = 3;
          g.beginPath(); g.moveTo(228, y + 8); g.lineTo(456, y + 8); g.stroke();
          const t = min(1, max(0, upTo - i));
          if (t <= 0) return;
          g.strokeStyle = '#1d3f8a'; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
          g.beginPath();
          for (let k = 0; k <= 60 * t; k++) { const u = k / 60; const px = 238 + u * 200 + sin(u * 34 + i) * 9; const py = y - 6 - sin(u * 23 + i * 2) * 20 * (1 - u * 0.65) - (k < 6 ? 12 : 0); if (k) g.lineTo(px, py); else g.moveTo(px, py); }
          g.stroke();
        });
        sheet.map.needsUpdate = true;
      };
      sheet.write(0);
    }
    if (name === 'porch') {
      land(GRASS, 6, 3.4);
      sheet.add(cabin(), -2.7, -2.0, { s: 0.68, turn: PI + 0.22, late: 0.1 });
      sheet.windows = [[-3.67, 1.41, 0.12], [-1.22, 1.41, -0.42]].map(([x, y, z]) => { const g = glow(3.1, '#ffa63a', 0.9); g.position.set(x, y, z); group.add(g); return g; });
      tree('round', 3.0, -3.6, 0.5, '#8fce3f', 0.2); tree('pine', 5.4, -2.5, 0.36, '#6fb546', 0.25); tree('pine', -6.0, -2.3, 0.36, '#6fb546', 0.25); tree('birch', 4.3, -3.2, 0.4, '#c2d94e', 0.3);
      bush('flower', -5.0, 0.7, 1.4, '#fff3d9'); bush('flower', 4.9, 0.2, 1.4, '#c9a4dc');
      // The road he looks down, and nobody on it.
      const road = new THREE.CatmullRomCurve3([[-1.6, 0.15], [0.6, 1.45], [2.6, 0.75], [4.2, -0.4], [6.1, -0.7]].map(([x, z]) => new THREE.Vector3(x, 0, z)));
      const strip = [];
      const rows = road.getSpacedPoints(60).map((p, i, all) => { const q = all[min(60, i + 1)]; const o = all[max(0, i - 1)]; const d = new THREE.Vector3(-(q.z - o.z), 0, q.x - o.x).normalize().multiplyScalar(0.40 + 0.04 * sin(i * 1.7)); return [p.clone().add(d), p.clone().sub(d)]; });
      for (let i = 0; i < 60; i++) { const [a, b] = rows[i]; const [c, d] = rows[i + 1]; strip.push(a, b, c, b, d, c); }
      const path = new THREE.BufferGeometry().setFromPoints(strip);
      path.computeVertexNormals();
      const lane = new THREE.Mesh(path, new THREE.MeshLambertMaterial({ color: '#d9b27c', emissive: '#7a5a38', emissiveIntensity: 0.7, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 }));
      lane.receiveShadow = true;
      sheet.add(lane, 0, 0, { y: 0.27, late: 0.15 });
      // A round table for two.
      const cup = (x, z, color, turn) => [part(new THREE.LatheGeometry([[0, 0], [0.10, 0], [0.13, 0.03], [0.15, 0.22], [0.135, 0.22], [0.12, 0.05], [0, 0.04]].map(([a, b]) => new THREE.Vector2(a, b)), 32), color, { at: [x, 0.9, z] }), part(new THREE.TorusGeometry(0.065, 0.02, 12, 24), color, { at: [x + 0.18 * cos(turn), 1.02, z - 0.18 * sin(turn)], turn: [0, turn, 0] }), part(cylinder(0.13, 0.13, 0.01, 24), '#6b3a1c', { at: [x, 1.08, z] })];
      sheet.add(mesh(join(part(cylinder(0.66, 0.66, 0.08, 48), LOOK.wood, { at: [0, 0.86, 0] }), part(cylinder(0.08, 0.10, 0.8, 20), LOOK.wood, { at: [0, 0.43, 0] }), part(cylinder(0.34, 0.40, 0.08, 32), LOOK.wood, { at: [0, 0.04, 0] }))), 1.35, -0.55, { late: 0.35, s: 1.15 });
      // Out of his hands onto the table.
      sheet.cups = [cup(0, 0, '#d8452f', PI), cup(0, 0, '#f4e3bd', 0)].map((pieces) => { const one = mesh(join(pieces).translate(0, -0.9, 0)); one.scale.setScalar(1.15); group.add(one); return one; });
      sheet.steam = [-0.31, 0.31].map((x) => { const g = glow(0.6, '#ffe9c8', 0.3); g.position.set(1.35 + x, 1.6, -0.42); group.add(g); return g; });
      sheet.lamp = glow(6.5, '#ffa94a', 0.6);
      sheet.lamp.position.set(1.0, 1.5, 0.5);
      group.add(sheet.lamp);
      sheet.grandpa = someone(1, 'grandpa', -0.5, 0.1, 0.35, 1.45);
      sheet.grandpaHolder = sheet.props.at(-1);
      sheet.you = grown(0.5, 0.75, 0.35, 1.45);
      sheet.stars = Array.from({ length: 46 }, (_, i) => { const g = glow(0.16 + (i * 7 % 5) * 0.05, i % 4 ? '#fff3d6' : '#bcd4ff', 0.9); g.position.set(-9 + (i * 61 % 100) / 100 * 18, 3.6 + (i * 37 % 100) / 100 * 3.6, -4.6 - (i % 3)); group.add(g); return g; });
      const moon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 48, 32), new THREE.MeshBasicMaterial({ color: '#fff4d2', fog: false }));
      moon.position.set(3.4, 4.75, -4.4);
      const shine = glow(4.2, '#fff0c4', 0.5);
      shine.position.copy(moon.position);
      group.add(moon, shine);
      sheet.sky = [moon, shine];
      const picture = new THREE.TextureLoader().load(letterPicture);
      picture.colorSpace = THREE.SRGBColorSpace;
      const letter = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.33), new THREE.MeshBasicMaterial({ map: picture, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, fog: false }));
      letter.castShadow = true;
      letter.visible = false;
      group.add(letter);
      sheet.letter = letter;
    }
    if (name === 'gifts') {
      const paper = document.createElement('canvas');
      paper.width = 660; paper.height = 200;
      const map = new THREE.CanvasTexture(paper);
      map.colorSpace = THREE.SRGBColorSpace;
      map.anisotropy = 4;
      const back = Object.assign(new Image(), { onload: () => { const g = paper.getContext('2d'); g.drawImage(back, 0, 0, 660, 200); g.fillStyle = '#5a2f2a'; g.textAlign = 'center'; g.font = '700 50px "Fraunces Variable", serif'; g.fillText('Wait with this', 372, 92); g.fillText('one for me.', 372, 144); map.needsUpdate = true; }, src: tagPicture });
      sheet.note = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 1).translate(1.35, 0, 0), new THREE.MeshBasicMaterial({ map, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, fog: false }));
      sheet.note.position.set(0.5, 1.75, 1.9);
      sheet.note.visible = false;
      group.add(sheet.note);
      land(GRASS, 6.1, 3.4);
      sheet.add(cabin(), -3.7, -1.7, { s: 0.52, turn: PI + 0.45, late: 0.1 });
      const flying = balloon();
      const { envelope, frame, flame } = flying.userData;
      envelope.removeFromParent(); frame.removeFromParent(); flame.removeFromParent();
      sheet.add(flying, 3.6, -1.5, { s: 0.78, turn: 0.4, late: 0.3 });
      tree('round', -0.9, -3.6, 0.42, '#8fce3f', 0.2); tree('pine', 6.0, -2.6, 0.32, '#6fb546', 0.25); tree('pine', -6.0, -2.9, 0.34, '#6fb546', 0.25);
      const seed = lastSeed(0.95);
      sheet.add(seed, 0.05, 0.75, { late: 0.75, y: 0.5 });
      sheet.seed = seed;
      sheet.gifts = true;
      sheet.you = grown(-4.2, 1.35, 0.4, 1.4);
      sheet.put = sheet.add(new THREE.Group().add(sheet.you.suitcase.clone()), -1.75, 1.15, { s: 1.3, turn: 0.5 });
      sheet.put.children[0].position.set(0, 0.33, 0);
      // Everything he will take, in the order he takes it.
      const tractor = new THREE.Group();
      const old = stand();
      tractor.add(sculpture(art.tractor));
      for (const [wheel, x, y, z] of [['wheel-back', 0.76, 0.74, -0.72], ['wheel-front', 0.66, 0.42, 1.15]]) for (const side of [-1, 1]) { const m = sculpture(art[wheel]); m.position.set(side * x, y, z); m.scale.x = side; tractor.add(m); }
      old.userData.broken.visible = false;
      const pumpkin = (s) => { const m = sculpture(items.pumpkin); m.scale.setScalar(s); return m; };
      sheet.loot = [
        [pumpkin(1.4), -4.7, 0.25, 1, 0.3], [pumpkin(1.4), 1.9, 1.45, 1, 1], [pumpkin(1.9), 2.7, 0.75, 1, 2],
        [tractor, -2.2, -0.35, 0.62, 0.9], [sculpture(art.table), 4.5, 0.55, 0.75, -0.5], [mesh(basketShape()), 0.9, 1.75, 1.7, 0.4], [old, 1.2, -1.35, 0.40, 0.25],
      ].map(([model, x, z, s, turn], i) => { sheet.add(model, x, z, { s, turn, late: 0.35 + i * 0.05 }); const holder = sheet.props.at(-1); holder.userData.loot = i; holder.userData.home = holder.position.clone(); return holder; });
    }
    if (name === 'turn') {
      land(GRASS, 6.1, 3.4, (x, z) => Math.hypot((x - 2.4) / 2.5, (z - 0.7) / 1.35) < 1);
      sheet.add(sculpture(art.barn), -4.1, -2.6, { s: 0.43, turn: 0.5, late: 0.1 });
      soil(2.4, 0.7, 2.35, 1.2);
      tree('round', 1.4, -3.6, 0.42, '#8fce3f', 0.2); tree('round', 4.6, -2.9, 0.5, '#a9d64a', 0.25); tree('pine', -6.0, -1.6, 0.32, '#6fb546', 0.25); tree('pine', 6.1, -1.7, 0.34, '#6fb546', 0.3);
      bush('flower', -4.6, 1.3, 1.5, '#e77f7a'); bush('flower', -3.2, 2.0, 1.4, '#fff3d9'); bush('flower', 5.2, 0.9, 1.5, '#f2a65e');
      // What could grow here again.
      sheet.shoots = [[1.0, 0.45], [1.9, 0.2], [2.9, 0.2], [3.8, 0.45], [1.3, 1.15], [2.3, 1.3], [3.3, 1.2]].map(([x, z]) => { const m = sculpture(art.sprout); m.position.set(x, 0.29, z); m.rotation.y = x * 3; group.add(m); return m; });
      sheet.you = grown(-0.75, 1.35, 0.3, 1.5);
      sheet.you.bring(null);
      sheet.grandpa = someone(1, 'grandpa', -2.2, 1.0, 0, 1.7);
      sheet.halo = glow(5, '#ffc86a', 0.5);
      sheet.halo.position.set(-2.2, 1.7, 0.6);
      group.add(sheet.halo);
      sheet.seed = lastSeed(0.5);
      group.add(sheet.seed);
    }
    return sheet;
  }

  // ---- Telling it ----

  start() {
    if (!this.scene) this.#build();
    Object.assign(this, { playing: true, page: -1, line: 0, time: 0, turn: -1, crash: null, since: 0, zoom: 0, shake: 0 });
    Object.assign(this.wake, { x: 0, z: 0, reach: 60, grey: 0, ring: 0, sky: 0 });
    this.fallen?.removeFromParent();
    this.fallen = null;
    if (this.rip) this.rip.visible = false;
    this.book.rotation.set(0, 0, 0);
    this.air.reset();
    for (const sheet of this.sheets) { sheet.group.visible = sheet.flat = false; sheet.time = 0; sheet.second = sheet.third = undefined; for (const f of sheet.fields ?? []) { f.luck.fill(0); f.pop.fill(0); } sheet.arc?.scale.setScalar(0.001); sheet.write?.(0); sheet.wrote = 0; sheet.laughed = sheet.bloomed = sheet.sighed = sheet.came = sheet.tied = sheet.signing = sheet.glowing = sheet.winked = sheet.poured = false; sheet.tears = sheet.sown = sheet.dug = 0; for (const one of sheet.people ?? []) { one.placed = false; one.part = {}; } }
    for (const holder of this.sheets.flatMap((s) => s.props)) { holder.rotation.x = 0; if (holder.userData.home) { holder.position.copy(holder.userData.home); holder.rotation.y = holder.userData.turn; holder.userData.gone = false; } }
    this.#next();
  }

  // The next line, page, or the end of it. Returns what to say.
  #next() {
    const now = PAGES[this.page];
    if (now && this.line + 1 < now.lines.length) {
      this.line++;
      const sheet = this.sheets[this.page];
      sheet[this.line === 1 ? 'second' : 'third'] = sheet.time;
      this.on.say(now.lines[this.line], `${now.scene}-${this.line + 1}`);
    } else if (this.page + 1 < TALE.length) {
      this.page++;
      this.line = 0;
      this.turn = 0;
      this.sound.page();
      this.on.say(TALE[this.page].lines[0], `${TALE[this.page].scene}-1`);
    } else if (now === CLOSING) this.on.end();
    else this.#crash();
    this.since = 0;
  }

  get last() { return PAGES[this.page] === CLOSING && this.line === CLOSING.lines.length - 1; }

  // The bill is signed. He goes back up where he came from, and there is one more page.
  close() {
    if (!this.crash || this.crash.away !== undefined) return;
    this.crash.away = 0;
    this.on.say('');
    this.sound.giant();
  }
  #leave(c, dt) {
    c.away += dt;
    const t = c.away;
    this.fallen.position.y = TOP + 0.05 - 0.25 * sin(min(1, t / 0.3) * PI) + 34 * max(0, t - 0.3) ** 2;
    this.fallen.rotation.z = 0.12 * max(0, t - 0.3);
    if (t > 0.3 && !c.off) { c.off = true; this.shake = 0.5; for (let i = 0; i < 14; i++) { const a = i / 14 * PI * 2; this.puffs.burst(cos(a) * 2.4, TOP + 0.3, sin(a) * 1.6 + 0.3, 2, { color: tone('#e9d3a8'), size: 0.6, speed: 4.5, lift: 0.8, float: 0.92, span: 1.1 }); } this.bits.burst(0, TOP + 1.2, 0.3, 30, { color: tone('#fff0cc'), size: 0.13, speed: 6, lift: 2.2, float: 0.6, span: 1.6, spread: 2 }); }
    if (t < 1.2) return;
    this.fallen.removeFromParent();
    this.fallen = this.crash = null;
    this.sheets[this.page].flat = true;
    this.page++;
    this.line = this.turn = this.since = 0;
    this.sound.page();
    this.on.say(CLOSING.lines[0], 'turn-1');
  }

  // Someone clicked. The first moment of each line cannot be skipped by accident.
  go() {
    if (!this.playing) return;
    if (this.crash) this.crash.hurry = true;
    else if (this.since > 0.7) this.#next();
  }

  stop() {
    this.playing = false;
    this.mood = null;
    this.sound.scene(null);
    // Nothing of it is needed again unless somebody asks for the story.
    this.sun.shadow.map?.dispose();
    this.sun.shadow.map = null;
  }

  high = 0; // how far the camera looks up at him

  #crash() {
    this.crash = { time: 0, hit: false };
    this.sound.tale('falling');
    this.on.say('');
    const desk = sculpture(art.desk);
    const pinch = new Person(1, 'eater');
    pinch.animate(0, 0);
    pinch.position.set(0, 0, -1.45);
    pinch.scale.setScalar(HUGE); // as big as he felt
    const maw = gape();
    pinch.top.add(maw);
    this.fallen = new THREE.Group();
    this.fallen.add(desk, pinch);
    desk.rotation.y = PI;
    this.fallen.scale.setScalar(2.3);
    this.fallen.position.set(0, 26, 0.3);
    this.fallen.userData = { pinch, maw };
    this.scene.add(this.fallen);
    // The page it tears.
    const points = Array.from({ length: 34 }, (_, i) => { const a = i / 34 * PI * 2; const r = (i % 2 ? 1 : 0.76) * (3.0 + 0.7 * sin(i * 2.7) + 0.4 * sin(i * 5.1)); return new THREE.Vector2(cos(a) * r * 1.35, sin(a) * r * 0.86); });
    const rip = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points)).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#1d0f1c', fog: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    const edge = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(points.map((p, i) => p.clone().multiplyScalar(1.08 + 0.05 * sin(i * 3.3))))).rotateX(-PI / 2), new THREE.MeshBasicMaterial({ color: '#fff7df', fog: false }));
    edge.position.y = -0.008;
    this.rip = new THREE.Group();
    this.rip.add(rip, edge);
    this.rip.position.set(0, TOP + 0.09, 0.1);
    this.rip.visible = false;
    this.scene.add(this.rip);
  }

  update(dt) {
    this.time += dt;
    this.since += dt;
    if (this.turn >= 0) { this.turn += dt / TURN; if (this.turn >= 1) this.turn = -1; }
    this.#sheet(dt);
    if (this.rip && this.turn > 0.4 && !this.crash) this.rip.visible = false;
    this.sheets.forEach((sheet, i) => this.#stand(sheet, i, dt));
    if (this.crash) this.#fall(this.crash.hurry && !this.crash.asked ? dt * 3 : dt);
    this.bits.update(dt);
    this.puffs.update(dt);
    for (const d of this.dust) {
      const { a, r, y, s } = d.userData;
      const t = this.time * s * 3 + a;
      d.position.set(cos(t) * r * 1.2, y + sin(this.time * 0.5 + a * 3) * 0.6, sin(t) * r * 0.7);
      d.material.opacity = (0.35 + 0.5 * sin(this.time * 1.6 + a * 5) ** 2) * (1 - this.wake.grey * 0.8);
    }
    this.candles.forEach(({ userData: { flame, light } }, i) => {
      const f = 1 + 0.10 * sin(this.time * 9 + i * 3) + 0.07 * sin(this.time * 23 + i);
      flame.scale.set(1, f, 1);
      light.scale.setScalar(4.6 * (0.94 + f * 0.08));
    });
    // Night falls for the porch.
    const night = PAGES[this.page]?.scene === 'porch' ? 1 : 0;
    this.dusk = (this.dusk ?? 0) + (night - (this.dusk ?? 0)) * min(1, dt * 1.8);
    this.sun.intensity = 3.3 - 2.45 * this.dusk;
    this.sun.color.set('#ffd9a0').lerp(tone('#9fb4ff'), this.dusk);
    this.fill.intensity = 1.15 - 0.35 * this.dusk;
    this.fill.color.lerp(tone(this.crash?.hit ? '#d07a62' : '#8a7fd0'), min(1, dt * 3));
    // The air, and the sound of the place, follow the page.
    const mood = this.crash?.hit ? 'taken' : PAGES[this.page]?.scene;
    if (mood !== this.mood) { this.mood = mood; this.sound.scene(mood); }
    this.air.update(this.time, dt, mood);
    this.scene.fog.color.copy(this.air.sky.material.uniforms.low.value).multiplyScalar(0.8);
    this.#look(dt);
  }

  // The leaf on its way from right to left.
  #sheet() {
    const t = this.turn;
    this.leaf.visible = t >= 0 && this.page > 0;
    if (!this.leaf.visible) return;
    const e = t * t * (3 - 2 * t);
    const { position } = this.leaf.geometry.attributes;
    const steps = 22;
    let x = 0;
    let y = 0.5;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      const a = max(0.02, min(PI - 0.02, PI * e + sin(PI * t) * 1.15 * (0.55 - u)));
      if (i) { x += cos(a) * 7.0 / steps; y += sin(a) * 7.0 / steps; }
      for (let k = 0; k < 3; k++) position.setXYZ(k * (steps + 1) + i, x, y + 0.06, (k - 1) * 4.72);
    }
    position.needsUpdate = true;
    this.leaf.geometry.computeVertexNormals();
  }

  #stand(sheet, i, dt) {
    const on = i === this.page;
    // The old spread folds down under the leaf while the new one waits for it to pass.
    if (on && (this.turn < 0 || this.turn > (this.page ? 0.62 : 0.05))) sheet.time += dt;
    const leaving = i === this.page - 1 && this.turn >= 0;
    sheet.group.visible = (on && sheet.time > 0) || (leaving && this.turn < 0.5);
    if (!sheet.group.visible) return;
    const down = leaving ? smooth(0, 0.36, this.turn) : 0;
    const squashed = (this.crash?.hit && on) || sheet.flat;
    for (const holder of sheet.props) {
      if (squashed && (holder.userData.loot !== undefined || holder.children[0] === sheet.seed || holder.children[0] === sheet.you)) continue; // see #take
      const { s, late } = holder.userData;
      const up = spring((sheet.time - late) / 0.62) * (1 - down * 0.97);
      holder.scale.set(s, max(0.001, s * up * (squashed ? 0.12 : 1)), s);
      holder.rotation.x = (1 - min(1, (sheet.time - late) / 0.45)) * (sheet.time - late < 0.45 ? -0.7 : 0) - down * 0.5;
      holder.visible = sheet.time > late;
    }
    for (const field of sheet.fields ?? []) {
      const dummy = this.dummy ??= new THREE.Object3D();
      field.spots.forEach(([x, z, s], k) => {
        const up = spring((sheet.time - field.late - k * 0.07) / 0.6) * (1 - down * 0.97);
        field.pop[k] = max(0, field.pop[k] - dt * 2.2);
        const pop = 1 + 0.28 * sin(field.pop[k] * PI);
        dummy.position.set(x, 0, z);
        dummy.rotation.set(0, k * 1.9, 0);
        dummy.scale.set(s * pop, max(0.001, s * up * pop), s * pop);
        dummy.updateMatrix();
        for (const m of field.list) { m.setMatrixAt(k, dummy.matrix); m.setLuck(k, m === field.list[1] ? field.luck[k] : 0); }
      });
      for (const m of field.list) m.done(field.spots.length);
    }
    if (sheet.arc) { sheet.arc.scale.y = max(0.001, sheet.arc.scale.x * (1 - down * 0.98)); for (const m of sheet.rain) m.visible = !down; }
    if (on) this[`_${sheet.name}`]?.(sheet, dt);
    sheet.people?.forEach((one) => one.animate(dt, one.speed ?? 0));
    if (on && sheet.held) { sheet.group.updateMatrixWorld(); sheet.held(sheet); }
  }

  // Seconds into line number `n` of the page, as the voice counts them. Before that it is below zero.
  #said(sheet, n) {
    if (!n) return sheet.time + (this.page ? 0.62 * TURN : 0);
    const from = n === 1 ? sheet.second : sheet.third;
    return from === undefined ? -1 : sheet.time - from;
  }
  // The middle between somebody's hands, or one of them, in the page's own space.
  #hands(sheet, one, side, down = 0.3) {
    const at = (i) => one.elbows[i].localToWorld(new THREE.Vector3(0, -down, 0.03));
    const spot = side === undefined ? at(0).add(at(1)).multiplyScalar(0.5) : at(side);
    return sheet.group.worldToLocal(spot);
  }

  _gold(sheet, dt) {
    const { time, second, grandpa, you } = sheet;
    const [a, b] = [this.#said(sheet, 0), this.#said(sheet, 1)];
    sheet.spin.rotation.z += dt * 1.4;
    // He strolls out of the barn and shows his farm around. You run in, and it rains on the two of you.
    if (b < 0) {
      walk(grandpa, [[0.9, -3.5, -0.7], [2.9, -3.0, 1.0]], a, 0.75, dt);
      act(grandpa, [[0, POSE.rest], [2.9, POSE.proud], [3.9, POSE.show], [5.6, POSE.rain], [8.0, POSE.whoop], [9.8, POSE.clap]], a);
      walk(you, [[0.4, 4.9, 0.7], [1.5, 2.8, 1.75], [2.6, 0.2, 2.0], [3.5, -1.6, 1.9]], a, a > 5.5 && a < 8 ? 0.2 : a < 5.5 ? -1.0 : 0.6, dt);
      act(you, [[0, (u) => ({ left: [-0.3, 1.5 + 0.2 * sin(u * 9), -0.2], right: [-0.3, 1.5 - 0.2 * sin(u * 9), -0.2], lean: 0.12, nod: -0.1 })], [3.5, POSE.ask], [5.6, POSE.rain], [7.9, POSE.hooray]], a);
    } else {
      walk(grandpa, [[0, -3.0, 1.0]], b, b > 3.4 ? 0.6 : 0.95, dt);
      walk(you, [[0, -1.6, 1.9]], b, b > 5 ? 0.1 : -0.95, dt);
      act(grandpa, [[0, POSE.rest], [1.1, POSE.kneel], [2.1, POSE.pat], [3.6, POSE.wink], [4.9, POSE.kneel]], b);
      act(you, [[0, POSE.ask], [2.1, { lean: 0.22, nod: 0.3, left: [-0.2, 0.2, -0.4], right: [-0.2, 0.2, -0.4] }], [3.5, POSE.rest], [4.6, POSE.giggle], [6.2, POSE.hooray]], b);
      if (b > 4.2 && !sheet.winked) { sheet.winked = true; this.bits.burst(-2.45, TOP + 1.75, 1.35, 6, { color: tone('#fff3b0'), size: 0.045, speed: 1.6, lift: 1, float: 0.7, span: 0.7, spread: 0.1 }); this.sound.glint(9); }
    }
    sheet.clouds.forEach((c, i) => { c.position.y = 0.12 * sin(time * 0.9 + i * 2); });
    const dummy = this.dummy;
    const wet = smooth(4.9, 5.5, time) * (second === undefined ? 1 : smooth(second + 1.2, second + 0.3, time));
    const [streaks, splashes] = sheet.rain;
    for (let i = 0; i < RAIN; i++) {
      // Each drop comes down somewhere else every time.
      const turn = time * (1.5 + random(i, 1) * 0.35) + random(i, 2);
      const fall = turn % 1;
      const n = i + RAIN * (Math.floor(turn) % 50);
      const [x, z] = [-1.7 + random(n, 3) * 6.0, -1.9 + random(n, 4) * 3.3];
      const on = i / RAIN < wet;
      const down = min(1, fall / 0.86);
      dummy.rotation.set(0, 0, -0.07);
      dummy.position.set(x - (1 - down) * 0.27, 0.24 + (1 - down) * 3.85, z);
      dummy.scale.setScalar(on && fall < 0.86 ? 0.8 + random(i, 5) * 0.5 : 0);
      dummy.updateMatrix();
      streaks.setMatrixAt(i, dummy.matrix);
      const wide = (fall - 0.86) / 0.14;
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(x, 0.27, z);
      dummy.scale.setScalar(on && wide > 0 ? 0.3 + wide * 0.9 : 0);
      dummy.updateMatrix();
      splashes.setMatrixAt(i, dummy.matrix);
    }
    for (const m of sheet.rain) m.instanceMatrix.needsUpdate = true;
    sheet.clouds.forEach((c) => { c.material.color.setRGB(1 - 0.34 * wet, 1 - 0.27 * wet, 1 - 0.17 * wet); c.material.emissiveIntensity = 0.3 - 0.2 * wet; });
    const [patch, flowers] = sheet.fields;
    patch.spots.forEach(([x, z], k) => {
      if (time > (second === undefined ? 6.9 + k * 0.24 : 0) && patch.luck[k] === 0) this.#turnTo(sheet, patch, k, 1, x, z, '#ffd45e');
      if (second !== undefined && time > second + 0.5 + k * 0.13 && patch.luck[k] === 1) this.#turnTo(sheet, patch, k, 2, x, z, ['#ff8fb0', '#8fd8ff', '#ffe07a'][k % 3]);
    });
    if (second === undefined) return;
    flowers.spots.forEach(([x, z], k) => { if (time > second + 0.9 + k * 0.15 && !flowers.luck[k]) this.#turnTo(sheet, flowers, k, 2, x, z, '#c8a0ff', 2); });
    if (!sheet.laughed && time > second + 4.7) { sheet.laughed = true; this.sound.tale('chuckle', () => this.sound.home()); }
    sheet.arc.scale.setScalar(max(0.001, spring((time - second - 0.2) / 0.9)));
  }
  #turnTo(sheet, field, k, luck, x, z, color, high = 0.9) {
    field.luck[k] = luck;
    field.pop[k] = 1;
    this.bits.burst(x, TOP + high, z, 15, { color: tone(color), size: 0.06, speed: 3.6, lift: 1.6, float: 0.55, span: 1.1 });
    this.sound.glint(k + luck * 3);
  }

  _bloom(sheet, dt) {
    const { flower, bloom, hole, mound, sprout, grandpa, you } = sheet;
    const [a, b] = [this.#said(sheet, 0), this.#said(sheet, 1)];
    // You find it, and cry. He comes over, picks it up again, and puts it back in your hand.
    walk(you, [[0, 1.75, 0.45]], a, b > 4.5 ? -0.5 : b < 0 && a < 2.3 ? -0.55 : b < 0 && a < 4.5 ? -0.35 : sheet.sown > 0 ? -1.1 : -1.35, dt);
    walk(grandpa, [[1.6, -4.0, -1.0], [4.0, -0.7, 0.4]], b < 0 ? a : 9, b > 5 ? 0.7 : sheet.sown > 0 ? 1.1 : 1.4, dt);
    if (b < 0) {
      act(you, [[0, POSE.rest], [0.9, POSE.found], [2.4, POSE.cry], [4.9, POSE.hold]], a);
      act(grandpa, [[0, POSE.rest], [2.6, { lean: 0.1, left: [-0.6, 0.2, -0.7], right: [-0.6, 0.2, -0.7] }], [3.7, POSE.lift], [4.6, POSE.give], [6.2, POSE.comfort]], a);
      if (a > 2.7 && a < 4.8 && a > sheet.tears) { sheet.tears = a + 0.16; this.bits.burst(1.45 + (Math.random() - 0.5) * 0.3, TOP + 2.05, 0.5, 1, { color: tone('#9fdcff'), size: 0.045, speed: 0.7, lift: 1, float: 0, span: 0.8, spread: 0.1 }); }
    }
    // Then the two of them plant it. Whoever turned the page early sees it done quickly.
    const was = sheet.sown;
    if (b >= 0 || a > 6.6) sheet.sown += dt * (b >= 0 && sheet.sown < 3.6 ? 2.2 : 1);
    const { sown } = sheet;
    if (sown > 0) {
      act(grandpa, [[0, POSE.dig], [1.15, POSE.kneel], [2.0, POSE.pat], [3.5, POSE.waitOld]], sown);
      act(you, [[0, POSE.ready], [1.15, POSE.sow], [2.0, POSE.press], [3.5, POSE.wait]], sown);
    }
    if (b > 3.3) {
      act(you, [[0, POSE.awe], [4.7, POSE.hooray]], b);
      act(grandpa, [[0, POSE.aweLow], [4.9, (u) => ({ knee: 1, ...POSE.clap(u) })]], b);
    }
    const past = (t) => was < t && sown >= t;
    const [x, , z] = BED;
    for (const t of [0.25, 0.6, 0.95]) if (past(t)) { this.sound.scoop(); this.bits.burst(x, TOP + 0.4, z, 7, { color: tone('#5d3a20'), size: 0.06, speed: 1.7, lift: 1.4, float: 0, span: 0.6 }); }
    if (past(1.75)) this.sound.seed();
    for (const t of [2.25, 2.7, 3.15]) if (past(t)) { this.sound.pat(); this.bits.burst(x, TOP + 0.45, z, 4, { color: tone('#7a5230'), size: 0.045, speed: 1.1, lift: 0.8, float: 0, span: 0.45 }); }
    const filled = smooth(2.0, 3.2, sown);
    hole.visible = sown > 0.1 && filled < 0.95;
    hole.scale.setScalar(max(0.001, 1.7 * smooth(0.1, 1.0, sown)));
    mound.visible = filled > 0.02;
    mound.scale.set(1.9 * (0.5 + 0.5 * filled), 1.7 * filled * (1 + 0.25 * Math.abs(sin(sown * 7)) * (sown < 3.4 ? 1 : 0)), 1.9 * (0.5 + 0.5 * filled));

    // Where the seed is: on the ground, in a hand, or in the earth.
    sheet.held ??= () => {
      const at = this.#said(sheet, 0);
      const ground = new THREE.Vector3(1.05, 0.3, 0.95);
      const mine = this.#hands(sheet, you);
      const his = this.#hands(sheet, grandpa);
      const spot = sheet.sown > 0 || sheet.second !== undefined ? mine : at < 1.4 || (at > 2.5 && at < 4.2) ? ground : at < 2.5 ? mine : at < 5.6 ? his : mine;
      spot.y += spot === ground ? 0 : 0.12;
      spot.lerp(new THREE.Vector3(BED[0], BED[1] + 0.04, BED[2]), between(1.65, 1.9, sheet.sown));
      flower.position.lerp(spot, sheet.fresh ? (sheet.sown > 1.6 ? 1 : 0.22) : 1);
      sheet.fresh = true;
    };
    flower.visible = sheet.time > 0.5;
    const [seed, shine] = flower.children;
    seed.visible = filled < 0.6;
    seed.scale.setScalar(0.45);
    seed.userData.light.visible = false; // dead and dark

    // It answers from under the soil, comes up, and opens on the word.
    const grown = smooth(2.3, 3.45, b);
    const open = spring((b - 3.2) / 0.9);
    sprout.visible = b > 1.7 && grown < 0.35;
    sprout.position.y = 0.09;
    sprout.scale.setScalar(max(0.001, 1.5 * spring((b - 1.7) / 0.6)));
    if (b > 1.75 && sheet.dug < 1) { sheet.dug = 1; this.sound.seed(); this.bits.burst(x, TOP + 0.5, z, 8, { color: tone('#a6dd5a'), size: 0.05, speed: 1.6, lift: 1.2, float: 0.4, span: 0.8 }); }
    bloom.visible = grown > 0.02;
    bloom.position.y = 0.04;
    bloom.scale.setScalar(1.02);
    bloom.rotation.set(0.03 * sin(sheet.time * 1.7), -0.2 + (1 - grown) * 1.6, 0.05 * sin(sheet.time * 1.3) + 0.12 * sin(b * 14) * max(0, 1 - Math.abs(b - 3.7)));
    const [plant, head] = bloom.children;
    plant.scale.set(max(0.001, 0.3 + 0.7 * grown), max(0.001, grown), max(0.001, 0.3 + 0.7 * grown));
    head.position.set(0, 1.72 * grown, 0.04);
    head.scale.setScalar(max(0.001, 0.3 * grown + 1.2 * open));
    shine.visible = b >= 0;
    shine.position.y = 0.15 + 1.6 * grown;
    shine.scale.setScalar(0.9 + 0.7 * smooth(0.6, 2, b) + 3.2 * smooth(3.0, 3.8, b) + 0.2 * sin(sheet.time * 3));
    if (b > 3.4 && !sheet.bloomed) {
      sheet.bloomed = true;
      this.sound.tale('blossom', () => this.sound.lucky(2));
      for (const c of ['#ffd45e', '#ffb0c8', '#fff3c8']) this.bits.burst(x, TOP + 1.9, z, 26, { color: tone(c), size: 0.055, speed: 4.2, lift: 1.5, float: 0.6, span: 1.8 });
    }
  }

  _dry(sheet, dt) {
    const { time, second, third, grandpa, five } = sheet;
    const [a, b, c] = [0, 1, 2].map((n) => this.#said(sheet, n));
    const place = (i) => [0.55 + i * 0.95 - (i % 2) * 0.1, -0.85 + (i % 2) * 0.85];
    // He looks for rain. They come up the road with what they could carry, and he takes it all on himself.
    if (b < 0) {
      walk(grandpa, [[0, -1.7, 0.1]], a, a < 2.8 ? 0.35 : 1.3, dt);
      act(grandpa, [[0, POSE.search], [2.1, POSE.brow], [3.4, POSE.heart]], a);
    } else if (c < 0) {
      walk(grandpa, [[0.2, -1.7, 0.1], [1.0, -2.35, 0.75], [3.9, -2.35, 0.75], [4.4, -2.15, 0.85]], b, b < 3.8 ? -2.1 : 0.15, dt);
      act(grandpa, [[0, POSE.rest], [0.85, POSE.write], [3.85, POSE.shush], [6.3, POSE.heart]], b);
    } else {
      walk(grandpa, [[0, -2.15, 0.85], [0.7, -1.7, 0.6]], c, 0.55, dt);
      act(grandpa, [[0, POSE.spent]], c);
    }
    sheet.quill.visible = b > 0.5 && b < 4.1 && c < 0;
    five.forEach((one, i) => {
      const [x, z] = place(i);
      const from = 0.5 + i * 0.12;
      if (c < 0) walk(one, [[from, 4.6 + (i % 2) * 0.65, -1.25 + i * 0.36], [from + 2.1 + (4 - i) * 0.25, x, z]], a, -1.15 + i * 0.12, dt);
      else walk(one, [[2.6 + (4 - i) * 0.3, x, z], [5.6 + (4 - i) * 0.3, x + 3.3 - i * 0.58, z - 0.1]], c, -1.15 + i * 0.12, dt);
      const woe = [POSE.plead, POSE.weep, POSE.headshake, POSE.despair, POSE.plead][i];
      if (b < 0) act(one, [[0, (u) => POSE.trudge(u + i)], [from + 2.6, (u) => woe(u + i * 0.7)]], a);
      else if (c < 0) act(one, [[0, (u) => woe(u + i * 0.7)], [1.3 + i * 0.5, (u) => (u < 1.72 ? (i === 4 ? POSE.whoop : POSE.hooray)(u) : POSE.joy(u + i * 0.6))]], b);
      else act(one, [[0, (u) => POSE.joy(u + i * 0.6)], [0.9 + i * 0.12, (u) => POSE.byeLeft(u + i * 0.4)], [2.9 + (4 - i) * 0.3, POSE.rest]], c);
      if (one.gift) one.part = { ...one.part, left: [-0.12, 0.16, -0.25] }; // the hand with the sack
    });
    if (second !== undefined && time > second + 0.5 && !sheet.signing) { sheet.signing = true; this.sound.tale('sign'); }
    const upTo = second === undefined ? 0 : smooth(second + 0.5, second + 4.2, time) * 5;
    if (upTo !== sheet.wrote) { sheet.wrote = upTo; sheet.write(upTo); }
    if (third === undefined) return;
    if (sheet.wrote < 5) sheet.write(sheet.wrote = 5);
    const t = time - third;
    // It drains from the edges in, and reaches him last.
    Object.assign(this.wake, { x: -1.7, z: 0.6, grey: min(1, t * 2), reach: 17 * (1 - smooth(0.2, 3.2, t)) ** 1.4 - 1.2 * smooth(4, 5.2, t), ring: 0 });
    if (!sheet.sighed) { sheet.sighed = true; this.sound.tale('drain', () => this.sound.ice()); }
    // The magic leaves him and goes over to them.
    if (t > 0.5 && t < 2.8 && Math.random() < 0.5) { const u = Math.random(); this.bits.burst(-1.6 + u * 4.6, TOP + 1.45 + 0.7 * sin(u * PI), 0.6 - u * 0.7, 1, { color: tone('#ffd45e'), size: 0.05, speed: 0.9, lift: 1.2, float: 0.8, span: 1.1, spread: 0.2 }); }
  }

  // Evening on the porch. It gets dark, and only what the lamp touches keeps its color.
  _porch(sheet, dt) {
    const { time, second, third, grandpa, letter, you } = sheet;
    const gone = third === undefined ? 0 : smooth(third + 0.3, third + 2.4, time);
    const lit = (1 - gone) * smooth(0.5, 1.6, time);
    sheet.windows.forEach((g, i) => { g.material.opacity = 0.9 * lit * (0.94 + 0.06 * sin(time * 7 + i * 2)); });
    sheet.lamp.material.opacity = 0.6 * lit;
    sheet.stars.forEach((g, i) => { g.material.opacity = smooth(0.6 + i * 0.03, 1.8 + i * 0.03, time) * (0.45 + 0.5 * sin(time * 1.4 + i * 2.3) ** 2); });
    sheet.sky.forEach((m) => { m.visible = time > 0.7; });
    // The cups come on the second line, one after the other in the light.
    const set = second === undefined ? undefined : second + 1.95; // on the words "two cups"
    if (time > set && !sheet.poured) { sheet.poured = true; this.sound.tale('cups', () => this.sound.plop()); }
    sheet.steam.forEach((g, i) => { const u = (time * 0.35 + i * 0.5) % 1; g.visible = time > set && !gone; g.position.y = 1.55 + u * 0.8; g.material.opacity = 0.32 * sin(u * PI) * lit; g.scale.setScalar(0.35 + u * 0.5); });
    Object.assign(this.wake, { x: 0.4, z: -0.9, grey: 1, reach: 5.6 * (1 - gone) + 0.001, ring: 0 });
    // He folds down into the page, as paper does.
    const holder = sheet.grandpaHolder;
    if (third !== undefined) holder.scale.y = max(0.001, holder.scale.y * (1 - smooth(third + 0.5, third + 2.0, time)));
    holder.visible = holder.visible && gone < 0.97;
    // You go off down the road, and he waves for as long as he can see you. Then he waits.
    const [a, b, last] = [0, 1, 2].map((n) => this.#said(sheet, n));
    walk(you, [[1.5, 0.6, 0.8], [2.6, 1.7, 1.3], [3.9, 3.0, 0.75], [5.0, 4.2, -0.1], [6.4, 5.7, -0.55]], a, -1.6, dt);
    act(you, [[0, POSE.byeLeft], [1.7, POSE.rest], [3.0, { look: 0.95, right: [-0.3, 1.2, -1.2] }], [4.2, POSE.rest]], a);
    you.parent.scale.multiplyScalar(max(0.001, 1 - max(between(5.9, 6.4, a), between(0, 0.35, b)))); // over the edge of the page
    if (b < 0) {
      walk(grandpa, [[0, -0.6, 0.15]], a, a < 1.9 ? 1.0 : 1.35, dt);
      act(grandpa, [[0, POSE.byeRight], [5.3, POSE.lower]], a);
    } else {
      walk(grandpa, [[0, -0.85, -0.15], [1.45, 0.28, -0.2]], b, b < 2.7 ? 1.75 : b < 5.4 ? 1.1 : 1.6, dt);
      if (last < 0) act(grandpa, [[0, POSE.cups], [1.5, POSE.setDown], [2.7, POSE.search], [5.4, POSE.sigh]], b);
      else act(grandpa, [[0, POSE.byeRight]], last);
    }
    sheet.held ??= () => sheet.cups.forEach((one, i) => {
      const t = sheet.second === undefined ? -1 : sheet.time - sheet.second;
      one.visible = t > 0;
      if (t <= 0) return;
      const table = new THREE.Vector3(1.35 + (i ? 0.31 : -0.31), 0.22 + 0.9 * 1.15, -0.43);
      one.position.copy(this.#hands(sheet, grandpa, i ? 0 : 1, 0.26)).lerp(table, between(1.7, 2.0, t - i * 0.12));
      if (t < 1.7) one.position.y -= 0.06;
    });
    letter.visible = third !== undefined && time > third + 1.5;
    if (!letter.visible) return;
    const fall = min(1, (time - third - 1.5) / 2.6);
    if (!sheet.came) { sheet.came = true; this.sound.tale('letter', () => this.sound.page()); }
    letter.position.set(1.1 + sin(fall * 9) * 0.8 * (1 - fall), 6.2 - 3.9 * fall, 1.5);
    letter.rotation.set(-0.35 + sin(fall * 9 + 1) * 0.5 * (1 - fall), 0, cos(fall * 9) * 0.35 * (1 - fall) - 0.05);
  }

  _gifts(sheet, dt) {
    const { time, seed, second, note, you } = sheet;
    if (!this.crash?.hit) {
      const [a, b] = [this.#said(sheet, 0), this.#said(sheet, 1)];
      // You come home, look around, and find it.
      walk(you, [[0.4, -4.4, 1.3], [1.7, -2.9, 1.55], [2.9, -2.4, 1.5], [4.6, -0.95, 1.2]], a, a < 4.4 ? 0.9 : 1.75, dt);
      sheet.put.visible = a > 4.75;
      you.suitcase.visible = !sheet.put.visible;
      if (this.crash) act(you, [[0, POSE.aghast]], 1);
      else if (b < 0) act(you, [[0, POSE.rest], [1.2, POSE.around], [4.3, POSE.rest], [4.9, POSE.found]], a);
      else act(you, [[0, POSE.found], [1.3, (u) => ({ ...POSE.kneel(u), nod: -0.12 })], [3.3, (u) => ({ knee: 1, ...POSE.heart(u) })]], b);
    }
    note.visible = second !== undefined && !this.crash;
    if (note.visible) { note.scale.setScalar(max(0.001, spring((time - second) / 0.7))); note.rotation.z = 0.05 * sin(time * 1.7) + 0.03; if (!sheet.tied) { sheet.tied = true; this.sound.page(); } }
    if (time > 0.9 && !sheet.glowing) { sheet.glowing = true; this.sound.tale('ember'); }
    seed.position.y = 0.16 + 0.1 * sin(time * 1.8);
    seed.rotation.y = time * 0.7;
    const big = 1 + 0.12 * sin(time * 3);
    seed.userData.light.scale.setScalar(3.2 * big);
    // Everything is asleep except the seed.
    Object.assign(this.wake, { x: 0.05, z: 0.75, grey: 1, reach: 0.55 + 0.35 * smooth(1, 3, time) + 0.9 * smooth(4.4, 5.6, time), ring: 0 });
    if (time > 1 && Math.random() < 0.12) this.bits.burst(0.05, TOP + 1.2, 0.75, 1, { color: tone('#ffd98a'), size: 0.04, speed: 1.3, lift: 2, float: 0.95, span: 1.8, spread: 0.7 });
  }

  // You, the seed, and for a moment him.
  _turn(sheet, dt) {
    const { time, you, grandpa, seed, halo, shoots } = sheet;
    const [a, b] = [this.#said(sheet, 0), this.#said(sheet, 1)];
    walk(you, [[0, -0.75, 1.35]], a, b < 0 ? 0.25 : b < 2.7 ? -0.75 : b < 4.3 ? -0.3 : b < 6.6 ? 0.75 : 0.1, dt);
    if (b < 0) act(you, [[0, POSE.shelter], [1.9, POSE.sigh], [3.6, POSE.hold]], a);
    else act(you, [[0, POSE.hold], [0.7, (u) => ({ ...POSE.hold(u), nod: -0.22, look: -0.3 })], [4.4, POSE.hold], [6.8, (u) => ({ ...POSE.hold(u), left: [-1.5, -0.04, -0.4], right: [-1.5, -0.04, -0.4], lean: -0.02, nod: -0.12 })]], b);
    // He is only there in the light of the seed.
    const here = between(0, 0.8, b) * between(9.6, 8.6, b);
    grandpa.parent.scale.multiplyScalar(max(0.001, here));
    grandpa.parent.visible = here > 0.01;
    walk(grandpa, [[0, -2.2, 1.0]], a, b < 4.4 ? 1.0 : 0.7, dt);
    act(grandpa, [[0, POSE.proud], [1.0, POSE.heart], [2.8, (u) => ({ left: [-1.25 * ease(u * 2.4), -0.05, -0.12], right: [-0.1, 0.16, -0.3], lean: 0.1, nod: 0.06 + 0.07 * sin(u * 5) })], [4.4, POSE.show], [6.6, POSE.byeLeft]], b);
    halo.material.opacity = 0.55 * here;
    halo.scale.setScalar(5 * (0.6 + 0.4 * here) + 0.15 * sin(time * 2.4));
    if (b > 0 && !sheet.came) { sheet.came = true; this.sound.tale('ember', () => this.sound.lucky(1)); this.bits.burst(-2.2, TOP + 1.4, 1.0, 34, { color: tone('#ffd98a'), size: 0.055, speed: 2.8, lift: 1.4, float: 0.85, span: 1.5, spread: 0.8 }); }
    if (b > 8.8 && !sheet.sighed) { sheet.sighed = true; this.sound.glint(6); this.bits.burst(-2.2, TOP + 1.8, 1.0, 40, { color: tone('#ffd98a'), size: 0.055, speed: 1.8, lift: 2.6, float: 0.97, span: 2.4, spread: 0.7 }); }
    // The light goes out over the field, and shows what it could be.
    const wide = smooth(4.4, 6.6, b);
    Object.assign(this.wake, { x: -0.6 + 1.0 * wide, z: 1.3 - 0.6 * wide, grey: 1, reach: 1.1 + 0.5 * smooth(3.5, 5, a) + 1.5 * between(0, 1, b) + 7 * wide, ring: 0 });
    shoots.forEach((m, k) => {
      const up = spring((b - 4.7 - k * 0.17) / 0.7);
      m.visible = up > 0;
      m.scale.setScalar(max(0.001, 1.9 * up));
      m.rotation.z = 0.06 * sin(time * 2 + k);
      if (up > 0 && sheet.dug < k + 1) { sheet.dug = k + 1; this.sound.glint(k); this.bits.burst(m.position.x, TOP + 0.5, m.position.z, 7, { color: tone('#c8f07a'), size: 0.05, speed: 1.8, lift: 1.3, float: 0.4, span: 0.8 }); }
    });
    sheet.held ??= () => {
      const spot = this.#hands(sheet, you);
      spot.y += 0.16;
      seed.position.copy(spot);
    };
    seed.visible = time > 0.3;
    seed.rotation.y = time * 0.7;
    seed.userData.light.scale.setScalar(2.6 + 1.2 * smooth(4, 5.4, a) + 1.6 * wide + 0.2 * sin(time * 3));
  }

  #fall(dt) {
    const c = this.crash;
    c.time += dt;
    const { fallen } = this;
    if (c.away !== undefined) { this.#leave(c, dt); return; }
    if (!c.hit) {
      const y = 26 - 34 * c.time * c.time;
      fallen.position.y = max(TOP + 0.05, y);
      fallen.rotation.set(0.12 * (1 - c.time), 0, 0.16 * (1 - c.time));
      if (y > TOP + 0.05) return;
      c.hit = true;
      c.at = c.time;
      this.shake = 1;
      this.rip.visible = true;
      this.sound.thunder(0);
      this.sound.giant();
      this.sound.stamp();
      for (let i = 0; i < 26; i++) { const a = i / 26 * PI * 2; this.puffs.burst(cos(a) * 3.2, TOP + 0.3, sin(a) * 2.1 + 0.3, 3, { color: tone('#e9d3a8'), size: 0.75, speed: 6.5, lift: 0.7, float: 0.92, span: 1.3 }); }
      this.bits.burst(0, TOP + 0.6, 0.3, 90, { color: tone('#fff0cc'), size: 0.13, speed: 11, lift: 1.3, float: 0.35, span: 1.7, spread: 4 });
      return;
    }
    const t = c.time - c.at;
    // The whole book jumps, and the desk settles.
    fallen.position.y = TOP + 0.05 + 0.55 * Math.abs(sin(min(1, t / 0.32) * PI)) * (t < 0.32 ? 1 : 0);
    fallen.rotation.set(0, 0, 0.05 * sin(t * 26) * Math.exp(-t * 6));
    this.book.position.y = 0.35 * sin(min(1, t / 0.25) * PI);
    this.book.rotation.z = 0.02 * sin(t * 30) * Math.exp(-t * 5);
    this.wake.reach = max(this.wake.reach, 7 * smooth(0, 0.5, t)); // he is always in color
    Object.assign(this.wake, { x: 0, z: -0.6 });
    const { pinch } = fallen.userData;
    pinch.animate(dt, 0);
    this.#take(c, t, dt);
  }

  // He opens his mouth, and in it all goes. Each thing is a bite, and each bite shows.
  #take(c, t, dt) {
    const { pinch, maw } = this.fallen.userData;
    const { loot, props: all, seed, you } = this.sheets[this.page];
    // You are thrown aside, watch it all go, and crawl over to the seed.
    you.placed = true;
    const left = you.parent;
    const off = min(1, t / 0.6);
    if (t < 0.6) {
      you.speed = 0;
      left.position.set(-0.95 - 4.5 * off, 0.22 + sin(off * PI) * 1.5, 1.2 + 0.25 * off);
      you.rotation.y = 1.4;
      act(you, [[0, POSE.aghast]], 1);
    } else {
      left.position.y = 0.22;
      walk(you, [[6.5, -5.45, 1.45], [7.2, -5.0, 1.9]], t, t < 6.5 ? 1.75 : 1.1, dt);
      act(you, [[0, POSE.cower], [2.0, POSE.aghast], [5.2, POSE.despair], [6.5, POSE.rest], [7.1, POSE.shelter]], t);
    }
    left.scale.setScalar(left.userData.s);
    const FIRST = 1.5;
    const EACH = 0.52;
    const FLY = 0.85;
    const last = FIRST + EACH * (loot.length - 1) + FLY;
    if (t > 0.8 && !c.told) { c.told = true; this.on.say(TAKEN[0], 'taken-1'); }
    const open = smooth(FIRST - 0.4, FIRST, t) * smooth(last + 0.25, last, t);
    const mouth = this.spot ??= new THREE.Vector3();
    maw.localToWorld(mouth.set(0, 1.07 - NECK, 0.36));
    this.book.worldToLocal(mouth);
    mouth.y -= TOP;
    loot.forEach((holder, i) => {
      const { home, s, turn, gone } = holder.userData;
      const u = (t - FIRST - i * EACH) / FLY;
      if (gone) return;
      if (u <= 0) {
        // Thrown up by the desk, and trembling as its turn comes.
        const jump = Math.abs(sin(min(1, t / 0.5) * PI)) * 0.7 * (t < 0.5 ? 1 : 0);
        const fear = smooth(-1.2, 0, u) * 0.05;
        holder.position.set(home.x + sin(t * 47 + i) * fear, home.y + jump, home.z);
        holder.rotation.set(0, turn, sin(t * 39 + i * 2) * fear * 1.4);
        return;
      }
      const e = min(1, u) ** 2.2;
      const swirl = sin(min(1, u) * PI);
      holder.position.lerpVectors(home, mouth, e);
      holder.position.y += swirl * 1.7;
      holder.position.x += swirl * (home.x < 0 ? -0.8 : 0.8);
      holder.position.z += swirl * 1.3;
      holder.rotation.set(-e * 1.2, turn + u * u * 5, e * 2.2);
      // Long and thin at the very end, as down a drain.
      const k = s * (1 - 0.93 * smooth(0.45, 1, u));
      holder.scale.set(k, k * (1 + 0.6 * smooth(0.5, 0.95, u)), k);
      if (u > 0.82 && !holder.userData.gulped) { holder.userData.gulped = true; this.sound.tale('gulp', () => this.sound.plop()); }
      if (u < 1) return;
      holder.userData.gone = true;
      holder.visible = false;
      c.bite = 1;
      c.full = (c.full ?? 0) + 1;
      this.bits.burst(mouth.x, mouth.y + TOP, mouth.z, 14, { color: tone(['#ff9a3c', '#ffd98a', '#e8503a'][i % 3]), size: 0.07, speed: 5, lift: 1.2, float: 0.4, span: 0.9 });
    });
    c.bite = max(0, (c.bite ?? 0) - dt * 3.2);
    const gulp = sin(c.bite * PI);
    // The jaw drops past where it should stop, shakes with the pull of air, and snaps at each bite.
    const past = open < 1 ? 0 : 0.14 * sin((t - FIRST) * 9) * Math.exp(-(t - FIRST) * 3);
    const burp = sin(min(1, max(0, (t - last - 0.55) / 0.75)) * PI);
    const wide = open * (1 - 0.62 * gulp) + past + open * 0.025 * sin(t * 43) + 0.26 * burp;
    const { jaw, hat } = maw.userData;
    jaw.morphTargetInfluences[0] = 1 - wide;
    const grown = 1 + 0.42 * open + 0.05 * gulp;
    maw.scale.set(grown * (1 + 0.05 * gulp), grown * (1 - 0.06 * gulp), grown);
    maw.position.set(0, NECK + 0.10 * open, 0.32 * open); // out over his collar
    maw.rotation.set(-0.26 * open + 0.16 * gulp * open - 0.12 * burp, 0, 0.03 * sin(t * 37) * open + 0.05 * sin(t * 4) * open);
    // The hat hops with every swallow.
    hat.position.y = 0.09 * gulp + 0.10 * burp;
    hat.rotation.z = 0.07 * gulp;
    if (open > 0 && !c.opened) { c.opened = true; this.sound.tale('maw'); this.sound.tale('inhale'); }
    if (t > last + 0.2 && !c.shut) { c.shut = true; this.sound.breathed(); }
    if (t > last + 0.55 && !c.burped) { c.burped = true; this.sound.tale('burp'); this.puffs.burst(mouth.x, mouth.y + TOP, mouth.z + 0.4, 9, { color: tone('#b9c27a'), size: 0.5, speed: 3, lift: 0.5, float: 0.9, span: 1.2 }); }
    const fat = 1 + 0.022 * (c.full ?? 0);
    pinch.top.scale.set(fat + 0.09 * gulp, 1 - 0.05 * gulp, fat + 0.09 * gulp);
    pinch.top.rotation.x = 0.05 + 0.13 * open;
    // First he looks over what there is, then rakes it in with both hands, and pats his belly after.
    const eye = smooth(0.35, 0.6, t) * smooth(FIRST - 0.2, FIRST - 0.5, t);
    maw.rotation.y = 0.55 * sin((t - 0.35) * 5.2) * eye;
    const rub = smooth(last + 0.9, last + 1.3, t) * smooth(last + 3.6, last + 3.2, t);
    pinch.top.rotation.y = 0.12 * sin(t * 6) * open;
    pinch.top.rotation.z = 0.05 * sin(t * 6 + 1) * open + 0.03 * sin(t * 7) * rub;
    pinch.arms.forEach((arm, i) => {
      const rake = sin(t * 6 + i * PI);
      arm.rotation.x = -1.15 * open + 0.4 * rake * open - (0.75 + 0.14 * sin(t * 7 + i * PI)) * rub;
      arm.rotation.z += (i ? 1 : -1) * ((0.25 + 0.2 * rake) * open - 0.35 * rub);
    });
    // The seed is thrown clear. It lies in the light at the edge of the page, and he looks right over it.
    const holder = all.find((h) => h.children[0] === seed);
    const a = min(1, t / 0.8);
    const { s } = holder.userData;
    holder.position.set(0.05 - 4.3 * a, 0.2 + sin(a * PI) * 2.4, 0.75 + 1.25 * a);
    holder.scale.setScalar(s * (1 + 0.25 * smooth(last + 1.6, last + 2.2, t)));
    holder.rotation.set(0, 0, a * 6.1);
    seed.userData.light.scale.setScalar(3.2 + 2.6 * smooth(last + 1.5, last + 2.3, t) + 0.3 * sin(t * 4));
    if (t > last + 1.7 && !c.missed) { c.missed = true; this.on.say(TAKEN[1], 'taken-2'); this.sound.tale('ember', () => this.sound.lucky(1)); }
    if (t > last + 3.7 && !c.asked) { c.asked = true; this.sound.stamp(); pinch.reach = 1; this.on.bill(); }
  }

  // Who the line is about, as [how far to the side, how near].
  #about() {
    const sheet = this.sheets[this.page];
    if (!sheet) return [0, 1];
    const [b, c] = [this.#said(sheet, 1), this.#said(sheet, 2)];
    return {
      gold: b > 0.4 ? [-2.0, 0.56] : [0, 1],
      bloom: b > 2.6 ? [0.55, 0.8] : sheet.sown > 0 ? [0.55, 0.68] : [0.4, 0.86],
      dry: c > 0 ? [0, 0.95] : b > 0 && b < 4.6 ? [-1.5, 0.66] : b > 0 ? [0.2, 0.85] : [0.4, 0.88],
      porch: c > 0 ? [0.4, 0.9] : b > 0 ? [0.7, 0.62] : [0.8, 0.84],
      turn: b > 4.3 ? [0.2, 0.9] : b > 0 ? [-1.3, 0.64] : [-0.7, 0.62],
      gifts: sheet.time > 3.6 ? [0.2, 0.68] : [0, 0.95],
    }[sheet.name] ?? [0, 1];
  }

  #look(dt) {
    const { camera } = this;
    camera.aspect = innerWidth / innerHeight;
    // Tall screens stand further back, so that both pages fit.
    const wide = min(1, camera.aspect / 1.55);
    const back = (camera.aspect < 1 ? 1.15 : 1) / max(0.42, wide);
    const tall = camera.aspect < 1;
    // Slowly nearer for as long as a line is read.
    const close = ({ bloom: tall ? 0.9 : 0.74, porch: tall ? 1 : 0.96, gifts: tall ? 1 : 0.92 }[PAGES[this.page]?.scene] ?? 1) * (1 - 0.07 * smooth(0, 10, this.since));
    this.zoom += ((this.crash?.hit ? (tall ? 0.84 : 1.03) : close) - this.zoom) * (this.zoom ? min(1, dt * 1.6) : 1);
    const open = 1 + 0.5 * (1 - smooth(0, 2.2, this.time));
    const far = this.zoom * back * open * (this.near ?? 1);
    // Closer to whoever it is about, sideways as far as the zoom leaves room.
    const [aside, by] = this.crash ? [0, 1] : this.#about();
    this.aside = (this.aside ?? 0) + (aside - (this.aside ?? 0)) * min(1, dt * 1.3);
    this.near = (this.near ?? 1) + (by - (this.near ?? 1)) * min(1, dt * 1.3);
    const sway = sin(this.time * 0.21);
    this.shake = max(0, this.shake - dt * 1.8);
    const jolt = this.shake ** 2 * 0.7;
    camera.position.set((this.aside ?? 0) + sway * 1.3 + (Math.random() - 0.5) * jolt, (8.6 - 0.75 * this.high) * far + (Math.random() - 0.5) * jolt, 17.5 * far);
    camera.lookAt((this.aside ?? 0) + sway * 0.2, (camera.aspect < 1 ? 1.0 : 1.35) * this.zoom + (this.high += ((!this.crash?.hit ? 0 : this.crash.burped ? 1.7 : 3.3) - this.high) * min(1, dt * 3.5)) - (camera.aspect < 1 ? 2.5 : 0.75), -0.4);
    camera.updateProjectionMatrix();
    this.scene.fog.near = 24 * back * this.zoom;
    this.scene.fog.far = 52 * back * open;
  }
}
