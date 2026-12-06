import { LEVEL_1 } from './level1.js';
import { LEVEL_2 } from './level2.js';
import { LEVEL_3 } from './level3.js';
import { LEVEL_4 } from './level4.js';
import { LEVEL_5 } from './level5.js';
import { LEVEL_6 } from './level6.js';
import { LEVEL_7 } from './level7.js';
import { LEVEL_8 } from './level8.js';
import { LEVEL_9 } from './level9.js';
import { LEVEL_10 } from './level10.js';

/**
 * Stages in play order. Each stage uses an editable ASCII map in its level file.
 *
 * Enemy letters: E walker, J jumper, S shooter, Z blood slime, X skeleton.
 */
export const LEVELS = [
  { name: 'Green Hills', rows: LEVEL_1 },
  { name: 'Ruined Keep', rows: LEVEL_2 },
  { name: 'Obsidian Arena', rows: LEVEL_3 },
  { name: 'Slime Marsh', rows: LEVEL_4 },
  { name: 'Windy Cliffs', rows: LEVEL_5 },
  { name: 'Sunken Ruins', rows: LEVEL_6 },
  { name: 'Bone Crypt', rows: LEVEL_7 },
  { name: 'Crimson Depths', rows: LEVEL_8 },
  { name: 'Storm Citadel', rows: LEVEL_9 },
  { name: 'Archmage Sanctum', rows: LEVEL_10 },
];
