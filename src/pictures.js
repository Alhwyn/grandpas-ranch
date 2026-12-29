import * as THREE from 'three';
import { ANIMALS, CROPS, DISHES, EGGS, FOLK, JOBS, PARTS, MACHINES } from './economy.js';
import { LOOK } from './look.js';
import { mesh, sculpture } from './models.js';
import { items, weed } from './produce.js';
import { art } from './art.js';
import { Robot } from './robot.js';
import { Barn } from './barn.js';
import { dishModel } from './kitchen.js';
import { Animal } from './pets.js';
import { stand, can, satchel, bootShape, balloon, Person } from './ranch.js';

const SIZE = 256;

export function takePictures(renderer) {
  const group = (...list) => { const g = new THREE.Group(); g.add(...list); return g; };
  const all = {};
  for (const { id } of CROPS) {
    const model = mesh(items[id]);
    if (id === 'carrot' || id === 'corn') model.rotation.z = -0.6;
    if (id === 'sunflower') model.rotation.x = 1.1;
    all[id] = { model: group(model), from: [0.3, 0.3, 1], near: { carrot: 2.5, corn: 2 }[id] ?? 2.9 };
  }
  JOBS.forEach(({ id, look }) => {
    const person = new Person(look[0], id);
    person.animate(0, 0);
    all[id] = { model: person, from: [0.35, 0.12, 1], near: 2.3, up: 0.42 };
  });
  for (const { id } of FOLK) {
    const person = new Person(1, id);
    person.animate(0, 0);
    all[id] = { model: person, from: [0.35, 0.10, 1], near: 1.9, up: 0.42 };
  }
  const tints = { jam: '#e02a2a', juice: '#ffb52e', pie: '#d8301c' };
  for (const { id } of DISHES) all[`dish-${id}`] = { model: group(dishModel({ id, tint: tints[id] })), from: [0.35, 0.42, 1], near: 2.5 };
  for (const { id } of ANIMALS) {
    const animal = new Animal(id);
    animal.phase = animal.time = 0;
    animal.animate(0.001, 0);
    animal.beast.ground.removeFromParent();
    all[id] = { model: animal, from: [0.55, 0.22, 1], near: 1.75 };
  }
  for (const { id } of EGGS) all[id] = { model: group(sculpture(art[id])), from: [0.3, 0.2, 1], near: 3 };
  const taxman = new Person(1, 'taxman');
  taxman.animate(0, 0);
  all.taxman = { model: taxman, from: [0.30, 0.02, 1], near: 1.12, up: 0.36 };
  const shop = stand();
  shop.userData.broken.visible = false;
  shop.userData.tables.forEach((table) => table.removeFromParent());
  for (const level of [1, 2, 3]) {
    const more = stand();
    more.userData.broken.removeFromParent();
    more.userData.show(level);
    for (const step of [...more.userData.fixed.children]) if (!step.visible) step.removeFromParent();
    all[`shop${level}`] = { model: more, from: [0.35, 0.18, 1], near: 2.5 };
  }
  for (const step of [...shop.userData.fixed.children]) if (!step.visible) step.removeFromParent();
  all.stand = { model: shop, from: [0.4, 0.25, 1], near: 3 };
  all.field = { model: mesh(weed), from: [0.4, 0.4, 1] };
  const slant = (name, x, z) => { const m = sculpture(art[name]); m.rotation.set(x, 0, z); return group(m); };
  Object.assign(all, {
    glove1: { model: slant('arm-glove', 0.5, -0.5), from: [0.5, 0.35, -1], near: 2.1 }, glove2: { model: slant('arm-magic', 0.5, -0.5), from: [0.5, 0.35, -1], near: 2.1 }, glove3: { model: group(sculpture(art.whistle)), from: [0.5, 0.5, 1], near: 2.7 },
    sow1: { model: slant('held-stick', 0, 2.5), from: [0.2, 0.2, 1], near: 2.7 }, sow2: { model: slant('held-drill', 0, 2.7), from: [0.3, 0.3, 1], near: 2.7 }, sow3: { model: group(sculpture(art.pouch)), from: [0.35, 0.45, 1], near: 2.8 },
    pour1: { model: slant('held-hose', 0.2, 0), from: [1, 0.25, 0.1], near: 2.2 }, pour2: { model: slant('held-hose', 0.2, 0), from: [0.7, 0.3, -1], near: 1.6, up: 0.4 }, pour3: { model: group(sculpture(art.jar)), from: [0.3, 0.5, 1], near: 2.7 },
  });
  Object.assign(all, {
    trowel: { model: slant('held-trowel', 0, 2.4), from: [0.2, 0.2, 1], near: 2.5 }, can: { model: group(sculpture(art['held-can'])), from: [1, 0.35, 0.3], near: 2.5 },
    carry: { model: group(sculpture(art['held-basket'])), from: [0.3, 0.6, 1], near: 2.5 }, belt: { model: group(sculpture(art.pouch)), from: [0.3, 0.5, 1], near: 2.5 }, sprout: { model: group(sculpture(art.sprout)), from: [0.3, 0.4, 1], near: 2.7 },
  });
  const friend = new Person(3);
  friend.animate(0, 0);
  all.friend = { model: friend, from: [0.25, 0.04, 1], near: 1.0, up: 0.5 };
  all.gift = { model: group(sculpture(art['gift-parcel'])), from: [0.45, 0.5, 1], near: 2.6 };
  const top = sculpture(art['gift-lid']);
  top.position.set(0, 0.75, -0.43);
  all.crate = { model: group(sculpture(art['gift-crate']), top), from: [0.45, 0.45, 1], near: 2.5 };
  all.golden = { model: group(sculpture(art.scarecrow)), from: [0.2, 0.08, 1], near: 1.5, up: 0.55 };
  all.boots = { model: mesh(bootShape), from: [0.5, 0.35, 1] };
  all.reach = { model: mesh(can()), from: [1, 0.35, -0.2] };
  all.soil = { model: mesh(satchel), from: [0.4, 0.35, 1] };
  const sprayer = sculpture(art['sprinkler-head']);
  sprayer.position.y = 1.1;
  const wheels = [['wheel-back', 0.76, 0.74, -0.72], ['wheel-front', 0.66, 0.42, 1.15]].flatMap(([name, x, y, z]) => [-1, 1].map((s) => { const w = sculpture(art[name]); w.position.set(s * x, y, z); w.scale.x = s; return w; }));
  const reel = sculpture(art.reel);
  reel.position.y = 0.52;
  const machines = { sprinkler: [sculpture(art.sprinkler), sprayer], tractor: [sculpture(art.tractor), ...wheels], harvester: [sculpture(art.header), reel] };
  for (const { id } of MACHINES) all[id] = { model: group(...machines[id]), from: id === 'sprinkler' ? [0.5, 0.3, 1] : [0.9, 0.4, 1], near: id === 'harvester' ? 2.6 : 2.4 };
  for (const sleek of [false, true]) {
    const robot = new Robot(sleek);
    robot.animate(0.001, 0);
    all[sleek ? 'robot2' : 'robot1'] = { model: robot, from: [0.35, 0.12, 1], near: 2.35 };
  }
  for (const stage of [1, 2]) {
    const one = new Barn();
    one.show(stage);
    one.position.set(0, 0, 0);
    one.rotation.y = 0;
    for (const child of [...one.children]) if (!child.visible) child.removeFromParent();
    all[`barn${stage}`] = { model: one, from: [0.25, 0.16, 1], near: stage === 2 ? 2.3 : 2.5 };
  }
  const cog = sculpture(art['barn-gear']);
  cog.rotation.z = 0.2;
  all.tune = { model: group(cog), from: [0.35, 0.2, 1], near: 2.7 };
  PARTS.forEach(({ id }, i) => {
    const whole = balloon();
    whole.userData.pieces.forEach((piece, k) => { piece.visible = k === i || (i === 3); });
    for (const part of [whole.userData.frame, whole.children[0], whole.userData.flame]) part.removeFromParent();
    if (i < 3) whole.userData.pieces.forEach((piece, k) => { if (k !== i) piece.removeFromParent(); });
    all[id] = { model: whole, from: [0.4, i === 3 ? 0.05 : 0.3, 1], near: 3 };
  });
  return shoot(renderer, all);
}

export function shoot(renderer, all, size = SIZE) {
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight('#ffe6c0', 3.2);
  light.position.set(-0.6, 1.2, 1);
  const back = new THREE.DirectionalLight('#fff', 1.2);
  back.position.set(1, 1, -1);
  scene.add(light, back, new THREE.HemisphereLight(LOOK.fillSky, LOOK.fillGround, 2.6));
  const camera = new THREE.PerspectiveCamera(24, 1, 0.01, 500);

  const shadows = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(1);
  renderer.setSize(size, size, false);
  renderer.setClearColor('#000000', 0);
  const pictures = {};
  const bounds = new THREE.Box3();
  const ball = new THREE.Sphere();
  for (const [id, { model, from, near = 3.5, up = 0 }] of Object.entries(all)) {
    scene.add(model);
    bounds.setFromObject(model).getBoundingSphere(ball);
    ball.center.y += up * ball.radius;
    camera.position.set(...from).normalize().multiplyScalar(ball.radius * near * 1.45).add(ball.center);
    camera.lookAt(ball.center);
    renderer.clear();
    renderer.render(scene, camera);
    const picture = document.createElement('canvas');
    picture.width = picture.height = size;
    picture.getContext('2d').drawImage(renderer.domElement, 0, 0);
    pictures[id] = picture;
    scene.remove(model);
  }
  renderer.shadowMap.enabled = shadows;
  return pictures;
}
