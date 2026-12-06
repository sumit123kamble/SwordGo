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
const CONTROLS_KEY = 'swordgo.controls';

// Reverse lookup: code -> [actions]
const CODE_TO_ACTIONS = {};
for (const [action, codes] of Object.entries(BINDINGS)) {
  for (const code of codes) (CODE_TO_ACTIONS[code] ??= []).push(action);
}

export class Input {
  #keys = new Set();     // codes currently held (keyboard + mouse)
  #pressed = new Set();  // actions pressed since the last simulation step
  #touchActions = new Map();
  #joystickPointerId = null;

  /** Mouse position in LOGICAL canvas coordinates (0..VIEW_W, 0..VIEW_H). */
  mouse = { x: -1, y: -1 };

  constructor(canvas) {
    this.canvas = canvas;

    window.addEventListener('keydown', this.#onKeyDown);
    window.addEventListener('keyup', this.#onKeyUp);
    window.addEventListener('blur', this.#onBlur);
    window.addEventListener('mousemove', this.#onMouseMove);
    window.addEventListener('mouseup', this.#onMouseUp);   // window: catches releases outside the canvas
    window.addEventListener('pointerup', this.#onCanvasPointerUp);
    window.addEventListener('pointercancel', this.#onCanvasPointerUp);
    canvas.addEventListener('mousedown', this.#onMouseDown);
    canvas.addEventListener('pointerdown', this.#onCanvasPointerDown);
    canvas.addEventListener('pointermove', this.#onCanvasPointerMove);
    canvas.addEventListener('contextmenu', (e) => e.preventDefault()); // no menu on right-click

    const savedMode = this.#loadControlsMode();
    const hasTouchInput = navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches;
    this.touchControlsEnabled = savedMode === 'touch' || (savedMode !== 'keyboard' && hasTouchInput);
    this.touchButtons = [...document.querySelectorAll('.touch-controls [data-action]')];
    this.joystick = document.querySelector('.touch-joystick');
    this.joystickKnob = this.joystick?.querySelector('.touch-joystick-knob');
    this.#applyTouchControls();

    this.touchButtons.forEach((button) => {
      const { action } = button.dataset;
      button.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        button.setPointerCapture(event.pointerId);
        this.setTouchAction(action, event.pointerId, true);
        button.classList.add('is-pressed');
      });
      const release = (event) => {
        this.setTouchAction(action, event.pointerId, false);
        button.classList.remove('is-pressed');
      };
      button.addEventListener('pointerup', release);
      button.addEventListener('pointercancel', release);
      button.addEventListener('lostpointercapture', release);
    });

    this.joystick?.addEventListener('pointerdown', this.#onJoystickPointerDown);
    this.joystick?.addEventListener('pointermove', this.#onJoystickPointerMove);
    this.joystick?.addEventListener('pointerup', this.#onJoystickPointerUp);
    this.joystick?.addEventListener('pointercancel', this.#onJoystickPointerUp);
    this.joystick?.addEventListener('lostpointercapture', this.#onJoystickPointerUp);
  }

  toggleTouchControls() {
    this.touchControlsEnabled = !this.touchControlsEnabled;
    this.#applyTouchControls();
  }

  #loadControlsMode() {
    try {
      return localStorage.getItem(CONTROLS_KEY);
    } catch {
      return null;
    }
  }

  #applyTouchControls() {
    document.documentElement.classList.toggle('has-touch-controls', this.touchControlsEnabled);
    try {
      localStorage.setItem(CONTROLS_KEY, this.touchControlsEnabled ? 'touch' : 'keyboard');
    } catch {
      // The selected control mode still applies for this session.
    }
  }

  /** True while any input bound to the action is held. */
  isDown(action) {
    return (BINDINGS[action] ?? []).some((code) => this.#keys.has(code))
      || (this.#touchActions.get(action)?.size ?? 0) > 0;
  }

  setTouchAction(action, pointerId, pressed) {
    if (!BINDINGS[action]) return;

    let pointers = this.#touchActions.get(action);
    if (pressed) {
      if (!pointers) {
        pointers = new Set();
        this.#touchActions.set(action, pointers);
      }
      if (pointers.has(pointerId)) return;
      const isAlreadyDown = this.isDown(action);
      pointers.add(pointerId);
      if (!isAlreadyDown) this.#pressed.add(action);
      return;
    }

    pointers?.delete(pointerId);
    if (pointers?.size === 0) this.#touchActions.delete(action);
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
    this.#updateMousePosition(e);
  };

  #updateMousePosition(e) {
    const rect = this.canvas.getBoundingClientRect();
    // The canvas is scaled by CSS, so convert to logical coordinates.
    this.mouse.x = (e.clientX - rect.left) * (this.canvas.width / rect.width);
    this.mouse.y = (e.clientY - rect.top) * (this.canvas.height / rect.height);
  }

  #onCanvasPointerDown = (e) => {
    if (e.pointerType !== 'touch') return;
    e.preventDefault();
    this.#updateMousePosition(e);
    this.#press('Mouse0');
  };

  #onCanvasPointerMove = (e) => {
    if (e.pointerType === 'touch') this.#updateMousePosition(e);
  };

  #onCanvasPointerUp = (e) => {
    if (e.pointerType === 'touch') this.#release('Mouse0');
  };

  #onJoystickPointerDown = (e) => {
    if (this.#joystickPointerId !== null) return;
    e.preventDefault();
    this.#joystickPointerId = e.pointerId;
    this.joystick.setPointerCapture(e.pointerId);
    this.#moveJoystick(e);
  };

  #onJoystickPointerMove = (e) => {
    if (e.pointerId === this.#joystickPointerId) this.#moveJoystick(e);
  };

  #moveJoystick(e) {
    const rect = this.joystick.getBoundingClientRect();
    const radius = Math.min(rect.width, rect.height) / 2;
    let x = (e.clientX - (rect.left + rect.width / 2)) / radius;
    let y = (e.clientY - (rect.top + rect.height / 2)) / radius;
    const length = Math.hypot(x, y);
    if (length > 1) {
      x /= length;
      y /= length;
    }
    if (length < 0.18) x = y = 0;

    const pointerId = e.pointerId;
    this.setTouchAction('left', pointerId, x < -0.28);
    this.setTouchAction('right', pointerId, x > 0.28);
    this.setTouchAction('jump', pointerId, y < -0.5);
    this.setTouchAction('down', pointerId, y > 0.55);
    this.joystickKnob.style.left = `${50 + x * 35}%`;
    this.joystickKnob.style.top = `${50 + y * 35}%`;
    this.joystick.classList.toggle('is-pressed', length >= 0.18);
  }

  #onJoystickPointerUp = (e) => {
    if (e.pointerId !== this.#joystickPointerId) return;
    for (const action of ['left', 'right', 'jump', 'down']) {
      this.setTouchAction(action, e.pointerId, false);
    }
    this.#joystickPointerId = null;
    this.joystickKnob.style.left = '50%';
    this.joystickKnob.style.top = '50%';
    this.joystick.classList.remove('is-pressed');
  };

  #onBlur = () => {
    this.#keys.clear();
    this.#pressed.clear();
    this.#touchActions.clear();
    this.#joystickPointerId = null;
    if (this.joystickKnob) {
      this.joystickKnob.style.left = '50%';
      this.joystickKnob.style.top = '50%';
    }
    this.joystick?.classList.remove('is-pressed');
    this.touchButtons.forEach((button) => button.classList.remove('is-pressed'));
  };
}