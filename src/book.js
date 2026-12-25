// The collection book: every crop in every special version, and every dish. Each stamp makes all you sell worth a little more.
import * as THREE from 'three';
import { ANIMALS, CROPS, DISHES, STAMPS, look, stamps, count, fame, isFruit, short } from './economy.js';
import { shoot } from './pictures.js';
import { cropMesh, cropMaterial, items } from './produce.js';

// How each version is shown, and how near the camera goes.
const SHOWN = { grown: [{}, 3.5], full: [{}, 2.75], golden: [{ luck: 1 }, 3.2], rainbow: [{ luck: 2 }, 3.2], wet: [{ marks: 1 }, 3.2], chilled: [{ marks: 2 }, 3.2], frozen: [{ marks: 4 }, 3.2], shocked: [{ marks: 8 }, 3.2], starlit: [{ marks: 16 }, 3.2], giant: [{ luck: 1 }, 2.45] };
const el = (tag, more, ...inside) => { const e = Object.assign(document.createElement(tag), more); e.append(...inside); return e; };

export class Book {
  open = 0; // the page: a crop, or CROPS.length and up for the dishes
  #cache = new Map();

  // `redo` puts the view back after the pictures are taken.
  constructor(root, game, renderer, pictureURL, redo) { Object.assign(this, { root, game, renderer, pictureURL, redo }); }

  // A picture of one crop in every version.
  #versions(crop) {
    if (!this.#cache.has(crop)) {
      this.material ??= cropMaterial(false);
      const { id } = CROPS[crop];
      const all = Object.fromEntries(STAMPS.map((stamp) => {
        const [item, near] = SHOWN[stamp.id];
        const m = cropMesh(items[id], 1, this.material);
        const turn = new THREE.Euler(id === 'sunflower' ? 1.1 : 0, 0, id === 'carrot' || id === 'corn' ? -0.6 : 0);
        m.setMatrixAt(0, new THREE.Matrix4().makeRotationFromEuler(turn));
        m.setLuck(0, look({ luck: 0, marks: 0, ...item }));
        m.done(1);
        const model = new THREE.Group();
        model.add(m);
        return [stamp.id, { model, from: [0.3, 0.3, 1], near }];
      }));
      const pictures = shoot(this.renderer, all, 176);
      this.redo();
      this.#cache.set(crop, Object.fromEntries(Object.entries(pictures).map(([key, c]) => [key, c.toDataURL('image/webp', 0.9)])));
    }
    return this.#cache.get(crop);
  }

  fill(turned = this.turned) {
    count(this.game);
    this.turned = turned;
    const { game, root } = this;
    const total = CROPS.length * STAMPS.length + DISHES.length + ANIMALS.length;
    root.querySelector('#stamps').textContent = `${stamps(game)} of ${total}`;
    root.querySelector('#worth-more').textContent = `Everything you sell is worth ${Math.round((fame.more - 1) * 100)}% more. Every new stamp adds 1%.`;
    const tile = (page, picture, got, of) => {
      const b = el('button', { className: `item leaf ${page === this.open ? 'now' : ''} ${got ? '' : 'secret'} ${got === of ? 'all' : ''}` }, el('img', { src: picture, alt: '' }), el('small', { textContent: got === of ? 'All' : of > 1 ? `${got}/${of}` : '' }));
      b.addEventListener('click', () => { this.open = page; this.fill(); turned(); });
      return b;
    };
    const order = CROPS.map((_, i) => i).sort((a, b) => Number(isFruit(a)) - Number(isFruit(b)) || CROPS[a].pays - CROPS[b].pays);
    root.querySelector('#leaves').replaceChildren(
      ...order.map((i) => tile(i, this.pictureURL[CROPS[i].id], STAMPS.filter(({ bit }) => game.book[CROPS[i].id] & bit).length, STAMPS.length)),
      ...DISHES.map(({ id }, i) => tile(CROPS.length + i, this.pictureURL[`dish-${id}`], game.cooked[id] ? 1 : 0, 1)),
      ...ANIMALS.map(({ id }, i) => tile(CROPS.length + DISHES.length + i, this.pictureURL[id], game.animals.includes(id) ? 1 : 0, 1)));
    root.querySelector('#page').replaceChildren(...(this.open < CROPS.length ? this.#crop(this.open) : this.open < CROPS.length + DISHES.length ? this.#dish(DISHES[this.open - CROPS.length]) : this.#animal(ANIMALS[this.open - CROPS.length - DISHES.length])));
  }

  #crop(i) {
    const { id, name, pays, time } = CROPS[i];
    const have = this.game.book[id] ?? 0;
    const pictures = this.#versions(i);
    return [el('h2', { textContent: have ? name : 'Not grown yet' }), el('p', { textContent: have ? `Sells for $${short(pays)}. Grows in ${time} seconds.` : isFruit(i) ? 'Its seed comes with the seed cart.' : 'Its seed is in the catalogue.' }),
      el('div', { className: 'versions' }, ...STAMPS.map((stamp) => el('div', { className: have & stamp.bit ? 'got' : 'secret' }, el('img', { src: pictures[stamp.id], alt: '' }), el('strong', { textContent: stamp.name }), el('small', { textContent: stamp.how }))))];
  }

  #animal({ id, name, kind, about }) {
    const have = this.game.animals.includes(id);
    return [el('h2', { textContent: have ? `${name} the ${kind}` : 'Not hatched yet' }), el('p', { textContent: have ? about : 'Still in an egg somewhere.' }), el('div', { className: 'versions one' }, el('div', { className: have ? 'got' : 'secret' }, el('img', { src: this.pictureURL[id], alt: '' })))];
  }

  #dish({ id, name, from, times }) {
    const n = this.game.cooked[id] ?? 0;
    return [el('h2', { textContent: n ? name : 'Not cooked yet' }), el('p', { textContent: `${from}. Worth ${times} times as much.` }), el('div', { className: `versions one ${n ? '' : 'secret'}` }, el('div', { className: n ? 'got' : 'secret' }, el('img', { src: this.pictureURL[`dish-${id}`], alt: '' }), el('strong', { textContent: n ? `${n} made` : 'Cook it in the copper pot at the factory' })))];
  }
}
