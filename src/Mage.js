import { ENEMY_TYPES } from './enemyTypes.js';
import { Animator } from './Animation.js';
import { getSheet } from './Sprites.js';

const WAKE_RANGE = 560;   // the fight starts when the player gets this close (px)
const HIT_FLASH = 0.1;
const FADE = 0.3;         // seconds to vanish / reappear
const rand = (a, b) => a + Math.random() * (b - a);

/**
 * The Archmage: a wizard-hat boss that never walks, it TELEPORTS.
 * Same interface as Boss (isBoss, active, phase, health / maxHealth, update,
 * takeHit, drainShots, drainEvents), so Game treats it like any boss.
 *
 * Every cycle: pick an attack -> vanish -> reappear at a spot chosen for that
 * attack (arena floor or the top of a floating platform) -> telegraph -> cast.
 *   fireballs  aimed fan of fireballs (cast from far away)
 *   rain       bolts fall from the sky across the arena (cast from a high platform)
 *   nova       a ring of orbs in every direction (cast right next to the player)
 * At 50% health it roars (invulnerable for a moment); phase 2 is faster,
 * fires more projectiles, and sometimes chains a second teleport immediately.
 */
export class Mage {
  isBoss = true;

  constructor({ x, y }) {
    const def = ENEMY_TYPES.mage;
    this.type = 'mage';
    this.def = def;
    this.x = x;
    this.y = y;
    this.w = def.w;
    this.h = def.h;
    this.vx = 0; // moves only by teleporting, never by physics
    this.vy = 0;
    this.dir = -1;
    this.maxHealth = def.health;
    this.health = def.health;
    this.xpValue = def.xp;
    this.dead = false;
    this.onGround = true;
    this.floorY = y + def.h; // the arena floor the mage was placed on

    this.phase = 1;
    this.active = false;     // true once the fight has begun (HUD bar appears)
    this.state = 'dormant';
    this.timer = 0;
    this.alpha = 1;
    this.age = 0;
    this.hitFlash = 0;
    this.lastSwingId = 0;
    this.nextAttack = null;
    this.lastAttack = null;
    this.destination = null;
    this.shieldMax = 3;
    this.shield = this.shieldMax;
    this.shieldCooldown = 0;

    this.shots = [];
    this.events = [];
    this.animator = new Animator(getSheet('mage'));
  }

  get contactDamage() {
    return 1;
  }

  /** Can't be hurt while dormant, roaring, or in the middle of a teleport. */
  get invulnerable() {
    return ['dormant', 'intro', 'phase2', 'vanish', 'appear'].includes(this.state);
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get cy() {
    return this.y + this.h / 2;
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
    this.events.push({ type, x: this.cx, y: this.cy });
  }

  #enter(state, time, anim = 'idle') {
    this.state = state;
    this.timer = time;
    this.animator.play(anim);
  }

  update(dt, world, player) {
    this.age += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.timer -= dt;

    if (this.shieldCooldown > 0) {
      this.shieldCooldown = Math.max(0, this.shieldCooldown - dt);
      if (this.shieldCooldown === 0) this.shield = this.shieldMax;
    }

    const playerX = player.x + player.w / 2;
    const toPlayer = playerX < this.cx ? -1 : 1;
    const speed = this.phase === 2 ? this.def.phase2Speed : 1;
    const fade = FADE / speed;

    switch (this.state) {
      case 'dormant':
        if (Math.abs(playerX - this.cx) < WAKE_RANGE) {
          this.active = true;
          this.dir = toPlayer;
          this.#enter('intro', 1.4, 'cast');
          this.#emit('roar');
        }
        break;

      case 'intro':
      case 'phase2':
        this.dir = toPlayer;
        if (this.timer <= 0) this.#enter('idle', 0.5);
        break;

      case 'idle':
        this.dir = toPlayer;
        if (this.timer <= 0) this.#beginTeleport(world, player, speed);
        break;

      case 'vanish':
        this.alpha = Math.max(0, this.timer / fade);
        if (this.timer <= 0) {
          this.x = this.destination.x;
          this.y = this.destination.y;
          this.alpha = 0;
          this.#emit('teleport_in');
          this.#enter('appear', fade, 'idle');
        }
        break;

      case 'appear':
        this.dir = toPlayer;
        this.alpha = 1 - Math.max(0, this.timer / fade);
        if (this.timer <= 0) {
          this.alpha = 1;
          this.#startAttack(speed);
        }
        break;

      case 'fireballsWindup':
        this.dir = toPlayer;
        if (this.timer <= 0) {
          this.#fireballs(player);
          this.#enter('recover', 0.7 / speed, 'idle');
        }
        break;

      case 'rainWindup':
        if (this.timer <= 0) {
          this.#rain(world, player);
          this.#enter('recover', 0.9 / speed, 'idle');
        }
        break;

      case 'novaWindup':
        if (this.timer <= 0) {
          this.#nova();
          this.#enter('recover', 0.7 / speed, 'idle');
        }
        break;

      case 'recover':
        if (this.timer <= 0) {
          if (this.phase === 2 && Math.random() < 0.4) this.#beginTeleport(world, player, speed); // chain
          else this.#enter('idle', 0.6 / speed);
        }
        break;
    }

    this.animator.update(dt);
  }

  // ---------------------------------------------------------- Attacks ----

  #beginTeleport(world, player, speed) {
    const pool = this.phase === 1 ? ['fireballs', 'rain', 'nova'] : ['fireballs', 'rain', 'nova', 'nova'];
    const options = pool.filter((a) => a !== this.lastAttack); // never the same attack twice in a row
    const attack = options[Math.floor(Math.random() * options.length)];

    this.nextAttack = attack;
    this.lastAttack = attack;
    this.destination = this.#chooseSpot(attack, world, player);

    this.#emit('teleport_out');
    this.#enter('vanish', FADE / speed, 'idle');
  }

  #startAttack(speed) {
    if (this.nextAttack === 'fireballs') this.#enter('fireballsWindup', 0.6 / speed, 'cast');
    else if (this.nextAttack === 'rain') this.#enter('rainWindup', 0.7 / speed, 'cast');
    else this.#enter('novaWindup', 0.7 / speed, 'cast');
  }

  /** Where to reappear: the arena floor at a few fixed x positions, or on top of a platform. */
  #chooseSpot(attack, world, player) {
    const playerX = player.x + player.w / 2;
    const spots = [];

    for (const f of [0.1, 0.28, 0.5, 0.72, 0.9]) {
      spots.push({ x: world.width * f - this.w / 2, y: this.floorY - this.h, floor: true });
    }
    for (const s of world.solids) {
      if (s.kind === 'platform') {
        spots.push({ x: s.x + s.w / 2 - this.w / 2, y: s.y - this.h, floor: false });
      }
    }

    const dist = (s) => Math.abs(s.x + this.w / 2 - playerX);
    let pool = spots.filter((s) => Math.abs(s.x - this.x) > 40 || Math.abs(s.y - this.y) > 40); // really move

    if (attack === 'nova') {
      pool = pool.filter((s) => dist(s) > 90).sort((a, b) => dist(a) - dist(b)).slice(0, 3); // close to the player
    } else if (attack === 'fireballs') {
      pool = pool.filter((s) => dist(s) > 300); // keep your distance
    } else {
      pool = pool.filter((s) => !s.floor); // rain: cast from up high
    }
    if (!pool.length) pool = spots;

    return pool[Math.floor(Math.random() * pool.length)];
  }

  #fireballs(player) {
    const ox = this.cx + this.dir * 24;
    const oy = this.y + 12;
    const base = Math.atan2(player.y + player.h / 2 - oy, player.x + player.w / 2 - ox);
    const offsets = this.phase === 2 ? [-0.4, -0.2, 0, 0.2, 0.4] : [-0.22, 0, 0.22];

    for (const off of offsets) {
      this.shots.push({
        x: ox, y: oy,
        vx: Math.cos(base + off) * 300,
        vy: Math.sin(base + off) * 300,
        damage: 1, w: 14, h: 14, color: '#fb923c', life: 3,
      });
    }
  }

  #rain(world, player) {
    const n = this.phase === 2 ? 12 : 8;
    const bolt = (x, y) => this.shots.push({
      x, y, vx: 0, vy: 340, damage: 1, w: 14, h: 26, color: '#67e8f9', life: 4,
    });

    for (let i = 0; i < n; i++) {
      bolt((world.width * (i + rand(0.15, 0.85))) / n, -rand(10, 180));
    }
    bolt(player.x + player.w / 2, -30); // one always lands on the player's current spot
  }

  #nova() {
    const n = this.phase === 2 ? 18 : 12;
    const speed = this.phase === 2 ? 270 : 220;
    const offset = Math.random() * Math.PI * 2;

    for (let i = 0; i < n; i++) {
      const a = offset + (i / n) * Math.PI * 2;
      this.shots.push({
        x: this.cx, y: this.cy,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        damage: 1, w: 14, h: 14, color: '#c084fc', life: 3,
      });
    }
  }

  // ----------------------------------------------------------- Combat ----

  /** Same contract as Enemy.takeHit(); the mage ignores knockback. */
  takeHit(swingId, damage) {
    if (this.dead || this.invulnerable || swingId === this.lastSwingId) return false;
    this.lastSwingId = swingId;

    if (this.shield > 0) {
      this.shield--;
      this.hitFlash = HIT_FLASH;
      this.animator.play('hurt');
      this.#emit('shield');
      if (this.shield === 0) this.shieldCooldown = 10;
      return true;
    }

    this.health -= damage;
    this.hitFlash = HIT_FLASH;
    this.animator.play('hurt');

    if (this.health <= 0) {
      this.dead = true;
    } else if (this.phase === 1 && this.health <= this.maxHealth / 2) {
      this.phase = 2;
      this.shieldMax = 2;
      this.shield = this.shieldMax;
      this.#enter('phase2', 1.2, 'cast'); // roars, invulnerable
      this.#emit('phase2');
    }
    return true;
  }

  render(ctx) {
    const bob = Math.round(Math.sin(this.age * 3) * 2); // hovers slightly
    const y = this.y + bob;

    ctx.globalAlpha = this.alpha;

    if (this.shield > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.95)';
      ctx.fillStyle = 'rgba(59, 130, 246, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(this.cx, y + this.h / 2, this.w / 2 + 9, this.h / 2 + 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      for (let i = 0; i < this.shield; i++) {
        ctx.fillStyle = '#93c5fd';
        ctx.fillRect(this.cx - this.shieldMax * 4 + i * 8, y - 38, 5, 5);
      }
    } else if (this.shieldCooldown > 0) {
      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.fillRect(this.cx - 18, y - 42, 36, 10);
      ctx.fillStyle = '#93c5fd';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${Math.ceil(this.shieldCooldown)}s`, this.cx, y - 34);
      ctx.textAlign = 'start';
    }
    this.animator.drawFor(ctx, { x: this.x, y, w: this.w, h: this.h }, {
      flip: this.dir < 0,
      flash: this.hitFlash > 0,
    });
    ctx.globalAlpha = 1;

    // Telegraph: a "!" above the hat during every cast windup
    if (this.state.endsWith('Windup')) {
      ctx.fillStyle = '#c084fc';
      ctx.fillRect(this.cx - 3, y - 30, 6, 16);
      ctx.fillRect(this.cx - 3, y - 10, 6, 6);
    }
  }
}
