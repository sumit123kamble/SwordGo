import { GRAVITY, TERMINAL_VELOCITY } from './constants.js';
import { ENEMY_TYPES } from './enemyTypes.js';
import { moveAndCollide } from './Physics.js';
import { approach, clamp } from './utils.js';
import { Animator } from './Animation.js';
import { getSheet } from './Sprites.js';

const WAKE_RANGE = 520;   // the fight starts when the player gets this close (px)
const HIT_FLASH = 0.1;

/**
 * Boss with the same interface Game expects from Enemy (update, takeHit,
 * drainShots, contactDamage, xpValue, dead, render ...), so it simply lives in
 * the enemies array. On top of that it exposes:
 *   isBoss, active, phase, health / maxHealth   (HUD bar, goal lock)
 *   drainEvents()                               (screen shake / sound triggers)
 *
 * Behaviour: a state machine. Attacks:
 *   charge  telegraph, then dash across the arena; hitting a wall stuns it
 *   slam    leap toward the player; landing sends shockwaves along the floor
 *   volley  (phase 2) a fan of projectiles aimed at the player
 * At 50% health it roars (briefly invulnerable) and enters phase 2:
 * everything is ~30% faster and the volley joins its attack pool.
 */
export class Boss {
  isBoss = true;

  constructor({ x, y }) {
    const def = ENEMY_TYPES.boss;
    this.type = 'boss';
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
    this.dead = false;
    this.onGround = false;

    this.phase = 1;
    this.active = false;       // true once the fight has begun (HUD bar appears)
    this.state = 'dormant';
    this.timer = 0;
    this.airTime = 0;
    this.lastAttack = null;
    this.hitFlash = 0;
    this.lastSwingId = 0;

    this.shots = [];
    this.events = [];

    this.animator = new Animator(getSheet('boss'));
  }

  /** Charging and landing hits hurt more. */
  get contactDamage() {
    return this.state === 'charge' || this.state === 'slamAir' ? 2 : 1;
  }

  get invulnerable() {
    return this.state === 'dormant' || this.state === 'intro' || this.state === 'phase2';
  }

  get cx() {
    return this.x + this.w / 2;
  }

  drainShots() {
    const out = this.shots;
    this.shots = [];
    return out;
  }

  drainEvents() {
    const out = this.events;
    this.events = [];
    return out;
  }

  #emit(type) {
    this.events.push({ type, x: this.cx, y: this.y + this.h });
  }

  #enter(state, time, anim = 'idle') {
    this.state = state;
    this.timer = time;
    this.animator.play(anim);
  }

  update(dt, world, player) {
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.timer -= dt;

    const playerX = player.x + player.w / 2;
    const toPlayer = playerX < this.cx ? -1 : 1;
    const speed = this.phase === 2 ? this.def.phase2Speed : 1;

    switch (this.state) {
      case 'dormant':
        this.vx = 0;
        if (Math.abs(playerX - this.cx) < WAKE_RANGE) {
          this.active = true;
          this.dir = toPlayer;
          this.#enter('intro', 1.4, 'roar');
          this.#emit('roar');
        }
        break;

      case 'intro':
      case 'phase2':
        this.vx = 0;
        if (this.timer <= 0) this.#enter('idle', this.state === 'intro' ? 0.6 : 0.4);
        break;

      case 'idle':
        this.vx = approach(this.vx, 0, 1500 * dt);
        this.dir = toPlayer;
        if (this.timer <= 0) this.#chooseAttack(toPlayer, speed);
        break;

      // ---- charge ----
      case 'chargeWindup':
        this.vx = 0;
        if (this.timer <= 0) this.#enter('charge', 1.2, 'charge');
        break;

      case 'charge':
        this.vx = this.dir * this.def.chargeSpeed * speed;
        if (this.timer <= 0) this.#enter('idle', 0.5 / speed);
        break;

      case 'stunned':
        this.vx = approach(this.vx, 0, 1500 * dt);
        if (this.timer <= 0) this.#enter('idle', 0.4);
        break;

      // ---- slam ----
      case 'slamWindup':
        this.vx = 0;
        if (this.timer <= 0) {
          // Aim the leap so the boss lands where the player stands right now.
          const airTime = (2 * this.def.jumpSpeed) / GRAVITY;
          this.vy = -this.def.jumpSpeed;
          this.vx = clamp((playerX - this.cx) / airTime, -400, 400);
          this.onGround = false;
          this.airTime = 0;
          this.#enter('slamAir', 5, 'jump');
        }
        break;

      case 'slamAir':
        this.airTime += dt; // landing is detected after physics
        break;

      // ---- volley ----
      case 'volleyWindup':
        this.vx = 0;
        if (this.timer <= 0) {
          this.#fireVolley(player);
          this.#enter('recover', 0.6 / speed, 'idle');
        }
        break;

      case 'recover':
        this.vx = approach(this.vx, 0, 1500 * dt);
        if (this.timer <= 0) this.#enter('idle', 0.5 / speed);
        break;
    }

    this.vy = Math.min(this.vy + GRAVITY * dt, TERMINAL_VELOCITY);
    const result = moveAndCollide(this, world, dt);
    this.onGround = result.onGround;

    // Post-physics transitions
    if (this.state === 'charge' && result.wallDir !== 0) {
      this.#emit('wallhit');
      this.#enter('stunned', this.def.stunTime, 'hurt'); // vulnerable, can't act
    }
    if (this.state === 'slamAir' && this.airTime > 0.15 && result.onGround) {
      this.#land(speed);
    }

    this.animator.update(dt);
  }

  #chooseAttack(toPlayer, speed) {
    const pool = this.phase === 1 ? ['charge', 'slam'] : ['charge', 'slam', 'volley'];
    const options = pool.filter((a) => a !== this.lastAttack); // never the same attack twice in a row
    const attack = options[Math.floor(Math.random() * options.length)];
    this.lastAttack = attack;
    this.dir = toPlayer; // direction is locked during the windup

    if (attack === 'charge') this.#enter('chargeWindup', 0.55 / speed, 'windup');
    else if (attack === 'slam') this.#enter('slamWindup', 0.4 / speed, 'windup');
    else this.#enter('volleyWindup', 0.7 / speed, 'roar');
  }

  /** Landing from a slam: shockwaves race along the floor in both directions. */
  #land(speed) {
    this.#emit('slam');
    const y = this.y + this.h - 9; // wave sits on the floor
    for (const dir of [-1, 1]) {
      this.shots.push({
        x: this.cx + dir * (this.w / 2 + 10),
        y,
        vx: dir * this.def.waveSpeed * speed,
        damage: 1, w: 28, h: 18, color: '#fbbf24', life: 2.4,
      });
    }
    this.#enter('recover', 0.7 / speed, 'slam');
  }

  #fireVolley(player) {
    const ox = this.cx + this.dir * 30;
    const oy = this.y + 34;
    const base = Math.atan2(player.y + player.h / 2 - oy, player.x + player.w / 2 - ox);

    for (const offset of [-0.36, -0.18, 0, 0.18, 0.36]) {
      const a = base + offset;
      this.shots.push({
        x: ox, y: oy,
        vx: Math.cos(a) * this.def.shotSpeed,
        vy: Math.sin(a) * this.def.shotSpeed,
        damage: 1, w: 14, h: 14, color: '#f87171', life: 3,
      });
    }
  }

  /** Same contract as Enemy.takeHit(); the boss ignores knockback. */
  takeHit(swingId, damage) {
    if (this.dead || this.invulnerable || swingId === this.lastSwingId) return false;
    this.lastSwingId = swingId;

    this.health -= damage;
    this.hitFlash = HIT_FLASH;

    if (this.health <= 0) {
      this.dead = true;
    } else if (this.phase === 1 && this.health <= this.maxHealth / 2) {
      this.phase = 2;
      this.vx = 0;
      this.#enter('phase2', 1.2, 'roar'); // invulnerable while roaring
      this.#emit('phase2');
    }
    return true;
  }

  render(ctx) {
    this.animator.drawFor(ctx, this, {
      flip: this.dir < 0,
      flash: this.hitFlash > 0,
      scale: 0.9,
    });

    // Telegraph: a red "!" above the head during every attack windup
    if (this.state.endsWith('Windup')) {
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(this.cx - 3, this.y - 34, 6, 18);
      ctx.fillRect(this.cx - 3, this.y - 12, 6, 6);
    }
  }
}