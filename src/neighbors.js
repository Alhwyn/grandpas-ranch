import { Person, basketShape } from './ranch.js';
import { join, mesh } from './models.js';
import { Hosts } from './rules/hosts.js';

export class Neighbors extends Hosts {
  constructor(scene, game, garden, on) {
    super({
      person: (who) => new Person(who),
      crate(x, y, z) {
        const crate = mesh(join(basketShape().scale(1.7, 1.7, 1.7).translate(0, 0.17, 0), basketShape().scale(1.45, 1.45, 1.45).translate(0.72, 0.145, 0.3)));
        crate.position.set(x, y, z);
        scene.add(crate);
        return crate;
      },
      add: (one) => scene.add(one),
      remove: (one) => scene.remove(one),
    }, game, garden, on);
  }
}
