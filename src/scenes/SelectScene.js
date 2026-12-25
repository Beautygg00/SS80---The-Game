import Phaser from 'phaser';
import { GAME_CONFIG, CHARACTERS, ROSTER_ORDER, STAGES, STAGE_ORDER } from '../core/Config.js';
import { DIFFICULTY_PRESETS, DIFFICULTY_ORDER } from '../ai/FighterAI.js';
import { SoundFX } from '../audio/SoundFX.js';
import { TouchControls } from '../ui/TouchControls.js';
import { GamepadReader } from '../input/GamepadHelper.js';

const STAT_DEFS = [
  { key: 'hp', label: 'VITA', color: 0x22c55e },
  { key: 'str', label: 'FORZ', color: 0xef4444 },
  { key: 'spd', label: 'VELO', color: 0x38bdf8 },
  { key: 'meter', label: 'CARC', color: 0xfacc15 },
];

export class SelectScene extends Phaser.Scene {
  constructor() {
    super({ key: 'SelectScene' });
  }

  init(data) {
    this.mode = data?.mode || '1p'; // '1p' or '2p'
    this.difficulty = data?.difficulty || 'normal';
    this.stageId = data?.stageId || 'fly';
  }

  create() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    this.cameras.main.setBackgroundColor('#080d1e');
    TouchControls.hide();
    SoundFX.startMenuBGM('select');

    // Subtle arcade diagonal grid
    const g = this.add.graphics();
    g.lineStyle(1, 0x1e293b, 0.65);
    for (let x = -VIEW_H; x < VIEW_W + VIEW_H; x += 36) {
      g.lineBetween(x, 0, x + VIEW_H, VIEW_H);
    }

    // Top bar
    this.add.rectangle(VIEW_W / 2, 34, VIEW_W, 68, 0x0f172a, 0.94).setStrokeStyle(2, 0x334155);
    this.add.text(VIEW_W / 2, 22, 'SCEGLI IL LOTTATORE', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '28px',
      color: '#fbbf24',
      stroke: '#000000',
      strokeThickness: 6,
    }).setOrigin(0.5);

    const modeLabel = this.mode === '1p'
      ? '1G VS CPU  •  WASD/PAD: SCEGLI  •  Q / L1-R1: ARENA  •  INVIO / ×: CONFERMA'
      : '2G LOCALE  •  G1: WASD+SPAZIO  •  G2: FRECCE+INVIO  •  Q: ARENA';
    this.add.text(VIEW_W / 2, 51, modeLabel, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    // Back button
    const backBtn = this.add.rectangle(74, 34, 124, 36, 0x1e293b)
      .setStrokeStyle(2, 0xf5a623)
      .setInteractive({ useHandCursor: true })
      .setDepth(20);
    this.add.text(74, 34, '◀ INDIETRO', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8.5px',
      color: '#fde68a',
    }).setOrigin(0.5).setDepth(21);
    backBtn.on('pointerover', () => backBtn.setFillStyle(0x334155));
    backBtn.on('pointerout', () => backBtn.setFillStyle(0x1e293b));
    backBtn.on('pointerdown', () => {
      if (this.transitioning) return;
      SoundFX.playMenuMove();
      this.scene.start('TitleScene');
    });

    this.roster = ROSTER_ORDER;
    this.p1Idx = 0;
    this.p2Idx = 1;
    this.p1Locked = false;
    this.p2Locked = false; // In 1P, user can pick opponent too or click COMBATTI directly!
    this.transitioning = false;

    // ── Left & Right Fighter Preview Panels (P1 on Left, P2/CPU on Right) ────
    this.p1Panel = this._buildPreviewPanel(186, 254, 'G1', 0x06b6d4, '#020617');
    this.p2Panel = this._buildPreviewPanel(VIEW_W - 186, 254, this.mode === '1p' ? 'CPU' : 'G2', 0xf43f5e, '#ffffff');

    // ── Center Arcade Roster Grid (2 columns x N rows — scales cleanly to 10!) ─
    this.gridCols = 2;
    const tileW = 112;
    const tileH = 104;
    const gapX = 12;
    const gapY = 10;
    const rows = Math.ceil(this.roster.length / this.gridCols);
    const gridTotalH = rows * tileH + (rows - 1) * gapY;
    const gridStartY = 254 - gridTotalH / 2 + tileH / 2;

    this.tiles = this.roster.map((charId, idx) => {
      const charDef = CHARACTERS[charId];
      const col = idx % this.gridCols;
      const row = Math.floor(idx / this.gridCols);
      const tx = VIEW_W / 2 + (col === 0 ? -(tileW / 2 + gapX / 2) : (tileW / 2 + gapX / 2));
      const ty = gridStartY + row * (tileH + gapY);

      const bg = this.add.rectangle(tx, ty, tileW, tileH, 0x0f172a, 0.96)
        .setStrokeStyle(3, 0x334155)
        .setInteractive({ useHandCursor: true });

      const thumb = this.add.image(tx, ty - 10, charDef.portraitKey)
        .setDisplaySize(78, 78);

      const nameStrip = this.add.rectangle(tx, ty + 40, tileW - 4, 20, 0x020617, 0.92);
      const nameTxt = this.add.text(tx, ty + 40, charDef.name, {
        fontFamily: '"Russo One", sans-serif',
        fontSize: charDef.name.length > 9 ? '11.5px' : '14px',
        color: charDef.accentHex,
      }).setOrigin(0.5);

      const p1Tag = this.add.rectangle(tx - 38, ty - 40, 30, 17, 0x06b6d4).setStrokeStyle(1.5, 0xffffff).setDepth(8);
      const p1TagTxt = this.add.text(tx - 38, ty - 40, 'G1', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7px',
        color: '#020617',
      }).setOrigin(0.5).setDepth(9);

      const p2Tag = this.add.rectangle(tx + 36, ty - 40, 34, 17, 0xf43f5e).setStrokeStyle(1.5, 0xffffff).setDepth(8);
      const p2TagTxt = this.add.text(tx + 36, ty - 40, this.mode === '1p' ? 'CPU' : 'G2', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '6.5px',
        color: '#ffffff',
      }).setOrigin(0.5).setDepth(9);

      bg.on('pointerover', () => {
        if (this.transitioning) return;
        if (!this.p1Locked) {
          if (this.p1Idx !== idx) {
            this.p1Idx = idx;
            SoundFX.playMenuMove();
            this._refreshAll();
          }
        } else if (!this.p2Locked) {
          if (this.p2Idx !== idx) {
            this.p2Idx = idx;
            SoundFX.playMenuMove();
            this._refreshAll();
          }
        }
      });

      bg.on('pointerdown', () => {
        if (this.transitioning) return;
        SoundFX.ensureContext();
        if (!this.p1Locked) {
          this.p1Idx = idx;
          if (this.mode === '1p' && this.p2Idx === idx) {
            this.p2Idx = (idx + 1) % this.roster.length;
          }
          this._lockP1();
        } else if (!this.p2Locked) {
          this.p2Idx = idx;
          this._lockP2();
        }
      });

      return { charId, bg, thumb, nameStrip, nameTxt, p1Tag, p1TagTxt, p2Tag, p2TagTxt };
    });

    // ── Bottom Strip: Arena Selector + CPU Difficulty + START FIGHT ──────────
    const controlsY = 468;
    const arenaX = this.mode === '1p' ? 222 : VIEW_W / 2;

    this.add.text(arenaX, controlsY - 24, 'ARENA [Q]', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    this.stagePills = STAGE_ORDER.map((sid, i) => {
      const st = STAGES[sid];
      const px = arenaX - 92 + i * 184;
      const rect = this.add.rectangle(px, controlsY + 2, 172, 32, 0x0f172a)
        .setStrokeStyle(2, 0x475569)
        .setInteractive({ useHandCursor: true });
      const txt = this.add.text(px, controlsY + 2, st.name, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '9.5px',
        color: '#cbd5e1',
      }).setOrigin(0.5);

      rect.on('pointerdown', () => {
        if (this.transitioning) return;
        SoundFX.ensureContext();
        SoundFX.playMenuMove();
        this.stageId = sid;
        this._refreshStagePills();
      });

      return { id: sid, st, rect, txt };
    });
    this._refreshStagePills();

    this.diffPills = [];
    if (this.mode === '1p') {
      const diffCenterX = 742;
      this.add.text(diffCenterX, controlsY - 24, 'DIFFICOLTÀ CPU [1-4]', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '8px',
        color: '#94a3b8',
      }).setOrigin(0.5);

      const pillW = 108;
      const gap = 8;
      const totalW = DIFFICULTY_ORDER.length * pillW + (DIFFICULTY_ORDER.length - 1) * gap;
      const startX = diffCenterX - totalW / 2 + pillW / 2;

      this.diffPills = DIFFICULTY_ORDER.map((id, i) => {
        const preset = DIFFICULTY_PRESETS[id];
        const px = startX + i * (pillW + gap);
        const py = controlsY + 2;

        const rect = this.add.rectangle(px, py, pillW, 32, 0x0f172a)
          .setStrokeStyle(2, 0x475569)
          .setInteractive({ useHandCursor: true });
        const txt = this.add.text(px, py, preset.label, {
          fontFamily: '"Press Start 2P", monospace',
          fontSize: '8.5px',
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
    const btnY = 534;
    this.fightBtn = this.add.rectangle(VIEW_W / 2, btnY, 310, 44, 0xf5a623)
      .setStrokeStyle(3, 0xffffff)
      .setInteractive({ useHandCursor: true });
    this.fightBtnTxt = this.add.text(VIEW_W / 2, btnY, 'COMBATTI ▶', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '13.5px',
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

    // Keyboard controls (grid navigation for P1 & P2!)
    this.input.keyboard.on('keydown-A', () => this._moveActive(-1, 'p1'));
    this.input.keyboard.on('keydown-D', () => this._moveActive(1, 'p1'));
    this.input.keyboard.on('keydown-W', () => this._moveActive(-this.gridCols, 'p1'));
    this.input.keyboard.on('keydown-S', () => this._moveActive(this.gridCols, 'p1'));
    this.input.keyboard.on('keydown-Q', () => this._cycleStage());
    this.input.keyboard.on('keydown-ONE', () => this._setDiff(0));
    this.input.keyboard.on('keydown-TWO', () => this._setDiff(1));
    this.input.keyboard.on('keydown-THREE', () => this._setDiff(2));
    this.input.keyboard.on('keydown-FOUR', () => this._setDiff(3));
    this.input.keyboard.on('keydown-F', () => this._confirmP1OrP2());
    this.input.keyboard.on('keydown-SPACE', () => this._confirmP1OrP2());

    this.input.keyboard.on('keydown-LEFT', () => this._moveActive(-1, this.mode === '2p' ? 'p2' : 'p1'));
    this.input.keyboard.on('keydown-RIGHT', () => this._moveActive(1, this.mode === '2p' ? 'p2' : 'p1'));
    this.input.keyboard.on('keydown-UP', () => this._moveActive(-this.gridCols, this.mode === '2p' ? 'p2' : 'p1'));
    this.input.keyboard.on('keydown-DOWN', () => this._moveActive(this.gridCols, this.mode === '2p' ? 'p2' : 'p1'));
    this.input.keyboard.on('keydown-ENTER', () => {
      if (!this.p1Locked) this._lockP1();
      else this._lockP2();
    });
    this.input.keyboard.on('keydown-COMMA', () => {
      if (this.mode === '2p') this._lockP2();
    });

    this.input.keyboard.on('keydown-ESC', () => {
      if (this.transitioning) return;
      SoundFX.playMenuMove();
      if (this.p1Locked && !this.p2Locked) {
        this.p1Locked = false;
        this._refreshAll();
      } else {
        this.scene.start('TitleScene');
      }
    });

    this.padReader = new GamepadReader();
    this._refreshAll();
    this.cameras.main.fadeIn(220, 0, 0, 0);
  }

  _buildPreviewPanel(cx, cy, badgeLabel, badgeColor, badgeTxtColor) {
    const w = 342;
    const h = 344;
    const bg = this.add.rectangle(cx, cy, w, h, 0x0f172a, 0.96).setStrokeStyle(3.5, badgeColor);

    const badge = this.add.rectangle(cx - w / 2 + 44, cy - h / 2, 74, 24, badgeColor).setStrokeStyle(2, 0xffffff).setDepth(6);
    const badgeTxt = this.add.text(cx - w / 2 + 44, cy - h / 2, badgeLabel, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '9.5px',
      color: badgeTxtColor,
    }).setOrigin(0.5).setDepth(7);

    const px = cx - 96;
    const py = cy - 86;
    const portrait = this.add.image(px, py, 'nick_portrait').setDisplaySize(116, 116);
    this.add.rectangle(px, py, 122, 122, 0x000000, 0).setStrokeStyle(2.5, 0xe2e8f0);

    const infoX = cx - 26;
    const nameTxt = this.add.text(infoX, cy - 134, '', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '21px',
      color: '#fbbf24',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0, 0.5);

    const titleTxt = this.add.text(infoX, cy - 112, '', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '6.5px',
      color: '#e2e8f0',
      wordWrap: { width: 184 },
    }).setOrigin(0, 0.5);

    const statBars = STAT_DEFS.map((sd, sIdx) => {
      const sy = cy - 86 + sIdx * 20;
      this.add.text(infoX, sy, sd.label, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7px',
        color: '#94a3b8',
      }).setOrigin(0, 0.5);

      const barX = infoX + 42;
      const barW = 114;
      this.add.rectangle(barX + barW / 2, sy, barW, 10, 0x1e293b).setStrokeStyle(1, 0x475569);
      const fill = this.add.rectangle(barX, sy, 50, 7, sd.color).setOrigin(0, 0.5);
      const num = this.add.text(barX + barW + 6, sy, '5', {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7px',
        color: '#f8fafc',
      }).setOrigin(0, 0.5);
      return { key: sd.key, barW, fill, num };
    });

    const bioTxt = this.add.text(cx, cy + 28, '', {
      fontFamily: 'sans-serif',
      fontSize: '12px',
      color: '#cbd5e1',
      align: 'center',
      wordWrap: { width: w - 26 },
      lineSpacing: 3,
    }).setOrigin(0.5);

    this.add.rectangle(cx, cy + 120, w - 22, 80, 0x070d1f, 0.92).setStrokeStyle(1.5, 0x334155);
    const movesTxt = this.add.text(cx, cy + 120, '', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '6.5px',
      color: '#e2e8f0',
      align: 'center',
      lineSpacing: 8,
    }).setOrigin(0.5);

    return { bg, badge, badgeTxt, portrait, nameTxt, titleTxt, statBars, bioTxt, movesTxt };
  }

  _updatePreviewPanel(panel, charId, labelText, isLocked) {
    const ch = CHARACTERS[charId];
    if (!ch) return;
    panel.bg.setStrokeStyle(isLocked ? 5 : 3.5, isLocked ? 0xfbbf24 : ch.accentColor);
    panel.badgeTxt.setText(isLocked ? `${labelText} ✓` : labelText);
    panel.portrait.setTexture(ch.portraitKey).setDisplaySize(116, 116);
    panel.nameTxt.setText(ch.name).setColor(ch.accentHex);
    panel.titleTxt.setText(ch.title);
    panel.statBars.forEach((sb) => {
      const val = ch.stats[sb.key] ?? 5;
      sb.fill.width = Math.max(4, Math.round((sb.barW - 2) * (val / 10)));
      sb.num.setText(String(val));
    });
    panel.bioTxt.setText(ch.bio);
    panel.movesTxt.setText([
      `PESANTE: ${ch.heavyName}`,
      `SP1: ${ch.special1Name}`,
      `SP2: ${ch.special2Name}`,
      `SUPER: ${ch.superName}`,
    ].join('\n'));
  }

  update() {
    if (this.transitioning) return;
    const p1 = this.padReader.read(this, 0);
    const p2 = this.padReader.read(this, 1);

    if (p1.connected) {
      if (p1.leftJustPressed) this._moveActive(-1, 'p1');
      if (p1.rightJustPressed) this._moveActive(1, 'p1');
      if (p1.upJustPressed) this._moveActive(-this.gridCols, 'p1');
      if (p1.downJustPressed) this._moveActive(this.gridCols, 'p1');
      if (p1.stageJustPressed) this._cycleStage();
      if (p1.confirmJustPressed) this._confirmP1OrP2();
      if (p1.backJustPressed) {
        SoundFX.playMenuMove();
        if (this.p1Locked && !this.p2Locked) {
          this.p1Locked = false;
          this._refreshAll();
        } else {
          this.scene.start('TitleScene');
        }
      }
    }

    if (this.mode === '2p' && p2.connected) {
      if (p2.leftJustPressed) this._moveActive(-1, 'p2');
      if (p2.rightJustPressed) this._moveActive(1, 'p2');
      if (p2.upJustPressed) this._moveActive(-this.gridCols, 'p2');
      if (p2.downJustPressed) this._moveActive(this.gridCols, 'p2');
      if (p2.stageJustPressed) this._cycleStage();
      if (p2.confirmJustPressed) this._lockP2();
      if (p2.backJustPressed && this.p2Locked) {
        this.p2Locked = false;
        SoundFX.playMenuMove();
        this._refreshAll();
      }
    }
  }

  _setDiff(idx) {
    if (this.mode !== '1p' || this.transitioning) return;
    if (DIFFICULTY_ORDER[idx]) {
      this.difficulty = DIFFICULTY_ORDER[idx];
      SoundFX.playMenuMove();
      this._refreshDifficultyPills();
    }
  }

  _cycleStage() {
    if (this.transitioning) return;
    const idx = STAGE_ORDER.indexOf(this.stageId);
    this.stageId = STAGE_ORDER[(idx + 1) % STAGE_ORDER.length];
    SoundFX.playMenuMove();
    this._refreshStagePills();
  }

  _refreshStagePills() {
    this.stagePills.forEach(({ id, st, rect, txt }) => {
      const active = id === this.stageId;
      rect.setFillStyle(active ? st.accentColor : 0x0f172a, active ? 1 : 0.92);
      rect.setStrokeStyle(active ? 3 : 2, active ? 0xffffff : st.accentColor);
      txt.setColor(active ? '#020617' : st.accentHex);
    });
  }

  _refreshDifficultyPills() {
    this.diffPills.forEach(({ id, preset, rect, txt }) => {
      const active = id === this.difficulty;
      rect.setFillStyle(active ? preset.colorInt : 0x0f172a, active ? 1 : 0.92);
      rect.setStrokeStyle(active ? 3 : 2, active ? 0xffffff : preset.colorInt);
      txt.setColor(active ? '#020617' : preset.color);
    });
  }

  _moveActive(delta, who) {
    if (this.transitioning) return;
    const n = this.roster.length;
    if (who === 'p1') {
      if (!this.p1Locked) {
        this.p1Idx = (this.p1Idx + delta + n) % n;
        SoundFX.playMenuMove();
        this._refreshAll();
      } else if (this.mode === '1p' && !this.p2Locked) {
        this.p2Idx = (this.p2Idx + delta + n) % n;
        SoundFX.playMenuMove();
        this._refreshAll();
      }
    } else if (who === 'p2' && !this.p2Locked) {
      this.p2Idx = (this.p2Idx + delta + n) % n;
      SoundFX.playMenuMove();
      this._refreshAll();
    }
  }

  _confirmP1OrP2() {
    if (!this.p1Locked) this._lockP1();
    else if (!this.p2Locked) this._lockP2();
  }

  _lockP1() {
    if (this.p1Locked || this.transitioning) return;
    this.p1Locked = true;
    SoundFX.playMenuSelect();
    this._refreshAll();
    if (this.p2Locked) {
      this._launchMatch();
    }
  }

  _lockP2() {
    if (this.p2Locked || this.transitioning) return;
    this.p2Locked = true;
    SoundFX.playMenuSelect();
    this._refreshAll();
    if (this.p1Locked) {
      this._launchMatch();
    }
  }

  _refreshAll() {
    const p1Char = this.roster[this.p1Idx];
    const p2Char = this.roster[this.p2Idx];

    this._updatePreviewPanel(this.p1Panel, p1Char, 'G1', this.p1Locked);
    this._updatePreviewPanel(this.p2Panel, p2Char, this.mode === '1p' ? 'CPU' : 'G2', this.p2Locked);

    this.tiles.forEach((t, idx) => {
      const hasP1 = this.p1Idx === idx;
      const hasP2 = this.p2Idx === idx;
      t.p1Tag.setVisible(hasP1);
      t.p1TagTxt.setVisible(hasP1);
      t.p1TagTxt.setText(this.p1Locked ? 'G1✓' : 'G1');

      t.p2Tag.setVisible(hasP2);
      t.p2TagTxt.setVisible(hasP2);
      t.p2TagTxt.setText(this.mode === '1p' ? (this.p2Locked ? 'CPU✓' : 'CPU') : (this.p2Locked ? 'G2✓' : 'G2'));

      let border = 0x334155;
      if (hasP1 && hasP2) border = 0xfbbf24;
      else if (hasP1) border = 0x06b6d4;
      else if (hasP2) border = 0xf43f5e;
      t.bg.setStrokeStyle(hasP1 || hasP2 ? 4 : 2, border);
    });

    if (this.fightBtnTxt) {
      if (!this.p1Locked) this.fightBtnTxt.setText('COMBATTI SUBITO ▶');
      else if (!this.p2Locked) this.fightBtnTxt.setText(this.mode === '1p' ? 'SCEGLI AVVERSARIO ▶' : 'CONFERMA G2 ▶');
      else this.fightBtnTxt.setText('VIA ALLA SFIDA ▶');
    }
  }

  _launchMatch() {
    if (this.transitioning) return;
    this.transitioning = true;
    const p1Char = this.roster[this.p1Idx];
    const p2Char = this.roster[this.p2Idx];
    const stageDef = STAGES[this.stageId] || STAGES.fly;

    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, 152, 0x020617, 0.95)
      .setStrokeStyle(4, 0xfbbf24)
      .setDepth(40);
    this.add.text(VIEW_W / 2, VIEW_H / 2 - 20, `${CHARACTERS[p1Char].name}  VS  ${CHARACTERS[p2Char].name}`, {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '42px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 8,
    }).setOrigin(0.5).setDepth(41);

    const subInfo = this.mode === '1p'
      ? `ARENA: ${stageDef.name}  •  CPU: ${(DIFFICULTY_PRESETS[this.difficulty] || DIFFICULTY_PRESETS.normal).label}`
      : `ARENA: ${stageDef.name}`;
    this.add.text(VIEW_W / 2, VIEW_H / 2 + 32, subInfo, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '11px',
      color: stageDef.accentHex,
    }).setOrigin(0.5).setDepth(41);

    this.time.delayedCall(680, () => {
      this.cameras.main.fadeOut(220, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('FightScene', {
          mode: this.mode,
          p1Char,
          p2Char,
          difficulty: this.difficulty,
          stageId: this.stageId,
        });
      });
    });
  }
}
