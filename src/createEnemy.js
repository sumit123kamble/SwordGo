import { Enemy } from './Enemy.js';
import { Boss } from './Boss.js';
import { Mage } from './Mage.js';
import { Slime } from './Slime.js';
import { Skeleton } from './Skeleton.js';
import { SkeletonBoss } from './SkeletonBoss.js';

/** Enemy type -> class. Anything not listed (walker, jumper, shooter) is a plain Enemy. */
const CLASSES = {
  boss: Boss,
  mage: Mage,
  slime: Slime,
  skeleton: Skeleton,
  skeletonBoss: SkeletonBoss,
};

/** Build the right class for a spawn record ({ type, x, y, ... }). */
export function createEnemy(spawn) {
  const Cls = CLASSES[spawn.type] ?? Enemy;
  return new Cls(spawn);
}
