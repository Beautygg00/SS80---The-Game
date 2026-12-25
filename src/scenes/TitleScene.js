import Phaser from 'phaser';
import { GAME_CONFIG, CONTROLS_HELP } from '../core/Config.js';
import { SoundFX } from '../audio/SoundFX.js';
import { TouchControls } from '../ui/TouchControls.js';
import { GamepadReader } from '../input/GamepadHelper.js';

export class TitleScene extends Phaser.Scene {
  constructor() {
    super({ key: 'TitleScene' });
  }

  create() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    TouchControls.hide();
    SoundFX.startMenuBGM();

    // Fly Bar backdrop with slow atmospheric pan
    const bg = this.add.image(VIEW_W / 2 + 16, VIEW_H / 2 + 6, 'stage_fly')
      .setDisplaySize(VIEW_W + 96, VIEW_H + 36);
    this.tweens.add({
      targets: bg,
      x: VIEW_W / 2 - 24,
      duration: 7000,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Dark cinematic gradient tint over stage
    this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x070a17, 0.62);

    // Subtle arcade scanlines
    const scanG = this.add.graphics();
    scanG.fillStyle(0x000000, 0.13);
    for (let y = 0; y < VIEW_H; y += 4) {
      scanG.fillRect(0, y, VIEW_W, 1);
    }

    // Animated Nick & Il Misterioso facing off on either side
    const nickSprite = this.add.sprite(185, 506, 'nick_fighter', 0)
      .setOrigin(116 / 256, 248 / 256)
      .setScale(1.18);
    nickSprite.play('nick_idle');

    const mystSprite = this.add.sprite(VIEW_W - 185, 506, 'mysterious_fighter', 0)
      .setOrigin((256 - 116) / 256, 248 / 256)
      .setFlipX(true)
      .setScale(1.18);
    mystSprite.play('mysterious_idle');

    // Shadows
    this.add.ellipse(185, 512, 130, 22, 0x000000, 0.55).setDepth(1);
    this.add.ellipse(VIEW_W - 185, 512, 130, 22, 0x000000, 0.55).setDepth(1);
    nickSprite.setDepth(2);
    mystSprite.setDepth(2);

    // Bold Arcade Logo
    this.add.text(VIEW_W / 2, 76, 'SANTA SOFIA 80 PRESENTA', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '11px',
      color: '#e2e8f0',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(5);

    const logoShadow = this.add.text(VIEW_W / 2 + 5, 140, 'SS80 FIGHTER', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '74px',
      color: '#1e1b4b',
      stroke: '#000000',
      strokeThickness: 14,
    }).setOrigin(0.5).setDepth(5);

    const logo = this.add.text(VIEW_W / 2, 134, 'SS80 FIGHTER', {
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
    this.add.rectangle(VIEW_W / 2, 200, 440, 28, 0x0f172a, 0.92)
      .setStrokeStyle(2, 0xf5a623)
      .setDepth(5);
    this.add.text(VIEW_W / 2, 200, 'NICK  VS  IL MISTERIOSO  •  AL FLY', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '9px',
      color: '#fde68a',
    }).setOrigin(0.5).setDepth(6);

    // Menu buttons
    this.selectedIndex = 0;
    this.menuItems = [
      { label: '1G  VS  CPU', mode: '1p', color: 0x38bdf8 },
      { label: '2G  SFIDA LOCALE', mode: '2p', color: 0xf5a623 },
      { label: 'COMANDI E MOSSE', mode: 'help', color: 0x94a3b8 },
    ];

    this.buttons = this.menuItems.map((item, idx) => {
      const y = 286 + idx * 62;
      const box = this.add.rectangle(VIEW_W / 2, y, 360, 48, 0x0f172a, 0.92)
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
        SoundFX.ensureContext();
        SoundFX.startMenuBGM();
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

    this.cursorArrow = this.add.text(VIEW_W / 2 - 208, 286, '▶', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '18px',
      color: '#fbbf24',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(11);

    this.tweens.add({
      targets: this.cursorArrow,
      x: VIEW_W / 2 - 198,
      duration: 420,
      yoyo: true,
      repeat: -1,
    });

    this._refreshMenu();

    // Footer tip
    this.add.text(VIEW_W / 2, VIEW_H - 22, 'W/S O FRECCE + INVIO / CLICK  •  SUPPORTA 2 CONTROLLER PS4/PS5  •  M: AUDIO', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7.5px',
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
    this.input.keyboard.on('keydown-M', () => {
      const muted = SoundFX.toggleMute();
      if (!muted) SoundFX.startMenuBGM();
    });

    // Gamepad navigation support (PS4 / PS5 / Xbox)
    this.padReader = new GamepadReader();
    this.cameras.main.fadeIn(300, 0, 0, 0);
  }

  update() {
    const p1 = this.padReader.read(this, 0);
    if (!p1.connected) return;
    if (p1.upJustPressed) this._moveMenu(-1);
    if (p1.downJustPressed) this._moveMenu(1);
    if (p1.confirmJustPressed) this._confirmSelection();
    if (p1.backJustPressed && this.helpModal) this._closeHelp();
  }

  _moveMenu(dir) {
    if (this.helpModal) return;
    SoundFX.ensureContext();
    SoundFX.startMenuBGM();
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
    SoundFX.startMenuBGM();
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

    const backdrop = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x020617, 0.86)
      .setInteractive();
    const panel = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, 880, 470, 0x0f172a, 0.98)
      .setStrokeStyle(4, 0xf5a623);

    const header = this.add.text(VIEW_W / 2, 86, 'COMANDI E MOSSE SPECIALI', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '28px',
      color: '#fbbf24',
    }).setOrigin(0.5);

    const ctrlText = this.add.text(
      VIEW_W / 2,
      152,
      `${CONTROLS_HELP.p1}\n${CONTROLS_HELP.p2}\n${CONTROLS_HELP.pad}\n\nTRUCCHI: Doppio tap Avanti/Indietro = SCATTO • Concatena Leggero → Pesante → Special!`,
      {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7.5px',
        color: '#e2e8f0',
        align: 'center',
        lineSpacing: 8,
      }
    ).setOrigin(0.5);

    const nickMoves = this.add.text(104, 224, [
      "NICK — L'HUSTLER",
      '──────────────────────────',
      'F / □ : Jab Veloce (S+F basso)',
      'G / ○ : Bomba di Cannone',
      'S+G   : Spazzata (Atterra!)',
      'R / × : ALLACCIATEVI! (Cinture)',
      'T / R2: PIOGGIA DI EURO',
      'E / △ : SNICKITY SNICK! (Fantasma)',
    ].join('\n'), {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7.5px',
      color: '#fde68a',
      lineSpacing: 11,
    });

    const mystMoves = this.add.text(534, 224, [
      'IL MISTERIOSO — SEGRETAMENTE JUAN',
      '──────────────────────────',
      'F / J : Schiaffo Sterile',
      'G / K : Cartellata da Protesta',
      'Giù+Pesante: Spazzata Birkenstock',
      'R / U : HO SMESSO! (Sigaretta/Bott.)',
      'T / I : RAFFICA DI GUANTI (3 colpi)',
      'E / O : IGIENIZZATO! (Mega-Raggio)',
    ].join('\n'), {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7.5px',
      color: '#bae6fd',
      lineSpacing: 11,
    });

    const closeBtn = this.add.rectangle(VIEW_W / 2, 480, 240, 40, 0xf5a623)
      .setInteractive({ useHandCursor: true });
    const closeLbl = this.add.text(VIEW_W / 2, 480, 'CHIUDI [ESC]', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '11px',
      color: '#0f172a',
    }).setOrigin(0.5);

    closeBtn.on('pointerdown', () => this._closeHelp());
    backdrop.on('pointerdown', () => this._closeHelp());

    container.add([backdrop, panel, header, ctrlText, nickMoves, mystMoves, closeBtn, closeLbl]);
    this.helpModal = container;
  }

  _closeHelp() {
    if (!this.helpModal) return;
    SoundFX.playMenuMove();
    this.helpModal.destroy();
    this.helpModal = null;
  }
}
