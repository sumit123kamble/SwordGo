import {
  GRAVITY, TERMINAL_VELOCITY,
  ENEMY_STUN_TIME, ENEMY_FLASH_TIME,
  ENEMY_KNOCKBACK_X, ENEMY_KNOCKBACK_FRICTION,
} from './constants.js';
import { ENEMY_TYPES } from './enemyTypes.js';
import { moveAndCollide } from './Physics.js';
import { approach } from './utils.js';
import { Animator } from './Animation.js';
import { getSheet } from './Sprites.js';

const rand = (a, b) => a + Math.random() * (b - a);

/**
 * Size -> stats. 3 = big, 2 = medium, 1 = small. Killing a slime that is bigger
 * than 1 splits it into two slimes of the next size down (so one big slime
 * becomes 2 medium, then 4 small, and only the small ones really die).
 * Smaller slimes are faster and hop more often.
 */
const SIZES = {
  3: { scale: 1.0, health: 8, xp: 8, jump: 560, speed: 95,  cooldown: [1.0, 1.6] },
  2: { scale: 0.7, health: 4, xp: 4, jump: 580, speed: 125, cooldown: [0.8, 1.3] },
  1: { scale: 0.5, health: 2, xp: 2, jump: 600, speed: 150, cooldown: [0.6, 1.0] },
};

/** Hopping blood slime. Implements the same interface Game expects from Enemy. */
export class Slime {
  constructor({ x, y, size = 3, vx = 0, vy = 0, lastSwingId = 0 }) {
    const def = ENEMY_TYPES.slime;
    const s = SIZES[size];

    this.type = 'slime';
    this.def = def;
    this.size = size;
    this.stats = s;
    this.w = Math.round(def.w * s.scale);
    this.h = Math.round(def.h * s.scale);
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.dir = -1;
    this.maxHealth = s.health;
    this.health = s.health;
    this.xpValue = s.xp;
    this.contactDamage = 1;
    this.dead = false;
    this.onGround = false;

    this.cooldown = rand(0.3, s.cooldown[1]);
    this.stunTimer = 0;
    this.hitFlash = 0;
    // Children inherit the swing that killed their parent, so that same swing can't hit them too.
    this.lastSwingId = lastSwingId;

    this.animator = new Animator(getSheet('slime'));
  }

  get cx() {
    return this.x + this.w / 2;
  }

  drainShots() {
    return [];
  }

  update(dt, world, player) {
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    const stunned = this.stunTimer > 0;

    if (stunned) {
      this.stunTimer -= dt;
      this.vx = approach(this.vx, 0, ENEMY_KNOCKBACK_FRICTION * dt);
    } else if (this.onGround) {
      this.vx = approach(this.vx, 0, 1600 * dt); // skid to a stop after landing
      this.cooldown -= dt;

      const dx = player.x + player.w / 2 - this.cx;
      const dy = player.y - this.y;
      const near = Math.abs(dx) < this.def.aggroRange && Math.abs(dy) < 220;
      if (near) this.dir = dx < 0 ? -1 : 1;

      if (near && this.cooldown <= 0) { // hop toward the player
        this.vy = -this.stats.jump;
        this.vx = this.dir * this.stats.speed;
        this.cooldown = rand(this.stats.cooldown[0], this.stats.cooldown[1]);
        this.onGround = false;
      }
    }

    this.vy = Math.min(this.vy + GRAVITY * dt, TERMINAL_VELOCITY);
    const result = moveAndCollide(this, world, dt);
    this.onGround = result.onGround;

    this.animator.play(this.onGround ? 'idle' : 'air');
    this.animator.update(dt);
  }

  takeHit(swingId, damage, knockDir, knockbackScale = 1, verticalKnockback = true) {
    if (this.dead || swingId === this.lastSwingId) return false;
    this.lastSwingId = swingId;

    this.health -= damage;
    this.hitFlash = ENEMY_FLASH_TIME;
    this.stunTimer = ENEMY_STUN_TIME;
    this.vx = knockDir * ENEMY_KNOCKBACK_X * 0.7 * knockbackScale;
    if (verticalKnockback) this.vy = -220 * knockbackScale;
    this.onGround = false;

    if (this.health <= 0) this.dead = true;
    return true;
  }

  /** Game calls this once when the slime dies: the smaller slimes that burst out of it. */
  spawnOnDeath() {
    if (this.size <= 1) return [];

    const next = this.size - 1;
    const ns = SIZES[next];
    const w = Math.round(this.def.w * ns.scale);
    const h = Math.round(this.def.h * ns.scale);

    return [-1, 1].map((side) => ({
      type: 'slime',
      size: next,
      x: this.x + this.w / 2 - w / 2 + side * 6,
      y: this.y + this.h - h,
      vx: side * 150,
      vy: -340,
      lastSwingId: this.lastSwingId,
    }));
  }

  render(ctx) {
    // Draw the (big-slime-sized) sprite scaled down for the smaller sizes.
    // The body passed to drawFor is a 2x1 box whose bottom-centre is the origin.
    ctx.save();
    ctx.translate(Math.round(this.cx), Math.round(this.y + this.h + 4));
    ctx.scale(this.stats.scale, this.stats.scale);
    this.animator.drawFor(ctx, { x: -1, y: -1, w: 2, h: 1 }, {
      flip: this.dir < 0,
      flash: this.hitFlash > 0,
    });
    ctx.restore();

    if (this.health < this.maxHealth) {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
      ctx.fillRect(this.x, this.y - 8, this.w, 4);
      ctx.fillStyle = '#22c55e';
      ctx.fillRect(this.x, this.y - 8, this.w * Math.max(0, this.health / this.maxHealth), 4);
    }
  }
}
