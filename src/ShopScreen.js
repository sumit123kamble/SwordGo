import { VIEW_W, VIEW_H } from './constants.js';
import { SHOP_ITEMS } from './shopItems.js';
import { drawShopItem } from './Sprites.js';

const CARD_W = 270;
const CARD_H = 230;
const CARD_GAP = 30;
const CARD_TOP = 165;
const OPEN_DELAY = 0.25;
const CLOSE_BTN = { x: (VIEW_W - 180) / 2, y: 462, w: 180, h: 42 };

const inside = (m, r) => m.x >= r.x && m.x <= r.x + r.w && m.y >= r.y && m.y <= r.y + r.h;

/** Shop UI. update() returns { type: 'buy', index } | { type: 'close' } | null. */
export class ShopScreen {
  constructor() {
    const totalW = CARD_W * SHOP_ITEMS.length + CARD_GAP * (SHOP_ITEMS.length - 1);
    const startX = (VIEW_W - totalW) / 2;
    this.cards = SHOP_ITEMS.map((item, i) => ({
      item,
      x: startX + i * (CARD_W + CARD_GAP),
      y: CARD_TOP,
      w: CARD_W,
      h: CARD_H,
    }));
    this.hovered = -1;
    this.closeHot = false;
    this.timer = 0;
  }

  open() {
    this.timer = OPEN_DELAY;
    this.hovered = -1;
  }

  update(dt, input) {
    this.timer = Math.max(0, this.timer - dt);

    const m = input.mouse;
    this.hovered = this.cards.findIndex((c) => inside(m, c));
    this.closeHot = inside(m, CLOSE_BTN);

    if (this.timer > 0) return null;

    if (input.wasPressed('pause') || input.wasPressed('interact')) return { type: 'close' };

    for (let i = 0; i < this.cards.length; i++) {
      if (input.wasPressed(`choice${i + 1}`)) return { type: 'buy', index: i };
    }
    if (input.wasPressed('click')) {
      if (this.closeHot) return { type: 'close' };
      if (this.hovered >= 0) return { type: 'buy', index: this.hovered };
    }
    return null;
  }

  render(ctx, player) {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 44px monospace';
    ctx.fillText('SHOP', VIEW_W / 2, 92);

    ctx.fillStyle = '#ffffff';
    ctx.font = '18px monospace';
    ctx.fillText(`You have ${player.coins} coins`, VIEW_W / 2, 128);

    this.cards.forEach((card, i) => {
      const offer = card.item.offer(player);
      const affordable = player.coins >= offer.price;
      const hot = i === this.hovered;
      const cx = card.x + card.w / 2;

      ctx.fillStyle = hot ? '#374151' : '#1f2937';
      ctx.fillRect(card.x, card.y, card.w, card.h);
      ctx.strokeStyle = hot ? '#facc15' : '#4b5563';
      ctx.lineWidth = hot ? 4 : 2;
      ctx.strokeRect(card.x, card.y, card.w, card.h);

      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px monospace';
      ctx.fillText(`[${i + 1}]`, cx, card.y + 24);

      drawShopItem(ctx, card.item.id, cx - 24, card.y + 30, 48, 48);

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 22px monospace';
      ctx.fillText(offer.name, cx, card.y + 106);

      ctx.fillStyle = '#d1d5db';
      ctx.font = '15px monospace';
      offer.lines.forEach((line, n) => ctx.fillText(line, cx, card.y + 134 + n * 20));

      ctx.fillStyle = '#9ca3af';
      ctx.font = '14px monospace';
      ctx.fillText(offer.status, cx, card.y + 182);

      ctx.font = 'bold 18px monospace';
      if (offer.soldOut) {
        ctx.fillStyle = '#6b7280';
        ctx.fillText('MAXED', cx, card.y + 212);
      } else {
        ctx.fillStyle = affordable ? '#facc15' : '#f87171';
        ctx.fillText(`${offer.price} coins`, cx, card.y + 212);
      }
    });

    ctx.fillStyle = '#9ca3af';
    ctx.font = '14px monospace';
    ctx.fillText('Click a card or press 1-3 to buy', VIEW_W / 2, 440);

    ctx.fillStyle = this.closeHot ? '#374151' : '#1f2937';
    ctx.fillRect(CLOSE_BTN.x, CLOSE_BTN.y, CLOSE_BTN.w, CLOSE_BTN.h);
    ctx.strokeStyle = this.closeHot ? '#facc15' : '#4b5563';
    ctx.lineWidth = 2;
    ctx.strokeRect(CLOSE_BTN.x, CLOSE_BTN.y, CLOSE_BTN.w, CLOSE_BTN.h);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 16px monospace';
    ctx.fillText('Leave (F)', VIEW_W / 2, CLOSE_BTN.y + 27);

    ctx.textAlign = 'left';
  }
}