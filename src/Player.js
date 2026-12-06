import {
  GRAVITY, TERMINAL_VELOCITY,
  PLAYER_W, PLAYER_H,
  MAX_RUN_SPEED, MOVE_ACCEL, GROUND_FRICTION, AIR_FRICTION,
  JUMP_VELOCITY, JUMP_CUT_VELOCITY, COYOTE_TIME, JUMP_BUFFER_TIME,
  ATTACK_DURATION, ATTACK_COOLDOWN, ATTACK_W, ATTACK_H, ATTACK_OFFSET_Y,
  SKILL_ACTIVE_TIME, SKILL_COOLDOWN, SKILL_AOE_W, SKILL_AOE_H,
  ULTIMATE_COOLDOWN, SWORD_BEAM_SPEED, SWORD_BEAM_LIFE, SWORD_BEAM_W, SWORD_BEAM_H,
  PLAYER_MAX_HEALTH, PLAYER_INVULN_TIME, PLAYER_HURT_STUN,
  PLAYER_KNOCKBACK_X, PLAYER_KNOCKBACK_Y,
  SWORD_DAMAGE, DROP_THROUGH_TIME, XP_BASE, XP_GROWTH,
} from './constants.js';
import { moveAndCollide } from './Physics.js';
import { approach, clamp } from './utils.js';
import { Animator } from './Animation.js';
import { getSheet } from './Sprites.js';
import { ARMOR_REDUCTION, POTION_HEAL } from './shopItems.js';

const DEBUG_HITBOXES = false; // true: outline the body and sword hitboxes
const PLAYER_RENDER_SCALE = 1.25;


export class Player {
  constructor(spawn) {
    this.spawn = spawn;
    this.w = PLAYER_W;
    this.h = PLAYER_H;

    // Persistent progression: survives death/respawn (reset() doesn't touch these).
    this.maxHealth = PLAYER_MAX_HEALTH;
    this.attackDamage = SWORD_DAMAGE;
    this.coins = 0;
    this.level = 1;
    this.xp = 0;
    this.pendingPerks = 0;    // level-ups waiting for a perk choice
    this.eSkillUnlocked = false;
    this.qSkillUnlocked = false;
    this.potions = 0;
    this.armorTier = 0;       // 0 = none; see shopItems.js
    this.swordTier = 0;
    this.animator = new Animator(getSheet('player'));
    this.reset();
  }

  /** Respawn state: position, motion, timers and full health. */
  reset() {
    this.x = this.spawn.x;
    this.y = this.spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;          // 1 = right, -1 = left
    this.onGround = false;
    this.health = this.maxHealth;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.attackTimer = 0;     // > 0 while an attack/skill animation is active
    this.attackType = null;
    this.attackCooldown = 0;
    this.skillCooldown = 0;
    this.ultimateCooldown = 0;
    this.pendingBeams = [];
    this.swingId = 0;         // increments per swing -> one hit per enemy per swing
    this.invulnTimer = 0;     // i-frames after damage
    this.hurtTimer = 0;       // input lock during knockback
    this.dropThroughTimer = 0; // > 0: ignore one-way platforms (read by Physics.js)
  }

  /** XP required to go from the current level to the next. */
  get xpToNext() {
    return XP_BASE + (this.level - 1) * XP_GROWTH;
  }

  /**
   * Add XP. Overflow carries into the next level, and a big reward can
   * trigger several level-ups at once; each one queues a perk choice.
   * Returns the number of perk choices now pending.
   */
  gainXp(amount) {
    this.xp += amount;
    while (this.xp >= this.xpToNext) {
      const needed = this.xpToNext;   // read BEFORE incrementing level
      this.xp -= needed;
      this.level++;
      this.pendingPerks++;
    }
    return this.pendingPerks;
  }

  /** Active normal sword hitbox in world space, or null when not attacking. */
  get attackHitbox() {
    if (this.attackType !== 'attack' || this.attackTimer <= 0) return null;
    return {
      x: this.facing > 0 ? this.x + this.w : this.x - ATTACK_W,
      y: this.y + ATTACK_OFFSET_Y,
      w: ATTACK_W,
      h: ATTACK_H,
    };
  }

  /** Small ground-centered hitbox for the E skill. */
  get skillHitbox() {
    if (this.attackType !== 'skill' || this.attackTimer <= 0) return null;
    return {
      x: this.x + this.w / 2 - SKILL_AOE_W / 2,
      y: this.y + this.h - SKILL_AOE_H,
      w: SKILL_AOE_W,
      h: SKILL_AOE_H,
    };
  }

  drainBeams() {
    const beams = this.pendingBeams;
    this.pendingBeams = [];
    return beams;
  }

  /**
   * Apply damage. Ignored during i-frames. `knockDir` is the horizontal
   * direction (-1 / 1) the player is pushed, away from the damage source.
   * Returns true if damage was applied.
   */
  hurt(damage, knockDir) {
    if (this.invulnTimer > 0 || this.health <= 0) return false;

    this.health -= damage * (1 - this.armorReduction); // armor takes a percentage off every hit
    if (this.health < 0.05) this.health = 0;           // never survive on a sliver of a sliver
    this.invulnTimer = PLAYER_INVULN_TIME;
    this.hurtTimer = PLAYER_HURT_STUN;
    this.vx = knockDir * PLAYER_KNOCKBACK_X;
    this.vy = -PLAYER_KNOCKBACK_Y;
    this.onGround = false;
    this.attackTimer = 0; // getting hit cancels the swing
    this.attackType = null;
    return true;
  }

  /** Restore health up to max. Returns true if any health was actually gained. */
  heal(amount) {
    
    const before = this.health;
    this.health = Math.min(this.maxHealth, this.health + amount);
    return this.health > before;
  }
  get armorReduction() {
    return ARMOR_REDUCTION[this.armorTier] ?? 0;
  }

  /** Drink a potion if we have one and are hurt. Returns true if one was used. */
  usePotion() {
    if (this.potions <= 0 || this.health <= 0 || this.health >= this.maxHealth) return false;
    this.potions--;
    this.heal(POTION_HEAL);
    return true;
  }
  
  update(dt, input, world) {
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.hurtTimer = Math.max(0, this.hurtTimer - dt);
    this.dropThroughTimer = Math.max(0, this.dropThroughTimer - dt);

    // S while standing: fall through one-way platforms for a moment.
    if (this.hurtTimer <= 0 && this.onGround && input.wasPressed('down')) {
      this.dropThroughTimer = DROP_THROUGH_TIME;
    }
    this.#updateAnimation(dt);
    this.#handleHorizontal(dt, input);
    this.#handleJump(dt, input);
    this.#handleAttack(dt, input);

    // Gravity, capped at terminal velocity.
    this.vy = Math.min(this.vy + GRAVITY * dt, TERMINAL_VELOCITY);

    // Move + resolve collisions (see Physics.js).
    const result = moveAndCollide(this, world, dt);
    this.onGround = result.onGround;

    // Fell out of the world: Game sees health <= 0 and respawns.
    if (this.y > world.height + 300) this.health = 0;
  }

  #handleHorizontal(dt, input) {
    // Knockback owns horizontal velocity while stunned.
    if (this.hurtTimer > 0) return;

    const dir = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);

    if (dir !== 0) {
      this.vx += dir * MOVE_ACCEL * dt;
      this.facing = dir;
    } else {
      const friction = this.onGround ? GROUND_FRICTION : AIR_FRICTION;
      this.vx = approach(this.vx, 0, friction * dt);
    }

    this.vx = clamp(this.vx, -MAX_RUN_SPEED, MAX_RUN_SPEED);
  }

  #handleJump(dt, input) {
    // Coyote time: still allowed to jump briefly after walking off a ledge.
    this.coyoteTimer = this.onGround ? COYOTE_TIME : this.coyoteTimer - dt;

    // Jump buffer: a press just before landing still counts.
    this.jumpBufferTimer = input.wasPressed('jump')
      ? JUMP_BUFFER_TIME
      : this.jumpBufferTimer - dt;

    if (this.hurtTimer <= 0 && this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = -JUMP_VELOCITY;
      this.jumpBufferTimer = 0;
      this.coyoteTimer = 0;
      this.onGround = false;
    }

    // Variable jump height (not applied to knockback).
    if (this.hurtTimer <= 0 && !input.isDown('jump') && this.vy < -JUMP_CUT_VELOCITY) {
      this.vy = -JUMP_CUT_VELOCITY;
    }
  }

  #handleAttack(dt, input) {
    this.attackTimer = Math.max(0, this.attackTimer - dt);
    this.attackCooldown = Math.max(0, this.attackCooldown - dt);
    this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    this.ultimateCooldown = Math.max(0, this.ultimateCooldown - dt);

    if (this.attackTimer > 0 || this.hurtTimer > 0) return;
    this.attackType = null;

    if (input.wasPressed('attack') && this.attackCooldown <= 0) {
      this.attackType = 'attack';
      this.attackTimer = ATTACK_DURATION;
      this.attackCooldown = ATTACK_COOLDOWN;
      this.swingId++;
    } else if (this.eSkillUnlocked && input.wasPressed('skill') && this.skillCooldown <= 0) {
      // Uses the regular attack animation until dedicated skill frames are added.
      this.attackType = 'skill';
      this.attackTimer = SKILL_ACTIVE_TIME;
      this.skillCooldown = SKILL_COOLDOWN;
      this.swingId++;
    } else if (this.qSkillUnlocked && input.wasPressed('ultimate') && this.ultimateCooldown <= 0) {
      this.attackType = 'ultimate';
      this.attackTimer = ATTACK_DURATION;
      this.ultimateCooldown = ULTIMATE_COOLDOWN;
      this.swingId++;

      const direction = this.facing;
      this.pendingBeams.push({
        x: direction > 0
          ? this.x + this.w + SWORD_BEAM_W / 2
          : this.x - SWORD_BEAM_W / 2,
        y: this.y + this.h * 0.45,
        vx: direction * SWORD_BEAM_SPEED,
        damage: this.attackDamage,
        w: SWORD_BEAM_W,
        h: SWORD_BEAM_H,
        color: '#60a5fa',
        life: SWORD_BEAM_LIFE,
        fromPlayer: true,
        attackId: this.swingId,
      });
    }
  }

    /** Pick the animation from the current state. The sword swing follows attackTimer exactly. */
    #updateAnimation(dt) {
      const a = this.animator;
  
      if (this.hurtTimer > 0) a.play('hurt');
      else if (this.attackTimer > 0 && this.attackType === 'attack') {
        a.scrub('attack', 1 - this.attackTimer / ATTACK_DURATION);
      } else if (
        this.attackTimer > 0
        && (this.attackType === 'skill' || this.attackType === 'ultimate')
      ) {
        a.play(this.attackType);
      } else if (!this.onGround) a.play(this.vy < 0 ? 'jump' : 'fall');
      else if (Math.abs(this.vx) > 30) a.play('run');
      else a.play('idle');
  
      a.update(dt);
    }
  
    render(ctx) {
      // Blink while invulnerable.
      const blinking = this.invulnTimer > 0 && Math.floor(this.invulnTimer * 20) % 2 === 0;
      ctx.globalAlpha = blinking ? 0.35 : 1;
      this.animator.drawFor(ctx, this, {
        flip: this.facing < 0,
        scale: PLAYER_RENDER_SCALE,
      });
      ctx.globalAlpha = 1;
  
      if (DEBUG_HITBOXES) {
        ctx.strokeStyle = '#22c55e';
        ctx.strokeRect(this.x, this.y, this.w, this.h);
        const hb = this.attackHitbox;
        if (hb) {
          ctx.strokeStyle = '#facc15';
          ctx.strokeRect(hb.x, hb.y, hb.w, hb.h);
        }
      }
    }
}