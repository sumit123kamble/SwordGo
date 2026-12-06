import {
    GRAVITY, TERMINAL_VELOCITY,
    PICKUP_SIZE, PICKUP_COLLECT_DELAY, PICKUP_FRICTION,
    COIN_VALUE, HEALTH_PICKUP_HEAL,
  } from './constants.js';
  import { moveAndCollide } from './Physics.js';
  import { approach } from './utils.js';
  import { drawShopItem } from './Sprites.js';
  
  /**
   * Collectible item: 'coin' or 'health'.
   *  - Level-placed pickups are static and bob in place (physics: false).
   *  - Enemy drops pop out and fall using the same moveAndCollide() as
   *    everything else (physics: true), so they land on floors/platforms.
   * x / y are the top-left corner.
   */
  export class Pickup {
    constructor({ type, x, y, vx = 0, vy = 0, physics = false }) {
      this.type = type;
      this.x = x;
      this.y = y;
      this.w = PICKUP_SIZE;
      this.h = PICKUP_SIZE;
      this.vx = vx;
      this.vy = vy;
      this.physics = physics;
      this.onGround = false;
      this.collected = false;
      this.age = Math.random() * Math.PI * 2;   // desync bobbing between items
      this.collectDelay = physics ? PICKUP_COLLECT_DELAY : 0;
    }
  
    get canCollect() {
      return !this.collected && this.collectDelay <= 0;
    }
  
    update(dt, world) {
      this.age += dt;
      this.collectDelay = Math.max(0, this.collectDelay - dt);
      if (!this.physics) return;
  
      this.vy = Math.min(this.vy + GRAVITY * dt, TERMINAL_VELOCITY);
      const result = moveAndCollide(this, world, dt);
      this.onGround = result.onGround;
      if (this.onGround) this.vx = approach(this.vx, 0, PICKUP_FRICTION * dt);
  
      // Fell out of the world.
      if (this.y > world.height + 200) this.collected = true;
    }
  
    /** Apply the pickup to the player. Returns true if it was consumed. */
    collect(player) {
      if (this.type === 'coin') {
        player.coins += COIN_VALUE;
      } else if (this.type === 'health') {
        // Leave it on the ground if the player is already at full health.
        if (!player.heal(HEALTH_PICKUP_HEAL)) return false;
      }
      this.collected = true;
      return true;
    }
  
    render(ctx) {
      // Bob only while resting (static items, or drops that have landed).
      const bob = !this.physics || this.onGround ? Math.sin(this.age * 4) * 3 : 0;
      const y = this.y + bob;
  
      const item = this.type === 'coin' ? 'coin' : 'potion';
      const size = this.w * 1.5;
      drawShopItem(ctx, item, this.x - (size - this.w) / 2, y - (size - this.h) / 2, size, size);
    }
  }