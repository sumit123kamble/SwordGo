const MAX_PARTICLES = 500;

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (v) => (Array.isArray(v) ? v[Math.floor(Math.random() * v.length)] : v);

/**
 * Lightweight square-particle system. Particles fly with simple physics
 * (gravity + drag), shrink and fade out over their lifetime.
 * Positions are in WORLD space, so draw inside the camera transform.
 */
export class ParticleSystem {
  constructor() {
    this.particles = [];
  }

  clear() {
    this.particles.length = 0;
  }

  /**
   * Emit `count` particles from (x, y). Ranges are [min, max].
   *   speed  px/s      angle  radians (0 = right, -PI/2 = up)
   *   life   seconds   size   px
   *   color  string or array of strings (random pick per particle)
   *   gravity px/s^2 (negative floats upward)   drag  per-second velocity loss
   */
  burst(x, y, {
    count = 10,
    speed = [60, 240],
    angle = [0, Math.PI * 2],
    life = [0.3, 0.6],
    size = [2, 5],
    color = '#ffffff',
    gravity = 700,
    drag = 1.5,
  } = {}) {
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= MAX_PARTICLES) return;

      const a = rand(angle[0], angle[1]);
      const s = rand(speed[0], speed[1]);
      const l = rand(life[0], life[1]);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: l,
        maxLife: l,
        size: rand(size[0], size[1]),
        color: pick(color),
        gravity,
        drag,
      });
    }
  }

  update(dt) {
    const list = this.particles;
    let write = 0;

    for (let read = 0; read < list.length; read++) {
      const p = list[read];
      p.life -= dt;
      if (p.life <= 0) continue; // dropped by compaction below

      p.vy += p.gravity * dt;
      const keep = Math.max(0, 1 - p.drag * dt);
      p.vx *= keep;
      p.vy *= keep;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      list[write++] = p;
    }
    list.length = write; // in-place compaction, no new array each step
  }

  render(ctx) {
    for (const p of this.particles) {
      const t = p.life / p.maxLife;          // 1 -> 0
      const s = p.size * (0.4 + 0.6 * t);    // shrink
      ctx.globalAlpha = t;                   // fade
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  }

  // ------------------------------------------------------------ Presets ----

  /** Sword impact: sparks fly in the swing direction (dir = -1 / 1). */
  hitSparks(x, y, dir) {
    const spread = 0.9;
    const center = dir > 0 ? 0 : Math.PI;
    this.burst(x, y, {
      count: 10,
      speed: [120, 380],
      angle: [center - spread, center + spread],
      life: [0.15, 0.35],
      size: [2, 4],
      color: ['#ffffff', '#fde047', '#fb923c'],
      gravity: 500,
    });
  }

  /** Enemy death: chunky burst in the enemy's own colour. */
  deathBurst(x, y, color) {
    this.burst(x, y, {
      count: 24,
      speed: [80, 360],
      life: [0.4, 0.8],
      size: [3, 7],
      color: [color, '#ffffff'],
      gravity: 900,
    });
  }

  /** Player takes damage. */
  hurtBurst(x, y) {
    this.burst(x, y, {
      count: 16,
      speed: [100, 320],
      life: [0.3, 0.6],
      size: [3, 6],
      color: ['#ef4444', '#fca5a5'],
      gravity: 800,
    });
  }

  /** Small poof, e.g. a shot destroyed by the sword. */
  poof(x, y, color) {
    this.burst(x, y, {
      count: 6,
      speed: [40, 180],
      life: [0.15, 0.3],
      size: [2, 4],
      color: [color, '#ffffff'],
      gravity: 200,
    });
  }

  /** Coin / health pickup: sparkles that float upward. */
  pickupSparkle(x, y, type) {
    this.burst(x, y, {
      count: 8,
      speed: [40, 160],
      life: [0.25, 0.5],
      size: [2, 4],
      color: type === 'coin' ? ['#facc15', '#fef08a'] : ['#22c55e', '#bbf7d0'],
      gravity: -250,
    });
  }

  /** Jump / landing dust at the feet, spreading sideways. */
  dust(x, y, count = 6) {
    this.burst(x, y, {
      count,
      speed: [30, 120],
      angle: [-Math.PI * 0.95, -Math.PI * 0.05], // upper half-circle
      life: [0.2, 0.45],
      size: [3, 6],
      color: ['#d6d3d1', '#a8a29e'],
      gravity: 250,
      drag: 3,
    });
  }

  /** Low dust burst spreading away from the player for the E ground skill. */
  skillSlam(x, y) {
    const options = {
      count: 12,
      speed: [90, 260],
      life: [0.25, 0.5],
      size: [3, 7],
      color: ['#a8a29e', '#d6d3d1', '#fbbf24'],
      gravity: 420,
      drag: 2,
    };
    this.burst(x, y, { ...options, angle: [-0.18, 0.18] });
    this.burst(x, y, { ...options, angle: [Math.PI - 0.18, Math.PI + 0.18] });
  }

  /** Level-up celebration. */
  levelUpBurst(x, y) {
    this.burst(x, y, {
      count: 36,
      speed: [100, 420],
      life: [0.6, 1.1],
      size: [3, 6],
      color: ['#facc15', '#fde047', '#ffffff'],
      gravity: 300,
    });
  }
}