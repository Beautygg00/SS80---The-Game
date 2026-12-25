import Phaser from 'phaser';
import { GAME_CONFIG, CHARACTERS, STAGES, CONTROLS_HELP } from '../core/Config.js';
import { Fighter } from '../entities/Fighter.js';
import { Projectile } from '../entities/Projectile.js';
import { FighterAI, DIFFICULTY_PRESETS } from '../ai/FighterAI.js';
import { SoundFX } from '../audio/SoundFX.js';
import { TouchControls } from '../ui/TouchControls.js';
import { GamepadReader } from '../input/GamepadHelper.js';
import { ControlsModal } from '../ui/ControlsModal.js';

function rectsOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class FightScene extends Phaser.Scene {
  constructor() {
    super({ key: 'FightScene' });
  }

  init(data) {
    this.mode = data?.mode || '1p';
    this.p1CharId = CHARACTERS[data?.p1Char] ? data.p1Char : 'nick';
    this.p2CharId = CHARACTERS[data?.p2Char] ? data.p2Char : 'mysterious';
    this.difficulty = data?.difficulty || 'normal';
    this.stageId = STAGES[data?.stageId] ? data.stageId : 'fly';
  }

  create() {
    const { VIEW_W, VIEW_H, STAGE_W } = GAME_CONFIG;
    this.stageDef = STAGES[this.stageId] || STAGES.fly;

    // ── Stage Backdrop ───────────────────────────────────────────────────────
    this.stageBg = this.add.image(STAGE_W / 2, VIEW_H + 8, this.stageDef.bgKey)
      .setOrigin(0.5, 1)
      .setDisplaySize(STAGE_W, 632)
      .setDepth(0);

    // Subtle ground horizon strip for fighter readability
    this.add.rectangle(STAGE_W / 2, GAME_CONFIG.GROUND_Y + 26, STAGE_W, 92, 0x090b16, 0.14).setDepth(1);

    // ── Fly Bar Living Stage Props ───────────────────────────────────────────
    this.flyProps = null;
    if (this.stageId === 'fly') {
      this._buildFlyStageProps();
    }

    // Camera bounds for horizontal gallery scrolling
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

    // Delayed white/yellow damage trail values
    this.p1TrailHp = this.p1.maxHp;
    this.p2TrailHp = this.p2.maxHp;

    // Gamepad reader (PS4 DualShock 4, PS5 DualSense & Xbox — up to 2 controllers)
    this.padReader = new GamepadReader();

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
        if (!muted && this.phase === 'fighting') SoundFX.startFightBGM(this.stageDef.bgmTrack);
        this._showToast(muted ? 'AUDIO: DISATTIVATO' : 'AUDIO: ATTIVO');
      },
      onHitbox: () => {
        this.showHitboxes = !this.showHitboxes;
        if (!this.showHitboxes) this.debugG.clear();
        this._showToast(this.showHitboxes ? 'HITBOX: VISIBILI' : 'HITBOX: NASCOSTE');
      },
    });
    this.events.once('shutdown', () => TouchControls.hide());
    this.events.once('destroy', () => TouchControls.hide());

    // ── Start Round 1 ────────────────────────────────────────────────────────
    this.cameras.main.fadeIn(260, 0, 0, 0);
    SoundFX.startFightBGM(this.stageDef.bgmTrack);
    this._startRound();
  }

  _buildFlyStageProps() {
    // 1. Bar owner behind the real Fly glass counter (bottom-anchored right on top of the counter!)
    const owner = this.add.image(748, 348, 'fly_owner_idle')
      .setOrigin(0.5, 1)
      .setScale(0.52)
      .setTint(0xfff1d6)
      .setAlpha(0.88)
      .setDepth(2);

    this.tweens.add({
      targets: owner,
      y: 346,
      angle: { from: -1.6, to: 1.6 },
      duration: 920,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 2. Glowing green neon gecko sign mounted on the upper storefront wall
    const neonGlow = this.add.ellipse(886, 148, 134, 134, 0x22c55e, 0.22).setDepth(2);
    const neonGecko = this.add.image(886, 148, 'fly_neon_gecko')
      .setScale(0.54)
      .setDepth(3);

    this.tweens.add({
      targets: neonGlow,
      alpha: { from: 0.14, to: 0.32 },
      scaleX: { from: 0.94, to: 1.08 },
      scaleY: { from: 0.94, to: 1.08 },
      duration: 1400,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // 3. Tiny green gecko walking along the upper concrete ledge above the blue Fly signboard!
    const tinyGecko = this.add.image(505, 190, 'fly_tiny_gecko')
      .setScale(0.52)
      .setDepth(3);

    const walkRight = () => {
      if (!tinyGecko.scene) return;
      tinyGecko.setFlipX(false);
      this.tweens.add({
        targets: tinyGecko,
        x: 825,
        duration: 8500,
        ease: 'Linear',
        onComplete: () => {
          this.time.delayedCall(1200, walkLeft);
        },
      });
    };
    const walkLeft = () => {
      if (!tinyGecko.scene) return;
      tinyGecko.setFlipX(true);
      this.tweens.add({
        targets: tinyGecko,
        x: 495,
        duration: 8500,
        ease: 'Linear',
        onComplete: () => {
          this.time.delayedCall(1200, walkRight);
        },
      });
    };
    walkRight();

    this.flyProps = { owner, neonGecko, neonGlow, tinyGecko };
  }

  _flashFlyNeon() {
    if (!this.flyProps) return;
    const { neonGecko, neonGlow } = this.flyProps;
    this.tweens.add({
      targets: neonGecko,
      alpha: 0.25,
      duration: 55,
      yoyo: true,
      repeat: 3,
      onComplete: () => neonGecko.setAlpha(1),
    });
    this.tweens.add({
      targets: neonGlow,
      alpha: 0.72,
      scaleX: 1.35,
      scaleY: 1.35,
      duration: 90,
      yoyo: true,
      repeat: 2,
    });
  }

  _setFlyOwnerKO(isKO) {
    if (!this.flyProps) return;
    const { owner } = this.flyProps;
    owner.setTexture(isKO ? 'fly_owner_ko' : 'fly_owner_idle');
    if (isKO) {
      this.tweens.add({
        targets: owner,
        x: 752,
        duration: 85,
        yoyo: true,
        repeat: 5,
        onComplete: () => owner.setX(748),
      });
    }
  }

  _setupInput() {
    const kb = this.input.keyboard;
    this.keys = {
      // G1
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

      // G2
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
      this._showToast(this.showHitboxes ? 'HITBOX: VISIBILI' : 'HITBOX: NASCOSTE');
    });

    kb.on('keydown-M', () => {
      const muted = SoundFX.toggleMute();
      if (!muted && this.phase === 'fighting') SoundFX.startFightBGM(this.stageDef.bgmTrack);
      this._showToast(muted ? 'AUDIO: DISATTIVATO' : 'AUDIO: ATTIVO');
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
      this._showToast(shown ? 'CONTROLLI TOUCH: ON' : 'CONTROLLI TOUCH: OFF');
    });
  }

  _readGamepadInput(padIndex) {
    const g = this.padReader.read(this, padIndex);
    if (g.pauseJustPressed) {
      if (this.phase === 'match_over') this._goToSelect();
      else this._togglePause();
    }
    return g;
  }

  _readPlayerInput(slot) {
    const k = this.keys;
    const pad = this._readGamepadInput(slot - 1);

    if (slot === 1) {
      const t = TouchControls.getInput();
      TouchControls.consumeFrame();
      return {
        left: k.p1Left.isDown || t.left || pad.left,
        right: k.p1Right.isDown || t.right || pad.right,
        up: Phaser.Input.Keyboard.JustDown(k.p1Up) || t.up || pad.up,
        down: k.p1Down.isDown || t.down || pad.down,
        block: k.p1Block.isDown || t.block || pad.block,
        lightJustPressed: Phaser.Input.Keyboard.JustDown(k.p1Light) || t.lightJustPressed || pad.lightJustPressed,
        heavyJustPressed: Phaser.Input.Keyboard.JustDown(k.p1Heavy) || t.heavyJustPressed || pad.heavyJustPressed,
        special1JustPressed: Phaser.Input.Keyboard.JustDown(k.p1Sp1) || t.special1JustPressed || pad.special1JustPressed,
        special2JustPressed: Phaser.Input.Keyboard.JustDown(k.p1Sp2) || t.special2JustPressed || pad.special2JustPressed,
        superJustPressed:
          Phaser.Input.Keyboard.JustDown(k.p1Super) ||
          (this.mode === '1p' && Phaser.Input.Keyboard.JustDown(k.p1SuperAlt)) ||
          t.superJustPressed ||
          pad.superJustPressed,
      };
    }

    return {
      left: k.p2Left.isDown || pad.left,
      right: k.p2Right.isDown || pad.right,
      up: Phaser.Input.Keyboard.JustDown(k.p2Up) || pad.up,
      down: k.p2Down.isDown || pad.down,
      block: k.p2Block.isDown || k.p2BlockAlt.isDown || pad.block,
      lightJustPressed:
        Phaser.Input.Keyboard.JustDown(k.p2Light) || Phaser.Input.Keyboard.JustDown(k.p2LightAlt) || pad.lightJustPressed,
      heavyJustPressed:
        Phaser.Input.Keyboard.JustDown(k.p2Heavy) || Phaser.Input.Keyboard.JustDown(k.p2HeavyAlt) || pad.heavyJustPressed,
      special1JustPressed: Phaser.Input.Keyboard.JustDown(k.p2Sp1) || pad.special1JustPressed,
      special2JustPressed: Phaser.Input.Keyboard.JustDown(k.p2Sp2) || pad.special2JustPressed,
      superJustPressed:
        Phaser.Input.Keyboard.JustDown(k.p2Super) || Phaser.Input.Keyboard.JustDown(k.p2SuperAlt) || pad.superJustPressed,
    };
  }

  _buildHUD() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    const hud = (obj, depth = 100) => obj.setScrollFactor(0).setDepth(depth);

    // ── Beveled Corner Portraits ─────────────────────────────────────────────
    const pSize = 68;
    hud(this.add.rectangle(48, 46, pSize + 8, pSize + 8, 0x94a3b8).setStrokeStyle(2, 0x0f172a), 100);
    hud(this.add.rectangle(48, 46, pSize + 2, pSize + 2, 0x0f172a), 101);
    hud(this.add.image(48, 46, this.p1.charDef.portraitKey).setDisplaySize(pSize - 2, pSize - 2), 102);
    hud(this.add.rectangle(48, 84, 44, 6, 0x06b6d4), 103);

    hud(this.add.rectangle(VIEW_W - 48, 46, pSize + 8, pSize + 8, 0x94a3b8).setStrokeStyle(2, 0x0f172a), 100);
    hud(this.add.rectangle(VIEW_W - 48, 46, pSize + 2, pSize + 2, 0x0f172a), 101);
    hud(this.add.image(VIEW_W - 48, 46, this.p2.charDef.portraitKey).setDisplaySize(pSize - 2, pSize - 2).setFlipX(true), 102);
    hud(this.add.rectangle(VIEW_W - 48, 84, 44, 6, 0xf43f5e), 103);

    // ── Health Bars (drain inward toward center timer) ───────────────────────
    this.hpBarW = 372;
    const hpBarH = 26;
    const hpY = 34;

    const p1RightEdge = VIEW_W / 2 - 42;
    const p1LeftEdge = p1RightEdge - this.hpBarW;
    hud(this.add.rectangle(p1LeftEdge + this.hpBarW / 2, hpY, this.hpBarW + 8, hpBarH + 8, 0x94a3b8).setStrokeStyle(2, 0x0f172a), 100);
    hud(this.add.rectangle(p1LeftEdge + this.hpBarW / 2, hpY, this.hpBarW + 2, hpBarH + 2, 0x0f172a).setStrokeStyle(2, 0xf5a623), 101);
    this.p1TrailBar = hud(this.add.rectangle(p1RightEdge, hpY, this.hpBarW, hpBarH - 4, 0xfef08a).setOrigin(1, 0.5), 102);
    this.p1HpBar = hud(this.add.rectangle(p1RightEdge, hpY, this.hpBarW, hpBarH - 4, 0x22c55e).setOrigin(1, 0.5), 103);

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

    const hudMenuBtn = hud(
      this.add.rectangle(cx, 88, 76, 20, 0x0f172a, 0.92)
        .setStrokeStyle(1.5, 0x94a3b8)
        .setInteractive({ useHandCursor: true }),
      106
    );
    hud(this.add.text(cx, 88, '❚❚ PAUSA', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '6.5px',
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
    hud(this.add.rectangle(p1LeftEdge + 135, 63, 270, 20, 0x090d1c, 0.92).setStrokeStyle(2, 0xf5a623), 101);
    hud(this.add.text(p1LeftEdge + 10, 63, `${this.p1.charDef.name} • ${this.p1.charDef.title}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7px',
      color: '#f8fafc',
    }).setOrigin(0, 0.5), 102);

    hud(this.add.rectangle(p2LeftEdge + this.hpBarW - 135, 63, 270, 20, 0x090d1c, 0.92).setStrokeStyle(2, 0xf5a623), 101);
    const p2Title = this.mode === '1p'
      ? `CPU (${(DIFFICULTY_PRESETS[this.difficulty]?.label || 'NORMALE')})`
      : this.p2.charDef.title;
    hud(this.add.text(p2LeftEdge + this.hpBarW - 10, 63, `${p2Title} • ${this.p2.charDef.name}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7px',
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
    this.p1SuperReadyTxt = hud(this.add.text(p1LeftEdge + this.meterW + 10, meterY, 'SUPER [E/△]!', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7.5px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(0, 0.5).setVisible(false), 104);

    const p2MeterRight = p2LeftEdge + this.hpBarW;
    hud(this.add.rectangle(p2MeterRight - this.meterW / 2, meterY, this.meterW + 4, 12, 0x090d1c).setStrokeStyle(2, 0x64748b), 101);
    this.p2MeterBar = hud(this.add.rectangle(p2MeterRight, meterY, 0, 8, this.p2.charDef.accentColor).setOrigin(1, 0.5), 102);
    this.p2SuperReadyTxt = hud(this.add.text(p2MeterRight - this.meterW - 10, meterY, this.mode === '1p' ? 'SUPER PRONTA!' : 'SUPER [O/△]!', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7.5px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 3,
    }).setOrigin(1, 0.5).setVisible(false), 104);

    // ── Combo & Move Callout Texts ───────────────────────────────────────────
    this.p1ComboTxt = hud(this.add.text(28, 130, '', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '26px',
      color: '#fbbf24',
      stroke: '#000000',
      strokeThickness: 6,
    }).setAlpha(0), 110);

    this.p2ComboTxt = hud(this.add.text(VIEW_W - 28, 130, '', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '26px',
      color: '#38bdf8',
      stroke: '#000000',
      strokeThickness: 6,
    }).setOrigin(1, 0).setAlpha(0), 110);

    // ── Center Announcement Text ("ROUND 1", "VIA!", "K.O.!") ────────────────
    this.announceText = hud(this.add.text(VIEW_W / 2, VIEW_H / 2 - 20, '', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '72px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 12,
    }).setOrigin(0.5).setAlpha(0), 130);

    this.subAnnounceText = hud(this.add.text(VIEW_W / 2, VIEW_H / 2 + 44, '', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '13px',
      color: '#f8fafc',
      stroke: '#000000',
      strokeThickness: 5,
    }).setOrigin(0.5).setAlpha(0), 130);

    // ── Bottom Controls Strip ────────────────────────────────────────────────
    hud(this.add.rectangle(VIEW_W / 2, VIEW_H - 14, VIEW_W, 28, 0x050814, 0.8), 100);
    this._pcBarText = this.mode === '1p'
      ? `${CONTROLS_HELP.p1}  |  H Hitbox • M Audio • Esc Pausa`
      : 'G1: WASD F/G/C R/T E  |  G2: Frecce J/K/L U/I O  |  2x Scatto • H Hitbox • M Audio • Esc Pausa';
    this._psBarText = 'PS4/PS5: □ Leggero • ○ Pesante • × SP1 • L2/R2 SP2 • L1/R1 Parata • △ Super • OPTIONS Pausa';
    this.bottomBarText = hud(this.add.text(VIEW_W / 2, VIEW_H - 14, this._pcBarText, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7px',
      color: '#cbd5e1',
    }).setOrigin(0.5), 101);
    this._showingPadHint = false;
    this.controlsModal = null;
  }

  _startRound() {
    this.phase = 'intro';
    this.roundTimer = GAME_CONFIG.ROUND_TIME;
    this.roundTimerAccum = 0;
    this.p1TrailHp = this.p1.maxHp;
    this.p2TrailHp = this.p2.maxHp;

    this._setFlyOwnerKO(false);

    // Clear active projectiles
    this.projectiles.forEach((p) => p.destroy());
    this.projectiles = [];

    const centerX = GAME_CONFIG.STAGE_W / 2;
    this.p1.resetForRound(centerX - 210, 1);
    this.p2.resetForRound(centerX + 210, -1);
    this.cameras.main.scrollX = (GAME_CONFIG.STAGE_W - GAME_CONFIG.VIEW_W) / 2;

    this._showAnnouncement(`ROUND ${this.roundNumber}`, 'PRONTI!', 820, () => {
      SoundFX.playRoundAnnounce();
      this._showAnnouncement('VIA!', '', 600, () => {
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
    const label = moveName.endsWith('!') ? moveName : `${moveName}!`;
    const txt = this.add.text(x, 110, label, {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '19px',
      color: fighter.charDef.accentHex,
      stroke: '#000000',
      strokeThickness: 5,
    }).setOrigin(isLeft ? 0 : 1, 0.5).setScrollFactor(0).setDepth(115);

    this.tweens.add({
      targets: txt,
      y: 96,
      alpha: 0,
      duration: 980,
      ease: 'Power2',
      onComplete: () => txt.destroy(),
    });
  }

  triggerSuperCutin(fighter, move) {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    this.phase = 'super_freeze';
    this.superFreezeMs = 760;
    SoundFX.playSuperFlash();
    this._flashFlyNeon();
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
      '★ MOSSA SUPER ★',
      {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '12px',
        color: fighter.charDef.accentHex,
        stroke: '#000000',
        strokeThickness: 4,
      }
    ).setOrigin(fighter.slot === 1 ? 1 : 0, 0.5);

    container.add([darkBg, bandBorder, bandBg, cutinImg, superTitle, tag]);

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
    if (move.superType === 'nick_phase') {
      // Nick ghost phasing dash! Extra speed aura burst + toast
      this.spawnVFX('vfx_dust', owner.x - owner.facing * 24, GAME_CONFIG.GROUND_Y - 22, 1.0, 320, owner.facing < 0);
      this.cameras.main.shake(180, 0.006);
      this._showToast('NICK: VELOCITÀ +28%!');
    } else if (move.superType === 'mysterious_beam') {
      // Pressurized multi-hit Sanitizer Mega-Beam (duckable at chest height!)
      SoundFX.playSanitizer();
      const beam = new Projectile(this, owner, {
        type: 'sanitizer_beam',
        texture: 'vfx_sanitizer_beam',
        splashTexture: 'vfx_sanitizer_splash',
        speed: 740,
        offsetX: 112,
        offsetY: -152,
        damage: 6,
        chipDamage: 2,
        knockback: 230,
        launchY: -220,
        knockdown: true,
        hitstunMs: 320,
        slowMs: 1800,
        multiHit: true,
        isSuper: true,
        isHighBeam: true,
        hitCooldownMs: 115,
        stretchX: 2.35,
        scale: 1.18,
        boxW: 270,
        boxH: 76,
        lifetimeMs: 940,
      });
      this.projectiles.push(beam);
      this.cameras.main.shake(260, 0.008);
    } else if (move.superType === 'buff_super' && move.buff) {
      // Self-buff Super (e.g. Ale "CALDO? ZERO PROBLEMI!", Alle, Matte, Tommi)
      owner.applyBuff(move.buff);
      SoundFX.playPowerUp();
      this.spawnVFX('vfx_clash', owner.x, owner.y - 115, 1.25, 360);
      this.cameras.main.shake(160, 0.005);
      if (move.buff.label) {
        this._showToast(move.buff.label);
      }
    } else if (move.superType === 'camera_flash') {
      // Andre camera strobe flash — bright white burst!
      SoundFX.playFlash();
      this.cameras.main.flash(280, 255, 255, 255, true);
      this.spawnVFX('vfx_clash', owner.x + owner.facing * 95, owner.y - 135, 1.5, 320);
    } else if (move.superType === 'bike_dash') {
      // Gere racing bike rush!
      SoundFX.playBikeBell();
      this.spawnVFX('vfx_dust', owner.x - owner.facing * 30, GAME_CONFIG.GROUND_Y - 18, 1.05, 320, owner.facing < 0);
      this.cameras.main.shake(200, 0.006);
    } else if (move.superType === 'sky_bolts') {
      // Gabri "TEMPO DI VENDERE!" — 3 trading-chart lightning bolts from the sky!
      const target = owner === this.p1 ? this.p2 : this.p1;
      const offsets = move.boltOffsets || [110, 235, 360];
      let alreadyHit = false;
      offsets.forEach((dist, i) => {
        const bx = Phaser.Math.Clamp(owner.x + owner.facing * dist, GAME_CONFIG.STAGE_PAD_X, GAME_CONFIG.STAGE_W - GAME_CONFIG.STAGE_PAD_X);
        // Telegraph ground marker
        const warn = this.add.ellipse(bx, GAME_CONFIG.GROUND_Y + 2, 74, 18, 0xef4444, 0.55).setDepth(18);
        this.time.delayedCall(150 + i * 145, () => {
          warn.destroy();
          if (this.phase !== 'fighting' || owner.state === 'ko') return;
          SoundFX.playThunder();
          this.cameras.main.shake(170, 0.009);
          this._flashFlyNeon();

          const boltColor = i % 2 === 0 ? 0xef4444 : 0x22c55e;
          const beamRect = this.add.rectangle(bx, GAME_CONFIG.GROUND_Y - 240, 44, 490, boltColor, 0.92).setDepth(26);
          const coreRect = this.add.rectangle(bx, GAME_CONFIG.GROUND_Y - 240, 16, 490, 0xfef08a, 0.98).setDepth(27);
          this.spawnVFX('vfx_hit_spark', bx, GAME_CONFIG.GROUND_Y - 40, 1.25, 280);
          this.tweens.add({
            targets: [beamRect, coreRect],
            alpha: 0,
            scaleX: 0.25,
            duration: 280,
            onComplete: () => {
              beamRect.destroy();
              coreRect.destroy();
            },
          });

          if (!alreadyHit && !target.isInvulnerable()) {
            const boltBox = { x: bx - 36, y: 20, w: 72, h: GAME_CONFIG.GROUND_Y - 20 };
            if (rectsOverlap(boltBox, target.getHurtbox())) {
              alreadyHit = true;
              const cpuMult = this.ai && owner === this.p2 ? this.ai.getDamageMultiplier() : 1;
              const dmg = Math.max(1, Math.round((move.boltDamage || 24) * owner.getAttackMultiplier() * cpuMult));
              const res = target.receiveHit({
                damage: dmg,
                chipDamage: 5,
                knockback: 360,
                launchY: -360,
                hitstunMs: 420,
                blockstunMs: 240,
                attackerFacing: owner.facing,
                isOverhead: true,
                heavy: true,
                knockdown: true,
                hitX: bx,
                hitY: target.y - 120,
              });
              if (!res.blocked && !res.ignored) {
                owner.comboCount++;
                owner.comboResetTimer = 1450;
                this._showCombo(owner);
                this.hitstopMs = res.ko ? 190 : 95;
                if (res.ko) this._finishRound(owner.slot, 'K.O.!');
              }
            }
          }
        });
      });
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
    // Switch bottom strip automatically if a PlayStation/gamepad controller is connected
    const padConnected = !!this.input.gamepad?.getPad(0);
    if (padConnected !== this._showingPadHint && this.bottomBarText) {
      this._showingPadHint = padConnected;
      this.bottomBarText.setText(padConnected ? this._psBarText : this._pcBarText);
    }

    if (this.isPaused) {
      const p1 = this.padReader.read(this, 0);
      if (this.controlsModal) {
        if (p1.leftJustPressed || p1.rightJustPressed || p1.stageJustPressed) {
          SoundFX.playMenuMove();
          this.controlsModal.toggleTab();
        } else if (p1.backJustPressed || p1.confirmJustPressed || p1.pauseJustPressed) {
          this.controlsModal.close();
        }
      } else if (p1.pauseJustPressed || p1.backJustPressed) {
        this._togglePause();
      }
      return;
    }

    if (this.phase === 'super_freeze') {
      this.superFreezeMs -= dtMs;
      if (this.superFreezeMs <= 0) {
        this.phase = 'fighting';
      }
      this._updateHUD(dtMs);
      return;
    }

    if (this.hitstopMs > 0) {
      this.hitstopMs -= dtMs;
      this._updateHUD(dtMs);
      return;
    }

    const canControl = this.phase === 'fighting';

    const p1Input = canControl ? this._readPlayerInput(1) : this._emptyInput();
    const p2Input = canControl
      ? this.ai
        ? this.ai.getInput(dtMs, this.p2, this.p1, this)
        : this._readPlayerInput(2)
      : this._emptyInput();

    this.p1.update(dtMs, p1Input, this.p2, canControl);
    this.p2.update(dtMs, p2Input, this.p1, canControl);

    this._resolveFighterSpacing();

    if (this.phase === 'fighting') {
      this._checkMeleeHit(this.p1, this.p2);
      this._checkMeleeHit(this.p2, this.p1);
      this._updateProjectiles(dtMs);
      this._updateRoundTimer(dtMs);
    } else {
      this.projectiles.forEach((p) => p.update(dtMs));
      this.projectiles = this.projectiles.filter((p) => !p.dead);
    }

    this._updateCamera();
    this._updateHUD(dtMs);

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

    if (b1.w > 0 && b2.w > 0 && rectsOverlap(b1, b2)) {
      const dx = this.p2.x - this.p1.x;
      const dir = dx >= 0 ? 1 : -1;
      const overlap = GAME_CONFIG.MIN_FIGHTER_DIST - Math.abs(dx);
      if (overlap > 0) {
        this.p1.x -= dir * (overlap * 0.5);
        this.p2.x += dir * (overlap * 0.5);
      }
    }

    const minX = GAME_CONFIG.STAGE_PAD_X;
    const maxX = GAME_CONFIG.STAGE_W - GAME_CONFIG.STAGE_PAD_X;
    this.p1.x = Phaser.Math.Clamp(this.p1.x, minX, maxX);
    this.p2.x = Phaser.Math.Clamp(this.p2.x, minX, maxX);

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
    const heavy = attacker.currentMoveKey !== 'light' && attacker.currentMoveKey !== 'crouch_light';
    const hitX = (Math.max(hitbox.x, hurtbox.x) + Math.min(hitbox.x + hitbox.w, hurtbox.x + hurtbox.w)) / 2;
    const hitY = (Math.max(hitbox.y, hurtbox.y) + Math.min(hitbox.y + hitbox.h, hurtbox.y + hurtbox.h)) / 2;

    const cpuMult = this.ai && attacker === this.p2 ? this.ai.getDamageMultiplier() : 1;
    const rawDamage = isFinalMulti && move.finalDamage ? move.finalDamage : move.damage;
    const scaledDmg = Math.max(1, Math.round(rawDamage * attacker.getAttackMultiplier() * cpuMult));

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
      knockdown: isFinalMulti && !!move.knockdown,
      slowMs: isFinalMulti ? (move.slowMs || 0) : 0,
      dizzyMs: isFinalMulti ? (move.dizzyMs || 0) : 0,
      splashVfx: isFinalMulti && !!move.slowMs,
      hitX,
      hitY,
    });

    if (result.ignored) return;

    if (move.meterGain && attacker.currentMoveKey !== 'super') {
      attacker.addMeter(result.blocked ? Math.ceil(move.meterGain * 0.4) : move.meterGain);
    }

    if (!result.blocked) {
      attacker.attackLanded = true;
      attacker.comboCount++;
      attacker.comboResetTimer = 1450;
      this._showCombo(attacker);
      this.hitstopMs = result.ko ? 190 : heavy || result.knockdown ? 74 : 42;
      if (heavy || result.ko || result.knockdown) {
        this.cameras.main.shake(result.ko ? 290 : 125, result.ko ? 0.014 : 0.006);
        this._flashFlyNeon();
      }
    } else {
      this.hitstopMs = 35;
    }

    if (result.ko) {
      this._finishRound(attacker.slot, 'K.O.!');
    }
  }

  _updateProjectiles(dtMs) {
    // 1. Update positions
    for (const proj of this.projectiles) {
      proj.update(dtMs);
    }

    // 2. Projectile vs Projectile clash! (Normal projectiles cancel each other out with sparks!)
    for (let i = 0; i < this.projectiles.length; i++) {
      const a = this.projectiles[i];
      if (a.dead) continue;
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const b = this.projectiles[j];
        if (b.dead || a.owner === b.owner) continue;
        if (rectsOverlap(a.getHitbox(), b.getHitbox())) {
          const cx = (a.x + b.x) / 2;
          const cy = (a.y + b.y) / 2;
          this.spawnVFX('vfx_clash', cx, cy, 0.9, 260);
          SoundFX.playClash();
          if (!a.isSuper) a.destroy();
          if (!b.isSuper) b.destroy();
          if (a.dead) break;
        }
      }
    }

    // 3. Projectile vs Fighter hits
    for (const proj of this.projectiles) {
      if (proj.dead || proj.hitCooldown > 0) continue;

      const target = proj.owner === this.p1 ? this.p2 : this.p1;
      // Ghost phasing passes right through projectiles!
      if (target.isProjectileImmune()) continue;
      // High chest beam can be ducked under!
      if (proj.isHighBeam && target.isCrouching) continue;

      const pBox = proj.getHitbox();
      const hBox = target.getHurtbox();

      if (rectsOverlap(pBox, hBox)) {
        const cpuMult = this.ai && proj.owner === this.p2 ? this.ai.getDamageMultiplier() : 1;
        const scaledProjDmg = Math.max(1, Math.round(proj.damage * proj.owner.getAttackMultiplier() * cpuMult));
        const isHeavyProj = proj.damage >= 10 || proj.multiHit || proj.isSuper;

        const result = target.receiveHit({
          damage: scaledProjDmg,
          chipDamage: proj.chipDamage,
          knockback: proj.knockback,
          launchY: proj.launchY,
          knockdown: proj.knockdown && !proj.multiHit,
          hitstunMs: proj.hitstunMs,
          blockstunMs: 155,
          attackerFacing: proj.facing,
          heavy: isHeavyProj,
          slowMs: proj.slowMs,
          splashVfx: !!proj.splashTexture,
          hitX: proj.x,
          hitY: proj.y,
        });

        if (result.ignored) continue;

        if (!result.blocked) {
          proj.owner.comboCount++;
          proj.owner.comboResetTimer = 1450;
          this._showCombo(proj.owner);
          this.hitstopMs = result.ko ? 185 : isHeavyProj ? 54 : 38;
          this.cameras.main.shake(result.ko ? 260 : 90, result.ko ? 0.012 : 0.0045);
          if (isHeavyProj) this._flashFlyNeon();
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
    txt.setText(`${attacker.comboCount} COLPI!`).setAlpha(1).setScale(1.25);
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
        const p1Ratio = this.p1.hp / this.p1.maxHp;
        const p2Ratio = this.p2.hp / this.p2.maxHp;
        const winnerSlot = p1Ratio >= p2Ratio ? 1 : 2;
        this._finishRound(winnerSlot, 'TEMPO SCADUTO!');
      }
    }
  }

  _finishRound(winnerSlot, headline) {
    if (this.phase === 'round_over' || this.phase === 'match_over') return;
    this.phase = 'round_over';

    SoundFX.playKO();
    this._flashFlyNeon();
    this._setFlyOwnerKO(true);

    const winner = winnerSlot === 1 ? this.p1 : this.p2;
    const loser = winnerSlot === 1 ? this.p2 : this.p1;
    if (winnerSlot === 1) this.p1Rounds++;
    else this.p2Rounds++;

    this.p1Pips.forEach((pip, i) => pip.setFillStyle(i < this.p1Rounds ? 0xfbbf24 : 0x1e293b));
    this.p2Pips.forEach((pip, i) => pip.setFillStyle(i < this.p2Rounds ? 0xfbbf24 : 0x1e293b));

    this._showAnnouncement(headline, `${winner.charDef.name} VINCE IL ROUND ${this.roundNumber}!`, 1450, () => {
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
    ui(this.add.rectangle(VIEW_W / 2, VIEW_H / 2, 620, 380, 0x0f172a, 0.97)
      .setStrokeStyle(4, winner.charDef.accentColor), 161);

    ui(this.add.image(VIEW_W / 2 - 178, VIEW_H / 2 - 28, winner.charDef.portraitKey)
      .setDisplaySize(168, 168), 162);
    ui(this.add.rectangle(VIEW_W / 2 - 178, VIEW_H / 2 - 28, 174, 174, 0, 0)
      .setStrokeStyle(3, 0xfbbf24), 163);

    ui(this.add.text(VIEW_W / 2 + 86, VIEW_H / 2 - 90, `VINCE ${winner.charDef.name}!`, {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '34px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 7,
      wordWrap: { width: 320 },
      align: 'center',
    }).setOrigin(0.5), 163);

    ui(this.add.text(VIEW_W / 2 + 86, VIEW_H / 2 - 42, `${winner.charDef.title}  •  ${this.p1Rounds} - ${this.p2Rounds}`, {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8.5px',
      color: '#cbd5e1',
    }).setOrigin(0.5), 163);

    ui(this.add.text(VIEW_W / 2 + 86, VIEW_H / 2 + 6, winner.charDef.victoryQuote || '', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8px',
      color: winner.charDef.accentHex,
      align: 'center',
      wordWrap: { width: 280 },
      lineSpacing: 6,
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
        fontSize: '9.5px',
        color: fill === 0xf5a623 ? '#0f172a' : '#f8fafc',
      }).setOrigin(0.5), 166);
      b.on('pointerover', () => b.setStrokeStyle(3, 0xfde047));
      b.on('pointerout', () => b.setStrokeStyle(2, 0xffffff));
      b.on('pointerdown', () => {
        SoundFX.playMenuSelect();
        cb();
      });
    };

    makeBtn(VIEW_W / 2 - 148, VIEW_H / 2 + 106, 240, 'RIVINCITA [INVIO]', 0xf5a623, () => {
      this.scene.restart({
        mode: this.mode,
        p1Char: this.p1CharId,
        p2Char: this.p2CharId,
        difficulty: this.difficulty,
        stageId: this.stageId,
      });
    });

    makeBtn(VIEW_W / 2 + 144, VIEW_H / 2 + 106, 250, 'CAMBIA LOTTATORE', 0x1e293b, () => {
      this._goToSelect();
    });

    makeBtn(VIEW_W / 2, VIEW_H / 2 + 160, 240, 'MENU PRINCIPALE', 0x0f172a, () => {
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
          stageId: this.stageId,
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
    if (this.controlsModal) {
      this.controlsModal.close();
      return;
    }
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
    ui(this.add.rectangle(VIEW_W / 2, VIEW_H / 2, 396, 374, 0x0f172a, 0.97).setStrokeStyle(3, 0xf5a623), 171);
    ui(this.add.text(VIEW_W / 2, VIEW_H / 2 - 142, 'PAUSA', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '34px',
      color: '#fde047',
    }).setOrigin(0.5), 172);

    const makeBtn = (y, label, fill, cb) => {
      const b = ui(
        this.add.rectangle(VIEW_W / 2, y, 296, 42, fill)
          .setStrokeStyle(2, 0x94a3b8)
          .setInteractive({ useHandCursor: true }),
        173
      );
      ui(this.add.text(VIEW_W / 2, y, label, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '9.5px',
        color: fill === 0xf5a623 ? '#0f172a' : '#f8fafc',
      }).setOrigin(0.5), 174);
      b.on('pointerover', () => b.setStrokeStyle(3, 0xfbbf24));
      b.on('pointerout', () => b.setStrokeStyle(2, 0x94a3b8));
      b.on('pointerdown', () => {
        SoundFX.playMenuSelect();
        cb();
      });
    };

    makeBtn(VIEW_H / 2 - 74, 'RIPRENDI [ESC]', 0xf5a623, () => this._togglePause());
    makeBtn(VIEW_H / 2 - 20, 'COMANDI (PC / PS)', 0x0c4a6e, () => {
      if (this.controlsModal) return;
      this.controlsModal = new ControlsModal(this, () => {
        this.controlsModal = null;
      });
    });
    makeBtn(VIEW_H / 2 + 34, 'RICOMINCIA SFIDA', 0x1e293b, () => {
      this.isPaused = false;
      this.scene.restart({
        mode: this.mode,
        p1Char: this.p1CharId,
        p2Char: this.p2CharId,
        difficulty: this.difficulty,
        stageId: this.stageId,
      });
    });
    makeBtn(VIEW_H / 2 + 88, 'CAMBIA LOTTATORE', 0x1e293b, () => this._goToSelect());
    makeBtn(VIEW_H / 2 + 142, 'MENU PRINCIPALE', 0x1e293b, () => this._goToTitle());
  }

  _goToSelect() {
    this.isPaused = false;
    TouchControls.hide();
    SoundFX.stopBGM();
    this.scene.start('SelectScene', { mode: this.mode, difficulty: this.difficulty, stageId: this.stageId });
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
    this.p1TrailHp = Math.max(this.p1.hp, this.p1TrailHp - 38 * dt);
    this.p2TrailHp = Math.max(this.p2.hp, this.p2TrailHp - 38 * dt);

    const p1Ratio = this.p1.hp / this.p1.maxHp;
    const p2Ratio = this.p2.hp / this.p2.maxHp;
    this.p1HpBar.width = Math.max(0, this.hpBarW * p1Ratio);
    this.p2HpBar.width = Math.max(0, this.hpBarW * p2Ratio);
    this.p1TrailBar.width = Math.max(0, this.hpBarW * (this.p1TrailHp / this.p1.maxHp));
    this.p2TrailBar.width = Math.max(0, this.hpBarW * (this.p2TrailHp / this.p2.maxHp));

    const hpColor = (ratio) => {
      if (ratio > 0.5) return 0x22c55e;
      if (ratio > 0.25) return 0xfacc15;
      return blinkLow ? 0xef4444 : 0x991b1b;
    };
    this.p1HpBar.setFillStyle(hpColor(p1Ratio));
    this.p2HpBar.setFillStyle(hpColor(p2Ratio));

    this.timerText.setText(String(this.roundTimer).padStart(2, '0'));
    this.timerText.setColor(this.roundTimer <= 10 && blinkLow ? '#ef4444' : '#fde047');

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
      if (!rect || rect.w <= 0) return;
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
