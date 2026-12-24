import Phaser from 'phaser';
import { GAME_CONFIG, CHARACTERS } from '../core/Config.js';
import { DIFFICULTY_PRESETS, DIFFICULTY_ORDER } from '../ai/FighterAI.js';
import { SoundFX } from '../audio/SoundFX.js';
import { TouchControls } from '../ui/TouchControls.js';

export class SelectScene extends Phaser.Scene {
  constructor() {
    super({ key: 'SelectScene' });
  }

  init(data) {
    this.mode = data?.mode || '1p'; // '1p' or '2p'
    this.difficulty = data?.difficulty || 'normal';
  }

  create() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    this.cameras.main.setBackgroundColor('#080d1e');
    TouchControls.hide();
    SoundFX.stopBGM();

    // Subtle arcade diagonal grid
    const g = this.add.graphics();
    g.lineStyle(1, 0x1e293b, 0.65);
    for (let x = -VIEW_H; x < VIEW_W + VIEW_H; x += 36) {
      g.lineBetween(x, 0, x + VIEW_H, VIEW_H);
    }

    // Top bar
    this.add.rectangle(VIEW_W / 2, 40, VIEW_W, 80, 0x0f172a, 0.92).setStrokeStyle(2, 0x334155);
    this.add.text(VIEW_W / 2, 26, 'SELECT FIGHTER', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '32px',
      color: '#fbbf24',
      stroke: '#000000',
      strokeThickness: 6,
    }).setOrigin(0.5);

    const modeLabel = this.mode === '1p'
      ? 'MODE: 1P VS CPU  •  CHOOSE FIGHTER & CPU DIFFICULTY  •  ESC BACK'
      : 'MODE: 2P LOCAL VERSUS  •  P1: A/D + SPACE  •  P2: ARROWS + ENTER';
    this.add.text(VIEW_W / 2, 60, modeLabel, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    // Back button (mobile-friendly!)
    const backBtn = this.add.rectangle(70, 40, 114, 42, 0x1e293b)
      .setStrokeStyle(2, 0xf5a623)
      .setInteractive({ useHandCursor: true })
      .setDepth(20);
    this.add.text(70, 40, '◀ BACK', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '10px',
      color: '#fde68a',
    }).setOrigin(0.5).setDepth(21);
    backBtn.on('pointerover', () => backBtn.setFillStyle(0x334155));
    backBtn.on('pointerout', () => backBtn.setFillStyle(0x1e293b));
    backBtn.on('pointerdown', () => {
      if (this.transitioning) return;
      SoundFX.playMenuMove();
      this.scene.start('TitleScene');
    });

    this.roster = ['nick', 'juan'];
    this.p1Idx = 0;
    this.p2Idx = 1;
    this.p1Locked = false;
    this.p2Locked = this.mode === '1p';
    this.transitioning = false;

    // Two large Vibe Fighter-style portrait cards
    this.cards = this.roster.map((charId, idx) => {
      const charDef = CHARACTERS[charId];
      const cx = idx === 0 ? VIEW_W / 2 - 210 : VIEW_W / 2 + 210;
      const cy = 266;
      const cardW = 350;
      const cardH = 336;

      const cardBg = this.add.rectangle(cx, cy, cardW, cardH, 0x0f172a, 0.96)
        .setStrokeStyle(4, charDef.accentColor)
        .setInteractive({ useHandCursor: true });

      const portrait = this.add.image(cx, cy - 66, charDef.portraitKey)
        .setDisplaySize(176, 176);
      const portraitFrame = this.add.rectangle(cx, cy - 66, 182, 182, 0x000000, 0)
        .setStrokeStyle(3, 0xe2e8f0);

      this.add.text(cx, cy + 44, charDef.name, {
        fontFamily: '"Russo One", sans-serif',
        fontSize: '28px',
        color: charDef.accentHex,
        stroke: '#000000',
        strokeThickness: 5,
      }).setOrigin(0.5);

      this.add.text(cx, cy + 70, charDef.title, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '9px',
        color: '#e2e8f0',
      }).setOrigin(0.5);

      this.add.text(cx, cy + 116, [
        `SP1: ${charDef.special1Name}`,
        `SP2: ${charDef.special2Name}`,
        `SUP: ${charDef.superName}`,
      ].join('\n'), {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '8px',
        color: '#cbd5e1',
        align: 'center',
        lineSpacing: 8,
      }).setOrigin(0.5);

      const p1Badge = this.add.rectangle(cx - 122, cy - 142, 74, 28, 0x06b6d4).setStrokeStyle(2, 0xffffff);
      const p1BadgeTxt = this.add.text(cx - 122, cy - 142, 'P1', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '12px',
        color: '#020617',
      }).setOrigin(0.5);

      const p2Badge = this.add.rectangle(cx + 122, cy - 142, 74, 28, 0xf43f5e).setStrokeStyle(2, 0xffffff);
      const p2BadgeTxt = this.add.text(cx + 122, cy - 142, this.mode === '1p' ? 'CPU' : 'P2', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '11px',
        color: '#ffffff',
      }).setOrigin(0.5);

      cardBg.on('pointerover', () => {
        if (this.transitioning) return;
        if (!this.p1Locked) {
          this.p1Idx = idx;
          if (this.mode === '1p') this.p2Idx = 1 - idx;
          SoundFX.playMenuMove();
          this._refreshCards();
        } else if (this.mode === '2p' && !this.p2Locked) {
          this.p2Idx = idx;
          SoundFX.playMenuMove();
          this._refreshCards();
        }
      });

      cardBg.on('pointerdown', () => {
        if (this.transitioning) return;
        SoundFX.ensureContext();
        if (this.mode === '1p') {
          // On touch/click in 1P, tapping selects your fighter (tap START FIGHT or tap same card twice to launch)
          if (this.p1Idx === idx) {
            this._lockP1();
          } else {
            this.p1Idx = idx;
            this.p2Idx = 1 - idx;
            SoundFX.playMenuMove();
            this._refreshCards();
          }
        } else if (!this.p1Locked) {
          this.p1Idx = idx;
          this._lockP1();
        } else if (!this.p2Locked) {
          this.p2Idx = idx;
          this._lockP2();
        }
      });

      return {
        charId,
        cardBg,
        portrait,
        portraitFrame,
        p1Badge,
        p1BadgeTxt,
        p2Badge,
        p2BadgeTxt,
      };
    });

    // Center VS emblem
    this.add.text(VIEW_W / 2, 260, 'VS', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '46px',
      color: '#f43f5e',
      stroke: '#000000',
      strokeThickness: 8,
    }).setOrigin(0.5).setDepth(5);

    // ── 4 CPU Difficulty Pills (1P mode) ─────────────────────────────────────
    this.diffPills = [];
    if (this.mode === '1p') {
      this.add.text(VIEW_W / 2, 458, 'CPU DIFFICULTY', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '9px',
        color: '#94a3b8',
      }).setOrigin(0.5);

      const pillW = 116;
      const gap = 12;
      const totalW = DIFFICULTY_ORDER.length * pillW + (DIFFICULTY_ORDER.length - 1) * gap;
      const startX = VIEW_W / 2 - totalW / 2 + pillW / 2;

      this.diffPills = DIFFICULTY_ORDER.map((id, i) => {
        const preset = DIFFICULTY_PRESETS[id];
        const px = startX + i * (pillW + gap);
        const py = 486;

        const rect = this.add.rectangle(px, py, pillW, 34, 0x0f172a)
          .setStrokeStyle(2, 0x475569)
          .setInteractive({ useHandCursor: true });
        const txt = this.add.text(px, py, preset.label, {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '10px',
          color: '#cbd5e1',
        }).setOrigin(0.5);

        rect.on('pointerdown', () => {
          if (this.transitioning) return;
          SoundFX.ensureContext();
          SoundFX.playMenuMove();
          this.difficulty = id;
          this._refreshDifficultyPills();
        });

        return { id, preset, rect, txt };
      });
      this._refreshDifficultyPills();
    }

    // START FIGHT CTA button
    const btnY = this.mode === '1p' ? 540 : 512;
    this.fightBtn = this.add.rectangle(VIEW_W / 2, btnY, 280, 44, 0xf5a623)
      .setStrokeStyle(3, 0xffffff)
      .setInteractive({ useHandCursor: true });
    this.fightBtnTxt = this.add.text(VIEW_W / 2, btnY, 'START FIGHT ▶', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '13px',
      color: '#0f172a',
    }).setOrigin(0.5);

    this.fightBtn.on('pointerdown', () => {
      if (this.transitioning) return;
      SoundFX.ensureContext();
      this.p1Locked = true;
      this.p2Locked = true;
      SoundFX.playMenuSelect();
      this._launchMatch();
    });

    // Keyboard controls
    this.input.keyboard.on('keydown-A', () => this._moveP1(-1));
    this.input.keyboard.on('keydown-D', () => this._moveP1(1));
    this.input.keyboard.on('keydown-W', () => this._cycleDifficulty(-1));
    this.input.keyboard.on('keydown-S', () => this._cycleDifficulty(1));
    this.input.keyboard.on('keydown-UP', () => this._cycleDifficulty(-1));
    this.input.keyboard.on('keydown-DOWN', () => this._cycleDifficulty(1));
    this.input.keyboard.on('keydown-F', () => this._lockP1());
    this.input.keyboard.on('keydown-SPACE', () => this._lockP1());

    this.input.keyboard.on('keydown-LEFT', () => {
      if (this.mode === '1p') this._moveP1(-1);
      else this._moveP2(-1);
    });
    this.input.keyboard.on('keydown-RIGHT', () => {
      if (this.mode === '1p') this._moveP1(1);
      else this._moveP2(1);
    });
    this.input.keyboard.on('keydown-ENTER', () => {
      if (this.mode === '1p') this._lockP1();
      else if (!this.p1Locked) this._lockP1();
      else this._lockP2();
    });
    this.input.keyboard.on('keydown-COMMA', () => {
      if (this.mode === '2p') this._lockP2();
    });

    this.input.keyboard.on('keydown-ESC', () => {
      if (this.transitioning) return;
      SoundFX.playMenuMove();
      if (this.mode === '2p' && this.p1Locked && !this.p2Locked) {
        this.p1Locked = false;
        this._refreshCards();
      } else {
        this.scene.start('TitleScene');
      }
    });

    this._refreshCards();
    this.cameras.main.fadeIn(220, 0, 0, 0);
  }

  _cycleDifficulty(dir) {
    if (this.mode !== '1p' || this.transitioning) return;
    const idx = DIFFICULTY_ORDER.indexOf(this.difficulty);
    this.difficulty = DIFFICULTY_ORDER[(idx + dir + DIFFICULTY_ORDER.length) % DIFFICULTY_ORDER.length];
    SoundFX.playMenuMove();
    this._refreshDifficultyPills();
  }

  _refreshDifficultyPills() {
    this.diffPills.forEach(({ id, preset, rect, txt }) => {
      const active = id === this.difficulty;
      rect.setFillStyle(active ? preset.colorInt : 0x0f172a, active ? 1 : 0.92);
      rect.setStrokeStyle(active ? 3 : 2, active ? 0xffffff : preset.colorInt);
      txt.setColor(active ? '#020617' : preset.color);
    });
  }

  _moveP1(dir) {
    if (this.p1Locked || this.transitioning) return;
    this.p1Idx = (this.p1Idx + dir + this.roster.length) % this.roster.length;
    if (this.mode === '1p') this.p2Idx = 1 - this.p1Idx;
    SoundFX.playMenuMove();
    this._refreshCards();
  }

  _moveP2(dir) {
    if (this.p2Locked || this.transitioning) return;
    this.p2Idx = (this.p2Idx + dir + this.roster.length) % this.roster.length;
    SoundFX.playMenuMove();
    this._refreshCards();
  }

  _lockP1() {
    if (this.p1Locked || this.transitioning) return;
    this.p1Locked = true;
    SoundFX.playMenuSelect();
    this._refreshCards();
    if (this.p2Locked) {
      this._launchMatch();
    }
  }

  _lockP2() {
    if (this.p2Locked || this.transitioning) return;
    this.p2Locked = true;
    SoundFX.playMenuSelect();
    this._refreshCards();
    if (this.p1Locked) {
      this._launchMatch();
    }
  }

  _refreshCards() {
    this.cards.forEach((c, idx) => {
      const hasP1 = this.p1Idx === idx;
      const hasP2 = this.p2Idx === idx;
      c.p1Badge.setVisible(hasP1);
      c.p1BadgeTxt.setVisible(hasP1);
      c.p1BadgeTxt.setText(this.p1Locked ? 'P1 ✓' : 'P1');

      c.p2Badge.setVisible(hasP2);
      c.p2BadgeTxt.setVisible(hasP2);
      c.p2BadgeTxt.setText(this.mode === '1p' ? 'CPU' : this.p2Locked ? 'P2 ✓' : 'P2');

      let borderColor = 0x334155;
      if (hasP1 && hasP2) borderColor = 0xfbbf24;
      else if (hasP1) borderColor = 0x06b6d4;
      else if (hasP2) borderColor = 0xf43f5e;
      c.cardBg.setStrokeStyle(hasP1 || hasP2 ? 5 : 2, borderColor);
    });
  }

  _launchMatch() {
    if (this.transitioning) return;
    this.transitioning = true;
    const p1Char = this.roster[this.p1Idx];
    const p2Char = this.roster[this.p2Idx];

    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, 138, 0x020617, 0.94)
      .setStrokeStyle(4, 0xfbbf24)
      .setDepth(40);
    this.add.text(VIEW_W / 2, VIEW_H / 2 - 12, `${CHARACTERS[p1Char].name}  VS  ${CHARACTERS[p2Char].name}`, {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '46px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 8,
    }).setOrigin(0.5).setDepth(41);

    if (this.mode === '1p') {
      const preset = DIFFICULTY_PRESETS[this.difficulty] || DIFFICULTY_PRESETS.normal;
      this.add.text(VIEW_W / 2, VIEW_H / 2 + 34, `CPU DIFFICULTY: ${preset.label}`, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '12px',
        color: preset.color,
      }).setOrigin(0.5).setDepth(41);
    }

    this.time.delayedCall(620, () => {
      this.cameras.main.fadeOut(220, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('FightScene', {
          mode: this.mode,
          p1Char,
          p2Char,
          difficulty: this.difficulty,
        });
      });
    });
  }
}
