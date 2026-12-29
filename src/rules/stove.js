import { DISHES, POT, brew, count, fill, has, nextToday, worth } from '../economy.js';

export const COOK = 15;
export const ROOMY = 8;
const AT_ONCE = 4;
const RIDE = 8;
const FLIGHT = 12;

export function bestDish(game, stock) {
  const spare = stock.flatMap((list) => { const sorted = [...list].sort((a, b) => worth(b) - worth(a)); return sorted.slice(0, Math.max(list.filter((item) => item.luck).length, list.length - 5)); });
  let top = null;
  for (const { id } of DISHES) {
    if (!game.cooked[id]) continue;
    const items = fill(id, spare);
    if (!items) continue;
    const { pays } = brew(game, id, items);
    if (!top || pays > top.pays) top = { id, items, pays };
  }
  return top;
}

export class Stove {
  #cooking = 0;
  #rides = [];
  #flight = 0;
  #wait = 0;

  constructor(game, stock, on) { Object.assign(this, { game, stock, on }); }

  get open() { return this.game.barn > 1; }
  get left() { return POT - (this.game.pot.length - this.#rides.length); }

  cook(id, basket = []) {
    if (!this.open || this.left < 1 || !DISHES.some((dish) => dish.id === id)) return false;
    return this.#fill(id, fill(id, [...basket, ...this.stock.flat()]), basket);
  }

  #fill(id, items, basket = []) {
    if (!items) return false;
    this.game.pot.push(brew(this.game, id, items));
    for (const item of items) {
      const list = basket.includes(item) ? basket : this.stock[item.crop];
      list.splice(list.indexOf(item), 1);
      if (list !== basket) this.on.took(item.crop);
    }
    return true;
  }

  update(dt) {
    if (!this.open) return;
    const { game } = this;
    if (game.pot.length > this.#rides.length && this.#rides.length < AT_ONCE && (this.#cooking += dt) > COOK) {
      this.#cooking = 0;
      const dish = game.pot[this.#rides.length];
      this.#rides.push(0);
      game.cooked[dish.id] = (game.cooked[dish.id] ?? 0) + 1;
      count(game);
      if (game.today === dish.id && ++game.fancy >= 3) nextToday(game);
      this.on.done(dish);
    }
    this.#rides = this.#rides.map((time) => time + dt);
    this.#flight -= dt;
    if (this.#rides[0] > RIDE && this.#flight <= 0 && game.dishes.length < ROOMY) {
      this.#rides.shift();
      this.#flight = FLIGHT;
      game.dishes.push(game.pot.shift());
      this.on.landed();
    }
    this.#wait -= dt;
    if (!has(game, 'pepper') || this.#wait > 0) return;
    this.#wait = 1.5;
    if (this.left < 3) return;
    const best = bestDish(game, this.stock);
    if (best) this.#fill(best.id, best.items);
  }
}
