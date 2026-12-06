import { assetUrl } from './utils.js';

/** Merchant NPC placed with the 'K' tile. Walk up and press F to open the shop. */
// Crop the transparent padding around the tent in tent2.png.
const TENT_SOURCE = { x: 678, y: 53, width: 473, height: 463 };

export class Shopkeeper {
    /** cx = horizontal center of its tile, groundY = bottom edge of the tile. */
    constructor({ cx, groundY }) {
      this.w = 28;
      this.h = 44;
      this.x = cx - this.w / 2;
      this.y = groundY - this.h;
      this.tentImage = new Image();
      this.tentImage.src = assetUrl('tent2.png');
    }
  
    isNear(player, range = 70) {
      const dx = player.x + player.w / 2 - (this.x + this.w / 2);
      return Math.abs(dx) < range && Math.abs(player.y - this.y) < 60;
    }
  
    render(ctx, showPrompt, promptLabel = 'F: Shop') {
      const centerX = this.x + this.w / 2;
      const groundY = this.y + this.h;
      const tentWidth = 72;
      const tentHeight = 70;
      const tentTop = groundY - tentHeight + 6;

      if (this.tentImage.complete && this.tentImage.naturalWidth > 0) {
        ctx.drawImage(
          this.tentImage,
          TENT_SOURCE.x, TENT_SOURCE.y, TENT_SOURCE.width, TENT_SOURCE.height,
          centerX - tentWidth / 2, tentTop, tentWidth, tentHeight,
        );
      }
  
      if (showPrompt) {
        const label = promptLabel;
        ctx.font = 'bold 13px monospace';
        const w = ctx.measureText(label).width + 16;
        ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
        ctx.fillRect(centerX - w / 2, tentTop - 30, w, 22);
        ctx.fillStyle = '#facc15';
        ctx.textAlign = 'center';
        ctx.fillText(label, centerX, tentTop - 14);
        ctx.textAlign = 'left';
      }
    }
  }