import Phaser from 'phaser';
import { GAME_CONFIG } from './core/Config.js';
import { BootScene } from './scenes/BootScene.js';
import { TitleScene } from './scenes/TitleScene.js';
import { SelectScene } from './scenes/SelectScene.js';
import { FightScene } from './scenes/FightScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_CONFIG.VIEW_W,
  height: GAME_CONFIG.VIEW_H,
  backgroundColor: '#090b16',
  pixelArt: true,
  roundPixels: true,
  input: {
    gamepad: true,
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, TitleScene, SelectScene, FightScene],
};

new Phaser.Game(config);
