import { GRAVITY, TERMINAL_VELOCITY } from './constants.js';
import { ENEMY_TYPES } from './enemyTypes.js';
import { moveAndCollide } from './Physics.js';
import { Animator } from './Animation.js';
import { getSheet } from './Sprites.js';

const WAKE_RANGE = 620;
const HIT_FLASH = 0.12;

/** The Cinder Knight: a crowned skeleton that charges and fires sword-flame volleys. */
export class SkeletonBoss {
  isBoss = true;

  constructor({ x, y }) {
    const def = ENEMY_TYPES.skeletonBoss;
    this.type = 'skeletonBoss';
    this.def = def;
    this.x = x;
    this.y = y;
    this.w = def.w;
    this.h = def.h;
    this.vx = 0;
    this.vy = 0;
    this.dir = -1;
    this.health = def.health;
    this.maxHealth = def.health;
    this.xpValue = def.xp;
    this.dead = false;
    this.onGround = false;
    this.phase = 1;
    this.active = false;
    this.state = 'dormant';
    this.timer = 0;
    this.summonCooldown = 3;
    this.chargeCooldown = 2;
    this.meleeCooldown = 0;
    this.age = 0;
    this.hitFlash = 0;
    this.lastSwingId = 0;
    this.shots = [];
    this.events = [];
    this.animator = new Animator(getSheet('skeletonBoss'));
  }

  get contactDamage() {
    return this.state === 'charge' || this.state === 'melee' ? 2 : 1;
  }

  get invulnerable() {
    return ['dormant', 'intro', 'phase2'].includes(this.state);
  }

  get cx() {
    return this.x + this.w / 2;
  }

  get attackHitbox() {
    if (this.state === 'melee') {
      return {
        x: this.dir > 0 ? this.x + this.w : this.x - this.def.meleeReach,
        y: this.y + 24,
        w: this.def.meleeReach,
        h: 38,
      };
    }
    if (this.state === 'charge') {
      return {
        x: this.dir > 0 ? this.x + this.w - 8 : this.x - 24,
        y: this.y + 16,
        w: 32,
        h: this.h - 20,
      };
    }
    return null;
  }

  drainShots() {
    const shots = this.shots;
    this.shots = [];
    return shots;
  }

  drainEvents() {
    const events = this.events;
    this.events = [];
    return events;
  }

  #emit(type, x = this.cx, y = this.y + this.h / 2, spawns = null) {
    this.events.push({ type, x, y, spawns });
  }

  #enter(state, timer, animation) {
    this.state = state;
    this.timer = timer;
    this.animator.play(animation);
  }

  update(dt, world, player) {
    this.age += dt;
    this.hitFlash = Math.max(0, this.hitFlash - dt);
    this.timer -= dt;
    this.summonCooldown = Math.max(0, this.summonCooldown - dt);
    this.chargeCooldown = Math.max(0, this.chargeCooldown - dt);
    this.meleeCooldown = Math.max(0, this.meleeCooldown - dt);

    const playerX = player.x + player.w / 2;
    const playerY = player.y + player.h / 2;
    const toPlayer = playerX < this.cx ? -1 : 1;
    const phaseSpeed = this.phase === 2 ? this.def.phase2Speed : 1;
    const distance = Math.abs(playerX - this.cx);

    switch (this.state) {
      case 'dormant':
        if (Math.abs(playerX - this.cx) < WAKE_RANGE) {
          this.active = true;
          this.dir = toPlayer;
          this.#enter('intro', 1.2, 'idle');
          this.#emit('roar');
        }
        break;
      case 'intro':
      case 'phase2':
        this.dir = toPlayer;
        if (this.timer <= 0) this.#enter('idle', 0.35, 'walk');
        break;
      case 'idle':
        this.dir = toPlayer;
        if (this.timer <= 0) {
          if (distance <= this.def.meleeRange && this.meleeCooldown <= 0) {
            this.dir = toPlayer;
            this.#enter('meleeWindup', 0.45 / phaseSpeed, 'meleeWindup');
          } else if (this.summonCooldown <= 0) {
            this.#enter('summonWindup', 0.9 / phaseSpeed, 'summonWindup');
          } else if (distance > this.def.chargeRange && this.chargeCooldown <= 0) {
            this.dir = toPlayer;
            this.#enter('chargeWindup', 0.45 / phaseSpeed, 'chargeWindup');
          } else if (distance > this.def.meleeRange + 50) {
            this.#enter('approach', 1.1 / phaseSpeed, 'walk');
          } else {
            this.#enter('fireWindup', 0.72 / phaseSpeed, 'fireWindup');
          }
        }
        break;
      case 'approach':
        this.dir = toPlayer;
        if (distance <= this.def.meleeRange && this.meleeCooldown <= 0) {
          this.#enter('meleeWindup', 0.45 / phaseSpeed, 'meleeWindup');
        } else if (this.timer <= 0) {
          this.#enter('fireWindup', 0.72 / phaseSpeed, 'fireWindup');
        }
        break;
      case 'fireWindup':
        this.dir = toPlayer;
        if (this.timer <= 0) {
          this.#fireSword(player, phaseSpeed);
          this.#enter('fireCast', 0.22, 'fireCast');
        }
        break;
      case 'fireCast':
        if (this.timer <= 0) this.#enter('recover', 1.05 / phaseSpeed, 'walk');
        break;
      case 'meleeWindup':
        if (this.timer <= 0) {
          this.meleeCooldown = this.def.meleeCooldown / phaseSpeed;
          this.#enter('melee', 0.28, 'melee');
        }
        break;
      case 'melee':
        if (this.timer <= 0) this.#enter('recover', 0.7 / phaseSpeed, 'walk');
        break;
      case 'chargeWindup':
        if (this.timer <= 0) {
          this.chargeCooldown = this.def.chargeCooldown / phaseSpeed;
          this.#enter('charge', 0.78 / phaseSpeed, 'charge');
        }
        break;
      case 'charge':
        if (this.timer <= 0) this.#enter('recover', 0.65 / phaseSpeed, 'walk');
        break;
      case 'summonWindup':
        if (this.timer <= 0) {
          this.summonCooldown = this.def.summonCooldown / phaseSpeed;
          this.#summon(world);
          this.#enter('summon', 0.3, 'summon');
        }
        break;
      case 'summon':
        if (this.timer <= 0) this.#enter('recover', 0.8 / phaseSpeed, 'walk');
        break;
      case 'recover':
        if (this.timer <= 0) this.#enter('idle', 0.35, 'walk');
        break;
    }

    if (this.state === 'charge') this.vx = this.dir * this.def.chargeSpeed * phaseSpeed;
    else if (this.state === 'approach') this.vx = this.dir * this.def.chaseSpeed * phaseSpeed;
    else this.vx = 0;
    this.vy = Math.min(this.vy + GRAVITY * dt, TERMINAL_VELOCITY);
    const result = moveAndCollide(this, world, dt);
    this.onGround = result.onGround;
    if (this.state === 'charge' && result.wallDir !== 0) {
      this.#emit('wallhit', this.cx, this.y + this.h);
      this.#enter('recover', 0.65 / phaseSpeed, 'idle');
    } else if (this.state === 'approach' && result.wallDir !== 0) {
      this.#enter('fireWindup', 0.72 / phaseSpeed, 'fireWindup');
    }

    if (this.hitFlash > 0) this.animator.play('hurt');
    else if (
      this.state === 'dormant'
      || this.state === 'intro'
      || this.state === 'idle'
      || this.state === 'recover'
    ) {
      this.animator.play('idle');
    } else if (this.state === 'approach') this.animator.play('walk');
    else if (this.state === 'phase2') this.animator.play('phase2');
    else this.animator.play(this.state);
    this.animator.update(dt);
  }

  #fireSword(player, phaseSpeed) {
    const originX = this.cx + this.dir * 36;
    const originY = this.y + this.h * 0.43;
    const base = Math.atan2(
      player.y + player.h / 2 - originY,
      player.x + player.w / 2 - originX
    );
    const spread = this.phase === 2
      ? [-0.32, -0.16, 0, 0.16, 0.32]
      : [-0.14, 0, 0.14];
    const speed = this.def.fireSpeed * phaseSpeed;

    for (const offset of spread) {
      const angle = base + offset;
      this.shots.push({
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        damage: 1,
        w: 22,
        h: 18,
        color: '#f97316',
        life: 3.2,
        fire: true,
      });
    }
    this.#emit('fire_cast', originX, originY);
  }

  #summon(world) {
    const count = this.phase === 2 ? 3 : 2;
    const offsets = count === 3 ? [-180, 0, 180] : [-130, 130];
    const floorY = this.y + this.h;
    const spawns = offsets.map((offset) => {
      const x = Math.max(30, Math.min(world.width - 56, this.cx + offset)) - 13;
      return { type: 'skeleton', x, y: floorY - ENEMY_TYPES.skeleton.h };
    });
    this.#emit('summon', this.cx, floorY, spawns);
  }

  takeHit(swingId, damage) {
    if (this.dead || this.invulnerable || swingId === this.lastSwingId) return false;
    this.lastSwingId = swingId;
    this.health -= damage;
    this.hitFlash = HIT_FLASH;

    if (this.health <= 0) {
      this.dead = true;
    } else if (this.phase === 1 && this.health <= this.maxHealth / 2) {
      this.phase = 2;
      this.#enter('phase2', 1.1, 'phase2');
      this.#emit('phase2');
    }
    return true;
  }

  render(ctx) {
    if (this.phase === 2) {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.16)';
      ctx.beginPath();
      ctx.ellipse(this.cx, this.y + this.h / 2, this.w * 0.72, this.h * 0.58, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    this.animator.drawFor(ctx, this, {
      flip: this.dir < 0,
      flash: this.hitFlash > 0,
    });

    if (this.state.endsWith('Windup')) {
      ctx.fillStyle = this.state === 'summonWindup' ? '#a78bfa' : '#fb923c';
      ctx.fillRect(this.cx - 3, this.y - 34, 6, 18);
      ctx.fillRect(this.cx - 3, this.y - 12, 6, 6);
    }

  }
}
