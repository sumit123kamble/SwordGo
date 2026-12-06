import { VIEW_W, VIEW_H } from './constants.js';
import { PERKS } from './perks.js';
import { assetUrl } from './utils.js';

const CARD_W = 280;
const CARD_H = 210;
const CARD_GAP = 40;
const INPUT_DELAY = 0.35; // ignore input briefly so a stray click/key can't pick a perk
const PERK_ICONS = {
  health: new Image(),
  attack: new Image(),
};

PERK_ICONS.health.onerror = () => {
  console.error('[LevelUpOverlay] Failed to load /assets/health.png');
};
PERK_ICONS.attack.onerror = () => {
  console.error('[LevelUpOverlay] Failed to load /assets/strength.png');
};
PERK_ICONS.health.src = assetUrl('health.png');
PERK_ICONS.attack.src = assetUrl('strength.png');

/** Modal perk picker. Game pauses the simulation while this is open. */
export class LevelUpOverlay {
  constructor() {
    const totalW = CARD_W * PERKS.length + CARD_GAP * (PERKS.length - 1);
    const startX = (VIEW_W - totalW) / 2;
    const y = VIEW_H / 2 - CARD_H / 2 + 30;

    this.cards = PERKS.map((perk, i) => ({
      perk,
      x: startX + i * (CARD_W + CARD_GAP),
      y,
      w: CARD_W,
      h: CARD_H,
    }));
    this.hovered = -1;
    this.timer = 0;
  }

  open() {
    this.timer = INPUT_DELAY;
    this.hovered = -1;
  }

  /** Returns the chosen perk, or null while the player is still deciding. */
  update(dt, input) {
    this.timer = Math.max(0, this.timer - dt);

    const m = input.mouse;
    this.hovered = this.cards.findIndex(
      (c) => m.x >= c.x && m.x <= c.x + c.w && m.y >= c.y && m.y <= c.y + c.h
    );

    if (this.timer > 0) return null;

    // Number keys 1 / 2 ...
    for (let i = 0; i < this.cards.length; i++) {
      if (input.wasPressed(`choice${i + 1}`)) return this.cards[i].perk;
    }
    // ... or left-click on a card.
    if (input.wasPressed('click') && this.hovered >= 0) {
      return this.cards[this.hovered].perk;
    }
    return null;
  }

  render(ctx, player) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 44px monospace';
    ctx.fillText('LEVEL UP!', VIEW_W / 2, 110);

    ctx.fillStyle = '#ffffff';
    ctx.font = '18px monospace';
    ctx.fillText(`You reached level ${player.level}. Choose a perk:`, VIEW_W / 2, 146);

    this.cards.forEach((card, i) => {
      const hot = i === this.hovered;

      ctx.fillStyle = hot ? '#374151' : '#1f2937';
      ctx.fillRect(card.x, card.y, card.w, card.h);
      ctx.strokeStyle = hot ? '#facc15' : card.perk.color;
      ctx.lineWidth = hot ? 4 : 2;
      ctx.strokeRect(card.x, card.y, card.w, card.h);

      const cx = card.x + card.w / 2;

      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px monospace';
      ctx.fillText(`[${i + 1}]`, cx, card.y + 26);

      const icon = PERK_ICONS[card.perk.id];
      if (icon.complete && icon.naturalWidth > 0) {
        ctx.drawImage(icon, cx - 32, card.y + 28, 64, 64);
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 26px monospace';
      ctx.fillText(card.perk.name, cx, card.y + 108);

      ctx.fillStyle = '#d1d5db';
      ctx.font = '15px monospace';
      card.perk.description.forEach((line, n) => ctx.fillText(line, cx, card.y + 134 + n * 20));

      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 15px monospace';
      ctx.fillText(card.perk.preview(player), cx, card.y + card.h - 18);
    });

    if (player.pendingPerks > 1) {
      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px monospace';
      ctx.fillText(`${player.pendingPerks - 1} more level-up(s) waiting`, VIEW_W / 2, VIEW_H - 40);
    }

    ctx.textAlign = 'left';
  }
}