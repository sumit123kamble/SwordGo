/** White silhouette of a sheet, used for the hit-flash effect. */
function makeSilhouette(image) {
    const c = document.createElement('canvas');
    c.width = image.width;
    c.height = image.height;
    const g = c.getContext('2d');
    g.drawImage(image, 0, 0);
    g.globalCompositeOperation = 'source-atop'; // paint only where pixels exist
    g.fillStyle = '#ffffff';
    g.fillRect(0, 0, c.width, c.height);
    return c;
  }
  
  /**
   * A sprite sheet: animations select a row and a horizontal starting frame.
   * anims: { name: { row, startFrame, frames, fps, loop } }
   */
  export class SpriteSheet {
    constructor(image, frameW, frameH, anims) {
      this.image = image;
      this.frameW = frameW;
      this.frameH = frameH;
      this.anims = anims;
      this.flashImage = makeSilhouette(image);
    }
  }
  
  /**
   * Plays animations from a SpriteSheet.
   *   play(name)         auto-advancing animation (no-op if already playing)
   *   scrub(name, t)     show the frame at progress t (0..1), driven by a game
   *                      timer, e.g. the sword swing following attackTimer
   *   update(dt)         advance time
   *   drawFor(ctx, body) draw so the frame's bottom-centre sits on the body's
   *                      bottom-centre (feet line up with the hitbox)
   * Art always faces RIGHT; pass flip: true to face left.
   */
  export class Animator {
    constructor(sheet) {
      this.sheet = sheet;
      this.name = null;
      this.anim = null;
      this.time = 0;
      this.frame = 0;
      this.scrubbed = false;
      this.play(Object.keys(sheet.anims)[0]);
    }
  
    #select(name) {
      const anim = this.sheet.anims[name];
      if (!anim) throw new Error(`[Animator] unknown animation "${name}"`);
      this.name = name;
      this.anim = anim;
    }
  
    play(name) {
      if (name === this.name) return;
      this.#select(name);
      this.time = 0;
      this.frame = 0;
      this.scrubbed = false;
    }
  
    scrub(name, t) {
      this.#select(name);
      this.scrubbed = true;
      this.frame = Math.min(this.anim.frames - 1, Math.max(0, Math.floor(t * this.anim.frames)));
    }
  
    update(dt) {
      if (this.scrubbed) return;
      this.time += dt;
      const f = Math.floor(this.time * this.anim.fps);
      this.frame = this.anim.loop ? f % this.anim.frames : Math.min(f, this.anim.frames - 1);
    }
  
    drawFor(ctx, body, { flip = false, flash = false, scale = 1 } = {}) {
      const s = this.sheet;
      ctx.save();
      ctx.translate(Math.round(body.x + body.w / 2), Math.round(body.y + body.h));
      if (flip) ctx.scale(-1, 1);
      const drawW = s.frameW * scale;
      const drawH = s.frameH * scale;
      ctx.drawImage(
        flash ? s.flashImage : s.image,
        ((this.anim.startFrame ?? 0) + this.frame) * s.frameW,
        this.anim.row * s.frameH, s.frameW, s.frameH,
        -drawW / 2, -drawH, drawW, drawH
      );
      ctx.restore();
    }
  }