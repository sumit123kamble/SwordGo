import {
  VIEW_W, VIEW_H,
  RESPAWN_INVULN_TIME, PICKUP_SIZE,
  SKILL_COOLDOWN, ULTIMATE_COOLDOWN,
  ENEMY_DROP_COINS_MIN, ENEMY_DROP_COINS_MAX, ENEMY_HEALTH_DROP_CHANCE,
  DROP_POP_SPEED_X, DROP_POP_SPEED_Y,
} from './constants.js';
import { Engine } from './Engine.js';
import { Input } from './Input.js';
import { World } from './World.js';
import { Player } from './Player.js';
import { createEnemy } from './createEnemy.js';
import { Projectile } from './Projectile.js';
import { Pickup } from './Pickup.js';
import { WorldObject } from './WorldObject.js';
import { Goal } from './Goal.js';
import { Shopkeeper } from './Shopkeeper.js';
import { Camera } from './Camera.js';
import { LevelUpOverlay } from './LevelUpOverlay.js';
import { ShopScreen } from './ShopScreen.js';
import { Menu } from './Menu.js';
import { ParticleSystem } from './Particles.js';
import { ScreenShake } from './ScreenShake.js';
import { SoundManager } from './SoundManager.js';
import { MusicManager } from './MusicManager.js';
import { DisplaySettings } from './DisplaySettings.js';
import { QuestLog, rewardText } from './quests.js';
import { SaveManager } from './SaveManager.js';
import { SHOP_ITEMS, MAX_POTIONS, MAX_ARMOR_TIER, MAX_SWORD_TIER } from './shopItems.js';
import { renderTitle, renderPause, renderGameOver, renderComplete, renderConfirm } from './Screens.js';
import { renderQuests } from './QuestScreen.js';
import { overlaps } from './Physics.js';
import { assetUrl, clamp } from './utils.js';
import { LEVELS } from './levels/index.js';
import { drawShopItem } from './Sprites.js';

const randInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const START_LEVEL = 0; // which stage "New Game" starts at: 0 = stage 1 ... 9 = stage 10
// ---- Game-feel tuning ----
const HIT_STOP_HIT = 0.05;    // seconds of freeze when the sword connects
const HIT_STOP_KILL = 0.09;   // ...when it kills
const HIT_STOP_HURT = 0.08;   // ...when the player is hurt
const SHAKE_HIT = 0.35;
const SHAKE_KILL = 0.2;       // added on top of SHAKE_HIT
const SHAKE_HURT = 0.7;
const SHAKE_DEATH = 0.9;
const LAND_DUST_MIN_SPEED = 450; // fall speed (px/s) needed to kick up landing dust
const JUMP_DETECT_SPEED = 400;   // upward speed (px/s) that counts as "just jumped"
const SKILL_KNOCKBACK_SCALE = 2;
const SOUND_RANGE = 700;         // enemy sounds fade out over this distance (px)
const TOAST_TIME = 2.6;
const MAX_TOASTS = 4;
const MAX_SUMMONED_SKELETONS = 4;
const WORLD_OBJECT_EMPTY_DROP_CHANCE = 0.45;
const WORLD_OBJECT_HEALTH_DROP_CHANCE = 0.15;

// Music for each stage, in LEVELS order (stage 10 is the Archmage: calm until he wakes).
const STAGE_TRACKS = ['hills', 'keep', 'arena', 'hills', 'keep', 'hills', 'arena', 'keep', 'hills', 'arena'];

function renderAbilityCard(ctx, { centerX, y, cooldown, color, icon, enabled = true }) {
  const ready = enabled && cooldown <= 0;
  const iconColor = enabled ? color : '#64748b';
  const centerY = y + 29;

  ctx.beginPath();
  ctx.arc(centerX, centerY, 16, 0, Math.PI * 2);
  ctx.fillStyle = `${iconColor}12`;
  ctx.fill();
  ctx.strokeStyle = `${iconColor}99`;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.scale(0.72, 0.72);
  ctx.strokeStyle = iconColor;
  ctx.fillStyle = iconColor;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (icon === 'sword') {
    ctx.beginPath();
    ctx.moveTo(0, -13);
    ctx.lineTo(0, 10);
    ctx.lineTo(-3, 6);
    ctx.closePath();
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-7, -5);
    ctx.lineTo(7, -5);
    ctx.moveTo(0, -13);
    ctx.lineTo(0, -17);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 13, 12, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.shadowColor = iconColor;
    ctx.shadowBlur = 9;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(0, 10);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(0, -12);
    ctx.lineTo(8, -5);
    ctx.moveTo(-11, 2);
    ctx.lineTo(-5, -3);
    ctx.moveTo(11, 2);
    ctx.lineTo(5, -3);
    ctx.moveTo(-9, 12);
    ctx.lineTo(9, 12);
    ctx.stroke();
  }
  ctx.restore();

  if (enabled && !ready) {
    ctx.beginPath();
    const duration = icon === 'sword' ? SKILL_COOLDOWN : ULTIMATE_COOLDOWN;
    const progress = Math.max(0, Math.min(1, 1 - cooldown / duration));
    ctx.arc(centerX, centerY, 18, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * progress);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }

  ctx.fillStyle = enabled ? (ready ? color : '#e2e8f0') : '#94a3b8';
  ctx.font = 'bold 9px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(
    enabled ? (ready ? 'READY' : `${cooldown.toFixed(1)}s`) : 'LOCKED',
    centerX, y + 60
  );
  ctx.textAlign = 'left';
}

/**
 * Game states
 *   title       main menu (Continue / New Game / Quests / Audio / Screen)
 *   confirmNew  "erase your save?" question before a new game
 *   quests      quest log (opened from the title or the pause menu)
 *   playing     simulation running
 *   paused      simulation frozen, pause menu (Esc / P toggles, also on window blur)
 *   levelup     simulation frozen, perk picker
 *   shop        simulation frozen, shop screen (E near a shopkeeper)
 *   gameover    player died; respawn or quit
 *   complete    goal reached; next stage (or win screen after the last one)
 *
 * Only 'playing' advances the simulation. Every other state just updates its
 * own UI (and, for gameover / complete, lets particles finish), while
 * rendering keeps drawing the frozen world underneath.
 */
export class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    canvas.width = VIEW_W;
    canvas.height = VIEW_H;

    this.forestPanorama = new Image();
    this.forestPanorama.src = assetUrl('Pixel Forest Valley with Waterfall.png');
    this.sunsetPanorama = new Image();
    this.sunsetPanorama.src = assetUrl('Sunset Over the Ruined Village.png');
    this.bossPanorama = new Image();
    this.bossPanorama.src = assetUrl('Moonlit Ruins Beneath the Arcane Spire.png');
    this.menuBackground = new Image();
    this.menuBackground.src = assetUrl('Menu.png');

    this.display = new DisplaySettings(canvas, VIEW_W, VIEW_H);
    this.input = new Input(canvas);
    this.audio = new SoundManager();
    this.music = new MusicManager(this.audio);
    this.overlay = new LevelUpOverlay();
    this.shop = new ShopScreen();
    this.particles = new ParticleSystem();
    this.shake = new ScreenShake();
    this.quests = new QuestLog();
    this.hitStop = 0; // > 0: simulation frozen for a few frames after an impact
    this.toasts = [];
    this.hasSave = false;
    this.questReturn = 'title'; // where the quest log's Back button goes

    // Menu keys match state names so #updateMenu can look them up directly.
    // The 'complete' menu is created per stage in #completeLevel().
    this.menus = {
      title: new Menu(
        [
          { id: 'continue', label: 'Continue' },
          { id: 'start', label: 'New Game' },
          { id: 'quests', label: 'Quests' },
          { id: 'audio', label: 'Audio: On' },
          { id: 'screen', label: 'Screen: Fit window' },
          { id: 'controls', label: 'Controls: Keyboard' },
        ],
        176
      ),
      paused: new Menu(
        [
          { id: 'resume', label: 'Resume' },
          { id: 'quests', label: 'Quests' },
          { id: 'audio', label: 'Audio: On' },
          { id: 'screen', label: 'Screen: Fit window' },
          { id: 'controls', label: 'Controls: Keyboard' },
          { id: 'title', label: 'Save & Quit to Title' },
        ],
        158
      ),
      gameover: new Menu(
        [
          { id: 'respawn', label: 'Respawn at Level Start' },
          { id: 'title', label: 'Quit to Title' },
        ],
        250
      ),
      quests: new Menu([{ id: 'back', label: 'Back' }], 474),
      confirmNew: new Menu(
        [
          { id: 'yes', label: 'Yes, erase and start new' },
          { id: 'no', label: 'Cancel' },
        ],
        300
      ),
    };
    this.completeInfo = null;

    this.player = null;
    this.#loadLevel(0, { freshPlayer: true }); // background scene for the title screen
    this.#setState('title');

    // Auto-pause when the window loses focus.
    window.addEventListener('blur', () => {
      if (this.state === 'playing') this.#setState('paused');
    });

    this.engine = new Engine({
      update: this.#update,
      render: this.#render,
    });
  }

  start() {
    this.engine.start();
  }

  // ------------------------------------------------------ State machine ----

  #setState(next) {
    this.state = next;
    const root = document.documentElement;
    root.classList.toggle('game-active', next === 'playing' || next === 'paused');
    root.classList.toggle('game-paused', next === 'paused');
    if (next !== 'playing') root.classList.remove('near-shop');

    if (next === 'title') {
      // Continue is only available (and labelled with its stage) when a save exists.
      const save = SaveManager.load();
      this.hasSave = Boolean(save);
      const stage = clamp(Number(save?.levelIndex) || 0, 0, LEVELS.length - 1) + 1;
      this.menus.title.setDisabled('continue', !save);
      this.menus.title.setLabel('continue', save ? `Continue (Stage ${stage})` : 'Continue');
    }

    this.menus[next]?.open();
    if (next === 'levelup') this.overlay.open();
    if (next === 'shop') this.shop.open();
  }

  // ----------------------------------------------------- Runs and saves ----

  /** Fresh run: stage 1, fresh character, empty quest log, and the save is overwritten. */
   #startNewGame() {
    this.quests.reset();
    this.#loadLevel(START_LEVEL, { freshPlayer: true });
    this.#autosave(START_LEVEL);
  }

  /** Load the saved stage with the saved character. Returns false if there is no save. */
  #continueGame() {
    const save = SaveManager.load();
    if (!save) return false;

    const index = clamp(Number(save.levelIndex) || 0, 0, LEVELS.length - 1);
    this.#loadLevel(index, { freshPlayer: true });
    this.#applySave(save);
    this.quests.load(save.quests);
    return true;
  }

  /** What gets written to the save file. Loading restarts the saved stage from its beginning. */
  #snapshot(levelIndex) {
    const p = this.player;
    return {
      levelIndex,
      player: {
        maxHealth: p.maxHealth,
        attackDamage: p.attackDamage,
        eSkillUnlocked: p.eSkillUnlocked,
        qSkillUnlocked: p.qSkillUnlocked,
        coins: p.coins,
        level: p.level,
        xp: p.xp,
        pendingPerks: p.pendingPerks,
        potions: p.potions,
        armorTier: p.armorTier,
        swordTier: p.swordTier,
      },
      quests: this.quests.toJSON(),
    };
  }

  #autosave(levelIndex = this.levelIndex) {
    if (SaveManager.save(this.#snapshot(levelIndex))) this.hasSave = true;
  }

  /** Copy saved stats onto the player, validating every value. */
  #applySave(save) {
    const s = save.player ?? {};
    const p = this.player;
    const num = (v, fallback) => (Number.isFinite(v) ? v : fallback);

    p.maxHealth = Math.max(1, num(s.maxHealth, p.maxHealth));
    p.attackDamage = Math.max(1, num(s.attackDamage, p.attackDamage));
    p.eSkillUnlocked = typeof s.eSkillUnlocked === 'boolean'
      ? s.eSkillUnlocked
      : Number(save.levelIndex) >= 3;
    p.qSkillUnlocked = typeof s.qSkillUnlocked === 'boolean'
      ? s.qSkillUnlocked
      : Number(save.levelIndex) >= 7;
    p.coins = Math.max(0, num(s.coins, 0));
    p.level = Math.max(1, num(s.level, 1));
    p.xp = Math.max(0, num(s.xp, 0));
    p.pendingPerks = Math.max(0, num(s.pendingPerks, 0));
    p.potions = clamp(num(s.potions, 0), 0, MAX_POTIONS);
    p.armorTier = clamp(num(s.armorTier, 0), 0, MAX_ARMOR_TIER);
    p.swordTier = clamp(num(s.swordTier, 0), 0, MAX_SWORD_TIER);
    p.health = p.maxHealth;
  }

  /**
   * Build the world for LEVELS[index]. The player object is kept between
   * stages, so level, XP, perks, coins and gear carry over; only position and
   * health are reset.
   */
  #loadLevel(index, { freshPlayer = false } = {}) {
    this.levelIndex = index;
    this.world = new World(LEVELS[index].rows, index + 1);

    if (freshPlayer || !this.player) {
      this.player = new Player(this.world.spawn);
    } else {
      this.player.spawn = this.world.spawn;
      this.player.reset();
    }
    this.enemies = this.world.enemySpawns.map((s) => createEnemy(s));
    this.projectiles = [];
    this.pickups = [];
    this.worldObjects = this.world.objectSpawns.map((s) => new WorldObject(s));
    this.shopkeepers = this.world.shopSpawns.map((s) => new Shopkeeper(s));
    this.nearShop = null;
    this.goal = this.world.goalSpawn ? new Goal(this.world.goalSpawn) : null;
    if (this.goal) this.goal.locked = this.enemies.some((enemy) => enemy.isBoss);

    this.stats = { time: 0, kills: 0, totalEnemies: this.enemies.length };

    this.camera = new Camera({
      viewW: VIEW_W,
      viewH: VIEW_H,
      worldW: this.world.width,
      worldH: this.world.height,
    });
    this.camera.snapTo(this.player);

    this.#clearFx();
  }

  #clearFx() {
    this.particles.clear();
    this.shake.reset();
    this.hitStop = 0;
  }

  // ------------------------------------------------------------- Toasts ----

  #toast(text, color = '#ffffff') {
    this.toasts.push({ text, color, time: TOAST_TIME });
    if (this.toasts.length > MAX_TOASTS) this.toasts.shift();
  }

  #updateToasts(dt) {
    for (const t of this.toasts) t.time -= dt;
    this.toasts = this.toasts.filter((t) => t.time > 0);
  }

  // ------------------------------------------------------------- Quests ----

  /** Report a quest event; completed quests pay their reward, toast and save. */
  #trackQuest(event, amount = 1) {
    const completed = this.quests.track(event, amount);
    if (!completed.length) return;

    for (const q of completed) {
      const reward = q.reward ?? {};
      if (reward.coins) this.player.coins += reward.coins;
      if (reward.xp) this.player.gainXp(reward.xp); // may queue a level-up; handled in #checkLevelUp
      this.#toast(`Quest complete: ${q.title} (${rewardText(reward)})`, '#facc15');
      this.audio.play('checkpoint');
    }
    this.#autosave();
  }

  // --------------------------------------------------------------- Loop ----

  /** Runs once per fixed step; dispatches on the current state. */
  #update = (dt) => {
    this.#updateToasts(dt);

    switch (this.state) {
      case 'playing':
        // false = hit-stop freeze: skip clearing input so presses made during
        // the freeze (e.g. a jump) are still seen by the next real step.
        if (this.#updatePlaying(dt) === false) return;
        break;
      case 'levelup':
        this.#updateLevelUp(dt);
        break;
      case 'shop':
        this.#updateShop(dt);
        break;
      case 'paused':
        if (this.input.wasPressed('pause')) {
          this.audio.play('menuMove');
          this.#setState('playing'); // Esc / P toggles
        } else {
          this.#updateMenu(dt);
        }
        break;
      case 'quests':
        if (this.input.wasPressed('pause')) {
          this.audio.play('menuMove');
          this.#setState(this.questReturn);
        } else {
          this.#updateMenu(dt);
        }
        break;
      case 'title':
      case 'confirmNew':
        this.#updateMenu(dt);
        break;
      case 'gameover':
        this.shake.update(dt);
        this.particles.update(dt); // let the death burst finish
        this.#updateMenu(dt);
        break;
      case 'complete':
        this.particles.update(dt); // let the celebration burst finish
        this.#updateMenu(dt);
        break;
    }

    this.#updateMusic();

    // Mute works in every state. Checked here (after hit-stop's early return)
    // so one key press toggles exactly once.
    if (this.input.wasPressed('mute')) this.audio.toggleMute();

    this.input.endStep(); // must run after every step
  };

  #updateMenu(dt) {
    const menu = this.menus[this.state];

    // Keep dynamic labels in sync before the menu draws or reacts.
    const audioLabel = `Audio: ${this.audio.muted ? 'Off' : 'On'}`;
    const screenLabel = `Screen: ${this.display.label}`;
    const controlsLabel = `Controls: ${this.input.touchControlsEnabled ? 'Touch' : 'Keyboard'}`;
    for (const m of [this.menus.title, this.menus.paused]) {
      m.setLabel('audio', audioLabel);
      m.setLabel('screen', screenLabel);
      m.setLabel('controls', controlsLabel);
    }

    const before = menu.selected;
    const choice = menu.update(dt, this.input);

    if (menu.selected !== before) this.audio.play('menuMove');
    if (!choice) return;
    if (choice !== 'audio') this.audio.play('menuSelect'); // toggleMute plays its own blip

    switch (choice) {
      case 'continue':
        if (this.#continueGame()) this.#setState('playing');
        break;
      case 'start':
        if (this.hasSave) {
          this.#setState('confirmNew');
        } else {
          this.#startNewGame();
          this.#setState('playing');
        }
        break;
      case 'yes':      // confirmed: erase the save
      case 'newgame':  // "Play Again" after the final victory
        this.#startNewGame();
        this.#setState('playing');
        break;
      case 'no':
        this.#setState('title');
        break;
      case 'next':
        this.#loadLevel(this.levelIndex + 1);
        this.#setState('playing');
        break;
      case 'resume':
        this.#setState('playing');
        break;
      case 'respawn':
        this.#respawnPlayer();
        this.#setState('playing');
        break;
      case 'quests':
        this.questReturn = this.state;
        this.#setState('quests');
        break;
      case 'back':
        this.#setState(this.questReturn);
        break;
      case 'audio':
        this.audio.toggleMute();
        break;
      case 'screen':
        this.display.next();
        break;
      case 'controls':
        this.input.toggleTouchControls();
        break;
      case 'title':
        if (this.state === 'paused') this.#autosave(); // "Save & Quit"
        this.#setState('title');
        break;
    }
  }

  #updateShop(dt) {
    const result = this.shop.update(dt, this.input);
    if (!result) return;

    if (result.type === 'close') {
      this.audio.play('menuMove');
      this.#setState('playing');
    } else if (result.type === 'buy') {
      this.#buy(result.index);
    }
  }

  /** Spend coins on a shop item. Toasts explain failures. */
  #buy(index) {
    const item = SHOP_ITEMS[index];
    const p = this.player;
    const offer = item.offer(p);

    if (offer.soldOut) {
      this.#toast('Nothing more to buy here', '#9ca3af');
      this.audio.play('clang');
      return;
    }
    if (p.coins < offer.price) {
      this.#toast(`Not enough coins (need ${offer.price})`, '#f87171');
      this.audio.play('clang');
      return;
    }

    p.coins -= offer.price;
    item.buy(p);
    this.audio.play('coin');
    this.#toast(`Bought ${offer.name}`, '#86efac');
    this.#autosave();

    this.#trackQuest('buy');
    this.#trackQuest(`buy:${item.id}`);
  }

  #drinkPotion() {
    const p = this.player;
    if (p.usePotion()) {
      this.audio.play('heal');
      this.particles.pickupSparkle(p.x + p.w / 2, p.y + p.h / 2, 'health');
    } else if (p.potions <= 0) {
      this.#toast('No potions: buy some from a shopkeeper', '#9ca3af');
    } else {
      this.#toast('Health is already full', '#9ca3af');
    }
  }

  #updatePlaying(dt) {
    if (this.input.wasPressed('pause')) {
      this.audio.play('menuMove');
      this.#setState('paused');
      return;
    }

    // Shake keeps decaying during a hit-stop freeze; everything else waits.
    this.shake.update(dt);
    if (this.hitStop > 0) {
      this.hitStop -= dt;
      return false;
    }

    this.stats.time += dt;

    const player = this.player;
    const wasGrounded = player.onGround;
    const prevVy = player.vy;
    const prevSwing = player.swingId;

    player.update(dt, this.input, this.world);
    for (const beam of player.drainBeams()) this.projectiles.push(new Projectile(beam));

    if (player.swingId !== prevSwing) {
      this.audio.play('swing');
      if (player.attackType === 'skill') {
        this.shake.add(0.45);
        this.particles.skillSlam(player.x + player.w / 2, player.y + player.h);
      }
    }
    if (this.input.wasPressed('potion')) this.#drinkPotion();
    this.#onPlayerMoved(wasGrounded, prevVy);

    for (const enemy of this.enemies) {
      enemy.update(dt, this.world, player);
      for (const shot of enemy.drainShots()) {
        this.projectiles.push(new Projectile(shot));
        this.#playNear('shoot', enemy.x + enemy.w / 2); // quieter when far away
      }
      for (const ev of enemy.drainEvents?.() ?? []) this.#onBossEvent(ev);
    }
    for (const p of this.projectiles) p.update(dt, this.world);
    for (const pickup of this.pickups) pickup.update(dt, this.world);
    for (const object of this.worldObjects) object.update(dt);
    this.worldObjects = this.worldObjects.filter(
      (object) => !object.destroyed || object.destroyTimer > 0
    );
    if (this.goal) {
      this.goal.locked = this.enemies.some((e) => e.isBoss); // flag unlocks when the boss dies
    }
    this.particles.update(dt);

    this.#resolveCombat();
    this.#handleDeadEnemies();
    this.#checkLevelUp();
    this.#collectPickups();

    // Shopkeepers: show the prompt when close, open the shop on F.
    this.nearShop = null;
    for (const keeper of this.shopkeepers) {
      if (keeper.isNear(player)) this.nearShop = keeper;
    }
    document.documentElement.classList.toggle('near-shop', Boolean(this.nearShop));
    if (this.nearShop && this.input.wasPressed('interact')) {
      this.audio.play('menuSelect');
      this.#setState('shop');
      return;
    }

    this.camera.follow(player, dt);

    // Death (0 health or fell out of the world) -> game-over screen.
    if (player.health <= 0) {
      this.particles.deathBurst(player.x + player.w / 2, player.y + player.h / 2, '#3b82f6');
      this.shake.add(SHAKE_DEATH);
      this.audio.play('death');
      this.#setState('gameover');
      return;
    }

    // Reached the (unlocked) goal -> stage complete.
    if (this.goal && !this.goal.locked && overlaps(player, this.goal)) this.#completeLevel();
  }

  /** Freeze the stage and show the results screen; the menu depends on whether more stages remain. */
  #completeLevel() {
    const isLast = this.levelIndex >= LEVELS.length - 1;

    this.#trackQuest(`stage:${this.levelIndex}`);

    this.completeInfo = {
      name: LEVELS[this.levelIndex].name,
      isLast,
      time: this.stats.time,
      kills: this.stats.kills,
      totalEnemies: this.stats.totalEnemies,
      coins: this.player.coins,
    };

    // Save pointing at the NEXT stage, so Continue picks up right where the player is heading.
    this.#autosave(isLast ? this.levelIndex : this.levelIndex + 1);

    this.menus.complete = new Menu(
      isLast
        ? [
            { id: 'newgame', label: 'Play Again' },
            { id: 'title', label: 'Quit to Title' },
          ]
        : [
            { id: 'next', label: 'Next Stage' },
            { id: 'title', label: 'Quit to Title' },
          ],
      340
    );

    this.particles.levelUpBurst(this.goal.x + this.goal.w / 2, this.goal.y + this.goal.h / 2);
    this.audio.play('complete');
    this.#setState('complete');
  }

  // -------------------------------------------------------------- Music ----

  #stageTrack() {
    const boss = this.enemies.find((e) => e.isBoss && e.active);
    if (boss) return boss.phase === 2 ? 'boss2' : 'boss';
    return STAGE_TRACKS[this.levelIndex] ?? 'hills';
  }

  /** Pick the music for the current situation; MusicManager crossfades when the choice changes. */
  #updateMusic() {
    let track = null; // null = silence
    let duck = false;

    switch (this.state) {
      case 'title':
      case 'confirmNew':
        track = 'title';
        break;
      case 'quests':
        track = this.questReturn === 'paused' ? this.#stageTrack() : 'title';
        duck = this.questReturn === 'paused';
        break;
      case 'playing':
        track = this.#stageTrack();
        break;
      case 'paused':
      case 'levelup':
      case 'shop':
        track = this.#stageTrack();
        duck = true; // quieter under menus
        break;
      case 'complete':
        track = this.completeInfo?.isLast ? 'victory' : null;
        break;
      // 'gameover': silence
    }

    this.music.setTrack(track);
    this.music.setDuck(duck);
  }

  // ----------------------------------------------------------- Effects ----

  /** Play a sound whose volume fades with horizontal distance from the player. */
  #playNear(name, worldX) {
    const p = this.player;
    const distance = Math.abs(worldX - (p.x + p.w / 2));
    const volume = Math.max(0, 1 - distance / SOUND_RANGE);
    if (volume > 0.05) this.audio.play(name, volume);
  }

  /** Jump / landing sound and dust. prevVy = vertical speed before this step. */
  #onPlayerMoved(wasGrounded, prevVy) {
    const p = this.player;
    const feetX = p.x + p.w / 2;
    const feetY = p.y + p.h;

    // A jump is the step where upward speed crosses the threshold
    // (knockback is weaker than JUMP_DETECT_SPEED and is applied outside update()).
    const jumped = prevVy > -JUMP_DETECT_SPEED && p.vy < -JUMP_DETECT_SPEED && p.hurtTimer <= 0;

    if (jumped) {
      this.audio.play('jump');
      if (wasGrounded) this.particles.dust(feetX, feetY, 5); // no dust for coyote-time jumps
    } else if (!wasGrounded && p.onGround && prevVy > LAND_DUST_MIN_SPEED) {
      this.particles.dust(feetX, feetY, 8);
      this.audio.play('land');
    }
  }

  #onEnemyHit(enemy, dir = this.player.facing) {
    // Impact point: the enemy's side facing the player.
    const x = enemy.x + (dir > 0 ? 0 : enemy.w);
    const y = enemy.y + enemy.h / 2;

    this.particles.hitSparks(x, y, dir);
    this.shake.add(SHAKE_HIT);
    this.hitStop = Math.max(this.hitStop, HIT_STOP_HIT);
    this.audio.play('hit');
  }

  #onPlayerHurt() {
    const p = this.player;
    this.particles.hurtBurst(p.x + p.w / 2, p.y + p.h / 2);
    this.shake.add(SHAKE_HURT);
    this.hitStop = Math.max(this.hitStop, HIT_STOP_HURT);
    this.audio.play('hurt');
  }

  /** Boss events: screen shake, dust, sparkles and sound for roars, slams, wall crashes and teleports. */
  #onBossEvent(ev) {
    switch (ev.type) {
      case 'roar':
      case 'phase2':
        this.audio.play('roar');
        this.shake.add(0.6);
        break;
      case 'slam':
      case 'wallhit':
        this.audio.play('slam');
        this.shake.add(ev.type === 'slam' ? 0.8 : 0.7);
        this.particles.dust(ev.x - 40, ev.y, 10);
        this.particles.dust(ev.x + 40, ev.y, 10);
        break;
      case 'fire_cast':
        this.#playNear('shoot', ev.x);
        this.shake.add(0.18);
        this.particles.burst(ev.x, ev.y, {
          count: 10,
          speed: [50, 180],
          life: [0.2, 0.45],
          size: [3, 6],
          color: ['#f97316', '#fbbf24', '#fff7b2'],
          gravity: -30,
        });
        break;
      case 'summon': {
        this.#playNear('slam', ev.x);
        this.shake.add(0.32);
        let minionCount = this.enemies.filter((enemy) => enemy.type === 'skeleton').length;
        for (const spawn of ev.spawns ?? []) {
          if (minionCount >= MAX_SUMMONED_SKELETONS) break;
          this.enemies.push(createEnemy(spawn));
          minionCount++;
          this.particles.burst(spawn.x + 13, spawn.y + 48, {
            count: 14,
            speed: [50, 180],
            angle: [-Math.PI * 0.95, -Math.PI * 0.05],
            life: [0.3, 0.6],
            size: [3, 6],
            color: ['#78716c', '#a8a29e', '#cbd5e1'],
            gravity: 700,
          });
        }
        break;
      }
      case 'teleport_out':
      case 'teleport_in':
        // Archmage: purple sparkles drifting up from where it vanished / appeared
        this.audio.play('levelup');
        this.particles.burst(ev.x, ev.y, {
          count: 18,
          speed: [60, 260],
          life: [0.3, 0.7],
          size: [3, 6],
          color: ['#a78bfa', '#e9d5ff', '#ffffff'],
          gravity: -80,
        });
        break;
    }
  }

  #onBossDefeated(boss) {
    const x = boss.x + boss.w / 2;
    const y = boss.y + boss.h / 2;
    for (let i = 0; i < 4; i++) {
      this.particles.deathBurst(x + (i - 1.5) * 24, y + (i % 2) * 20 - 10, i % 2 ? '#f87171' : '#a1a1aa');
    }
    this.shake.add(1);
    this.hitStop = Math.max(this.hitStop, 0.3);
    for (let i = 0; i < 4; i++) this.#spawnDrops(boss); // jackpot
    this.audio.play('roar');

    let skillUnlocked = false;
    if (this.levelIndex === 2 && !this.player.eSkillUnlocked) {
      this.player.eSkillUnlocked = true;
      this.#toast('E skill unlocked!', '#fbbf24');
      skillUnlocked = true;
    } else if (this.levelIndex === 6 && !this.player.qSkillUnlocked) {
      this.player.qSkillUnlocked = true;
      this.#toast('Q skill unlocked!', '#67e8f9');
      skillUnlocked = true;
    }
    if (skillUnlocked) this.#autosave(this.levelIndex);
  }

  // ----------------------------------------------------------- Combat ----

  /**
   * Sword / skill -> enemy: Enemy.takeHit() dedupes by player.swingId.
   * Sword -> projectile: swinging through a shot destroys it.
   * Enemy body / enemy weapon / projectile -> player: Player.hurt() ignores hits during i-frames.
   */
  #resolveCombat() {
    const player = this.player;
    const hitbox = player.attackHitbox;
    const skillHitbox = player.skillHitbox;

    for (const enemy of this.enemies) {
      if (hitbox && overlaps(hitbox, enemy)) {
        if (enemy.takeHit(player.swingId, player.attackDamage, player.facing)) {
          this.#onEnemyHit(enemy);
        }
      }

      if (skillHitbox && overlaps(skillHitbox, enemy)) {
        const knockDir = Math.sign(
          enemy.x + enemy.w / 2 - (player.x + player.w / 2)
        ) || player.facing;
        if (enemy.takeHit(player.swingId, player.attackDamage, knockDir, SKILL_KNOCKBACK_SCALE, false)) {
          this.#onEnemyHit(enemy, knockDir);
        }
      }

      if (enemy.dead) continue;
      const away = player.x + player.w / 2 < enemy.x + enemy.w / 2 ? -1 : 1;

      if (overlaps(player, enemy)) {
        if (player.hurt(enemy.contactDamage, away)) this.#onPlayerHurt();
      }

      // Weapon swings (skeleton): a separate hitbox in front of the enemy while it attacks.
      const strike = enemy.attackHitbox;
      if (strike && overlaps(player, strike)) {
        if (player.hurt(1, away)) this.#onPlayerHurt();
      }
    }

    for (const object of this.worldObjects) {
      if (hitbox && overlaps(hitbox, object)) {
        this.#hitWorldObject(object, player.swingId, player.attackDamage);
      }
      if (skillHitbox && overlaps(skillHitbox, object)) {
        this.#hitWorldObject(object, player.swingId, player.attackDamage);
      }
    }

    for (const p of this.projectiles) {
      if (p.dead) continue;

      if (p.fromPlayer) {
        for (const object of this.worldObjects) {
          if (overlaps(p, object)) {
            this.#hitWorldObject(object, p.attackId, p.damage);
            p.dead = true;
            break;
          }
        }
        if (p.dead) continue;
        for (const enemy of this.enemies) {
          const knockDir = Math.sign(p.vx);
          if (overlaps(p, enemy) && enemy.takeHit(p.attackId, p.damage, knockDir)) {
            this.#onEnemyHit(enemy, knockDir);
          }
        }
        continue;
      }

      if (hitbox && overlaps(hitbox, p)) {
        p.dead = true;
        this.particles.poof(p.x + p.w / 2, p.y + p.h / 2, '#fb923c');
        this.audio.play('clang');
        continue;
      }
      if (overlaps(player, p)) {
        // Shots pass through during i-frames; they are consumed only on a real hit.
        if (player.hurt(p.damage, Math.sign(p.vx) || 1)) {
          p.dead = true;
          this.#onPlayerHurt();
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  #hitWorldObject(object, hitId, damage) {
    if (!object.takeHit(hitId, damage)) return;
    if (object.destroyed) {
      this.#spawnObjectDrops(object);
      this.particles.deathBurst(
        object.x + object.w / 2, object.y + object.h / 2, '#a8794b'
      );
      this.audio.play('kill');
    } else {
      this.particles.poof(object.x + object.w / 2, object.y + object.h / 2, '#a8794b');
      this.audio.play('hit');
    }
  }

  #spawnObjectDrops(object) {
    const roll = Math.random();
    if (roll < WORLD_OBJECT_EMPTY_DROP_CHANCE) return;

    const type = roll < WORLD_OBJECT_EMPTY_DROP_CHANCE + WORLD_OBJECT_HEALTH_DROP_CHANCE
      ? 'health'
      : 'coin';
    const x = object.x + object.w / 2 - PICKUP_SIZE / 2;
    const y = object.y + object.h / 2 - PICKUP_SIZE / 2;
    this.pickups.push(this.#makeDrop(type, x, y));
  }

  #makeDrop(type, x, y) {
    return new Pickup({
      type, x, y,
      vx: (Math.random() * 2 - 1) * DROP_POP_SPEED_X,
      vy: -DROP_POP_SPEED_Y * (0.6 + Math.random() * 0.4),
      physics: true,
    });
  }

  #spawnDropsAt(x, y) {
    const coins = randInt(ENEMY_DROP_COINS_MIN, ENEMY_DROP_COINS_MAX);
    for (let i = 0; i < coins; i++) this.pickups.push(this.#makeDrop('coin', x, y));
    if (Math.random() < ENEMY_HEALTH_DROP_CHANCE) {
      this.pickups.push(this.#makeDrop('health', x, y));
    }
  }

  /**
   * Award XP and effects for enemies that died this step, spawn what bursts out
   * of them (slimes split) or the loot they drop, then remove them.
   */
  #handleDeadEnemies() {
    const newborn = [];

    for (const enemy of this.enemies) {
      if (!enemy.dead) continue;

      this.stats.kills++;
      this.player.gainXp(enemy.xpValue);

      const children = (enemy.spawnOnDeath?.() ?? []).map((spawn) => createEnemy(spawn));
      if (children.length) {
        newborn.push(...children); // a splitting slime leaves smaller slimes instead of loot
        this.audio.play('hit');
      } else {
        this.#spawnDrops(enemy);
      }

      this.particles.deathBurst(enemy.x + enemy.w / 2, enemy.y + enemy.h / 2, enemy.def.color);
      this.shake.add(SHAKE_KILL);
      this.hitStop = Math.max(this.hitStop, HIT_STOP_KILL);
      this.audio.play('kill');
      if (enemy.isBoss) this.#onBossDefeated(enemy);

      this.#trackQuest('kill');
      this.#trackQuest(`kill:${enemy.type}`);
    }

    if (newborn.length) {
      this.enemies.push(...newborn);
      this.stats.totalEnemies += newborn.length;
    }

    // Also drop enemies that were knocked into a pit.
    this.enemies = this.enemies.filter((e) => !e.dead && e.y < this.world.height + 300);
  }

  #spawnDrops(enemy) {
    const x = enemy.x + enemy.w / 2 - PICKUP_SIZE / 2;
    const y = enemy.y + enemy.h / 2 - PICKUP_SIZE / 2;
    this.#spawnDropsAt(x, y);
  }

  // ------------------------------------------------------ Progression ----

  /** Freeze the game and show the perk overlay when a level-up is pending. */
  #checkLevelUp() {
    if (this.player.pendingPerks > 0) {
      this.audio.play('levelup');
      this.#setState('levelup');
    }
  }

  #updateLevelUp(dt) {
    const perk = this.overlay.update(dt, this.input);
    if (!perk) return;

    perk.apply(this.player);
    this.player.pendingPerks--;
    this.audio.play('menuSelect');

    const p = this.player;
    this.particles.levelUpBurst(p.x + p.w / 2, p.y + p.h / 2);

    if (this.player.pendingPerks > 0) this.overlay.open(); // chain multiple level-ups
    else this.#setState('playing');
  }

  // --------------------------------------------------------- World state ----

  #collectPickups() {
    for (const pickup of this.pickups) {
      if (pickup.canCollect && overlaps(this.player, pickup)) {
        const coinsBefore = this.player.coins;
        if (pickup.collect(this.player)) {
          this.particles.pickupSparkle(
            pickup.x + pickup.w / 2, pickup.y + pickup.h / 2, pickup.type
          );
          this.audio.play(pickup.type === 'coin' ? 'coin' : 'heal');
          if (pickup.type === 'coin') this.#trackQuest('coin', this.player.coins - coinsBefore);
        }
      }
    }
    this.pickups = this.pickups.filter((p) => !p.collected);
  }

  /**
   * Respawn at this level's starting point with full health. Progress and
   * enemies already defeated in this run remain unchanged.
   */
  #respawnPlayer() {
    this.player.spawn = this.world.spawn;
    this.player.reset();
    this.player.invulnTimer = RESPAWN_INVULN_TIME;
    this.projectiles = [];
    this.camera.snapTo(this.player);
    this.#clearFx();
  }

  // ---------------------------------------------------------- Rendering ----

  /** Runs once per animation frame. The world is always drawn; UI layers go on top. */
  #render = () => {
    const { ctx, camera } = this;
    const panorama = this.levelIndex === 6 || this.levelIndex === 9
      ? this.bossPanorama
      : this.levelIndex >= 2 && this.levelIndex <= 8
        ? this.sunsetPanorama
        : this.forestPanorama;

    if (panorama.complete && panorama.naturalWidth > 0) {
      const drawW = VIEW_W * 1.125;
      const maxPanoramaX = Math.max(0, drawW - VIEW_W);
      const maxCameraX = Math.max(0, camera.worldW - camera.viewW);
      const pan = maxCameraX > 0 ? (camera.x / maxCameraX) * maxPanoramaX : 0;
      ctx.drawImage(panorama, -pan, 0, drawW, VIEW_H);
    } else {
      ctx.fillStyle = '#87ceeb';
      ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    }

    // Shake moves the world only (not the HUD / menus), and only during action.
    const shaking = this.state === 'playing' || this.state === 'gameover';
    const shakeOffset = shaking ? this.shake.sample() : { x: 0, y: 0 };

    ctx.save();
    ctx.translate(
      -Math.round(camera.x) + Math.round(shakeOffset.x),
      -Math.round(camera.y) + Math.round(shakeOffset.y)
    );
    this.world.render(ctx, camera);
    for (const object of this.worldObjects) object.render(ctx);
    for (const keeper of this.shopkeepers) {
      keeper.render(
        ctx,
        keeper === this.nearShop && this.state === 'playing',
        this.input.touchControlsEnabled ? 'USE: Shop' : 'F: Shop'
      );
    }
    if (this.goal) {
      this.goal.render(ctx);
    }
    for (const pickup of this.pickups) pickup.render(ctx);
    for (const enemy of this.enemies) enemy.render(ctx);
    for (const p of this.projectiles) p.render(ctx);
    if (this.state !== 'gameover') this.player.render(ctx); // replaced by the death burst
    this.particles.render(ctx);
    ctx.restore();

    // The HUD belongs to a run, so hide it on the title screen and its sub-screens.
    const inRun = !(
      this.state === 'title' ||
      this.state === 'confirmNew' ||
      (this.state === 'quests' && this.questReturn === 'title')
    );
    if (inRun) this.#renderHud();

    switch (this.state) {
      case 'title':      renderTitle(ctx, this.menus.title, this.menuBackground); break;
      case 'paused':     renderPause(ctx, this.menus.paused); break;
      case 'gameover':   renderGameOver(ctx, this.menus.gameover, this.player); break;
      case 'levelup':    this.overlay.render(ctx, this.player); break;
      case 'shop':       this.shop.render(ctx, this.player); break;
      case 'quests':     renderQuests(ctx, this.menus.quests, this.quests); break;
      case 'complete':   renderComplete(ctx, this.menus.complete, this.completeInfo); break;
      case 'confirmNew':
        renderConfirm(ctx, this.menus.confirmNew, 'START A NEW GAME?', [
          'Your saved progress will be erased.',
          'This cannot be undone.',
        ]);
        break;
    }

    this.#renderToasts();

    // Mute indicator (all states, drawn last so overlays don't cover it)
    if (this.audio.muted) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.font = 'bold 13px monospace';
      ctx.textAlign = 'right';
      ctx.fillText('SOUND OFF', VIEW_W - 12, VIEW_H - 12);
      ctx.textAlign = 'left';
    }
  };

  #renderToasts() {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px monospace';

    this.toasts.forEach((t, i) => {
      const y = 102 + i * 30;
      const w = ctx.measureText(t.text).width + 28;
      ctx.globalAlpha = Math.min(1, t.time / 0.4); // fade out during the last 0.4s
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.fillRect(VIEW_W / 2 - w / 2, y - 18, w, 26);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, VIEW_W / 2, y);
    });

    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }

  #renderHud() {
    const { ctx, player } = this;

    // Coins and potions: the number is RIGHT-aligned next to a small icon, so it
    // can never run off the edge of the screen however many digits it has.
    ctx.textAlign = 'right';
    ctx.font = 'bold 16px monospace';

    drawShopItem(ctx, 'coin', VIEW_W - 28, 39, 18, 18);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillText(`${player.coins}`, VIEW_W - 34, 53);

    drawShopItem(ctx, 'potion', VIEW_W - 28, 61, 18, 18);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.fillText(`${player.potions}`, VIEW_W - 34, 75);

    ctx.font = '13px monospace';
    ctx.fillText(
      `ATK ${player.attackDamage}   DEF ${Math.round(player.armorReduction * 100)}%`,
      VIEW_W - 12, 96
    );
    ctx.textAlign = 'left';

    // Level + XP bar (top-left)
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    const hudLeft = this.input.touchControlsEnabled ? 140 : 12;
    ctx.fillRect(hudLeft, 34, 180, 10);
    ctx.fillStyle = '#60a5fa';
    ctx.fillRect(hudLeft, 34, 180 * Math.min(1, player.xp / player.xpToNext), 10);
    ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
    ctx.font = 'bold 14px monospace';
    ctx.fillText(`LV ${player.level}   XP ${player.xp}/${player.xpToNext}`, hudLeft + 188, 44);

    // Stage name
    ctx.font = '13px monospace';
    ctx.fillText(
      `Stage ${this.levelIndex + 1}/${LEVELS.length}: ${LEVELS[this.levelIndex].name}`,
      hudLeft, 62
    );

    const healthW = 220;
    const healthX = (VIEW_W - healthW) / 2;
    const healthY = VIEW_H - 25;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.8)';
    ctx.shadowBlur = 4;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${Math.max(0, player.health).toFixed(player.health % 1 ? 1 : 0)} / ${player.maxHealth}`,
      VIEW_W / 2, healthY - 4
    );
    ctx.restore();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.4)';
    ctx.fillRect(healthX, healthY, healthW, 8);
    const healthRatio = Math.max(0, Math.min(1, player.health / player.maxHealth));
    if (healthRatio > 0) {
      const healthGradient = ctx.createLinearGradient(healthX, 0, healthX + healthW, 0);
      healthGradient.addColorStop(0, healthRatio <= 0.3 ? '#f97316' : '#ef4444');
      healthGradient.addColorStop(1, healthRatio <= 0.3 ? '#facc15' : '#fb7185');
      ctx.fillStyle = healthGradient;
      ctx.fillRect(healthX, healthY, healthW * healthRatio, 8);
    }

    renderAbilityCard(ctx, {
      centerX: VIEW_W - 100,
      y: VIEW_H - 70,
      cooldown: player.skillCooldown,
      color: '#fbbf24',
      icon: 'sword',
      enabled: player.eSkillUnlocked,
    });
    renderAbilityCard(ctx, {
      centerX: VIEW_W - 42,
      y: VIEW_H - 70,
      cooldown: player.ultimateCooldown,
      color: '#67e8f9',
      icon: 'beam',
      enabled: player.qSkillUnlocked,
    });

    // Boss health bar (once the fight has started)
    const boss = this.enemies.find((e) => e.isBoss && e.active);
    if (boss) {
      const w = 520;
      const x = (VIEW_W - w) / 2;
      const y = 32;
      ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
      ctx.fillRect(x - 3, y - 3, w + 6, 26);
      ctx.fillStyle = '#450a0a';
      ctx.fillRect(x, y, w, 20);
      ctx.fillStyle = boss.phase === 2 ? '#ef4444' : '#dc2626';
      ctx.fillRect(x, y, w * Math.max(0, boss.health / boss.maxHealth), 20);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 14px monospace';
      ctx.fillText(boss.def.name, VIEW_W / 2, y - 8);
      ctx.textAlign = 'left';
    }
  }
}
