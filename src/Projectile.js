import { PROJECTILE_SIZE } from './constants.js';
import { overlaps } from './Physics.js';

/** Straight-flying shot. Dies on solid blocks, after `life` seconds, or when leaving the level. */
export class Projectile {
  /** x / y are the CENTER of the projectile. */
  constructor({
    x: cx, y: cy, vx, vy = 0, damage = 1,
    w = PROJECTILE_SIZE, h = PROJECTILE_SIZE, color = '#fb923c', life = 3,
    fromPlayer = false, attackId = 0, fire = false,
  }) {
    this.w = w;
    this.h = h;
    this.x = cx - w / 2;
    this.y = cy - h / 2;
    this.vx = vx;
    this.vy = vy;
    this.damage = damage;
    this.color = color;
    this.life = life;
    this.age = 0;
    this.fromPlayer = fromPlayer;
    this.attackId = attackId;
    this.fire = fire;
    this.dead = false;
  }

  update(dt, world) {
    this.life -= dt;
    this.age += dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (
      this.life <= 0 ||
      this.x < -100 || this.x > world.width + 100 ||
      world.solids.some((s) => overlaps(this, s))
    ) {
      this.dead = true;
    }
  }

  render(ctx) {
    if (this.fromPlayer) {
      this.#renderFireBeam(ctx);
      return;
    }
    if (this.fire) {
      this.#renderFireball(ctx);
      return;
    }

    ctx.fillStyle = this.color;
    ctx.fillRect(this.x, this.y, this.w, this.h);

    const inset = Math.min(3, this.w / 4, this.h / 4);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(this.x + inset, this.y + inset, this.w - inset * 2, this.h - inset * 2);
  }

  #renderFireBeam(ctx) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const dir = this.vx >= 0 ? 1 : -1;
    const flicker = Math.sin(this.age * 38) * 0.18;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(dir, 1);
    ctx.globalAlpha = Math.min(1, this.life * 8);

    const flame = ctx.createLinearGradient(-this.w / 2, 0, this.w / 2, 0);
    flame.addColorStop(0, 'rgba(239, 68, 68, 0)');
    flame.addColorStop(0.28, 'rgba(249, 115, 22, 0.8)');
    flame.addColorStop(0.72, '#f97316');
    flame.addColorStop(1, '#fef3c7');
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 16;
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-this.w / 2, -this.h * 0.12);
    ctx.quadraticCurveTo(-this.w * 0.1, -this.h * (0.55 + flicker), this.w / 2, 0);
    ctx.quadraticCurveTo(-this.w * 0.1, this.h * (0.55 - flicker), -this.w / 2, this.h * 0.12);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff7b2';
    ctx.beginPath();
    ctx.ellipse(this.w * 0.08, 0, this.w * 0.34, this.h * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 3; i++) {
      const x = -this.w * (0.28 - i * 0.12);
      const wave = Math.sin(this.age * 31 + i * 2.4);
      ctx.fillStyle = i % 2 ? '#fbbf24' : '#fb923c';
      ctx.beginPath();
      ctx.moveTo(x - 9, 0);
      ctx.lineTo(x + 7, -this.h * (0.35 + wave * 0.12));
      ctx.lineTo(x + 3, 0);
      ctx.lineTo(x + 7, this.h * (0.35 + wave * 0.12));
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  #renderFireball(ctx) {
    const cx = this.x + this.w / 2;
    const cy = this.y + this.h / 2;
    const radius = Math.max(this.w, this.h) * 0.48;
    const angle = Math.atan2(this.vy, this.vx);
    const flicker = Math.sin(this.age * 32) * 0.18;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.globalAlpha = Math.min(1, this.life * 5);
    ctx.shadowColor = '#f97316';
    ctx.shadowBlur = 12;

    const trail = ctx.createLinearGradient(-radius * 2, 0, radius, 0);
    trail.addColorStop(0, 'rgba(239, 68, 68, 0)');
    trail.addColorStop(0.55, '#f97316');
    trail.addColorStop(1, '#fef3c7');
    ctx.fillStyle = trail;
    ctx.beginPath();
    ctx.moveTo(-radius * 1.8, -radius * 0.35);
    ctx.quadraticCurveTo(-radius, -radius * (1 + flicker), radius, 0);
    ctx.quadraticCurveTo(-radius, radius * (1 - flicker), -radius * 1.8, radius * 0.35);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 8;
    ctx.fillStyle = '#fb923c';
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff7b2';
    ctx.beginPath();
    ctx.arc(radius * 0.2, -radius * 0.12, radius * 0.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}