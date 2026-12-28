import { HILL, random } from './place.js';
import { JOBS } from './economy.js';
import { Person, satchel } from './ranch.js';
import { Robot } from './robot.js';
import { mesh } from './models.js';
import { walk } from './rules/people.js';
import { Animal } from './pets.js';

export const bodiesIn = (scene) => ({
  person: (n, job) => new Person(n, job),
  robot: (sleek) => new Robot(sleek),
  animal: (id) => new Animal(id),
  sack() { const one = mesh(satchel); one.scale.setScalar(0.62); one.position.set(0, -0.56, 0.03); one.castShadow = false; return one; },
  add: (one) => scene.add(one),
  remove: (one) => scene.remove(one),
});

export class Crowd {
  people = [];

  constructor(scene) { this.scene = scene; }

  gather(known, crew) {
    this.clear();
    const count = Math.min(46, Math.max(8, known));
    for (let i = 0; i < count + crew.length; i++) {
      const w = i < crew.length ? crew[i] : null;
      const person = w ? new Person(JOBS.find((j) => j.id === w.job).look[w.n] ?? w.number, w.job) : new Person(i - crew.length);
      const a = Math.PI / 2 + (random(i, 61) - 0.5) * 4.6;
      const r = (w ? 4.4 : 5.6) + random(i, 62) * (w ? 1 : 6);
      person.place = { x: HILL.x + Math.cos(a) * r, z: HILL.z + Math.sin(a) * r };
      person.position.set(person.place.x * 1.4, 0, person.place.z + 12);
      person.wave = 0;
      this.scene.add(person);
      this.people.push(person);
    }
  }

  update(dt, balloon, waving) {
    this.people.forEach((person, i) => {
      const there = walk(person, person.place.x, person.place.z, 3, dt);
      if (there) person.face(balloon.x - person.position.x, balloon.z - person.position.z, dt);
      person.wave = waving && there ? 1 : 0;
      if (waving && Math.random() < dt * 0.12) person.cheer = 1 + random(i, 9);
    });
  }

  clear() {
    for (const person of this.people) this.scene.remove(person);
    this.people.length = 0;
  }
}
