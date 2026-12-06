const EPSILON = 0.01;

/** Strict AABB overlap: rectangles that merely touch do NOT overlap. */
export function overlaps(a, b) {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Moves `body` by its velocity and resolves collisions against the world.
 *
 * body:  { x, y, w, h, vx, vy }
 * world: { solids: Rect[], oneWays: Rect[] }
 *
 * ---------------------------------------------------------------------
 * COLLISION RESPONSE: SEPARATE-AXIS RESOLUTION
 * ---------------------------------------------------------------------
 * We move and resolve ONE AXIS AT A TIME (X first, then Y). Resolving
 * both at once makes it ambiguous which side of a rectangle was hit,
 * which causes snagging on seams and wrongly pushing the player sideways
 * when they land.
 *
 * X axis (walls):
 *   1. Move horizontally.
 *   2. If now overlapping a solid, the direction of travel tells us which
 *      face we hit:
 *        moving right -> our right edge entered the solid's left face
 *                        => snap body.x so right edge == solid.x
 *        moving left  -> our left edge entered the solid's right face
 *                        => snap body.x so left edge == solid.x + solid.w
 *   3. Zero vx so we don't keep "pushing" into the wall.
 *
 * Y axis (floors / ceilings):
 *   1. Move vertically.
 *   2. If now overlapping a solid:
 *        falling (vy > 0)  -> we hit the TOP of it: snap bottom edge to
 *                             solid.y and flag onGround
 *        rising  (vy < 0)  -> we hit the UNDERSIDE: snap top edge to
 *                             solid.y + solid.h (head bump)
 *   3. Zero vy.
 *
 * ONE-WAY PLATFORMS (floating platforms):
 *   Ignored on the X axis and while rising, so the player can jump up
 *   through them. They only collide when ALL of these are true:
 *     - the body is moving downward
 *     - the body's bottom edge was at or above the platform top BEFORE
 *       this step's movement (prevBottom <= platform.y)
 *   That second check is what distinguishes "falling onto the top" from
 *   "currently passing through from below".
 *
 * Gravity is applied every step, so a grounded body always moves down a
 * tiny amount, re-collides with the floor, and re-sets onGround. That is
 * how "standing" is detected without special-case logic.
 *
 * NOTE: keep level geometry on integer coordinates to avoid
 * floating-point slivers causing false X-axis overlaps when standing.
 */
export function moveAndCollide(body, world, dt) {
  const result = { onGround: false, hitCeiling: false, wallDir: 0 };

  // ---------------- X AXIS ----------------
  const dirX = Math.sign(body.vx);
  body.x += body.vx * dt;

  if (dirX !== 0) {
    for (const s of world.solids) {
      if (!overlaps(body, s)) continue;
      // Push the body OUT of the wall along the axis it came from.
      body.x = dirX > 0 ? s.x - body.w : s.x + s.w;
      body.vx = 0;
      result.wallDir = dirX;
    }
  }

  // ---------------- Y AXIS ----------------
  const dirY = Math.sign(body.vy);
  const prevBottom = body.y + body.h; // bottom edge before moving
  body.y += body.vy * dt;

  if (dirY !== 0) {
    // Fully solid blocks: block from every side.
    for (const s of world.solids) {
      if (!overlaps(body, s)) continue;
      if (dirY > 0) {
        body.y = s.y - body.h;   // land on top
        result.onGround = true;
      } else {
        body.y = s.y + s.h;      // bump head on underside
        result.hitCeiling = true;
      }
      body.vy = 0;
    }

    // One-way platforms: only catch a body falling from above.
    if (dirY > 0) {
      for (const p of world.oneWays) {
        if (!overlaps(body, p)) continue;
        if (prevBottom <= p.y + EPSILON) {
          body.y = p.y - body.h;
          body.vy = 0;
          result.onGround = true;
        }
      }
    }
  }

  return result;
}