import Phaser from 'phaser';
import { GAME_CONFIG, CHARACTERS, ROSTER_ORDER } from '../core/Config.js';
import { SoundFX } from '../audio/SoundFX.js';
import { TouchControls } from '../ui/TouchControls.js';
import { GamepadReader } from '../input/GamepadHelper.js';
import { ControlsModal } from '../ui/ControlsModal.js';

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

    // Animated showcase pair facing off on Title Screen!
    const leftId = ROSTER_ORDER[Phaser.Math.Between(0, ROSTER_ORDER.length - 1)];
    const rightCandidates = ROSTER_ORDER.filter((id) => id !== leftId);
    const rightId = rightCandidates[Phaser.Math.Between(0, rightCandidates.length - 1)];

    const leftSprite = this.add.sprite(185, 506, CHARACTERS[leftId].spriteKey, 0)
      .setOrigin(116 / 256, 248 / 256)
      .setScale(1.18);
    leftSprite.play(`${leftId}_idle`);

    const rightSprite = this.add.sprite(VIEW_W - 185, 506, CHARACTERS[rightId].spriteKey, 0)
      .setOrigin((256 - 116) / 256, 248 / 256)
      .setFlipX(true)
      .setScale(1.18);
    rightSprite.play(`${rightId}_idle`);

    // Shadows
    this.add.ellipse(185, 512, 130, 22, 0x000000, 0.55).setDepth(1);
    this.add.ellipse(VIEW_W - 185, 512, 130, 22, 0x000000, 0.55).setDepth(1);
    leftSprite.setDepth(2);
    rightSprite.setDepth(2);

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
    this.add.text(VIEW_W / 2, 200, `${ROSTER_ORDER.length} LOTTATORI  •  AL FLY  •  EDIZIONE ARCADE`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '9px',
      color: '#fde68a',
    }).setOrigin(0.5).setDepth(6);

    // Menu buttons
    this.selectedIndex = 0;
    this.menuItems = [
      { label: '1G  VS  CPU', mode: '1p', color: 0x38bdf8 },
      { label: '2G  SFIDA LOCALE', mode: '2p', color: 0xf5a623 },
      { label: 'COMANDI', mode: 'help', color: 0x38bdf8 },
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
    this.input.keyboard.on('keydown-LEFT', () => {
      if (this.helpModal) { SoundFX.playMenuMove(); this.helpModal.toggleTab(); }
    });
    this.input.keyboard.on('keydown-RIGHT', () => {
      if (this.helpModal) { SoundFX.playMenuMove(); this.helpModal.toggleTab(); }
    });
    this.input.keyboard.on('keydown-A', () => {
      if (this.helpModal) { SoundFX.playMenuMove(); this.helpModal.toggleTab(); }
    });
    this.input.keyboard.on('keydown-D', () => {
      if (this.helpModal) { SoundFX.playMenuMove(); this.helpModal.toggleTab(); }
    });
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
    if (this.helpModal) {
      if (p1.leftJustPressed || p1.rightJustPressed || p1.stageJustPressed) {
        SoundFX.playMenuMove();
        this.helpModal.toggleTab();
      }
      if (p1.backJustPressed || p1.confirmJustPressed) {
        this._closeHelp();
      }
      return;
    }
    if (p1.upJustPressed) this._moveMenu(-1);
    if (p1.downJustPressed) this._moveMenu(1);
    if (p1.confirmJustPressed) this._confirmSelection();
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
    if (this.helpModal) return;
    this.helpModal = new ControlsModal(this, () => {
      this.helpModal = null;
    });
  }

  _closeHelp() {
    if (!this.helpModal) return;
    this.helpModal.close();
  }
}
