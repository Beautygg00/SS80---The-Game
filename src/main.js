import Phaser from 'phaser';
import { BootScene }  from './scenes/BootScene.js';
import { IntroScene } from './scenes/IntroScene.js';
import { RulesScene } from './scenes/RulesScene.js';
import { GameScene }  from './scenes/GameScene.js';
import { WinScene }   from './scenes/WinScene.js';
import { LoseScene }  from './scenes/LoseScene.js';
import { CONSTANTS }  from './core/Constants.js';

const config = {
  type: Phaser.AUTO,
  width: CONSTANTS.WIDTH,
  height: CONSTANTS.HEIGHT,
  backgroundColor: '#1a1a2e',
  pixelArt: true,
  antialias: false,
  roundPixels: true,
  parent: 'game',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, IntroScene, RulesScene, GameScene, WinScene, LoseScene],
};

new Phaser.Game(config);
