import Phaser from 'phaser';
import { CONSTANTS } from '../core/Constants.js';

export class RulesScene extends Phaser.Scene {
  constructor() {
    super({ key: 'RulesScene' });
  }

  create() {
    const { WIDTH, HEIGHT, COLORS, FONTS } = CONSTANTS;

    // Background
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, COLORS.BG);

    // Pixel grid overlay
    const g = this.add.graphics();
    g.lineStyle(1, 0xffffff, 0.03);
    for (let x = 0; x < WIDTH; x += 8) g.lineBetween(x, 0, x, HEIGHT);
    for (let y = 0; y < HEIGHT; y += 8) g.lineBetween(0, y, WIDTH, y);

    // ── Title ────────────────────────────────────────────────────────────────
    this.add.text(WIDTH / 2, 48, 'HOW TO PLAY', {
      fontFamily: FONTS.PIXEL,
      fontSize: '22px',
      color: '#e8c170',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5);

    this.add.rectangle(WIDTH / 2, 78, 600, 2, COLORS.CARD_BORDER);

    // ── Rules content ────────────────────────────────────────────────────────
    const sections = [
      {
        title: 'THE GOAL',
        color: '#4ecca3',
        text: 'Survive the night without Tonino discovering the stash.\nKeep the vibe alive and handle every crisis.',
      },
      {
        title: 'SUSPICION BAR',
        color: '#e94560',
        text: 'Each choice affects Tonino\'s suspicion level.\nIf the bar fills completely — game over.\nSome choices raise it, others lower it.',
      },
      {
        title: 'THE TIMER',
        color: '#f5a623',
        text: 'You have limited time to pick a response for each event.\nLet the clock run out and the worst outcome is chosen automatically.',
      },
      {
        title: 'MAKING CHOICES',
        color: '#4a90d9',
        text: 'Each card shows 2 or 3 options.\nRead carefully — some choices backfire.',
      },
      {
        title: 'TONINO',
        color: '#e94560',
        text: 'He is always watching. He never truly sleeps.\nHis events are the most dangerous — handle them with care.',
      },
    ];

    let y = 100;
    sections.forEach(section => {
      // Section title
      this.add.text(WIDTH / 2, y, section.title, {
        fontFamily: FONTS.PIXEL,
        fontSize: '10px',
        color: section.color,
      }).setOrigin(0.5);

      y += 22;

      // Section text
      this.add.text(WIDTH / 2, y, section.text, {
        fontFamily: FONTS.PIXEL,
        fontSize: '8px',
        color: '#f0e6d3',
        align: 'center',
        lineSpacing: 4,
        wordWrap: { width: 620 },
      }).setOrigin(0.5);

      y += 44;

      // Divider
      this.add.rectangle(WIDTH / 2, y, 580, 1, 0x333355);

      y += 8;
    });

    // ── Back button ──────────────────────────────────────────────────────────
    const backBg = this.add.rectangle(WIDTH / 2, 556, 180, 40, COLORS.BUTTON_BG)
      .setInteractive({ useHandCursor: true });
    this.add.rectangle(WIDTH / 2, 556, 180, 40, 0).setStrokeStyle(2, COLORS.BUTTON_BORDER);
    const backLabel = this.add.text(WIDTH / 2, 556, '◀  BACK', {
      fontFamily: FONTS.PIXEL,
      fontSize: '10px',
      color: '#f0e6d3',
    }).setOrigin(0.5);

    backBg.on('pointerover', () => backBg.setFillStyle(COLORS.BUTTON_HOVER));
    backBg.on('pointerout',  () => backBg.setFillStyle(COLORS.BUTTON_BG));
    backBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('IntroScene'));
    });

    this.tweens.add({
      targets: backLabel,
      alpha: 0.6,
      yoyo: true,
      repeat: -1,
      duration: 700,
      ease: 'Sine.easeInOut',
    });

    this.cameras.main.fadeIn(400, 0, 0, 0);
  }
}
