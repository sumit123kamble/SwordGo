import {
  GRAVITY, TERMINAL_VELOCITY,
  ENEMY_STUN_TIME, ENEMY_FLASH_TIME,
  ENEMY_KNOCKBACK_X, ENEMY_KNOCKBACK_Y, ENEMY_KNOCKBACK_FRICTION,
} from './constants.js';
import { ENEMY_TYPES } from './enemyTypes.js';
import { moveAndCollide } from './Physics.js';
import { approach } from './utils.js';
import { Animator } from './Animation.js';
import { getSheet } from './Sprites.js';

/**
 * Plain sword skeleton: patrols, notices the player, walks up, telegraphs
 * (raises the sword), then swings. The swing exposes `attackHitbox`, which
 * Game checks against the player. It never walks off a ledge.
 */
export class Skeleton {
  constructor({ x, y }) {
    const def = ENEMY_TYPES.skeleton;
    this.type = 'skeleton';
    this.def = def;
    this.x = x;
    this.y = y;
    this.w = def.w;
    this.h = def.h;
    this.vx = 0;
    this.vy = 0;
    this.dir = -1;
    this.maxHealth = def.health;
    this.health = def.health;
    this.xpValue = def.xp;
    this.contactDamage = def.contactDamage;
    this.dead = false;
    this.onGround = false;

    this.state = 'patrol'; // patrol | chase | windup | swing | recover
    this.timer = 0;
    this.cooldown = 0;
    this.stunTimer = 0;
    this.hitFlash = 0;
    this.lastSwingId = 0;

    this.animator = new Animator(getSheet('skeleton'));
  }

  get cx() {
    return this.x + this.w / 2;
  }

  /** The sword's damage zone, only while a swing is active. */
  get attackHitbox() {
    if (this.state !== 'swing') return null;
    const reach = this.def.reach;
    return {
      x: this.dir > 0 ? this.x + this.w : this.x - reach,
      y: this.y + 12,
      w: reach,
      h: 22,
    };
  }

  drainShots() {
    return [];
  }

  update(dt, world, player) {
    const def = this.def;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.timer -= dt;

    const dx = player.x + player.w / 2 - this.cx;
    const dy = player.y + player.h - (this.y + this.h); // difference between the two feet lines
    const sees = Math.abs(dx) < def.aggroRange && Math.abs(dy) < def.aggroRangeY;

    if (this.stunTimer > 0) {
      this.stunTimer -= dt;
      this.vx = approach(this.vx, 0, ENEMY_KNOCKBACK_FRICTION * dt);
    } else {
      switch (this.state) {
        case 'patrol':
          if (this.onGround && !this.#groundAhead(world)) this.dir *= -1;
          this.vx = this.dir * def.patrolSpeed;
          if (sees) this.state = 'chase';
          break;

        case 'chase':
          this.dir = dx < 0 ? -1 : 1;
          if (!sees) {
            this.state = 'patrol';
          } else if (Math.abs(dx) < def.attackRange && this.cooldown <= 0) {
            this.state = 'windup';
            this.timer = def.windup;
            this.vx = 0;
          } else if (Math.abs(dx) < def.attackRange * 0.8) {
            this.vx = 0; // close enough: wait for the cooldown
          } else {
            this.vx = this.#groundAhead(world) ? this.dir * def.chaseSpeed : 0; // stops at ledges
          }
          break;

        case 'windup':
          this.vx = 0;
          if (this.timer <= 0) {
            this.state = 'swing';
            this.timer = def.swing;
          }
          break;

        case 'swing':
          this.vx = 0;
          if (this.timer <= 0) {
            this.state = 'recover';
            this.timer = 0.3;
            this.cooldown = def.cooldown;
          }
          break;

        case 'recover':
          this.vx = 0;
          if (this.timer <= 0) this.state = 'chase';
          break;
      }
    }

    this.vy = Math.min(this.vy + GRAVITY * dt, TERMINAL_VELOCITY);
    const result = moveAndCollide(this, world, dt);
    this.onGround = result.onGround;
    if (result.wallDir !== 0 && this.state === 'patrol') this.dir = -result.wallDir;

    if (this.stunTimer > 0) this.animator.play('hurt');
    else if (this.state === 'windup') this.animator.play('windup');
    else if (this.state === 'swing') this.animator.play('swing');
    else this.animator.play('walk');
    this.animator.update(dt);
  }

  #groundAhead(world) {
    const probeX = this.dir > 0 ? this.x + this.w + 2 : this.x - 2;
    return world.hasGroundAt(probeX, this.y + this.h + 4);
  }

  takeHit(swingId, damage, knockDir, knockbackScale = 1, verticalKnockback = true) {
    if (this.dead || swingId === this.lastSwingId) return false;
    this.lastSwingId = swingId;

    this.health -= damage;
    this.hitFlash = ENEMY_FLASH_TIME;
    this.stunTimer = ENEMY_STUN_TIME;
    this.state = 'chase'; // a hit cancels the swing
    this.vx = knockDir * ENEMY_KNOCKBACK_X * 0.8 * knockbackScale;
    if (verticalKnockback) this.vy = -ENEMY_KNOCKBACK_Y * 0.7 * knockbackScale;
    this.onGround = false;

    if (this.health <= 0) this.dead = true;
    return true;
  }

  render(ctx) {
    this.animator.drawFor(ctx, this, { flip: this.dir < 0, flash: this.hitFlash > 0 });

    const frac = Math.max(0, this.health / this.maxHealth);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    ctx.fillRect(this.x, this.y - 8, this.w, 4);
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(this.x, this.y - 8, this.w * frac, 4);
  }
}
