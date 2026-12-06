import { VIEW_W } from './constants.js';

const BTN_W = 340;
const BTN_H = 48;
const BTN_GAP = 14;
const OPEN_DELAY = 0.25; // ignore input briefly after opening so a held key/click can't trigger a button

/**
 * Vertical button list driven by the mouse (hover + left-click) or the keyboard
 * (W/S or Up/Down to move, Enter to confirm). Items may be disabled (greyed out,
 * skipped) and relabelled at runtime. update() returns the chosen item's id, or null.
 */
export class Menu {
  /** items: [{ id, label, disabled? }], top: y of the first button. */
  constructor(items, top) {
    this.items = items.map((item, i) => ({
      disabled: false,
      ...item,
      x: (VIEW_W - BTN_W) / 2,
      y: top + i * (BTN_H + BTN_GAP),
      w: BTN_W,
      h: BTN_H,
    }));
    this.timer = 0;
    this.lastMouseX = -1;
    this.lastMouseY = -1;
    this.selected = this.#firstEnabled();
  }

  #firstEnabled() {
    const i = this.items.findIndex((it) => !it.disabled);
    return i < 0 ? 0 : i;
  }

  #find(id) {
    return this.items.find((it) => it.id === id);
  }

  setLabel(id, label) {
    const item = this.#find(id);
    if (item) item.label = label;
  }

  setDisabled(id, disabled) {
    const item = this.#find(id);
    if (!item) return;
    item.disabled = disabled;
    if (this.items[this.selected]?.disabled) this.selected = this.#firstEnabled();
  }

  open() {
    this.selected = this.#firstEnabled();
    this.timer = OPEN_DELAY;
  }

  /** Move the selection up/down, skipping disabled items. */
  #step(dir) {
    const n = this.items.length;
    let i = this.selected;
    for (let k = 0; k < n; k++) {
      i = (i + dir + n) % n;
      if (!this.items[i].disabled) {
        this.selected = i;
        return;
      }
    }
  }

  update(dt, input) {
    this.timer = Math.max(0, this.timer - dt);

    const m = input.mouse;
    const hit = this.items.findIndex(
      (b) => !b.disabled && m.x >= b.x && m.x <= b.x + b.w && m.y >= b.y && m.y <= b.y + b.h
    );

    // Hover only moves the selection when the mouse actually MOVES, otherwise a
    // stationary cursor would fight the keyboard.
    if (m.x !== this.lastMouseX || m.y !== this.lastMouseY) {
      this.lastMouseX = m.x;
      this.lastMouseY = m.y;
      if (hit >= 0) this.selected = hit;
    }

    if (this.timer > 0) return null;

    if (input.wasPressed('menuUp')) this.#step(-1);
    if (input.wasPressed('menuDown')) this.#step(1);

    if (input.wasPressed('confirm') && !this.items[this.selected].disabled) {
      return this.items[this.selected].id;
    }
    if (input.wasPressed('click') && hit >= 0) return this.items[hit].id;
    return null;
  }

  render(ctx) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 20px monospace';

    this.items.forEach((b, i) => {
      const sel = i === this.selected && !b.disabled;

      ctx.fillStyle = b.disabled ? '#111827' : sel ? '#374151' : '#1f2937';
      ctx.fillRect(b.x, b.y, b.w, b.h);
      ctx.strokeStyle = b.disabled ? '#374151' : sel ? '#facc15' : '#4b5563';
      ctx.lineWidth = sel ? 3 : 2;
      ctx.strokeRect(b.x, b.y, b.w, b.h);

      ctx.fillStyle = b.disabled ? '#6b7280' : sel ? '#ffffff' : '#d1d5db';
      ctx.fillText(b.label, b.x + b.w / 2, b.y + b.h / 2 + 7);
    });

    ctx.textAlign = 'left';
  }
}