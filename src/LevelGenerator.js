/**
 * Procedural stage builder for the big levels (stage 4+).
 *
 * It returns ASCII rows in exactly the format LevelLoader reads, so a generated
 * stage and a hand-drawn one are interchangeable. The same seed always gives the
 * same level.
 *
 * How a level is built (left to right):
 *   - a ground profile: flat stretches joined by pits (3-5 tiles wide) and
 *     steps up (1-3 tiles) or down (1-4 tiles). A pit or step is ALWAYS followed
 *     by at least 5 flat tiles, so every obstacle is within the player's jump
 *     (about 5 tiles high / 8 tiles wide) and has room to land.
 *   - the ground is solid from its surface down to the bottom of the map
 *   - decorations: floating platforms, checkpoints, a shopkeeper at the start
 *     and one mid-level, enemies on flat stretches, the player spawn at the
 *     left and the goal flag at the right. Destructible objects are added by
 *     the level loader on walkable ground.
 */

function mulberry32(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * cols, rows     size of the stage in tiles (rows > 18 makes it taller than the screen)
 * mix            enemy tile -> weight, e.g. { Z: 5, E: 2 } (Z slime, X skeleton, E walker, J jumper, S shooter)
 * enemyChance    chance that each candidate spot (every 4-7 flat tiles) gets an enemy
 * pitChance      chance that the next feature is a pit
 * hillChance     chance that the next feature is a step up / down
 * checkpointGap  minimum distance between checkpoints (tiles)
 */
export function generateLevel({
  seed, cols, rows, mix,
  enemyChance = 0.7, pitChance = 0.2, hillChance = 0.4, checkpointGap = 38,
}) {
  const rnd = mulberry32(seed);
  const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
  const pick = (weights) => {
    const entries = Object.entries(weights);
    let r = rnd() * entries.reduce((sum, [, w]) => sum + w, 0);
    for (const [key, w] of entries) {
      r -= w;
      if (r <= 0) return key;
    }
    return entries[0][0];
  };

  const grid = Array.from({ length: rows }, () => new Array(cols).fill('.'));
  const top = new Array(cols).fill(null); // first solid row of the ground in each column; null = pit
  const MIN_TOP = 9;                      // ground never rises above this row (headroom for platforms)
  const MAX_TOP = rows - 3;               // ground always keeps at least 3 solid rows
  const flats = [];                       // { start, end, h }: flat stretches (end exclusive)
  const pits = [];                        // { start, w, h }

  let h = rows - 5;                       // current ground-surface row (smaller = higher)
  let x = 0;

  const flat = (len) => {
    const start = x;
    for (let i = 0; i < len && x < cols; i++) top[x++] = h;
    flats.push({ start, end: x, h });
  };

  // ---- Ground profile ----
  flat(9); // start area
  while (x < cols - 24) {
    const roll = rnd();
    if (roll < pitChance) {
      const w = ri(3, 5);
      pits.push({ start: x, w, h });
      x += w; // top[] stays null: a pit
    } else if (roll < pitChance + hillChance) {
      let up = rnd() < 0.5;
      if (up && h - 3 < MIN_TOP) up = false;
      if (!up && h + 4 > MAX_TOP) up = true;
      h += up ? -ri(1, 3) : ri(1, 4);
    }
    flat(ri(5, 11)); // landing / breathing room after every feature
  }
  flat(cols - x); // end area (at least 8 tiles)

  // ---- Fill the ground ----
  for (let c = 0; c < cols; c++) {
    if (top[c] === null) continue;
    for (let r = top[c]; r < rows; r++) grid[r][c] = '#';
  }

  const put = (r, c, ch) => {
    if (r >= 0 && r < rows && c >= 0 && c < cols && grid[r][c] === '.') grid[r][c] = ch;
  };
  const slab = (r, c, len) => {
    for (let i = 0; i < len; i++) put(r, c + i, '=');
  };

  // ---- Over the pits: a small platform (wide pits) ----
  for (const p of pits) {
    if (p.w >= 4 && rnd() < 0.6) {
      const c0 = p.start + Math.floor((p.w - 2) / 2);
      slab(p.h - 2, c0, 2);
    }
  }

  const middle = flats.slice(1, -1); // everything except the start and end areas

  // ---- Floating platforms (two tiers on some stretches) ----
  for (const seg of middle) {
    const len = seg.end - seg.start;
    if (len < 8 || rnd() > 0.4) continue;

    const pl = ri(3, 4);
    const c0 = seg.start + ri(1, len - pl - 1);
    slab(seg.h - 3, c0, pl);

    const c1 = c0 + pl + 2;
    if (rnd() < 0.5 && c1 + 3 < seg.end - 1) {
      slab(seg.h - 6, c1, 3);
    }
  }

  // ---- Checkpoints, shops, player, goal ----
  const taken = [];
  const free = (c, gap = 3) => taken.every((t) => Math.abs(t - c) >= gap);

  let lastCheckpoint = 0;
  for (const seg of middle) {
    const len = seg.end - seg.start;
    if (seg.start - lastCheckpoint >= checkpointGap && len >= 6) {
      const c = seg.start + Math.floor(len / 2);
      put(seg.h - 1, c, 'F');
      taken.push(c);
      lastCheckpoint = seg.start;
    }
  }

  put(top[2] - 1, 2, 'P');
  put(top[5] - 1, 5, 'K'); // shop near the start
  taken.push(2, 5);

  const midSeg = middle
    .filter((s) => s.end - s.start >= 7)
    .sort((a, b) => Math.abs(a.start - cols / 2) - Math.abs(b.start - cols / 2))[0];
  if (midSeg) {
    put(midSeg.h - 1, midSeg.start + 2, 'K'); // shop in the middle of the stage
    taken.push(midSeg.start + 2);
  }

  put(top[cols - 5] - 1, cols - 5, 'G');

  // ---- Enemies: a candidate spot every 3-5 flat tiles, each filled with chance `enemyChance` ----
  for (const seg of middle) {
    let c = seg.start + 1;
    while (c < seg.end - 1) {
      if (rnd() < enemyChance && grid[seg.h - 1][c] === '.' && free(c)) {
        grid[seg.h - 1][c] = pick(mix);
        taken.push(c);
      }
      c += ri(3, 5);
    }
  }

  return grid.map((row) => row.join(''));
}
