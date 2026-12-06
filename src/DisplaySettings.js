const KEY = 'swordgo.display';

/** Screen-size choices, cycled from the menu. 'scale' modes never exceed the window. */
const MODES = [
  { id: 'fit',  label: 'Fit window' },
  { id: 'x1',   label: '960 x 540',   scale: 1 },
  { id: 'x15',  label: '1440 x 810',  scale: 1.5 },
  { id: 'x2',   label: '1920 x 1080', scale: 2 },
  { id: 'full', label: 'Fullscreen' },
];

/**
 * Controls how big the game canvas is drawn on the page. The game keeps its
 * internal resolution; only the on-screen size changes (CSS), so nothing in
 * the game itself is affected. The choice is remembered between visits.
 */
export class DisplaySettings {
  constructor(canvas, viewW, viewH) {
    this.canvas = canvas;
    this.shell = canvas.parentElement;
    this.viewW = viewW;
    this.ratio = viewW / viewH;
    this.index = 0;

    try {
      const saved = localStorage.getItem(KEY);
      const i = MODES.findIndex((m) => m.id === saved);
      if (i >= 0 && MODES[i].id !== 'full') this.index = i; // fullscreen needs a click, so never restore it
    } catch {
      /* storage blocked: use the default */
    }

    window.addEventListener('resize', () => this.apply());
    document.addEventListener('fullscreenchange', () => {
      // Leaving fullscreen with Esc: fall back to "Fit window".
      if (!document.fullscreenElement && this.mode.id === 'full') {
        this.index = 0;
        this.#save();
      }
      this.apply();
    });
    this.apply();
  }

  get mode() {
    return MODES[this.index];
  }

  get label() {
    return this.mode.label;
  }

  /** Switch to the next size. Called from a menu click / key press, which browsers accept for fullscreen. */
  next() {
    this.index = (this.index + 1) % MODES.length;
    this.#save();

    if (this.mode.id === 'full') {
      const request = document.documentElement.requestFullscreen?.();
      request?.catch(() => {
        this.index = 0; // the browser refused: stay windowed
        this.#save();
        this.apply();
      });
    } else if (document.fullscreenElement) {
      document.exitFullscreen?.();
    }
    this.apply();
  }

  apply() {
    const fitW = Math.min(window.innerWidth, window.innerHeight * this.ratio);
    const m = this.mode;
    const w = m.scale ? Math.min(this.viewW * m.scale, fitW) : fitW;

    this.shell.style.width = `${Math.floor(w)}px`;
    this.shell.style.height = `${Math.floor(w / this.ratio)}px`;
  }

  #save() {
    try {
      localStorage.setItem(KEY, this.mode.id);
    } catch {
      /* ignore */
    }
  }
}
