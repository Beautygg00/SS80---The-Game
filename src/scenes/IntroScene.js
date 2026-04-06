import Phaser from 'phaser';
import { CONSTANTS } from '../core/Constants.js';

export class IntroScene extends Phaser.Scene {
  constructor() {
    super({ key: 'IntroScene' });
  }

  create() {
    const { WIDTH, HEIGHT, COLORS, FONTS } = CONSTANTS;

    // Background
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, COLORS.BG);

    // Pixel grid overlay (subtle texture)
    const g = this.add.graphics();
    g.lineStyle(1, 0xffffff, 0.03);
    for (let x = 0; x < WIDTH; x += 8) g.lineBetween(x, 0, x, HEIGHT);
    for (let y = 0; y < HEIGHT; y += 8) g.lineBetween(0, y, WIDTH, y);

    // ── Title ────────────────────────────────────────────────────────────────
    this.add.text(WIDTH / 2, 52, 'SS80', {
      fontFamily: FONTS.PIXEL,
      fontSize: '52px',
      color: '#e8c170',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5);

    this.add.text(WIDTH / 2, 105, 'UNA SERATA TRANQUILLA', {
      fontFamily: FONTS.PIXEL,
      fontSize: '9px',
      color: '#f0e6d3',
      letterSpacing: 2,
    }).setOrigin(0.5);

    // Divider
    this.add.rectangle(WIDTH / 2, 125, 600, 2, COLORS.CARD_BORDER);

    // ── Story text ──────────────────────────────────────────────────────────
    const story = [
      'Friday night. Santa Sofia 80.',
      "The boys are over. Ale is hosting.",
      '',
      "The plan: a perfect night.",
      "The problem: Tonino never really sleeps.",
      '',
      'Handle the chaos. Keep the vibe.',
      'Do NOT let Tonino find the stash.',
    ].join('\n');

    this.add.text(WIDTH / 2, 210, story, {
      fontFamily: FONTS.PIXEL,
      fontSize: '9px',
      color: '#f0e6d3',
      align: 'center',
      lineSpacing: 10,
    }).setOrigin(0.5);

    // ── Character row ────────────────────────────────────────────────────────
    const chars = ['ale', 'juan', 'nick', 'gabri', 'tonino'];
    const roles = ['THE HOST', 'THE PANICKER', 'THE HUSTLER', 'THE FINANCE BRO', 'THE THREAT'];
    const boxW  = 120;
    const totalW = chars.length * boxW + (chars.length - 1) * 10;
    const startX = (WIDTH - totalW) / 2 + boxW / 2;

    chars.forEach((char, i) => {
      const x = startX + i * (boxW + 10);
      const y = 390;
      const hexColor = parseInt(CONSTANTS.CHAR_COLORS[char].replace('#', ''), 16);

      // Box
      this.add.rectangle(x, y, boxW, 128, COLORS.CARD_BG);
      this.add.rectangle(x, y, boxW, 128, 0).setStrokeStyle(2, hexColor);

      // Portrait (sprite for walk animation)
      const img = this.add.sprite(x, y - 12, char);
      img.setScale(80 / 48);
      img.play(`${char}-walk`);

      // Bobbing animation (staggered per character)
      this.tweens.add({
        targets: img,
        y: img.y - 9,
        yoyo: true,
        repeat: -1,
        duration: 620 + i * 55,
        ease: 'Sine.easeInOut',
      });

      // Name
      this.add.text(x, y + 30, CONSTANTS.CHAR_NAMES[char], {
        fontFamily: FONTS.PIXEL,
        fontSize: '10px',
        color: CONSTANTS.CHAR_COLORS[char],
      }).setOrigin(0.5);

      // Role
      this.add.text(x, y + 48, roles[i], {
        fontFamily: FONTS.PIXEL,
        fontSize: '7px',
        color: '#888888',
        wordWrap: { width: boxW - 8 },
        align: 'center',
      }).setOrigin(0.5);
    });

    // ── Buttons row ──────────────────────────────────────────────────────────
    // Rules button (left)
    const rulesBg = this.add.rectangle(WIDTH / 2 - 150, 535, 120, 46, COLORS.BUTTON_BG)
      .setInteractive({ useHandCursor: true });
    this.add.rectangle(WIDTH / 2 - 150, 535, 120, 46, 0).setStrokeStyle(2, COLORS.BUTTON_BORDER);
    this.add.text(WIDTH / 2 - 150, 535, '? RULES', {
      fontFamily: FONTS.PIXEL,
      fontSize: '10px',
      color: '#f0e6d3',
    }).setOrigin(0.5);

    rulesBg.on('pointerover', () => rulesBg.setFillStyle(COLORS.BUTTON_HOVER));
    rulesBg.on('pointerout',  () => rulesBg.setFillStyle(COLORS.BUTTON_BG));
    rulesBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('RulesScene'));
    });

    // Start button (right)
    const btnBg = this.add.rectangle(WIDTH / 2 + 70, 535, 260, 46, COLORS.BUTTON_BG)
      .setInteractive({ useHandCursor: true });
    this.add.rectangle(WIDTH / 2 + 70, 535, 260, 46, 0).setStrokeStyle(2, COLORS.BUTTON_BORDER);
    const btnLabel = this.add.text(WIDTH / 2 + 70, 535, '▶  START THE NIGHT', {
      fontFamily: FONTS.PIXEL,
      fontSize: '10px',
      color: '#f0e6d3',
    }).setOrigin(0.5);

    btnBg.on('pointerover', () => btnBg.setFillStyle(COLORS.BUTTON_HOVER));
    btnBg.on('pointerout',  () => btnBg.setFillStyle(COLORS.BUTTON_BG));
    btnBg.on('pointerdown', () => {
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('GameScene'));
    });

    // Pulse on button
    this.tweens.add({
      targets: btnLabel,
      alpha: 0.6,
      yoyo: true,
      repeat: -1,
      duration: 700,
      ease: 'Sine.easeInOut',
    });

    this.cameras.main.fadeIn(400, 0, 0, 0);
  }
}
