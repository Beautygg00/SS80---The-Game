import Phaser from 'phaser';
import { GAME_CONFIG, CHARACTERS, CONTROLS_HELP } from '../core/Config.js';
import { Fighter } from '../entities/Fighter.js';
import { Projectile } from '../entities/Projectile.js';
import { FighterAI, DIFFICULTY_PRESETS } from '../ai/FighterAI.js';
import { SoundFX } from '../audio/SoundFX.js';
import { TouchControls } from '../ui/TouchControls.js';

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class FightScene extends Phaser.Scene {
  constructor() {
    super({ key: 'FightScene' });
  }

  init(data) {
    this.mode = data?.mode || '1p';
    this.p1CharId = data?.p1Char || 'nick';
    this.p2CharId = data?.p2Char || 'juan';
    this.difficulty = data?.difficulty || 'normal';
  }

  create() {
    const { VIEW_W, VIEW_H, STAGE_W } = GAME_CONFIG;

    // ── Stage Backdrop ───────────────────────────────────────────────────────
    this.stageBg = this.add.image(STAGE_W / 2, VIEW_H + 8, 'stage_rooftop')
      .setOrigin(0.5, 1)
      .setDisplaySize(STAGE_W, 632)
      .setDepth(0);

    // Subtle warm sunset glow strip at floor horizon
    this.add.rectangle(STAGE_W / 2, GAME_CONFIG.GROUND_Y + 28, STAGE_W, 96, 0x090b16, 0.14).setDepth(1);

    // Camera bounds for horizontal rooftop scrolling
    this.cameras.main.setBounds(0, 0, STAGE_W, VIEW_H);
    this.cameras.main.scrollX = (STAGE_W - VIEW_W) / 2;

    // ── Fighters ─────────────────────────────────────────────────────────────
    const centerX = STAGE_W / 2;
    this.p1 = new Fighter(this, {
      slot: 1,
      charDef: CHARACTERS[this.p1CharId],
      x: centerX - 210,
      facing: 1,
      isMirrorAlt: false,
    });
    this.p2 = new Fighter(this, {
      slot: 2,
      charDef: CHARACTERS[this.p2CharId],
      x: centerX + 210,
      facing: -1,
      isMirrorAlt: this.p1CharId === this.p2CharId,
    });

    this.ai = this.mode === '1p' ? new FighterAI(this.difficulty) : null;
    this.projectiles = [];

    // ── Round / Match State ──────────────────────────────────────────────────
    this.roundNumber = 1;
    this.p1Rounds = 0;
    this.p2Rounds = 0;
    this.roundTimer = GAME_CONFIG.ROUND_TIME;
    this.roundTimerAccum = 0;
    this.phase = 'intro'; // intro, fighting, super_freeze, round_over, match_over
    this.hitstopMs = 0;
    this.superFreezeMs = 0;
    this.showHitboxes = false;
    this.isPaused = false;
    this.pauseItems = [];
    this.matchOverItems = [];

    // Delayed white damage trail values
    this.p1TrailHp = GAME_CONFIG.MAX_HP;
    this.p2TrailHp = GAME_CONFIG.MAX_HP;

    // ── Input Setup ──────────────────────────────────────────────────────────
    this._setupInput();

    // ── Debug Hitbox Graphics ────────────────────────────────────────────────
    this.debugG = this.add.graphics().setDepth(45);

    // ── Arcade HUD (Fixed to Camera) ─────────────────────────────────────────
    this._buildHUD();

    // ── Mobile Touch Controls ────────────────────────────────────────────────
    TouchControls.showForFight(this.p1CharId, {
      onPause: () => {
        if (this.phase === 'match_over') this._goToSelect();
        else this._togglePause();
      },
      onMute: () => {
        const muted = SoundFX.toggleMute();
        if (!muted && this.phase === 'fighting') SoundFX.startBGM();
        this._showToast(muted ? 'SOUND: MUTED' : 'SOUND: ON');
      },
      onHitbox: () => {
        this.showHitboxes = !this.showHitboxes;
        if (!this.showHitboxes) this.debugG.clear();
        this._showToast(this.showHitboxes ? 'HITBOX VIEWER: ON' : 'HITBOX VIEWER: OFF');
      },
    });
    this.events.once('shutdown', () => TouchControls.hide());
    this.events.once('destroy', () => TouchControls.hide());

    // ── Start Round 1 ────────────────────────────────────────────────────────
    this.cameras.main.fadeIn(260, 0, 0, 0);
    SoundFX.startBGM();
    this._startRound();
  }

  _setupInput() {
    const kb = this.input.keyboard;
    this.keys = {
      // P1
      p1Left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      p1Right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      p1Up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      p1Down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      p1Light: kb.addKey(Phaser.Input.Keyboard.KeyCodes.F),
      p1Heavy: kb.addKey(Phaser.Input.Keyboard.KeyCodes.G),
      p1Block: kb.addKey(Phaser.Input.Keyboard.KeyCodes.C),
      p1Sp1: kb.addKey(Phaser.Input.Keyboard.KeyCodes.R),
      p1Sp2: kb.addKey(Phaser.Input.Keyboard.KeyCodes.T),
      p1Super: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      p1SuperAlt: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),

      // P2
      p2Left: kb.addKey(Phaser.Input.Keyboard.KeyCodes.LEFT),
      p2Right: kb.addKey(Phaser.Input.Keyboard.KeyCodes.RIGHT),
      p2Up: kb.addKey(Phaser.Input.Keyboard.KeyCodes.UP),
      p2Down: kb.addKey(Phaser.Input.Keyboard.KeyCodes.DOWN),
      p2Light: kb.addKey(Phaser.Input.Keyboard.KeyCodes.COMMA),
      p2LightAlt: kb.addKey(Phaser.Input.Keyboard.KeyCodes.J),
      p2Heavy: kb.addKey(Phaser.Input.Keyboard.KeyCodes.PERIOD),
      p2HeavyAlt: kb.addKey(Phaser.Input.Keyboard.KeyCodes.K),
      p2Block: kb.addKey(Phaser.Input.Keyboard.KeyCodes.FORWARD_SLASH),
      p2BlockAlt: kb.addKey(Phaser.Input.Keyboard.KeyCodes.L),
      p2Sp1: kb.addKey(Phaser.Input.Keyboard.KeyCodes.U),
      p2Sp2: kb.addKey(Phaser.Input.Keyboard.KeyCodes.I),
      p2Super: kb.addKey(Phaser.Input.Keyboard.KeyCodes.O),
      p2SuperAlt: kb.addKey(Phaser.Input.Keyboard.KeyCodes.ENTER),
    };

    kb.on('keydown-H', () => {
      this.showHitboxes = !this.showHitboxes;
      if (!this.showHitboxes) this.debugG.clear();
      this._showToast(this.showHitboxes ? 'HITBOX VIEWER: ON' : 'HITBOX VIEWER: OFF');
    });

    kb.on('keydown-M', () => {
      const muted = SoundFX.toggleMute();
      if (!muted && this.phase === 'fighting') SoundFX.startBGM();
      this._showToast(muted ? 'SOUND: MUTED' : 'SOUND: ON');
    });

    kb.on('keydown-ESC', () => {
      if (this.phase === 'match_over') {
        this._goToSelect();
      } else {
        this._togglePause();
      }
    });

    kb.on('keydown-V', () => {
      const shown = TouchControls.toggleVisible();
      this._showToast(shown ? 'TOUCH CONTROLS: ON' : 'TOUCH CONTROLS: OFF');
    });
  }

  _readPlayerInput(slot) {
    const k = this.keys;
    if (slot === 1) {
      const t = TouchControls.getInput();
      TouchControls.consumeFrame();
      return {
        left: k.p1Left.isDown || t.left,
        right: k.p1Right.isDown || t.right,
        up: Phaser.Input.Keyboard.JustDown(k.p1Up) || t.up,
        down: k.p1Down.isDown || t.down,
        block: k.p1Block.isDown || t.block,
        lightJustPressed: Phaser.Input.Keyboard.JustDown(k.p1Light) || t.lightJustPressed,
        heavyJustPressed: Phaser.Input.Keyboard.JustDown(k.p1Heavy) || t.heavyJustPressed,
        special1JustPressed: Phaser.Input.Keyboard.JustDown(k.p1Sp1) || t.special1JustPressed,
        special2JustPressed: Phaser.Input.Keyboard.JustDown(k.p1Sp2) || t.special2JustPressed,
        superJustPressed:
          Phaser.Input.Keyboard.JustDown(k.p1Super) ||
          (this.mode === '1p' && Phaser.Input.Keyboard.JustDown(k.p1SuperAlt)) ||
          t.superJustPressed,
      };
    }
    return {
      left: k.p2Left.isDown,
      right: k.p2Right.isDown,
      up: Phaser.Input.Keyboard.JustDown(k.p2Up),
      down: k.p2Down.isDown,
      block: k.p2Block.isDown || k.p2BlockAlt.isDown,
      lightJustPressed:
        Phaser.Input.Keyboard.JustDown(k.p2Light) || Phaser.Input.Keyboard.JustDown(k.p2LightAlt),
      heavyJustPressed:
        Phaser.Input.Keyboard.JustDown(k.p2Heavy) || Phaser.Input.Keyboard.JustDown(k.p2HeavyAlt),
      special1JustPressed: Phaser.Input.Keyboard.JustDown(k.p2Sp1),
      special2JustPressed: Phaser.Input.Keyboard.JustDown(k.p2Sp2),
      superJustPressed:
        Phaser.Input.Keyboard.JustDown(k.p2Super) || Phaser.Input.Keyboard.JustDown(k.p2SuperAlt),
    };
  }

  _buildHUD() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    const hud = (obj, depth = 100) => obj.setScrollFactor(0).setDepth(depth);

    // ── Beveled Corner Portraits ─────────────────────────────────────────────
    const pSize = 68;
    // P1 portrait (top-left)
    hud(this.add.rectangle(48, 46, pSize + 8, pSize + 8, 0x94a3b8).setStrokeStyle(2, 0x0f172a), 100);
    hud(this.add.rectangle(48, 46, pSize + 2, pSize + 2, 0x0f172a), 101);
    hud(this.add.image(48, 46, this.p1.charDef.portraitKey).setDisplaySize(pSize - 2, pSize - 2), 102);
    hud(this.add.rectangle(48, 84, 44, 6, 0x06b6d4), 103);

    // P2 portrait (top-right)
    hud(this.add.rectangle(VIEW_W - 48, 46, pSize + 8, pSize + 8, 0x94a3b8).setStrokeStyle(2, 0x0f172a), 100);
    hud(this.add.rectangle(VIEW_W - 48, 46, pSize + 2, pSize + 2, 0x0f172a), 101);
    hud(this.add.image(VIEW_W - 48, 46, this.p2.charDef.portraitKey).setDisplaySize(pSize - 2, pSize - 2).setFlipX(true), 102);
    hud(this.add.rectangle(VIEW_W - 48, 84, 44, 6, 0xf43f5e), 103);

    // ── Health Bars (drain inward toward center timer) ───────────────────────
    this.hpBarW = 372;
    const hpBarH = 26;
    const hpY = 34;

    // P1 Health Bar (left side, right-aligned fill so it drains inward toward center!)
    const p1RightEdge = VIEW_W / 2 - 42;
    const p1LeftEdge = p1RightEdge - this.hpBarW;
    hud(this.add.rectangle(p1LeftEdge + this.hpBarW / 2, hpY, this.hpBarW + 8, hpBarH + 8, 0x94a3b8).setStrokeStyle(2, 0x0f172a), 100);
    hud(this.add.rectangle(p1LeftEdge + this.hpBarW / 2, hpY, this.hpBarW + 2, hpBarH + 2, 0x0f172a).setStrokeStyle(2, 0xf5a623), 101);
    this.p1TrailBar = hud(this.add.rectangle(p1RightEdge, hpY, this.hpBarW, hpBarH - 4, 0xfef08a).setOrigin(1, 0.5), 102);
    this.p1HpBar = hud(this.add.rectangle(p1RightEdge, hpY, this.hpBarW, hpBarH - 4, 0x22c55e).setOrigin(1, 0.5), 103);

    // P2 Health Bar (right side, left-aligned fill so it drains inward toward center!)
    const p2LeftEdge = VIEW_W / 2 + 42;
    hud(this.add.rectangle(p2LeftEdge + this.hpBarW / 2, hpY, this.hpBarW + 8, hpBarH + 8, 0x94a3b8).setStrokeStyle(2, 0x0f172a), 100);
    hud(this.add.rectangle(p2LeftEdge + this.hpBarW / 2, hpY, this.hpBarW + 2, hpBarH + 2, 0x0f172a).setStrokeStyle(2, 0xf5a623), 101);
    this.p2TrailBar = hud(this.add.rectangle(p2LeftEdge, hpY, this.hpBarW, hpBarH - 4, 0xfef08a).setOrigin(0, 0.5), 102);
    this.p2HpBar = hud(this.add.rectangle(p2LeftEdge, hpY, this.hpBarW, hpBarH - 4, 0x22c55e).setOrigin(0, 0.5), 103);

    // ── Center Octagonal Timer Badge ─────────────────────────────────────────
    const timerG = hud(this.add.graphics(), 104);
    const cx = VIEW_W / 2;
    const cy = 42;
    const r = 34;
    const pts = [];
    for (let i = 0; i < 8; i++) {
      const a = Phaser.Math.DegToRad(22.5 + i * 45);
      pts.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r });
    }
    timerG.fillStyle(0x0f172a, 1);
    timerG.lineStyle(4, 0xcbd5e1, 1);
    timerG.fillPoints(pts, true);
    timerG.strokePoints(pts, true);

    this.timerText = hud(this.add.text(cx, cy, '60', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '30px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 5,
    }).setOrigin(0.5), 105);

    // Clickable MENU button right under timer (works on desktop & mobile!)
    const hudMenuBtn = hud(
      this.add.rectangle(cx, 88, 72, 20, 0x0f172a, 0.92)
        .setStrokeStyle(1.5, 0x94a3b8)
        .setInteractive({ useHandCursor: true }),
      106
    );
    hud(this.add.text(cx, 88, '❚❚ MENU', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7px',
      color: '#e2e8f0',
    }).setOrigin(0.5), 107);
    hudMenuBtn.on('pointerover', () => hudMenuBtn.setStrokeStyle(2, 0xfbbf24));
    hudMenuBtn.on('pointerout', () => hudMenuBtn.setStrokeStyle(1.5, 0x94a3b8));
    hudMenuBtn.on('pointerdown', () => {
      SoundFX.playMenuMove();
      if (this.phase === 'match_over') this._goToSelect();
      else this._togglePause();
    });

    // ── Nameplates & Round Win Pips ──────────────────────────────────────────
    hud(this.add.rectangle(p1LeftEdge + 115, 63, 230, 20, 0x090d1c, 0.92).setStrokeStyle(2, 0xf5a623), 101);
    hud(this.add.text(p1LeftEdge + 10, 63, `${this.p1.charDef.name}  •  ${this.p1.charDef.title}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: '#f8fafc',
    }).setOrigin(0, 0.5), 102);

    hud(this.add.rectangle(p2LeftEdge + this.hpBarW - 115, 63, 230, 20, 0x090d1c, 0.92).setStrokeStyle(2, 0xf5a623), 101);
    const p2Title = this.mode === '1p'
      ? `CPU (${(DIFFICULTY_PRESETS[this.difficulty]?.label || 'NORMAL')})`
      : this.p2.charDef.title;
    hud(this.add.text(p2LeftEdge + this.hpBarW - 10, 63, `${p2Title}  •  ${this.p2.charDef.name}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: this.mode === '1p' ? (DIFFICULTY_PRESETS[this.difficulty]?.color || '#f8fafc') : '#f8fafc',
    }).setOrigin(1, 0.5), 102);

    // Round pips (2 each)
    this.p1Pips = [0, 1].map((i) =>
      hud(this.add.rectangle(p1RightEdge - 14 - i * 22, 63, 14, 14, 0x1e293b).setStrokeStyle(2, 0xf5a623), 103)
    );
    this.p2Pips = [0, 1].map((i) =>
      hud(this.add.rectangle(p2LeftEdge + 14 + i * 22, 63, 14, 14, 0x1e293b).setStrokeStyle(2, 0xf5a623), 103)
    );

    // ── Super Energy Meters ──────────────────────────────────────────────────
    this.meterW = 240;
    const meterY = 84;
    hud(this.add.rectangle(p1LeftEdge + this.meterW / 2, meterY, this.meterW + 4, 12, 0x090d1c).setStrokeStyle(2, 0x64748b), 101);
    this.p1MeterBar = hud(this.add.rectangle(p1LeftEdge, meterY, 0, 8, this.p1.charDef.accentColor).setOrigin(0, 0.5), 102);
    this.p1SuperReadyTxt = hud(this.add.text(p1LeftEdge + this.meterW + 10, meterY, 'SUPER [E]!', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0, 0.5).setVisible(false), 104);

    const p2MeterRight = p2LeftEdge + this.hpBarW;
    hud(this.add.rectangle(p2MeterRight - this.meterW / 2, meterY, this.meterW + 4, 12, 0x090d1c).setStrokeStyle(2, 0x64748b), 101);
    this.p2MeterBar = hud(this.add.rectangle(p2MeterRight, meterY, 0, 8, this.p2.charDef.accentColor).setOrigin(1, 0.5), 102);
    this.p2SuperReadyTxt = hud(this.add.text(p2MeterRight - this.meterW - 10, meterY, this.mode === '1p' ? 'SUPER READY!' : 'SUPER [O]!', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(1, 0.5).setVisible(false), 104);

    // ── Combo & Move Callout Texts ───────────────────────────────────────────
    this.p1ComboTxt = hud(this.add.text(28, 126, '', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '26px',
      color: '#fbbf24',
      stroke: '#000000',
      strokeThickness: 6,
    }).setAlpha(0), 110);

    this.p2ComboTxt = hud(this.add.text(VIEW_W - 28, 126, '', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '26px',
      color: '#38bdf8',
      stroke: '#000000',
      strokeThickness: 6,
    }).setOrigin(1, 0).setAlpha(0), 110);

    // ── Center Announcement Text ("ROUND 1", "FIGHT!", "K.O.!") ──────────────
    this.announceText = hud(this.add.text(VIEW_W / 2, VIEW_H / 2 - 20, '', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '74px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 12,
    }).setOrigin(0.5).setAlpha(0), 130);

    this.subAnnounceText = hud(this.add.text(VIEW_W / 2, VIEW_H / 2 + 44, '', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '14px',
      color: '#f8fafc',
      stroke: '#000000',
      strokeThickness: 5,
    }).setOrigin(0.5).setAlpha(0), 130);

    // ── Bottom Controls Strip ────────────────────────────────────────────────
    hud(this.add.rectangle(VIEW_W / 2, VIEW_H - 14, VIEW_W, 28, 0x050814, 0.78), 100);
    const barText = this.mode === '1p'
      ? `${CONTROLS_HELP.p1}  |  H Hitboxes • M Mute • Esc Menu`
      : 'P1: WASD F/G/C R/T E  |  P2: Arrows ,/.// U/I O  |  H Hitboxes • M Mute • Esc Menu';
    hud(this.add.text(VIEW_W / 2, VIEW_H - 14, barText, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7.5px',
      color: '#cbd5e1',
    }).setOrigin(0.5), 101);
  }

  _startRound() {
    this.phase = 'intro';
    this.roundTimer = GAME_CONFIG.ROUND_TIME;
    this.roundTimerAccum = 0;
    this.p1TrailHp = GAME_CONFIG.MAX_HP;
    this.p2TrailHp = GAME_CONFIG.MAX_HP;

    // Clear active projectiles
    this.projectiles.forEach((p) => p.destroy());
    this.projectiles = [];

    const centerX = GAME_CONFIG.STAGE_W / 2;
    this.p1.resetForRound(centerX - 210, 1);
    this.p2.resetForRound(centerX + 210, -1);
    this.cameras.main.scrollX = (GAME_CONFIG.STAGE_W - GAME_CONFIG.VIEW_W) / 2;

    this._showAnnouncement(`ROUND ${this.roundNumber}`, 'GET READY!', 820, () => {
      SoundFX.playRoundAnnounce();
      this._showAnnouncement('FIGHT!', '', 620, () => {
        this.phase = 'fighting';
      });
    });
  }

  _showAnnouncement(mainTxt, subTxt, holdMs, onComplete) {
    this.announceText.setText(mainTxt).setScale(1.4).setAlpha(1);
    this.subAnnounceText.setText(subTxt).setAlpha(subTxt ? 1 : 0);

    this.tweens.killTweensOf([this.announceText, this.subAnnounceText]);
    this.tweens.add({
      targets: this.announceText,
      scaleX: 1,
      scaleY: 1,
      duration: 180,
      ease: 'Back.easeOut',
    });

    this.time.delayedCall(holdMs, () => {
      this.tweens.add({
        targets: [this.announceText, this.subAnnounceText],
        alpha: 0,
        duration: 180,
        onComplete: () => {
          if (onComplete) onComplete();
        },
      });
    });
  }

  _showToast(msg) {
    const { VIEW_W } = GAME_CONFIG;
    const t = this.add.text(VIEW_W / 2, 118, msg, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '10px',
      color: '#fde047',
      backgroundColor: '#0f172a',
      padding: { x: 10, y: 6 },
    }).setOrigin(0.5).setScrollFactor(0).setDepth(140);
    this.tweens.add({
      targets: t,
      y: 104,
      alpha: 0,
      duration: 1100,
      ease: 'Power2',
      onComplete: () => t.destroy(),
    });
  }

  showMoveCallout(fighter, moveName) {
    const { VIEW_W } = GAME_CONFIG;
    const isLeft = fighter.slot === 1;
    const x = isLeft ? 28 : VIEW_W - 28;
    const txt = this.add.text(x, 108, `${moveName}!`, {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '18px',
      color: fighter.charDef.accentHex,
      stroke: '#000000',
      strokeThickness: 5,
    }).setOrigin(isLeft ? 0 : 1, 0.5).setScrollFactor(0).setDepth(115);

    this.tweens.add({
      targets: txt,
      y: 96,
      alpha: 0,
      duration: 950,
      ease: 'Power2',
      onComplete: () => txt.destroy(),
    });
  }

  triggerSuperCutin(fighter, move) {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    this.phase = 'super_freeze';
    this.superFreezeMs = 760;
    SoundFX.playSuperFlash();
    this.cameras.main.flash(200, 255, 255, 255, true);

    const container = this.add.container(0, 0).setScrollFactor(0).setDepth(150);

    const darkBg = this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x020617, 0.72);
    const bandY = VIEW_H / 2 - 12;
    const bandBorder = this.add.rectangle(VIEW_W / 2, bandY, VIEW_W, 214, fighter.charDef.accentColor, 1);
    const bandBg = this.add.rectangle(VIEW_W / 2, bandY, VIEW_W, 200, 0x090d1c, 1);

    const cutinImg = this.add.image(fighter.slot === 1 ? -260 : VIEW_W + 260, bandY, fighter.charDef.cutinKey)
      .setDisplaySize(540, 200);
    if (fighter.slot === 2) cutinImg.setFlipX(true);

    const superTitle = this.add.text(
      fighter.slot === 1 ? VIEW_W - 36 : 36,
      bandY - 12,
      move.name,
      {
        fontFamily: '"Russo One", sans-serif',
        fontSize: '36px',
        color: '#fde047',
        stroke: '#000000',
        strokeThickness: 8,
        wordWrap: { width: 440 },
        align: fighter.slot === 1 ? 'right' : 'left',
      }
    ).setOrigin(fighter.slot === 1 ? 1 : 0, 0.5);

    const tag = this.add.text(
      fighter.slot === 1 ? VIEW_W - 36 : 36,
      bandY + 58,
      '★ SUPER FINISHER ★',
      {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '12px',
        color: fighter.charDef.accentHex,
        stroke: '#000000',
        strokeThickness: 4,
      }
    ).setOrigin(fighter.slot === 1 ? 1 : 0, 0.5);

    container.add([darkBg, bandBorder, bandBg, cutinImg, superTitle, tag]);

    // Slide-in animation!
    this.tweens.add({
      targets: cutinImg,
      x: fighter.slot === 1 ? 265 : VIEW_W - 265,
      duration: 210,
      ease: 'Cubic.easeOut',
    });

    this.time.delayedCall(720, () => {
      this.tweens.add({
        targets: container,
        alpha: 0,
        duration: 130,
        onComplete: () => container.destroy(),
      });
    });
  }

  spawnVFX(textureKey, x, y, scale = 0.8, durationMs = 200, flipX = false) {
    const img = this.add.image(x, y, textureKey).setScale(scale * 0.65).setFlipX(flipX).setDepth(30);
    this.tweens.add({
      targets: img,
      scaleX: scale * 1.15,
      scaleY: scale * 1.15,
      alpha: 0,
      duration: durationMs,
      ease: 'Cubic.easeOut',
      onComplete: () => img.destroy(),
    });
  }

  spawnMoveProjectile(owner, projConfig) {
    if (projConfig.type === 'cash_fan') {
      const count = projConfig.count || 3;
      for (let i = 0; i < count; i++) {
        this.projectiles.push(
          new Projectile(this, owner, {
            ...projConfig,
            speed: projConfig.speeds[i] || 540,
            angleDeg: projConfig.angles[i] || 0,
          })
        );
      }
      return;
    }

    this.projectiles.push(new Projectile(this, owner, projConfig));
  }

  spawnSuperEffects(owner, move) {
    if (move.superType === 'nick_hustle') {
      // Burst of whipped belts & flying Euro bills!
      for (let i = 0; i < 4; i++) {
        this.time.delayedCall(i * 140, () => {
          if (this.phase !== 'fighting' || owner.state === 'ko') return;
          this.projectiles.push(
            new Projectile(this, owner, {
              type: 'cash_super',
              texture: i % 2 === 0 ? 'vfx_belt_whip' : 'vfx_cash',
              speed: 680,
              angleDeg: (i - 1.5) * 9,
              offsetX: 60,
              offsetY: -135 + (i % 2) * 22,
              damage: 5,
              chipDamage: 1,
              knockback: 180,
              hitstunMs: 260,
              spinRate: i % 2 === 1 ? 10 : 0,
              scale: 0.72,
              lifetimeMs: 950,
            })
          );
        });
      }
    } else if (move.superType === 'juan_beam') {
      // Pressurized multi-hit Sanitizer Mega-Beam!
      SoundFX.playSanitizer();
      const beam = new Projectile(this, owner, {
        type: 'sanitizer_beam',
        texture: 'vfx_sanitizer_beam',
        splashTexture: 'vfx_sanitizer_splash',
        speed: 740,
        offsetX: 110,
        offsetY: -138,
        damage: 6,
        chipDamage: 2,
        knockback: 220,
        hitstunMs: 320,
        slowMs: 1800,
        multiHit: true,
        hitCooldownMs: 115,
        stretchX: 2.35,
        scale: 1.25,
        boxW: 280,
        boxH: 96,
        lifetimeMs: 920,
      });
      this.projectiles.push(beam);
      this.cameras.main.shake(260, 0.008);
    }
  }

  hasIncomingProjectileFor(fighter) {
    return this.projectiles.some((p) => {
      if (p.dead || p.owner === fighter) return false;
      const dist = Math.abs(p.x - fighter.x);
      const headingToward = (p.vx > 0 && fighter.x > p.x) || (p.vx < 0 && fighter.x < p.x);
      return headingToward && dist < 290;
    });
  }

  update(time, delta) {
    const dtMs = Math.min(delta, 40);
    if (this.isPaused) return;

    // Super cut-in freeze timer
    if (this.phase === 'super_freeze') {
      this.superFreezeMs -= dtMs;
      if (this.superFreezeMs <= 0) {
        this.phase = 'fighting';
      }
      this._updateHUD(dtMs);
      return;
    }

    // Impact hitstop freeze
    if (this.hitstopMs > 0) {
      this.hitstopMs -= dtMs;
      this._updateHUD(dtMs);
      return;
    }

    const canControl = this.phase === 'fighting';

    // Gather inputs
    const p1Input = canControl ? this._readPlayerInput(1) : this._emptyInput();
    const p2Input = canControl
      ? this.ai
        ? this.ai.getInput(dtMs, this.p2, this.p1, this)
        : this._readPlayerInput(2)
      : this._emptyInput();

    // Update fighters
    this.p1.update(dtMs, p1Input, this.p2, canControl);
    this.p2.update(dtMs, p2Input, this.p1, canControl);

    // Pushbox separation & max span clamping
    this._resolveFighterSpacing();

    // Update projectiles & check hits
    if (this.phase === 'fighting') {
      this._checkMeleeHit(this.p1, this.p2);
      this._checkMeleeHit(this.p2, this.p1);
      this._updateProjectiles(dtMs);
      this._updateRoundTimer(dtMs);
    } else {
      this.projectiles.forEach((p) => p.update(dtMs));
      this.projectiles = this.projectiles.filter((p) => !p.dead);
    }

    // Update camera scroll
    this._updateCamera();

    // Update HUD bars & timer
    this._updateHUD(dtMs);

    // Optional hitbox viewer (press H)
    if (this.showHitboxes) {
      this._drawHitboxes();
    }
  }

  _emptyInput() {
    return {
      left: false,
      right: false,
      up: false,
      down: false,
      block: false,
      lightJustPressed: false,
      heavyJustPressed: false,
      special1JustPressed: false,
      special2JustPressed: false,
      superJustPressed: false,
    };
  }

  _resolveFighterSpacing() {
    const b1 = this.p1.getPushbox();
    const b2 = this.p2.getPushbox();

    // Prevent overlap if vertically close
    if (rectsOverlap(b1, b2)) {
      const dx = this.p2.x - this.p1.x;
      const dir = dx >= 0 ? 1 : -1;
      const overlap = GAME_CONFIG.MIN_FIGHTER_DIST - Math.abs(dx);
      if (overlap > 0) {
        this.p1.x -= dir * (overlap * 0.5);
        this.p2.x += dir * (overlap * 0.5);
      }
    }

    // Clamp inside stage edges
    const minX = GAME_CONFIG.STAGE_PAD_X;
    const maxX = GAME_CONFIG.STAGE_W - GAME_CONFIG.STAGE_PAD_X;
    this.p1.x = Phaser.Math.Clamp(this.p1.x, minX, maxX);
    this.p2.x = Phaser.Math.Clamp(this.p2.x, minX, maxX);

    // Prevent fighters separating wider than camera span
    const span = Math.abs(this.p2.x - this.p1.x);
    if (span > GAME_CONFIG.MAX_FIGHTER_SPAN) {
      const mid = (this.p1.x + this.p2.x) / 2;
      const half = GAME_CONFIG.MAX_FIGHTER_SPAN / 2;
      if (this.p1.x < this.p2.x) {
        this.p1.x = mid - half;
        this.p2.x = mid + half;
      } else {
        this.p2.x = mid - half;
        this.p1.x = mid + half;
      }
    }

    this.p1.syncVisuals();
    this.p2.syncVisuals();
  }

  _checkMeleeHit(attacker, defender) {
    if (!attacker.isInActiveFrames() || attacker.attackHasHit) return;
    const hitbox = attacker.getActiveHitbox();
    if (!hitbox) return;
    const hurtbox = defender.getHurtbox();
    if (!rectsOverlap(hitbox, hurtbox)) return;

    const move = attacker.currentMove;
    attacker.attackHasHit = true;

    const isFinalMulti = !move.multiHits || attacker.attackHitIndex >= move.multiHits;
    const heavy = attacker.currentMoveKey !== 'light';
    const hitX = (Math.max(hitbox.x, hurtbox.x) + Math.min(hitbox.x + hitbox.w, hurtbox.x + hurtbox.w)) / 2;
    const hitY = (Math.max(hitbox.y, hurtbox.y) + Math.min(hitbox.y + hitbox.h, hurtbox.y + hurtbox.h)) / 2;

    const cpuMult = this.ai && attacker === this.p2 ? this.ai.getDamageMultiplier() : 1;
    const scaledDmg = Math.max(1, Math.round(move.damage * cpuMult));

    const result = defender.receiveHit({
      damage: scaledDmg,
      chipDamage: move.chipDamage,
      knockback: isFinalMulti && move.finalKnockback ? move.finalKnockback : move.knockback,
      launchY: isFinalMulti && move.finalLaunchY ? move.finalLaunchY : (move.launchY || 0),
      hitstunMs: move.hitstunMs,
      blockstunMs: move.blockstunMs,
      attackerFacing: attacker.facing,
      isLow: !!move.isLow,
      isOverhead: !!move.isOverhead,
      heavy,
      hitX,
      hitY,
    });

    if (move.meterGain && attacker.currentMoveKey !== 'super') {
      attacker.addMeter(result.blocked ? Math.ceil(move.meterGain * 0.4) : move.meterGain);
    }

    if (!result.blocked) {
      attacker.comboCount++;
      attacker.comboResetTimer = 1400;
      this._showCombo(attacker);
      this.hitstopMs = result.ko ? 180 : heavy ? 72 : 40;
      if (heavy || result.ko) {
        this.cameras.main.shake(result.ko ? 280 : 120, result.ko ? 0.014 : 0.006);
      }
    } else {
      this.hitstopMs = 35;
    }

    if (result.ko) {
      this._finishRound(attacker.slot, 'K.O.!');
    }
  }

  _updateProjectiles(dtMs) {
    for (const proj of this.projectiles) {
      proj.update(dtMs);
      if (proj.dead || proj.hitCooldown > 0) continue;

      const target = proj.owner === this.p1 ? this.p2 : this.p1;
      const pBox = proj.getHitbox();
      const hBox = target.getHurtbox();

      if (rectsOverlap(pBox, hBox)) {
        const cpuMult = this.ai && proj.owner === this.p2 ? this.ai.getDamageMultiplier() : 1;
        const scaledProjDmg = Math.max(1, Math.round(proj.damage * cpuMult));
        const result = target.receiveHit({
          damage: scaledProjDmg,
          chipDamage: proj.chipDamage,
          knockback: proj.knockback,
          hitstunMs: proj.hitstunMs,
          blockstunMs: 150,
          attackerFacing: proj.facing,
          heavy: proj.damage >= 10 || proj.multiHit,
          slowMs: proj.slowMs,
          splashVfx: !!proj.splashTexture,
          hitX: proj.x,
          hitY: proj.y,
        });

        if (!result.blocked) {
          proj.owner.comboCount++;
          proj.owner.comboResetTimer = 1400;
          this._showCombo(proj.owner);
          this.hitstopMs = result.ko ? 180 : 48;
          this.cameras.main.shake(result.ko ? 260 : 90, result.ko ? 0.012 : 0.0045);
        }

        proj.onHitTarget();

        if (result.ko) {
          this._finishRound(proj.owner.slot, 'K.O.!');
          break;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => !p.dead);
  }

  _showCombo(attacker) {
    if (attacker.comboCount < 2) return;
    const txt = attacker.slot === 1 ? this.p1ComboTxt : this.p2ComboTxt;
    txt.setText(`${attacker.comboCount} HITS!`).setAlpha(1).setScale(1.25);
    this.tweens.killTweensOf(txt);
    this.tweens.add({
      targets: txt,
      scaleX: 1,
      scaleY: 1,
      duration: 140,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: txt,
      alpha: 0,
      delay: 950,
      duration: 280,
    });
  }

  _updateRoundTimer(dtMs) {
    this.roundTimerAccum += dtMs;
    if (this.roundTimerAccum >= 1000) {
      this.roundTimerAccum -= 1000;
      this.roundTimer = Math.max(0, this.roundTimer - 1);
      if (this.roundTimer <= 0) {
        const winnerSlot = this.p1.hp >= this.p2.hp ? 1 : 2;
        this._finishRound(winnerSlot, 'TIME OVER!');
      }
    }
  }

  _finishRound(winnerSlot, headline) {
    if (this.phase === 'round_over' || this.phase === 'match_over') return;
    this.phase = 'round_over';

    SoundFX.playKO();

    const winner = winnerSlot === 1 ? this.p1 : this.p2;
    const loser = winnerSlot === 1 ? this.p2 : this.p1;
    if (winnerSlot === 1) this.p1Rounds++;
    else this.p2Rounds++;

    // Light up round pip
    this.p1Pips.forEach((pip, i) => pip.setFillStyle(i < this.p1Rounds ? 0xfbbf24 : 0x1e293b));
    this.p2Pips.forEach((pip, i) => pip.setFillStyle(i < this.p2Rounds ? 0xfbbf24 : 0x1e293b));

    this._showAnnouncement(headline, `${winner.charDef.name} TAKES ROUND ${this.roundNumber}!`, 1400, () => {
      winner.setVictory();
      SoundFX.playVictory();

      if (this.p1Rounds >= GAME_CONFIG.ROUNDS_TO_WIN || this.p2Rounds >= GAME_CONFIG.ROUNDS_TO_WIN) {
        this._showMatchOver(winner, loser);
      } else {
        this.roundNumber++;
        this.time.delayedCall(900, () => this._startRound());
      }
    });
  }

  _showMatchOver(winner) {
    this.phase = 'match_over';
    TouchControls.hide();
    SoundFX.stopBGM();
    this._clearOverlay(this.matchOverItems);
    this.matchOverItems = [];
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    const ui = (obj, depth = 160) => {
      obj.setScrollFactor(0).setDepth(depth);
      this.matchOverItems.push(obj);
      return obj;
    };

    ui(this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x020617, 0.80).setInteractive(), 160);
    ui(this.add.rectangle(VIEW_W / 2, VIEW_H / 2, 580, 370, 0x0f172a, 0.97)
      .setStrokeStyle(4, winner.charDef.accentColor), 161);

    ui(this.add.image(VIEW_W / 2 - 160, VIEW_H / 2 - 28, winner.charDef.portraitKey)
      .setDisplaySize(168, 168), 162);
    ui(this.add.rectangle(VIEW_W / 2 - 160, VIEW_H / 2 - 28, 174, 174, 0, 0)
      .setStrokeStyle(3, 0xfbbf24), 163);

    ui(this.add.text(VIEW_W / 2 + 82, VIEW_H / 2 - 90, `${winner.charDef.name} WINS!`, {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '40px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 7,
    }).setOrigin(0.5), 163);

    ui(this.add.text(VIEW_W / 2 + 82, VIEW_H / 2 - 46, `${winner.charDef.title}  •  SCORE ${this.p1Rounds} - ${this.p2Rounds}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '9px',
      color: '#cbd5e1',
    }).setOrigin(0.5), 163);

    const quote = winner.charDef.id === 'nick'
      ? '"€40 for the belt. Cash only."'
      : '"Keep 2 meters back! Sanitized!"';
    ui(this.add.text(VIEW_W / 2 + 82, VIEW_H / 2 + 2, quote, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: winner.charDef.accentHex,
      align: 'center',
      wordWrap: { width: 255 },
    }).setOrigin(0.5), 163);

    const makeBtn = (x, y, w, label, fill, cb) => {
      const b = ui(
        this.add.rectangle(x, y, w, 44, fill)
          .setStrokeStyle(2, 0xffffff)
          .setInteractive({ useHandCursor: true }),
        165
      );
      ui(this.add.text(x, y, label, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '10px',
        color: fill === 0xf5a623 ? '#0f172a' : '#f8fafc',
      }).setOrigin(0.5), 166);
      b.on('pointerover', () => b.setStrokeStyle(3, 0xfde047));
      b.on('pointerout', () => b.setStrokeStyle(2, 0xffffff));
      b.on('pointerdown', () => {
        SoundFX.playMenuSelect();
        cb();
      });
    };

    makeBtn(VIEW_W / 2 - 145, VIEW_H / 2 + 106, 230, 'REMATCH [ENTER]', 0xf5a623, () => {
      this.scene.restart({
        mode: this.mode,
        p1Char: this.p1CharId,
        p2Char: this.p2CharId,
        difficulty: this.difficulty,
      });
    });

    makeBtn(VIEW_W / 2 + 135, VIEW_H / 2 + 106, 240, 'SELECT FIGHTER', 0x1e293b, () => {
      this._goToSelect();
    });

    makeBtn(VIEW_W / 2, VIEW_H / 2 + 158, 220, 'TITLE SCREEN', 0x0f172a, () => {
      this._goToTitle();
    });

    this.input.keyboard.once('keydown-ENTER', () => {
      if (this.phase === 'match_over') {
        SoundFX.playMenuSelect();
        this.scene.restart({
          mode: this.mode,
          p1Char: this.p1CharId,
          p2Char: this.p2CharId,
          difficulty: this.difficulty,
        });
      }
    });
  }

  _clearOverlay(list) {
    if (!list) return;
    list.forEach((obj) => {
      if (obj && obj.destroy) obj.destroy();
    });
  }

  _togglePause() {
    if (this.phase === 'match_over') return;
    this.isPaused = !this.isPaused;
    if (!this.isPaused) {
      this._clearOverlay(this.pauseItems);
      this.pauseItems = [];
      if (TouchControls.isTouchDevice) TouchControls.setVisible(true);
      return;
    }
    TouchControls.hide();
    this._clearOverlay(this.pauseItems);
    this.pauseItems = [];

    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    const ui = (obj, depth = 170) => {
      obj.setScrollFactor(0).setDepth(depth);
      this.pauseItems.push(obj);
      return obj;
    };

    ui(this.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x020617, 0.76).setInteractive(), 170);
    ui(this.add.rectangle(VIEW_W / 2, VIEW_H / 2, 380, 310, 0x0f172a, 0.97).setStrokeStyle(3, 0xf5a623), 171);
    ui(this.add.text(VIEW_W / 2, VIEW_H / 2 - 104, 'PAUSED', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '34px',
      color: '#fde047',
    }).setOrigin(0.5), 172);

    const makeBtn = (y, label, fill, cb) => {
      const b = ui(
        this.add.rectangle(VIEW_W / 2, y, 270, 44, fill)
          .setStrokeStyle(2, 0x94a3b8)
          .setInteractive({ useHandCursor: true }),
        173
      );
      ui(this.add.text(VIEW_W / 2, y, label, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '10px',
        color: fill === 0xf5a623 ? '#0f172a' : '#f8fafc',
      }).setOrigin(0.5), 174);
      b.on('pointerover', () => b.setStrokeStyle(3, 0xfbbf24));
      b.on('pointerout', () => b.setStrokeStyle(2, 0x94a3b8));
      b.on('pointerdown', () => {
        SoundFX.playMenuSelect();
        cb();
      });
    };

    makeBtn(VIEW_H / 2 - 36, 'RESUME [ESC]', 0xf5a623, () => this._togglePause());
    makeBtn(VIEW_H / 2 + 20, 'RESTART MATCH', 0x1e293b, () => {
      this.isPaused = false;
      this.scene.restart({
        mode: this.mode,
        p1Char: this.p1CharId,
        p2Char: this.p2CharId,
        difficulty: this.difficulty,
      });
    });
    makeBtn(VIEW_H / 2 + 76, 'CHARACTER SELECT', 0x1e293b, () => this._goToSelect());
    makeBtn(VIEW_H / 2 + 132, 'TITLE SCREEN', 0x1e293b, () => this._goToTitle());
  }

  _goToSelect() {
    this.isPaused = false;
    TouchControls.hide();
    SoundFX.stopBGM();
    this.scene.start('SelectScene', { mode: this.mode, difficulty: this.difficulty });
  }

  _goToTitle() {
    this.isPaused = false;
    TouchControls.hide();
    SoundFX.stopBGM();
    this.scene.start('TitleScene');
  }

  _updateCamera() {
    const midX = (this.p1.x + this.p2.x) / 2;
    const targetScrollX = Phaser.Math.Clamp(
      midX - GAME_CONFIG.VIEW_W / 2,
      0,
      GAME_CONFIG.STAGE_W - GAME_CONFIG.VIEW_W
    );
    this.cameras.main.scrollX += (targetScrollX - this.cameras.main.scrollX) * 0.14;
  }

  _updateHUD(dtMs) {
    const dt = dtMs / 1000;
    const blinkLow = Math.floor(this.time.now / 160) % 2 === 0;

    // Smooth damage catch-up trail
    this.p1TrailHp = Math.max(this.p1.hp, this.p1TrailHp - 36 * dt);
    this.p2TrailHp = Math.max(this.p2.hp, this.p2TrailHp - 36 * dt);

    const p1Ratio = this.p1.hp / GAME_CONFIG.MAX_HP;
    const p2Ratio = this.p2.hp / GAME_CONFIG.MAX_HP;
    this.p1HpBar.width = Math.max(0, this.hpBarW * p1Ratio);
    this.p2HpBar.width = Math.max(0, this.hpBarW * p2Ratio);
    this.p1TrailBar.width = Math.max(0, this.hpBarW * (this.p1TrailHp / GAME_CONFIG.MAX_HP));
    this.p2TrailBar.width = Math.max(0, this.hpBarW * (this.p2TrailHp / GAME_CONFIG.MAX_HP));

    // Health bar color transition: green -> yellow -> blinking red!
    const hpColor = (ratio) => {
      if (ratio > 0.5) return 0x22c55e;
      if (ratio > 0.25) return 0xfacc15;
      return blinkLow ? 0xef4444 : 0x991b1b;
    };
    this.p1HpBar.setFillStyle(hpColor(p1Ratio));
    this.p2HpBar.setFillStyle(hpColor(p2Ratio));

    // Timer
    this.timerText.setText(String(this.roundTimer).padStart(2, '0'));
    this.timerText.setColor(this.roundTimer <= 10 && blinkLow ? '#ef4444' : '#fde047');

    // Super meters
    const m1 = this.p1.meter / GAME_CONFIG.MAX_METER;
    const m2 = this.p2.meter / GAME_CONFIG.MAX_METER;
    this.p1MeterBar.width = this.meterW * m1;
    this.p2MeterBar.width = this.meterW * m2;
    this.p1MeterBar.setFillStyle(m1 >= 1 && blinkLow ? 0xfef08a : this.p1.charDef.accentColor);
    this.p2MeterBar.setFillStyle(m2 >= 1 && blinkLow ? 0xfef08a : this.p2.charDef.accentColor);
    this.p1SuperReadyTxt.setVisible(m1 >= 1).setAlpha(blinkLow ? 1 : 0.45);
    this.p2SuperReadyTxt.setVisible(m2 >= 1).setAlpha(blinkLow ? 1 : 0.45);
    TouchControls.setSuperReady(m1 >= 1);
  }

  _drawHitboxes() {
    const g = this.debugG;
    g.clear();

    const drawBox = (rect, color, alpha = 0.22) => {
      if (!rect) return;
      g.fillStyle(color, alpha);
      g.lineStyle(2, color, 0.95);
      g.fillRect(rect.x, rect.y, rect.w, rect.h);
      g.strokeRect(rect.x, rect.y, rect.w, rect.h);
    };

    [this.p1, this.p2].forEach((f) => {
      drawBox(f.getPushbox(), 0xfacc15, 0.12);
      drawBox(f.getHurtbox(), 0x22c55e, 0.18);
      drawBox(f.getGuardbox(), 0x38bdf8, 0.28);
      drawBox(f.getActiveHitbox(), 0xef4444, 0.35);
    });

    this.projectiles.forEach((p) => {
      if (!p.dead) drawBox(p.getHitbox(), 0xf97316, 0.3);
    });
  }
}
