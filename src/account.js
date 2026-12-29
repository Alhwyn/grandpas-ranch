import { dayName, isDue, presentOf, taken } from './rules/presents.js';
import { tie, tied } from './save.js';

const KEY = 'gifts';

export class Account {
  player = null;
  known = false;
  record = null;
  owed = null;

  get able() { return Boolean(window.patch?.signIn && window.patch?.saves); }
  get guest() { return this.able && this.known && !this.player; }
  get member() { return Boolean(this.able && this.known && this.player); }
  get crate() { return this.guest || (this.member && !this.record?.welcome); }
  get parcel() { return this.guest || (this.member && isDue(this.record, dayName())); }

  async look() {
    this.known = false;
    if (!this.able) return;
    try {
      this.player = await window.patch.getPlayer();
      if (this.player) this.record = await window.patch.saves.get(KEY);
      this.known = true;
    } catch { return; }
    this.#owe();
  }

  ask(reason) { return window.patch.signIn({ reason }); }

  async take(gift) {
    const token = crypto.randomUUID();
    const day = dayName();
    tie('gift', { token, gift });
    this.record = await window.patch.saves.update(KEY, (was) => taken(was, gift, day, token)) ?? await window.patch.saves.get(KEY);
    this.#owe();
  }

  given() {
    this.owed = null;
    tie('gift', null);
  }

  #owe() {
    const asked = tied('gift');
    this.owed = !asked || !this.player || this.record?.token !== asked.token ? null : asked.gift === 'welcome' ? 'welcome' : presentOf(this.record.count - 1);
  }
}
