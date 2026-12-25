// Draws a small picture of everything in the catalogue, from the game's own models.
import * as THREE from 'three';
import { CROPS, JOBS, PARTS } from './economy.js';
import { LOOK } from './look.js';
import { mesh } from './models.js';
import { items, weed } from './produce.js';
import { stand, can, satchel, bootShape, balloon, Person } from './ranch.js';

const SIZE = 256;

export function takePictures(renderer) {
  const scene = new THREE.Scene();
  const light = new THREE.DirectionalLight('#ffe6c0', 3.2);
  light.position.set(-0.6, 1.2, 1);
  const back = new THREE.DirectionalLight('#fff', 1.2);
  back.position.set(1, 1, -1);
  scene.add(light, back, new THREE.HemisphereLight(LOOK.fillSky, LOOK.fillGround, 2.6));
  const camera = new THREE.PerspectiveCamera(24, 1, 0.01, 500);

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
  const taxman = new Person(1, 'taxman');
  taxman.animate(0, 0);
  all.taxman = { model: taxman, from: [0.35, 0.05, 1], near: 1.35, up: 0.52 };
  const shop = stand();
  shop.userData.broken.visible = false;
  all.stand = { model: shop, from: [0.4, 0.25, 1], near: 3 };
  all.field = { model: mesh(weed), from: [0.4, 0.4, 1] };
  all.boots = { model: mesh(bootShape), from: [0.5, 0.35, 1] };
  all.reach = { model: mesh(can()), from: [1, 0.35, -0.2] };
  all.soil = { model: mesh(satchel), from: [0.4, 0.35, 1] };
  PARTS.forEach(({ id }, i) => {
    const whole = balloon();
    whole.userData.pieces.forEach((piece, k) => { piece.visible = k === i || (i === 3); });
    for (const part of [whole.userData.frame, whole.children[0], whole.userData.flame]) part.removeFromParent();
    if (i < 3) whole.userData.pieces.forEach((piece, k) => { if (k !== i) piece.removeFromParent(); });
    all[id] = { model: whole, from: [0.4, i === 3 ? 0.05 : 0.3, 1], near: 3 };
  });

  const shadows = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  renderer.setPixelRatio(1);
  renderer.setSize(SIZE, SIZE, false);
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
    picture.width = picture.height = SIZE;
    picture.getContext('2d').drawImage(renderer.domElement, 0, 0);
    pictures[id] = picture;
    scene.remove(model);
  }
  renderer.shadowMap.enabled = shadows;
  return pictures;
}
