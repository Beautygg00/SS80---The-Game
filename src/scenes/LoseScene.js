import Phaser from 'phaser';
import { CONSTANTS } from '../core/Constants.js';

const { WIDTH, HEIGHT, COLORS, FONTS } = CONSTANTS;

const LOSE_MESSAGES = {
  caught: [
    'Tonino walks in.',
    'Silence.',
    'He looks at the table.',
    'He looks at you.',
    '',
    '"Ale."',
    '',
    'GAME OVER.',
  ],
  too_suspicious: [
    'Tonino has been watching all night.',
    'He doesn\'t say anything.',
    'He doesn\'t need to.',
    '',
    'You failed.',
    '',
    'GAME OVER.',
  ],
};

export class LoseScene extends Phaser.Scene {
  constructor() {
    super({ key: 'LoseScene' });
  }

  init(data) {
    this.reason = data.reason ?? 'caught';
  }

  create() {
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0x0a0000);

    // Pixel grid
    const g = this.add.graphics();
    g.lineStyle(1, 0xff0000, 0.04);
    for (let x = 0; x < WIDTH; x += 8) g.lineBetween(x, 0, x, HEIGHT);
    for (let y = 0; y < HEIGHT; y += 8) g.lineBetween(0, y, WIDTH, y);

    // Tonino portrait — large and ominous
    const tonino = this.add.image(WIDTH / 2, 200, 'tonino').setAlpha(0);
    const scale  = Math.min(160 / tonino.width, 160 / tonino.height);
    tonino.setScale(scale);

    this.tweens.add({
      targets: tonino,
      alpha: 1,
      duration: 800,
      ease: 'Power2',
    });

    // Red glow behind Tonino
    const glow = this.add.rectangle(WIDTH / 2, 200, 200, 200, 0xe94560).setAlpha(0).setDepth(-1);
    this.tweens.add({
      targets: glow,
      alpha: 0.12,
      duration: 800,
    });

    // Name
    this.add.text(WIDTH / 2, 295, 'TONINO', {
      fontFamily: FONTS.PIXEL,
      fontSize: '11px',
      color: '#e94560',
      letterSpacing: 4,
    }).setOrigin(0.5);

    // Dramatic message
    const lines = LOSE_MESSAGES[this.reason] ?? LOSE_MESSAGES.caught;
    const msg   = lines.join('\n');

    this.add.text(WIDTH / 2, 375, msg, {
      fontFamily: FONTS.PIXEL,
      fontSize: '9px',
      color: '#f0e6d3',
      align: 'center',
      lineSpacing: 10,
    }).setOrigin(0.5);

    // Try Again button
    const btnBg = this.add.rectangle(WIDTH / 2, 530, 230, 46, 0x3d1a26)
      .setInteractive({ useHandCursor: true });
    this.add.rectangle(WIDTH / 2, 530, 230, 46, 0).setStrokeStyle(2, 0xe94560);
    const btnLabel = this.add.text(WIDTH / 2, 530, '↺  TRY AGAIN', {
      fontFamily: FONTS.PIXEL,
      fontSize: '10px',
      color: '#f0e6d3',
    }).setOrigin(0.5);

    btnBg.on('pointerover', () => btnBg.setFillStyle(COLORS.BUTTON_HOVER));
    btnBg.on('pointerout',  () => btnBg.setFillStyle(0x3d1a26));
    btnBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('IntroScene'));
    });

    this.tweens.add({
      targets: btnLabel,
      alpha: 0.6,
      yoyo: true,
      repeat: -1,
      duration: 800,
    });

    this.cameras.main.fadeIn(600, 0, 0, 0);
  }
}
