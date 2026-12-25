// The five neighboring farms, asleep and grey since the dry year. Grandpa's magic reaches them one by one.
import * as THREE from 'three';
import { FARMS, FARM, height } from './place.js';
import { barn, cottage, fence, Person } from './ranch.js';
import { part, join, box, puff, each, sign, trees } from './models.js';
import { plants, cropMaterial, cropMesh } from './produce.js';
import { LOOK } from './look.js';

const PAINT = ['#f6d7c8', '#ffe9a8', '#cfe3e6', '#e7efc9', '#ecd9f0'];
const COLUMNS = 7;
const LINES = 4;
const dummy = new THREE.Object3D();
const SPHERE = new THREE.Sphere(new THREE.Vector3(), 24);

function board(...lines) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 380;
  const g = c.getContext('2d');
  g.fillStyle = '#2f2a3a';
  g.fillRect(0, 0, 1024, 380);
  g.fillStyle = '#e9dfc6';
  g.textAlign = 'center';
  lines.forEach(([text, size, y]) => { g.font = `900 ${size}px "Fraunces Variable", serif`; g.fillText(text, 512, y); });
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return sign(map);
}

export class Valley {
  // `free` is a shared list, 0 for asleep and 1 for awake, that the ground is coloured by.
  constructor(scene, free) {
    this.free = free;
    const shed = barn().geometry.clone().scale(0.62, 0.62, 0.62).rotateY(-0.5).translate(-8.6, 0, -8.5);
    const firm = cropMaterial(false);
    this.farms = FARMS.map((farm, i) => {
      const group = new THREE.Group();
      const y = height(farm.x, farm.z);
      group.position.set(farm.x, y, farm.z);
      const ground = (x, z) => height(farm.x + x, farm.z + z) - y;
      const amount = { value: 0 };
      // One material to a farm, so that each can come back to life on its own.
      const material = new THREE.MeshLambertMaterial({ vertexColors: true });
      material.onBeforeCompile = (shader) => {
        shader.uniforms.uFree = amount;
        shader.fragmentShader = shader.fragmentShader
          .replace('#include <common>', '#include <common>\nuniform float uFree;')
          .replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.5, 0.2))) * vec3(0.5, 0.48, 0.56), diffuseColor.rgb, uFree);');
      };
      material.customProgramCacheKey = () => 'farm';
      const home = cottage.clone().scale(1.15, 1.15, 1.15).translate(3.5, ground(3.5, -9.5) - 0.3, -9.5);
      const tree = (x, z, s, turn) => { const g = trees.round.mid.clone().scale(s, s, s).rotateY(turn).translate(x, ground(x, z) - 0.1, z); const { color, leaf } = g.attributes; const tint = new THREE.Color('#b4c25a'); for (let k = 0; k < color.count; k++) if (leaf.getX(k) > 0.5) color.setXYZ(k, color.getX(k) * tint.r, color.getY(k) * tint.g, color.getZ(k) * tint.b); return g; };
      const building = new THREE.Mesh(join(
        home, shed.clone().translate(0, ground(-8.6, -8.5) - 0.3, 0),
        part(box(6.6, 0.35, 0.3), [PAINT[i], PAINT[i]], { at: [3.5, ground(3.5, -9.5) + 3.1, -6.6] }),
        tree(11.5, -10, 1, i), tree(-2.6, -12.5, 0.85, i + 2),
        ...each(9, (k) => fence.clone().translate(-13.5 + k * 3, ground(-12 + k * 3, 14), 14)),
        ...[[11.5, -3], [9.6, -4.2]].map(([x, z], k) => part(puff(1.1, 2, k), ['#c89a3c', '#f0d078'], { at: [x, ground(x, z) + 0.6, z], scale: [1, 0.9, 1] })),
      ), material);
      building.castShadow = building.receiveShadow = true;
      const count = COLUMNS * LINES;
      const rows = plants[farm.crop].tiny.map((g) => { const m = cropMesh(g, count, firm); m.castShadow = false; return m; });
      group.add(building, ...rows);
      const notice = board(['ASLEEP', 190, 200], ['since the dry year', 90, 315]);
      notice.position.set(-1, ground(-1, 13), 12.4);
      notice.rotation.y = Math.atan2(3 - farm.x, -5 - farm.z);
      notice.scale.setScalar(1.7);
      group.add(notice);
      const person = new Person(farm.who);
      person.position.set(1.6, ground(1.6, -4.4), -4.4);
      person.rotation.y = Math.atan2(3 - farm.x, -5 - farm.z);
      person.wave = 1;
      group.add(person);
      scene.add(group);
      return { group, amount, rows, notice, person, ground, shown: -1 };
    });
  }

  // `won` farms are awake. They change over a few seconds.
  update(dt, won, frustum) {
    this.farms.forEach((farm, i) => {
      this.free[i] = i < won ? Math.min(1, this.free[i] + dt / 4) : 0;
      const free = this.free[i];
      // A farm out of sight is not drawn at all.
      SPHERE.center.copy(farm.group.position);
      farm.group.visible = !frustum || frustum.intersectsSphere(SPHERE);
      if (free === 1 && farm.group.visible) farm.person.animate(dt, 0);
      if (farm.shown === free) return;
      farm.shown = free;
      farm.amount.value = free;
      farm.notice.visible = free < 0.15;
      farm.person.visible = free > 0.5;
      const count = COLUMNS * LINES;
      for (let k = 0; k < count; k++) {
        const x = (k % COLUMNS - (COLUMNS - 1) / 2) * 3.6;
        const z = -0.6 + Math.floor(k / COLUMNS) * 3.8;
        // They come up in a wave.
        const t = Math.min(1, Math.max(0, free * 2.2 - k / count * 1.2));
        dummy.position.set(x, farm.ground(x, z), z);
        dummy.rotation.set(0, k * 2.4, 0);
        dummy.scale.setScalar(Math.max(0.001, 2.1 * t * (1 + 0.35 * Math.sin(t * Math.PI))));
        dummy.updateMatrix();
        for (const m of farm.rows) { m.setMatrixAt(k, dummy.matrix); m.setLuck(k, 0); }
      }
      for (const m of farm.rows) { m.done(free ? count : 0); }
    });
  }

  // Straight to how things are, as after loading.
  settle(won) { this.free.forEach((_, i) => { this.free[i] = i < won ? 1 : 0; }); }
}

export const farmGLSL = `
uniform float uFree[${FARMS.length}];
// How much a spot belongs to a neighboring farm, and how alive that farm is.
vec2 farmAt(vec2 p) {
  vec2 found = vec2(0.0);
  ${FARMS.map(({ x, z }, i) => `{ vec2 q = abs(p - vec2(${x.toFixed(1)}, ${z.toFixed(1)})); float in_ = 1.0 - smoothstep(${(FARM - 0.8).toFixed(1)}, ${(FARM + 0.6).toFixed(1)}, max(q.x, q.y) + noise2(p * 0.7) * 1.2); found += vec2(in_, uFree[${i}] * in_); }`).join('\n  ')}
  return found;
}
vec3 farmColor(vec2 p, float free) {
  float line = 0.5 + 0.5 * sin(p.y * 1.6535);
  vec3 dead = mix(vec3(0.17, 0.155, 0.15), vec3(0.27, 0.25, 0.23), noise2(p * 0.5) * 0.6 + line * 0.4);
  vec3 alive = mix(${`vec3(${new THREE.Color(LOOK.soil[1]).toArray().map((v) => v.toFixed(3))})`}, ${`vec3(${new THREE.Color('#a9b94c').toArray().map((v) => v.toFixed(3))})`}, 0.35 + line * 0.65);
  return mix(dead, alive, free);
}`;
