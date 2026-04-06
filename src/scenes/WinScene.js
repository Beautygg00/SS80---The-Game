import Phaser from 'phaser';
import { CONSTANTS } from '../core/Constants.js';

const { WIDTH, HEIGHT, COLORS, FONTS, GAME } = CONSTANTS;

export class WinScene extends Phaser.Scene {
  constructor() {
    super({ key: 'WinScene' });
  }

  init(data) {
    this.suspicion = data.suspicion ?? 0;
  }

  create() {
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, COLORS.BG);

    // Pixel grid
    const g = this.add.graphics();
    g.lineStyle(1, 0xffffff, 0.03);
    for (let x = 0; x < WIDTH; x += 8) g.lineBetween(x, 0, x, HEIGHT);
    for (let y = 0; y < HEIGHT; y += 8) g.lineBetween(0, y, WIDTH, y);

    const isClean = this.suspicion <= GAME.WIN_SUSPICION_CLEAN;

    // Title
    const titleText = isClean ? 'PERFECT NIGHT' : 'YOU SURVIVED';
    const titleColor = isClean ? '#4ecca3' : '#f5a623';

    this.add.text(WIDTH / 2, 110, titleText, {
      fontFamily: FONTS.PIXEL,
      fontSize: '32px',
      color: titleColor,
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5);

    // Subtitle
    const subtitle = isClean
      ? 'Tonino suspects nothing.\nThe boys are legends.'
      : 'Close call.\nTonino is watching — but you made it.';

    this.add.text(WIDTH / 2, 195, subtitle, {
      fontFamily: FONTS.PIXEL,
      fontSize: '10px',
      color: '#f0e6d3',
      align: 'center',
      lineSpacing: 10,
    }).setOrigin(0.5);

    // Divider
    this.add.rectangle(WIDTH / 2, 240, 500, 2, COLORS.CARD_BORDER);

    // Final suspicion score
    this.add.text(WIDTH / 2, 275, 'FINAL SUSPICION', {
      fontFamily: FONTS.PIXEL,
      fontSize: '9px',
      color: '#888888',
    }).setOrigin(0.5);

    const suspColor = this.suspicion <= 30 ? '#4ecca3' : this.suspicion <= 55 ? '#f5a623' : '#e94560';
    this.add.text(WIDTH / 2, 310, `${Math.round(this.suspicion)}%`, {
      fontFamily: FONTS.PIXEL,
      fontSize: '40px',
      color: suspColor,
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5);

    // Rating text
    const rating = this.suspicion <= 20
      ? '"Ghost mode. Tonino doesn\'t even know you exist."'
      : this.suspicion <= 40
      ? '"Clean night. No evidence, no witnesses."'
      : '"Lucky. Very lucky. Don\'t push it next time."';

    this.add.text(WIDTH / 2, 375, rating, {
      fontFamily: FONTS.PIXEL,
      fontSize: '8px',
      color: '#888888',
      wordWrap: { width: 600 },
      align: 'center',
      lineSpacing: 6,
    }).setOrigin(0.5);

    // Character portraits row
    const chars = ['ale', 'juan', 'nick', 'gabri'];
    chars.forEach((char, i) => {
      const x = 200 + i * 135;
      const y = 450;
      const img = this.add.image(x, y, char);
      const scale = Math.min(55 / img.width, 55 / img.height);
      img.setScale(scale);

      this.tweens.add({
        targets: img,
        y: y - 6,
        yoyo: true,
        repeat: -1,
        duration: 600 + i * 120,
        ease: 'Sine.easeInOut',
      });
    });

    // Play Again button
    const btnBg = this.add.rectangle(WIDTH / 2, 535, 240, 46, COLORS.BUTTON_BG)
      .setInteractive({ useHandCursor: true });
    this.add.rectangle(WIDTH / 2, 535, 240, 46, 0).setStrokeStyle(2, COLORS.BUTTON_BORDER);
    const btnLabel = this.add.text(WIDTH / 2, 535, '▶  PLAY AGAIN', {
      fontFamily: FONTS.PIXEL,
      fontSize: '10px',
      color: '#f0e6d3',
    }).setOrigin(0.5);

    btnBg.on('pointerover', () => btnBg.setFillStyle(COLORS.BUTTON_HOVER));
    btnBg.on('pointerout',  () => btnBg.setFillStyle(COLORS.BUTTON_BG));
    btnBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('IntroScene'));
    });

    this.tweens.add({
      targets: btnLabel,
      alpha: 0.6,
      yoyo: true,
      repeat: -1,
      duration: 700,
    });

    this.cameras.main.fadeIn(400, 0, 0, 0);
  }
}
