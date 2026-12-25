// A full-screen panel whose buttons and sliders work with a mouse, touch, keyboard or controller.
export class Menu {
  #index = 0;
  #stickHeld = false;

  constructor(root) { this.root = root; }

  get open() { return !this.root.hidden; }
  get items() { return [...this.root.querySelectorAll('.item')].filter((item) => !item.hidden); }

  show() {
    this.root.hidden = false;
    this.root.scrollTop = 0;
    this.focus(0);
  }

  hide() {
    this.root.hidden = true;
    document.activeElement?.blur();
  }

  focus(index) {
    const items = this.items;
    this.#index = Math.min(index, items.length - 1);
    this.root.querySelectorAll('.focus').forEach((item) => item.classList.remove('focus'));
    items[this.#index]?.classList.add('focus');
  }

  refocus() { this.focus(this.#index); }

  // Mouse, touch and Tab work through the page itself; this is for a controller.
  update(input) {
    const { x, y } = input.move;
    const pushed = Math.hypot(x, y) > 0.6;
    const flick = pushed && !this.#stickHeld;
    this.#stickHeld = pushed;
    const vertical = Math.abs(y) > Math.abs(x);
    const down = (input.pressed('pad13') || (flick && vertical && y < 0)) - (input.pressed('pad12') || (flick && vertical && y > 0));
    const right = (input.pressed('pad15') || (flick && !vertical && x > 0)) - (input.pressed('pad14') || (flick && !vertical && x < 0));
    const items = this.items;
    if (down) {
      this.focus((this.#index + down + items.length) % items.length);
      this.items[this.#index].scrollIntoView({ block: 'nearest' });
    }
    const item = items[this.#index];
    const slider = item?.querySelector('input');
    if (right && slider) {
      slider.value = Number(slider.value) + right * Number(slider.step) * 2;
      slider.dispatchEvent(new Event('input'));
    }
    if (input.pressed('pad0') && !slider) item?.click();
  }
}
