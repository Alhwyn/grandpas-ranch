// Turns keyboard, mouse, touch and controller input into one set of actions.
// Game code reads only this, never a device.
const KEYS = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  Space: 'jump', KeyE: 'use', KeyQ: 'shop', KeyB: 'book', Tab: 'bag', ShiftLeft: 'run', ShiftRight: 'run',
  ...Object.fromEntries([1, 2, 3, 4, 5, 6, 7, 8].map((n) => [`Digit${n}`, `seed${n}`])),
};
const PAD = { 0: 'use', 7: 'use', 2: 'jump', 3: 'shop', 4: 'previous', 5: 'next', 10: 'run', 8: 'book', 9: 'pause', 12: 'bag' };
const DEADZONE = 0.15;
const PAD_TURN = 3.2; // radians per second at full push

function stick(x = 0, y = 0) {
  const length = Math.hypot(x, y);
  if (length < DEADZONE) return { x: 0, y: 0, length: 0 };
  const scaled = Math.min(1, (length - DEADZONE) / (1 - DEADZONE));
  return { x: x / length * scaled, y: y / length * scaled, length: scaled };
}

export class Input {
  device = matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard';
  move = { x: 0, y: 0 };
  look = { x: 0, y: 0 };
  #held = new Map();     // action -> set of sources holding it down
  #pressed = new Set();  // actions that went down since the last frame
  #padButtons = [];
  #mouse = { x: 0, y: 0 };
  #cursor = 0.5; // where the mouse is across the window, from 0 to 1
  #touchMove = { x: 0, y: 0 };
  #moveTouch = null;
  #lookTouch = null;
  #wheel = 0;

  constructor(canvas, touchRoot) {
    this.canvas = canvas;
    this.stick = touchRoot.querySelector('#stick');

    addEventListener('keydown', (e) => {
      this.device = 'keyboard';
      const action = KEYS[e.code];
      if (!action || e.repeat || !this.locksPointer) return;
      e.preventDefault();
      this.#down(action, e.code);
    });
    addEventListener('keyup', (e) => this.#up(KEYS[e.code], e.code));
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement !== canvas && !this.freeLook) return;
      this.#cursor = e.clientX / innerWidth;
      this.#mouse.x += e.movementX * 0.0022;
      this.#mouse.y += e.movementY * 0.0022;
    });
    canvas.addEventListener('pointerdown', (e) => this.#pointerDown(e));
    canvas.addEventListener('pointermove', (e) => this.#pointerMove(e));
    for (const type of ['pointerup', 'pointercancel']) addEventListener(type, (e) => this.#pointerUp(e));
    addEventListener('wheel', (e) => {
      if (!this.locksPointer || Math.abs(e.deltaY) < 2 || performance.now() < this.#wheel) return;
      this.#wheel = performance.now() + 90;
      this.#pressed.add(e.deltaY > 0 ? 'next' : 'previous');
    }, { passive: true });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());

    for (const button of touchRoot.querySelectorAll('button')) {
      const { action } = button.dataset;
      button.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.device = 'touch';
        button.setPointerCapture(e.pointerId);
        button.classList.add('down');
        this.#down(action, button);
      });
      for (const type of ['pointerup', 'pointercancel']) {
        button.addEventListener(type, () => { button.classList.remove('down'); this.#up(action, button); });
      }
    }
  }

  // Set true while playing, so menus keep normal keys.
  locksPointer = false;
  // Set when the page may not lock the mouse. Moving it still looks around,
  // and holding it near the left or right edge keeps turning.
  freeLook = false;
  free = () => false; // true while the mouse is wanted for something else

  async lockPointer() {
    if (this.device !== 'keyboard' || document.pointerLockElement === this.canvas) return;
    try {
      await this.canvas.requestPointerLock();
      this.freeLook = false;
    } catch {
      this.freeLook = true; // the next click on the canvas tries again
    }
  }

  held(action) { return (this.#held.get(action)?.size ?? 0) > 0; }
  pressed(action) { return this.#pressed.has(action); }

  // Drop everything held, so a button from a menu does not carry into play.
  reset() {
    this.#held.clear();
    this.#pressed.clear();
    this.#mouse = { x: 0, y: 0 };
    this.#touchMove = { x: 0, y: 0 };
    this.#moveTouch = this.#lookTouch = null;
    this.stick.style.display = 'none';
  }

  poll(dt) {
    const pad = this.#readPad();
    const left = stick(pad?.axes[0], pad?.axes[1]);
    const right = stick(pad?.axes[2], pad?.axes[3]);
    if (left.length > 0.5 || right.length > 0.5) this.device = 'pad';

    let x = Number(this.held('right')) - Number(this.held('left')) + this.#touchMove.x + left.x;
    let y = Number(this.held('forward')) - Number(this.held('back')) - this.#touchMove.y - left.y;
    const length = Math.max(1, Math.hypot(x, y));
    this.move = { x: x / length, y: y / length };
    const edge = this.freeLook && this.device === 'keyboard' ? Number(this.#cursor > 0.92) - Number(this.#cursor < 0.08) : 0;
    this.look = {
      x: this.#mouse.x + edge * 1.8 * dt + right.x * right.length * PAD_TURN * dt,
      y: this.#mouse.y + right.y * right.length * PAD_TURN * 0.7 * dt,
    };
    this.#mouse = { x: 0, y: 0 };
  }

  endFrame() { this.#pressed.clear(); }

  #down(action, source) {
    if (!this.#held.has(action)) this.#held.set(action, new Set());
    this.#held.get(action).add(source);
    this.#pressed.add(action);
  }

  #up(action, source) { this.#held.get(action)?.delete(source); }

  #readPad() {
    const pad = [...(navigator.getGamepads?.() ?? [])].find((p) => p?.connected && p.mapping === 'standard');
    const now = pad ? pad.buttons.map((b) => b.pressed || b.value > 0.5) : [];
    for (let i = 0; i < Math.max(now.length, this.#padButtons.length); i++) {
      if (now[i] && !this.#padButtons[i]) {
        this.device = 'pad';
        this.#pressed.add(`pad${i}`);
        if (PAD[i]) this.#down(PAD[i], `pad${i}`);
      } else if (!now[i] && this.#padButtons[i] && PAD[i]) {
        this.#up(PAD[i], `pad${i}`);
      }
    }
    this.#padButtons = now;
    return pad;
  }

  #pointerDown(e) {
    if (e.pointerType !== 'touch') {
      this.device = 'keyboard';
      const locked = document.pointerLockElement === this.canvas;
      if (!locked && !this.free()) this.lockPointer();
      if (e.button === 0 && (locked || this.freeLook || this.free())) this.#down('use', 'mouse');
      return;
    }
    this.device = 'touch';
    this.canvas.setPointerCapture(e.pointerId);
    if (e.clientX < innerWidth * 0.45 && !this.#moveTouch) {
      this.#moveTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
      Object.assign(this.stick.style, { display: 'block', left: `${e.clientX}px`, top: `${e.clientY}px` });
      this.stick.firstElementChild.style.transform = '';
    } else if (!this.#lookTouch) {
      this.#lookTouch = { id: e.pointerId, x: e.clientX, y: e.clientY };
    }
  }

  #pointerMove(e) {
    if (e.pointerId === this.#moveTouch?.id) {
      const dx = e.clientX - this.#moveTouch.x;
      const dy = e.clientY - this.#moveTouch.y;
      const scale = 1 / Math.max(50, Math.hypot(dx, dy));
      this.#touchMove = { x: dx * scale, y: dy * scale };
      this.stick.firstElementChild.style.transform = `translate(${dx * scale * 50}px, ${dy * scale * 50}px)`;
    } else if (e.pointerId === this.#lookTouch?.id) {
      this.#mouse.x += (e.clientX - this.#lookTouch.x) * 0.006;
      this.#mouse.y += (e.clientY - this.#lookTouch.y) * 0.006;
      this.#lookTouch.x = e.clientX;
      this.#lookTouch.y = e.clientY;
    }
  }

  #pointerUp(e) {
    if (e.pointerType !== 'touch') this.#up('use', 'mouse');
    if (e.pointerId === this.#moveTouch?.id) {
      this.#moveTouch = null;
      this.#touchMove = { x: 0, y: 0 };
      this.stick.style.display = 'none';
    }
    if (e.pointerId === this.#lookTouch?.id) this.#lookTouch = null;
  }
}
