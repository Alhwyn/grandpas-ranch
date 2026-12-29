import { tune, defaults } from './rules/tune.js';

const GROUPS = {
  Ranch: [['speed', 'Game speed', 0.1, 3], ['grow', 'Growing speed', 0.2, 5], ['luck', 'Golden and giant crops', 0, 10], ['visitors', 'Visitors', 0.2, 5]],
  Hands: [['work', 'Speed of your work', 0.3, 3], ['bounce', 'Bounce when picked', 0, 3]],
  Move: [['walkSpeed', 'Walk speed', 2, 12], ['runSpeed', 'Run speed', 4, 20], ['view', 'Field of view', 50, 100]],
  Light: [['sunColor', 'Sun color'], ['sunPower', 'Sun strength', 0, 8], ['sunHeight', 'Sun height', 8, 80], ['shade', 'Light in shadows', 0.3, 5], ['hazeColor', 'Haze color'], ['hazeStart', 'Haze distance', 0, 0.8], ['exposure', 'Brightness', 0.4, 2]],
  World: [['grass', 'Grass height', 0, 3], ['wind', 'Wind', 0, 4]],
};
const KEY = 'ranch-tuning-2';
const SHARED = ['speed', 'grow', 'luck', 'visitors', 'work', 'walkSpeed', 'runSpeed'];

export class TuningPanel {
  #own = null;

  constructor(root, onChange) {
    this.root = root;
    this.onChange = onChange;
    try { this.#apply(JSON.parse(localStorage.getItem(KEY)) ?? {}); } catch { }
    this.#build();
  }

  get open() { return !this.root.hidden; }
  set open(value) { this.root.hidden = !value; }

  #apply(values) {
    for (const [name, value] of Object.entries(values)) {
      if (name in defaults && typeof value === typeof defaults[name]) tune[name] = value;
    }
  }

  share(on) {
    if (on === Boolean(this.#own)) return;
    if (on) {
      this.#own = Object.fromEntries(SHARED.map((name) => [name, tune[name]]));
      for (const name of SHARED) tune[name] = defaults[name];
    } else {
      Object.assign(tune, this.#own);
      this.#own = null;
    }
    this.#build();
  }

  #save() {
    try { localStorage.setItem(KEY, JSON.stringify({ ...tune, ...this.#own })); } catch { }
    this.onChange();
  }

  #build() {
    const make = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });
    const rows = Object.entries(GROUPS).map(([title, list], i) => {
      const group = make('details');
      group.open = i < 3;
      group.append(make('summary', title), ...list.map(([name, label, min, max]) => {
        const row = make('label', label);
        const field = make('input');
        const shown = make('output');
        const color = min === undefined;
        field.type = color ? 'color' : 'range';
        if (!color) Object.assign(field, { min, max, step: (max - min) / 200 });
        field.value = tune[name];
        field.disabled = Boolean(this.#own) && SHARED.includes(name);
        const show = () => {
          shown.textContent = color ? tune[name] : Number(tune[name].toFixed(3));
          row.classList.toggle('changed', tune[name] !== defaults[name]);
        };
        field.addEventListener('input', () => {
          tune[name] = color ? field.value : Number(field.value);
          show();
          this.#save();
        });
        show();
        row.append(shown, field);
        return row;
      }));
      return group;
    });

    const copy = make('button', 'Copy values');
    const reset = make('button', 'Reset');
    const box = make('textarea');
    box.hidden = true;
    box.readOnly = true;
    copy.addEventListener('click', async () => {
      const changed = Object.fromEntries(Object.entries(tune).filter(([name, value]) => value !== defaults[name]));
      const text = `Ranch tuning: ${JSON.stringify(changed)}`;
      try {
        await navigator.clipboard.writeText(text);
        copy.textContent = 'Copied';
        setTimeout(() => { copy.textContent = 'Copy values'; }, 1500);
      } catch {
        box.hidden = false;
        box.value = text;
        box.select();
      }
    });
    reset.addEventListener('click', () => {
      Object.assign(tune, defaults);
      if (this.#own) for (const name of SHARED) this.#own[name] = defaults[name];
      this.#build();
      this.#save();
    });
    const buttons = make('div');
    buttons.append(copy, reset);
    const hint = make('p', this.#own ? 'Everyone on a shared farm works and walks at the same speed, so those stay as they are.' : 'Changes show at once. Click the ranch to play, WASD to walk. T closes this.');
    this.root.replaceChildren(make('h2', 'Tuning'), hint, ...rows, buttons, box);
  }
}
