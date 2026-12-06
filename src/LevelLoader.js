import {
  TILE_SIZE, ONEWAY_THICKNESS,
  PLAYER_W, PLAYER_H, CHECKPOINT_W,
} from './constants.js';
import { ENEMY_TYPES, TILE_TO_ENEMY } from './enemyTypes.js';

/**
 * Level legend
 *   .  empty            #  solid block        =  floating platform
 *   P  player spawn (stands on the tile below)
 *   E  walker   J  jumper   S  shooter   B  boss   (see TILE_TO_ENEMY)
 *   c / h legacy pickup markers (ignored; loot comes from destructible objects)
 *   F  checkpoint       G  goal flag           K  shopkeeper
 *
 * Whitespace inside a row is ignored, so rows can be grouped for readability.
 */
const EMPTY = '.';
const SOLID = '#';
const PLATFORM = '=';
const KNOWN_TILES = new Set('.#=PchFGK' + Object.keys(TILE_TO_ENEMY).join(''));

// true:  platforms are solid from every side, so you cannot jump up through them;
//        you get on top by jumping up BESIDE them and landing on the edge.
// false: classic one-way platforms (jump up through, land on top).
const SOLID_PLATFORMS = true;

const rect = (x, y, w, h) => ({ x, y, w, h });

function buildObjectSpawns(grid, levelNumber, pointsOfInterest) {
  let seed = levelNumber * 0x45d9f3b;
  const random = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  const occupied = pointsOfInterest.map((point) => point.x);
  const candidates = [];

  for (let col = 1; col < grid[0].length - 1; col++) {
    let surfaceRow = -1;
    for (let row = 0; row < grid.length; row++) {
      if (grid[row][col] === SOLID) {
        surfaceRow = row;
        break;
      }
    }
    if (surfaceRow <= 0 || grid[surfaceRow - 1][col] !== EMPTY) continue;

    const x = col * TILE_SIZE + TILE_SIZE / 2;
    if (occupied.some((pointX) => Math.abs(pointX - x) < TILE_SIZE * 2)) continue;
    candidates.push({ col, surfaceRow, x });
  }

  const spawns = [];
  let nextAllowedCol = 2;
  for (const candidate of candidates) {
    if (candidate.col < nextAllowedCol || random() > 0.16) continue;
    spawns.push({
      type: levelNumber <= 3 ? 'grass' : 'pot',
      x: candidate.col * TILE_SIZE,
      y: candidate.surfaceRow * TILE_SIZE - TILE_SIZE,
    });
    nextAllowedCol = candidate.col + 7 + Math.floor(random() * 5);
  }
  return spawns;
}

/** Find horizontal runs of `ch` in a line -> [{ start, length }] (in tiles). */
function findRuns(line, ch) {
  const runs = [];
  let start = -1;
  for (let i = 0; i <= line.length; i++) {
    const match = i < line.length && line[i] === ch;
    if (match && start < 0) start = i;
    else if (!match && start >= 0) {
      runs.push({ start, length: i - start });
      start = -1;
    }
  }
  return runs;
}

/**
 * Greedy meshing: merge adjacent '#' tiles into as few rectangles as
 * possible. Fewer rects = faster collision checks, and no internal seams
 * for the body to catch on.
 *   1) horizontal runs per row
 *   2) a run with the same x and width as the run directly above it
 *      extends that rectangle downward instead of creating a new one
 */
function buildSolids(grid) {
  const T = TILE_SIZE;
  const rects = [];
  let open = new Map(); // "start:length" -> rect still growing downward

  for (let row = 0; row < grid.length; row++) {
    const next = new Map();
    for (const { start, length } of findRuns(grid[row], SOLID)) {
      const key = `${start}:${length}`;
      const existing = open.get(key);
      if (existing) {
        existing.h += T;
        next.set(key, existing);
      } else {
        const r = rect(start * T, row * T, length * T, T);
        rects.push(r);
        next.set(key, r);
      }
    }
    open = next;
  }
  return rects;
}

/** Floating platforms: horizontal runs only, a thin slab at the top of the tile. */
function buildPlatforms(grid) {
  const T = TILE_SIZE;
  const rects = [];
  grid.forEach((line, row) => {
    for (const { start, length } of findRuns(line, PLATFORM)) {
      rects.push({ ...rect(start * T, row * T, length * T, ONEWAY_THICKNESS), kind: 'platform' });
    }
  });
  return rects;
}

/** Water fills bottom-row gaps between adjacent ground columns. */
function buildWaterPits(grid) {
  const bottomRow = grid.length - 1;
  const cols = grid[bottomRow].length;
  const groundTop = (col) => {
    if (grid[bottomRow][col] !== SOLID) return null;
    let row = bottomRow;
    while (row > 0 && grid[row - 1][col] === SOLID) row--;
    return row;
  };
  const pits = [];

  for (let col = 1; col < cols - 1;) {
    if (grid[bottomRow][col] === SOLID) {
      col++;
      continue;
    }

    const start = col;
    while (col < cols - 1 && grid[bottomRow][col] !== SOLID) col++;
    const leftTop = groundTop(start - 1);
    const rightTop = groundTop(col);
    if (leftTop === null || rightTop === null) continue;

    const top = Math.max(leftTop, rightTop) * TILE_SIZE;
    pits.push({
      x: start * TILE_SIZE,
      y: top,
      w: (col - start) * TILE_SIZE,
      h: grid.length * TILE_SIZE - top,
    });
  }

  return pits;
}

/** Parse ASCII rows into world data consumed by World. */
export function parseLevel(source, levelNumber = 1) {
  const T = TILE_SIZE;

  // Strip whitespace (visual grouping only) and normalise row lengths.
  const stripped = source.map((line) => line.replace(/\s+/g, ''));
  const cols = Math.max(...stripped.map((l) => l.length));
  stripped.forEach((line, i) => {
    if (line.length !== cols) {
      console.warn(`[LevelLoader] row ${i} has ${line.length} tiles, expected ${cols}; padding with empty.`);
    }
  });
  const grid = stripped.map((l) => l.padEnd(cols, EMPTY));

  const width = cols * T;
  const height = grid.length * T;

  const solids = buildSolids(grid);
  const platforms = buildPlatforms(grid);
  const waterPits = buildWaterPits(grid);
  if (SOLID_PLATFORMS) solids.push(...platforms); // solid: blocks head, feet and sides
  const oneWays = SOLID_PLATFORMS ? [] : platforms;

  // Invisible boundary walls so nothing leaves the level sideways.
  solids.push(rect(-T * 2, -400, T * 2, height + 800));
  solids.push(rect(width, -400, T * 2, height + 800));

  let spawn = null;
  let goalSpawn = null;
  const enemySpawns = [];
  const checkpointSpawns = [];
  const shopSpawns = [];
  const unknown = new Set();

  for (let row = 0; row < grid.length; row++) {
    for (let col = 0; col < cols; col++) {
      const ch = grid[row][col];
      const left = col * T;
      const top = row * T;
      const bottom = top + T;

      // Enemy tiles (E, J, S, B ...) are looked up, so new types need no code here.
      const enemyType = TILE_TO_ENEMY[ch];
      if (enemyType) {
        const def = ENEMY_TYPES[enemyType];
        enemySpawns.push({ type: enemyType, x: left + (T - def.w) / 2, y: bottom - def.h });
        continue;
      }

      switch (ch) {
        case 'P':
          spawn = { x: left + (T - PLAYER_W) / 2, y: bottom - PLAYER_H };
          break;
        case 'c':
        case 'h':
          break;
        case 'F':
          checkpointSpawns.push({ x: left + (T - CHECKPOINT_W) / 2, groundY: bottom });
          break;
        case 'G':
          goalSpawn = { cx: left + T / 2, groundY: bottom };
          break;
        case 'K':
          shopSpawns.push({ cx: left + T / 2, groundY: bottom });
          break;
        default:
          if (!KNOWN_TILES.has(ch)) unknown.add(ch);
      }
    }
  }

  if (!spawn) throw new Error('[LevelLoader] level has no player spawn ("P").');
  if (!goalSpawn) console.warn('[LevelLoader] level has no goal ("G"); it cannot be completed.');
  if (unknown.size) {
    console.warn(`[LevelLoader] unknown tile characters ignored: ${[...unknown].join(' ')}`);
  }

  const pointsOfInterest = [
    spawn,
    goalSpawn && { x: goalSpawn.cx },
    ...enemySpawns.map((enemy) => ({ x: enemy.x + enemy.w / 2 })),
    ...checkpointSpawns.map((checkpoint) => ({ x: checkpoint.x + CHECKPOINT_W / 2 })),
    ...shopSpawns.map((shop) => ({ x: shop.cx })),
  ].filter(Boolean);
  const objectSpawns = buildObjectSpawns(grid, levelNumber, pointsOfInterest);

  return {
    width, height, solids, oneWays, waterPits, spawn,
    enemySpawns, objectSpawns, checkpointSpawns, shopSpawns, goalSpawn,
  };
}