/**
 * Actions -> physical inputs. Mouse buttons are treated like keys with the
 * pseudo-codes Mouse0 (left), Mouse1 (middle), Mouse2 (right).
 * The same code may appear under several actions; which one matters depends
 * on the game state that reads it.
 */
const BINDINGS = {
  // Gameplay
  left:     ['KeyA'],
  right:    ['KeyD'],
  jump:     ['KeyW', 'Space'],
  down:     ['KeyS'],              // drop through one-way platforms
  attack:   ['Mouse0'],            // left-click

  // UI
  click:    ['Mouse0'],            // left-click
  choice1:  ['Digit1', 'Numpad1'],
  choice2:  ['Digit2', 'Numpad2'],
  choice3:  ['Digit3', 'Numpad3'],
  skill:    ['KeyE'],
  ultimate: ['KeyQ'],
  interact: ['KeyF'],
  potion:   ['KeyR'],
  pause:    ['Escape', 'KeyP'],
  mute:     ['KeyM'],
  confirm:  ['Enter', 'NumpadEnter'],
  menuUp:   ['ArrowUp', 'KeyW'],
  menuDown: ['ArrowDown', 'KeyS'],
};

// Reverse lookup: code -> [actions]
const CODE_TO_ACTIONS = {};
for (const [action, codes] of Object.entries(BINDINGS)) {
  for (const code of codes) (CODE_TO_ACTIONS[code] ??= []).push(action);
}

export class Input {
  #keys = new Set();     // codes currently held (keyboard + mouse)
  #pressed = new Set();  // actions pressed since the last simulation step

  /** Mouse position in LOGICAL canvas coordinates (0..VIEW_W, 0..VIEW_H). */
  mouse = { x: -1, y: -1 };

  constructor(canvas) {
    this.canvas = canvas;

    window.addEventListener('keydown', this.#onKeyDown);
    window.addEventListener('keyup', this.#onKeyUp);
    window.addEventListener('blur', this.#onBlur);
    window.addEventListener('mousemove', this.#onMouseMove);
    window.addEventListener('mouseup', this.#onMouseUp);   // window: catches releases outside the canvas
    canvas.addEventListener('mousedown', this.#onMouseDown);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // no menu on right-click
  }

  /** True while any input bound to the action is held. */
  isDown(action) {
    return (BINDINGS[action] ?? []).some((code) => this.#keys.has(code));
  }

  /** True only on the first step after the action was pressed. */
  wasPressed(action) {
    return this.#pressed.has(action);
  }

  /**
   * Call once after EVERY fixed update step. Presses persist until a step
   * has actually seen them, so a press is never lost on render frames that
   * run zero simulation steps.
   */
  endStep() {
    this.#pressed.clear();
  }

  #press(code) {
    const actions = CODE_TO_ACTIONS[code];
    if (!actions || this.#keys.has(code)) return; // unbound, or auto-repeat

    // Actions that were NOT already held get a fresh "pressed" edge.
    const fresh = actions.filter((a) => !this.isDown(a));
    this.#keys.add(code);
    for (const a of fresh) this.#pressed.add(a);
  }

  #release(code) {
    this.#keys.delete(code);
  }

  #onKeyDown = (e) => {
    if (!CODE_TO_ACTIONS[e.code]) return;
    e.preventDefault(); // stop page scroll on Space / arrows
    this.#press(e.code);
  };

  #onKeyUp = (e) => this.#release(e.code);

  #onMouseDown = (e) => {
    const code = `Mouse${e.button}`;
    if (!CODE_TO_ACTIONS[code]) return;
    e.preventDefault();
    this.#press(code);
  };

  #onMouseUp = (e) => this.#release(`Mouse${e.button}`);

  #onMouseMove = (e) => {
    const rect = this.canvas.getBoundingClientRect();
    // The canvas is scaled by CSS, so convert to logical coordinates.
    this.mouse.x = (e.clientX - rect.left) * (this.canvas.width / rect.width);
    this.mouse.y = (e.clientY - rect.top) * (this.canvas.height / rect.height);
  };

  #onBlur = () => {
    this.#keys.clear();
    this.#pressed.clear();
  };
}