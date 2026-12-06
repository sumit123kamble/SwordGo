import { Game } from './Game.js';
import { assetUrl } from './utils.js';
import {
  loadArmoredDemonSheet,
  loadArcaneWizardSheet,
  loadBloodSlimeSheet,
  loadHoodedMageSheet,
  loadJumperSheet,
  loadPlayerSheet,
  loadPortalsSheet,
  loadSkeletonSheet,
  loadSkeletonKingSheet,
  loadShopItemsSheet,
  loadUndeadKnightSheet,
} from './Sprites.js';

document.documentElement.style.setProperty('--shop-items-sheet', `url("${assetUrl('Shop_items.png')}")`);
document.documentElement.style.setProperty('--skills-sheet', `url("${assetUrl('skills.png')}")`);

async function start() {
  await Promise.all([
    loadArmoredDemonSheet(),
    loadArcaneWizardSheet(),
    loadBloodSlimeSheet(),
    loadPlayerSheet(),
    loadPortalsSheet(),
    loadSkeletonSheet(),
    loadSkeletonKingSheet(),
    loadShopItemsSheet(),
    loadJumperSheet(),
    loadUndeadKnightSheet(),
    loadHoodedMageSheet(),
  ]);
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  game.start();
}

start();