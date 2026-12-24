import Phaser from 'phaser';
import { GAME_CONFIG, CONTROLS_HELP } from '../core/Config.js';
import { SoundFX } from '../audio/SoundFX.js';
import { TouchControls } from '../ui/TouchControls.js';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  create() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    TouchControls.hide();
    SoundFX.stopBGM();

    // Rooftop stage backdrop with slow atmospheric pan
    const bg = this.add.image(VIEW_W / 2, VIEW_H / 2 + 12, 'stage_rooftop').setScale(0.76);
    this.tweens.add({
      targets: bg,
      x: VIEW_W / 2 - 28,
      duration: 6000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Dark cinematic gradient tint over stage
    this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x090b1a, 0.56);

    // Subtle arcade scanlines
    const scanG = this.add.graphics();
    scanG.fillStyle(0x000000, 0.12);
    for (let y = 0; y < VIEW_H; y += 4) {
      scanG.fillRect(0, y, VIEW_W, 1);
    }

    // Animated Nick & Juan facing off on either side
    const nickSprite = this.add.sprite(190, 505, 'nick_fighter', 0)
      .setOrigin(112 / 256, 248 / 256)
      .setScale(1.18);
    nickSprite.play('nick_idle');

    const juanSprite = this.add.sprite(VIEW_W - 190, 505, 'juan_fighter', 0)
      .setOrigin((256 - 112) / 256, 248 / 256)
      .setFlipX(true)
      .setScale(1.18);
    juanSprite.play('juan_idle');

    // Shadows
    this.add.ellipse(190, 510, 128, 22, 0x000000, 0.55).setDepth(1);
    this.add.ellipse(VIEW_W - 190, 510, 128, 22, 0x000000, 0.55).setDepth(1);
    nickSprite.setDepth(2);
    juanSprite.setDepth(2);

    // Bold Arcade Logo
    this.add.text(VIEW_W / 2, 82, 'SANTA SOFIA 80 PRESENTS', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '11px',
      color: '#e2e8f0',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(5);

    const logoShadow = this.add.text(VIEW_W / 2 + 5, 146, 'SS80 FIGHTER', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '74px',
      color: '#1e1b4b',
      stroke: '#000000',
      strokeThickness: 14,
    }).setOrigin(0.5).setDepth(5);

    const logo = this.add.text(VIEW_W / 2, 140, 'SS80 FIGHTER', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '74px',
      color: '#fbbf24',
      stroke: '#0f172a',
      strokeThickness: 12,
    }).setOrigin(0.5).setDepth(6);
    logo.setShadow(0, 6, '#dc2626', 0, false, true);

    this.tweens.add({
      targets: [logo, logoShadow],
      scaleX: 1.03,
      scaleY: 1.03,
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Subtitle pill
    this.add.rectangle(VIEW_W / 2, 204, 340, 28, 0x0f172a, 0.9)
      .setStrokeStyle(2, 0xf5a623)
      .setDepth(5);
    this.add.text(VIEW_W / 2, 204, 'NICK  VS  JUAN  •  ARCADE EDITION', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '9px',
      color: '#fde68a',
    }).setOrigin(0.5).setDepth(6);

    // Menu buttons
    this.selectedIndex = 0;
    this.menuItems = [
      { label: '1P  VS  CPU', mode: '1p', color: 0x38bdf8 },
      { label: '2P  LOCAL  VERSUS', mode: '2p', color: 0xf5a623 },
      { label: 'CONTROLS & SPECIALS', mode: 'help', color: 0x94a3b8 },
    ];

    this.buttons = this.menuItems.map((item, idx) => {
      const y = 290 + idx * 62;
      const box = this.add.rectangle(VIEW_W / 2, y, 340, 48, 0x0f172a, 0.92)
        .setStrokeStyle(3, item.color)
        .setInteractive({ useHandCursor: true })
        .setDepth(10);

      const text = this.add.text(VIEW_W / 2, y, item.label, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '13px',
        color: '#f8fafc',
      }).setOrigin(0.5).setDepth(11);

      box.on('pointerover', () => {
        if (this.helpModal) return;
        this.selectedIndex = idx;
        SoundFX.playMenuMove();
        this._refreshMenu();
      });
      box.on('pointerdown', () => {
        if (this.helpModal) return;
        this.selectedIndex = idx;
        this._confirmSelection();
      });

      return { box, text, item };
    });

    this.cursorArrow = this.add.text(VIEW_W / 2 - 196, 290, '▶', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '18px',
      color: '#fbbf24',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(11);

    this.tweens.add({
      targets: this.cursorArrow,
      x: VIEW_W / 2 - 188,
      duration: 420,
      yoyo: true,
      repeat: -1,
    });

    this._refreshMenu();

    // Footer tip
    this.add.text(VIEW_W / 2, VIEW_H - 22, 'USE W/S OR ARROWS + ENTER / CLICK TO SELECT  •  PRESS H IN-MATCH FOR HITBOXES', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: '#cbd5e1',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0.5).setDepth(10);

    // Keyboard navigation
    this.helpModal = null;
    this.input.keyboard.on('keydown-UP', () => this._moveMenu(-1));
    this.input.keyboard.on('keydown-W', () => this._moveMenu(-1));
    this.input.keyboard.on('keydown-DOWN', () => this._moveMenu(1));
    this.input.keyboard.on('keydown-S', () => this._moveMenu(1));
    this.input.keyboard.on('keydown-ENTER', () => this._confirmSelection());
    this.input.keyboard.on('keydown-SPACE', () => this._confirmSelection());
    this.input.keyboard.on('keydown-ESC', () => this._closeHelp());

    this.cameras.main.fadeIn(300, 0, 0, 0);
  }

  _moveMenu(dir) {
    if (this.helpModal) return;
    SoundFX.ensureContext();
    this.selectedIndex = (this.selectedIndex + dir + this.menuItems.length) % this.menuItems.length;
    SoundFX.playMenuMove();
    this._refreshMenu();
  }

  _refreshMenu() {
    this.buttons.forEach(({ box, text, item }, idx) => {
      const active = idx === this.selectedIndex;
      box.setFillStyle(active ? 0x1e293b : 0x0f172a, active ? 0.98 : 0.88);
      box.setStrokeStyle(active ? 4 : 2, active ? 0xfbbf24 : item.color);
      text.setColor(active ? '#fde047' : '#e2e8f0');
      if (active) {
        this.cursorArrow.setY(box.y);
      }
    });
  }

  _confirmSelection() {
    SoundFX.ensureContext();
    if (this.helpModal) {
      this._closeHelp();
      return;
    }
    const chosen = this.menuItems[this.selectedIndex];
    SoundFX.playMenuSelect();
    if (chosen.mode === 'help') {
      this._openHelp();
      return;
    }
    this.cameras.main.fadeOut(220, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('SelectScene', { mode: chosen.mode });
    });
  }

  _openHelp() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    const container = this.add.container(0, 0).setDepth(50);

    const backdrop = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x020617, 0.85)
      .setInteractive();
    const panel = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, 820, 440, 0x0f172a, 0.98)
      .setStrokeStyle(4, 0xf5a623);

    const header = this.add.text(VIEW_W / 2, 108, 'CONTROLS & SPECIAL MOVES', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '28px',
      color: '#fbbf24',
    }).setOrigin(0.5);

    const ctrlText = this.add.text(VIEW_W / 2, 162, `${CONTROLS_HELP.p1}\n\n${CONTROLS_HELP.p2}\n\nTIP: Hold BACK or BLOCK key to guard incoming attacks!`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '9px',
      color: '#e2e8f0',
      align: 'center',
      lineSpacing: 6,
    }).setOrigin(0.5);

    const nickMoves = this.add.text(145, 232, [
      'NICK — THE HUSTLER',
      '────────────────────────',
      'F : Quick Jab',
      'G : Resale Roundhouse',
      'S+G : Sneaker Sweep (Low)',
      'R : €40 Belt Whip (Boomerang)',
      'T : Make It Rain (3-Bill Fan)',
      'E (100%) : THE HUSTLE NEVER SLEEPS',
    ].join('\n'), {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: '#fde68a',
      lineSpacing: 11,
    });

    const juanMoves = this.add.text(535, 232, [
      'JUAN — THE PANICKER',
      '────────────────────────',
      'F / , : Sterile Glove Slap',
      'G / . : "Don\'t Touch Me!" Shove',
      'Down+Heavy : Birkenstock Sweep',
      'R / U : Sanitizer Blast (Slows)',
      'T / I : Glove Snap Flurry (3-Hit)',
      'E / O (100%) : WEBMD CODE RED',
    ].join('\n'), {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: '#bae6fd',
      lineSpacing: 11,
    });

    const closeBtn = this.add.rectangle(VIEW_W / 2, 464, 220, 40, 0xf5a623)
      .setInteractive({ useHandCursor: true });
    const closeLbl = this.add.text(VIEW_W / 2, 464, 'CLOSE [ESC]', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '11px',
      color: '#0f172a',
    }).setOrigin(0.5);

    closeBtn.on('pointerdown', () => this._closeHelp());
    backdrop.on('pointerdown', () => this._closeHelp());

    container.add([backdrop, panel, header, ctrlText, nickMoves, juanMoves, closeBtn, closeLbl]);
    this.helpModal = container;
  }

  _closeHelp() {
    if (!this.helpModal) return;
    SoundFX.playMenuMove();
    this.helpModal.destroy();
    this.helpModal = null;
  }
}
