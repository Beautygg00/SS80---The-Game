import Phaser from 'phaser';
import { CONSTANTS } from '../core/Constants.js';
import MusicManager from '../audio/MusicManager.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    const { WIDTH, HEIGHT, FONTS, COLORS } = CONSTANTS;

    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, COLORS.BG);

    this.add.text(WIDTH / 2, HEIGHT / 2, 'LOADING...', {
      fontFamily: FONTS.PIXEL,
      fontSize: '14px',
      color: '#e8c170',
    }).setOrigin(0.5);

    this.load.spritesheet('ale',    '/sprites/Ale.png',    { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('tonino', '/sprites/Tonino.png', { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('juan',   '/sprites/Juan.png',   { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('nick',   '/sprites/Nick.png',   { frameWidth: 48, frameHeight: 48 });
    this.load.spritesheet('gabri',  '/sprites/Gabri.png',  { frameWidth: 48, frameHeight: 48 });
  }

  create() {
    // Register walk animations (frames 0-3 = down-facing row)
    ['ale', 'juan', 'nick', 'gabri', 'tonino'].forEach(char => {
      this.anims.create({
        key: `${char}-walk`,
        frames: this.anims.generateFrameNumbers(char, { start: 0, end: 3 }),
        frameRate: 8,
        repeat: -1,
      });
    });

    // Start ambient music and set up auto-resume on first user interaction
    MusicManager.start();
    MusicManager.initAutoResume();

    // Small delay so the Google font has time to render
    this.time.delayedCall(400, () => this.scene.start('IntroScene'));
  }
}
