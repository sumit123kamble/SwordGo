import { Game } from './Game.js';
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