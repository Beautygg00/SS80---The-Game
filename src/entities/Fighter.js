import Phaser from 'phaser';
import { GAME_CONFIG, FRAME_INDEX, BELT_COLORS, computeFighterStats } from '../core/Config.js';
import { SoundFX } from '../audio/SoundFX.js';

const ANCHOR_X_RIGHT = 116 / 256;
const ANCHOR_X_LEFT = (256 - 116) / 256;
const ANCHOR_Y = 248 / 256;

export class Fighter {
  constructor(scene, { slot, charDef, x, facing, isMirrorAlt = false }) {
    this.scene = scene;
    this.slot = slot; // 1 or 2
    this.charDef = charDef;
    this.isMirrorAlt = isMirrorAlt;
    this.derived = computeFighterStats(charDef.stats);

    this.x = x;
    this.y = GAME_CONFIG.GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 = right, -1 = left

    this.maxHp = this.derived.maxHp;
    this.hp = this.maxHp;
    this.meter = 0;
    this.state = 'idle'; // idle, walk, dash, jump, crouch, block, attack, hurt, knockdown, wakeup, ko, victory
    this.isCrouching = false;
    this.isBlocking = false;
    this.usingDedicatedBlock = false;
    this.isGrounded = true;

    // Timers & combat state
    this.stunTimer = 0;
    this.dizzyTimer = 0;
    this.hitFlashTimer = 0;
    this.slowTimer = 0;
    this.speedBoostTimer = 0;
    this.buffTimer = 0;
    this.buffAtkMult = 1;
    this.buffDefMult = 1;
    this.buffSpeedMult = 1;
    this.buffTint = null;
    this.phasingTimer = 0;
    this.invulnTimer = 0;
    this.dashTimer = 0;
    this.dashDir = 1;
    this.dashIsBack = false;
    this.afterimageTimer = 0;
    this.knockdownTimer = 0;
    this.wakeupTimer = 0;
    this.knockdownBounced = false;
    this.comboCount = 0;
    this.comboResetTimer = 0;
    this.hitsTakenInCombo = 0;
    this.cooldowns = { special1: 0, special2: 0, dash: 0 };

    // Double-tap dash tracker
    this._lastDirTap = { dir: 0, time: 0 };
    this._prevLeft = false;
    this._prevRight = false;

    // Per-fighter round counters
    this.throwIndex = 0;
    this.beltColorIdx = 0;

    // Active attack state
    this.currentMoveKey = null;
    this.currentMove = null;
    this.attackElapsed = 0;
    this.attackHasHit = false;
    this.attackLanded = false; // allows combo cancelling on hit!
    this.attackProjectileSpawned = false;
    this.attackHitIndex = 0;
    this.nextMultiHitAt = 0;

    // Squash & stretch visual juice
    this.scaleXMod = 1;
    this.scaleYMod = 1;

    // Shadow ellipse on floor
    this.shadow = scene.add.ellipse(this.x, GAME_CONFIG.GROUND_Y + 4, 122, 22, 0x050712, 0.56);
    this.shadow.setDepth(5);

    // Main sprite
    this.sprite = scene.add.sprite(this.x, this.y, charDef.spriteKey, FRAME_INDEX.IDLE_1);
    this.sprite.setScale(GAME_CONFIG.SPRITE_SCALE);
    this.sprite.setDepth(10 + slot);

    // Visual aura for full super meter / buffs
    this.superAura = scene.add.ellipse(this.x, this.y - 105, 134, 212, charDef.accentColor, 0);
    this.superAura.setDepth(9);

    // Dizzy/stun floating badge (shown when flashed by Andre!)
    this.dizzyBadge = scene.add.text(this.x, this.y - 215, '★ STORDITO ★', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '9px',
      color: '#fde047',
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setDepth(28).setVisible(false);

    this._clearTint();
    this._applyFacing();
    this.playIdle();
  }

  resetForRound(x, facing) {
    this.x = x;
    this.y = GAME_CONFIG.GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = this.maxHp;
    // Keep 35% of meter between rounds like classic arcade fighters
    this.meter = Math.min(GAME_CONFIG.MAX_METER, Math.floor(this.meter * 0.35));
    this.state = 'idle';
    this.isCrouching = false;
    this.isBlocking = false;
    this.usingDedicatedBlock = false;
    this.isGrounded = true;
    this.stunTimer = 0;
    this.dizzyTimer = 0;
    this.hitFlashTimer = 0;
    this.slowTimer = 0;
    this.speedBoostTimer = 0;
    this.buffTimer = 0;
    this.buffAtkMult = 1;
    this.buffDefMult = 1;
    this.buffSpeedMult = 1;
    this.buffTint = null;
    this.phasingTimer = 0;
    this.invulnTimer = 0;
    this.dashTimer = 0;
    this.knockdownTimer = 0;
    this.wakeupTimer = 0;
    this.knockdownBounced = false;
    this.comboCount = 0;
    this.comboResetTimer = 0;
    this.hitsTakenInCombo = 0;
    this.throwIndex = 0;
    this.cooldowns = { special1: 0, special2: 0, dash: 0 };
    this.currentMoveKey = null;
    this.currentMove = null;
    this.attackElapsed = 0;
    this.attackHasHit = false;
    this.attackLanded = false;
    this.attackProjectileSpawned = false;
    this.scaleXMod = 1;
    this.scaleYMod = 1;
    this.sprite.setAlpha(1);
    this.sprite.setAngle(0);
    this.dizzyBadge.setVisible(false);
    this._clearTint();
    this._applyFacing();
    this.playIdle();
    this.syncVisuals();
  }

  _clearTint() {
    if (this.phasingTimer > 0) {
      this.sprite.setTint(0xd8b4fe);
    } else if (this.buffTimer > 0 && this.buffTint) {
      this.sprite.setTint(this.buffTint);
    } else if (this.speedBoostTimer > 0) {
      this.sprite.setTint(0xfef08a);
    } else if (this.slowTimer > 0) {
      this.sprite.setTint(0x9be7ff);
    } else if (this.isMirrorAlt) {
      this.sprite.setTint(0xc7d2fe);
    } else {
      this.sprite.clearTint();
    }
  }

  applyBuff({ durationMs = 6000, atkMult = 1, defMult = 1, speedMult = 1, tint = 0xfef08a }) {
    this.buffTimer = Math.max(this.buffTimer, durationMs);
    this.buffAtkMult = atkMult;
    this.buffDefMult = defMult;
    this.buffSpeedMult = speedMult;
    this.buffTint = tint;
    this._clearTint();
  }

  getAttackMultiplier() {
    return this.derived.damageMult * (this.buffTimer > 0 ? this.buffAtkMult : 1);
  }

  _applyFacing() {
    const faceLeft = this.facing === -1;
    this.sprite.setFlipX(faceLeft);
    this.sprite.setOrigin(faceLeft ? ANCHOR_X_LEFT : ANCHOR_X_RIGHT, ANCHOR_Y);
  }

  playIdle() {
    const animKey = `${this.charDef.id}_idle`;
    if (this.sprite.anims.currentAnim?.key !== animKey) {
      this.sprite.play(animKey);
    }
  }

  playWalk(reverse = false) {
    const animKey = `${this.charDef.id}_walk`;
    if (this.sprite.anims.currentAnim?.key !== animKey) {
      this.sprite.play(animKey);
    }
    const baseMs = reverse ? 135 : 108;
    this.sprite.anims.msPerFrame = this.speedBoostTimer > 0 ? Math.round(baseMs * 0.78) : baseMs;
  }

  setStaticFrame(frameIdx) {
    if (this.sprite.anims.isPlaying) {
      this.sprite.stop();
    }
    this.sprite.setFrame(frameIdx);
  }

  addMeter(amount) {
    const scaled = Math.max(1, Math.round(amount * this.derived.meterMult));
    this.meter = Math.min(GAME_CONFIG.MAX_METER, this.meter + scaled);
  }

  isAttacking() {
    return this.state === 'attack';
  }

  isProjectileImmune() {
    return this.phasingTimer > 0 || this.invulnTimer > 0 || this.state === 'knockdown' || this.state === 'wakeup';
  }

  isInvulnerable() {
    return this.invulnTimer > 0 || this.state === 'knockdown' || this.state === 'ko' || this.state === 'victory';
  }

  isInActiveFrames() {
    if (this.state !== 'attack' || !this.currentMove) return false;
    return (
      this.attackElapsed >= this.currentMove.startupMs &&
      this.attackElapsed < this.currentMove.startupMs + this.currentMove.activeMs
    );
  }

  getPushbox() {
    if (this.phasingTimer > 0) {
      return { x: -9999, y: -9999, w: 0, h: 0 };
    }
    const w = 64;
    const h = this.isCrouching ? 120 : 185;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  getHurtbox() {
    if (this.state === 'ko' || this.state === 'knockdown') {
      return { x: this.x - 60, y: this.y - 40, w: 120, h: 40 };
    }
    const w = this.isCrouching ? 84 : 78;
    const h = this.isCrouching ? 122 : this.isGrounded ? 196 : 162;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  getGuardbox() {
    if (!this.isBlocking) return null;
    const w = 44;
    const h = this.isCrouching ? 120 : 184;
    const gx = this.facing === 1 ? this.x + 6 : this.x - 6 - w;
    return { x: gx, y: this.y - h, w, h };
  }

  getActiveHitbox() {
    if (!this.isInActiveFrames() || !this.currentMove?.hitbox) return null;
    const hb = this.currentMove.hitbox;
    const x = this.facing === 1 ? this.x + hb.x : this.x - hb.x - hb.w;
    return { x, y: this.y + hb.y, w: hb.w, h: hb.h };
  }

  canCancelInto(nextMoveKey) {
    if (this.state !== 'attack' || !this.currentMove || !this.attackLanded) return false;
    if (!this.currentMove.cancelInto) return false;
    return this.currentMove.cancelInto.includes(nextMoveKey);
  }

  _spawnAfterimage(tint = null, alpha = 0.48) {
    const ghost = this.scene.add.image(
      Math.round(this.x),
      Math.round(this.y),
      this.charDef.spriteKey,
      this.sprite.frame.name
    );
    ghost.setOrigin(this.sprite.originX, this.sprite.originY);
    ghost.setFlipX(this.sprite.flipX);
    ghost.setScale(this.sprite.scaleX, this.sprite.scaleY);
    ghost.setDepth(this.sprite.depth - 1);
    ghost.setTint(tint ?? this.charDef.accentColor);
    ghost.setAlpha(alpha);
    this.scene.tweens.add({
      targets: ghost,
      alpha: 0,
      duration: 210,
      ease: 'Power2',
      onComplete: () => ghost.destroy(),
    });
  }

  startDash(dir) {
    if (!this.isGrounded || this.cooldowns.dash > 0) return false;
    const isBack = dir !== this.facing;
    this.state = 'dash';
    this.dashDir = dir;
    this.dashIsBack = isBack;
    this.dashTimer = isBack ? 210 : 230;
    this.cooldowns.dash = isBack ? 390 : 320;
    this.isBlocking = false;
    this.isCrouching = false;
    this.afterimageTimer = 0;

    const boostMult = this.speedBoostTimer > 0 ? 1.25 : 1.0;
    const speed = this.derived.dashSpeed * (isBack ? 0.84 : 1.05) * boostMult;
    this.vx = dir * speed;

    if (isBack) {
      this.invulnTimer = Math.max(this.invulnTimer, 130);
    }

    this.setStaticFrame(isBack ? FRAME_INDEX.DASH_BACK : FRAME_INDEX.DASH_FWD);
    this.scaleXMod = 1.08;
    this.scaleYMod = 0.93;
    this.scene.spawnVFX('vfx_dust', this.x - dir * 24, GAME_CONFIG.GROUND_Y - 18, 0.62, 260, dir < 0);
    SoundFX.playDash();
    return true;
  }

  startAttack(moveKey) {
    const move = this.charDef.moves[moveKey];
    if (!move) return false;

    if (moveKey === 'special1' && this.cooldowns.special1 > 0) return false;
    if (moveKey === 'special2' && this.cooldowns.special2 > 0) return false;
    if (moveKey === 'super' && this.meter < (move.meterCost || 100)) return false;

    if (move.cooldownMs) {
      this.cooldowns[moveKey] = move.cooldownMs;
    }

    if (moveKey === 'super') {
      this.meter = 0;
    }

    this.state = 'attack';
    this.currentMoveKey = moveKey;
    this.currentMove = move;
    this.attackElapsed = 0;
    this.attackHasHit = false;
    this.attackLanded = false;
    this.attackProjectileSpawned = false;
    this.attackHitIndex = 0;
    this.nextMultiHitAt = move.startupMs;
    this.isBlocking = false;
    this.isCrouching = moveKey === 'crouch_light' || moveKey === 'crouch_heavy';

    if (this.isGrounded) {
      this.vx = move.lungeVx ? this.facing * move.lungeVx : 0;
    }

    // Phasing ghost activation (Nick Super)
    if (move.phasing) {
      this.phasingTimer = move.startupMs + move.activeMs + 80;
      this.afterimageTimer = 0;
      this._clearTint();
    }

    // Speed boost activation (Nick Super)
    if (move.speedBoostMs) {
      this.speedBoostTimer = Math.max(this.speedBoostTimer, move.speedBoostMs);
    }

    // Play startup sound / swing sound
    if (move.sfx === 'belt') SoundFX.playBelt();
    else if (move.sfx === 'cash') SoundFX.playCash();
    else if (move.sfx === 'sanitizer') SoundFX.playSanitizer();
    else if (move.sfx === 'glove_snap') SoundFX.playGloveSnap();
    else if (move.sfx === 'throw') SoundFX.playThrow();
    else if (move.sfx === 'clash') SoundFX.playClash();
    else if (move.sfx === 'heavy') SoundFX.playSwing(true);
    else if (move.sfx === 'light' || move.sfx === 'slap') SoundFX.playSwing(false);

    // Show Italian move callout for specials & supers
    if (moveKey === 'special1' || moveKey === 'special2' || moveKey === 'super') {
      this.scene.showMoveCallout(this, move.callout || move.name);
    }

    // Proper multi-phase windup frame!
    if (move.windupFrame !== undefined) {
      this.setStaticFrame(move.windupFrame);
    } else if (moveKey === 'crouch_heavy' || moveKey === 'crouch_light') {
      this.setStaticFrame(FRAME_INDEX.CROUCH);
    } else if (moveKey === 'jump_attack') {
      this.setStaticFrame(FRAME_INDEX.JUMP);
    } else {
      this.setStaticFrame(FRAME_INDEX.LIGHT_WINDUP);
    }

    if (moveKey === 'super') {
      this.scene.triggerSuperCutin(this, move);
    }

    return true;
  }

  receiveHit({
    damage,
    chipDamage = 1,
    knockback = 220,
    launchY = 0,
    hitstunMs = 260,
    blockstunMs = 150,
    attackerFacing = 1,
    isLow = false,
    isOverhead = false,
    heavy = false,
    knockdown = false,
    slowMs = 0,
    dizzyMs = 0,
    splashVfx = false,
    hitX = null,
    hitY = null,
  }) {
    if (this.isInvulnerable()) return { blocked: false, ko: false, ignored: true };

    // Guard check: blocking while facing attacker (dedicated block guards all; back-block checks high/low)
    const facingAttacker = this.facing !== attackerFacing;
    let blocked = false;
    if (this.isBlocking && facingAttacker && this.dizzyTimer <= 0) {
      if (this.usingDedicatedBlock) {
        blocked = true;
      } else if (isLow) {
        blocked = this.isCrouching;
      } else if (isOverhead) {
        blocked = !this.isCrouching;
      } else {
        blocked = true;
      }
    }

    const sx = hitX ?? this.x;
    const sy = hitY ?? (this.y - (this.isCrouching ? 80 : 130));

    if (blocked) {
      this.hp = Math.max(1, this.hp - chipDamage);
      this.addMeter(4);
      this.stunTimer = blockstunMs;
      this.vx = attackerFacing * (knockback * 0.55);
      this.setStaticFrame(FRAME_INDEX.BLOCK);
      this.scaleXMod = 0.92;
      this.scaleYMod = 1.05;
      SoundFX.playBlock();
      this.scene.spawnVFX('vfx_block_spark', sx, sy, 0.78, 220);
      return { blocked: true, ko: false, ignored: false };
    }

    // Combo damage scaling & defense buff + forced knockdown on 4th consecutive hit!
    this.hitsTakenInCombo++;
    const scaleCurve = [1.0, 0.88, 0.76, 0.65, 0.52];
    const comboScale = scaleCurve[Math.min(this.hitsTakenInCombo - 1, scaleCurve.length - 1)];
    const defMult = this.buffTimer > 0 ? this.buffDefMult : 1.0;
    const finalDamage = Math.max(1, Math.round(damage * comboScale * defMult));
    const triggerKnockdown = (knockdown || this.hitsTakenInCombo >= 4) && dizzyMs <= 0;

    this.hp = Math.max(0, this.hp - finalDamage);
    this.addMeter(Math.max(4, Math.floor(finalDamage * 0.62)));
    this.currentMove = null;
    this.currentMoveKey = null;
    this.isBlocking = false;
    this.phasingTimer = 0;
    this.hitFlashTimer = 115;
    this.sprite.setTintFill(0xffffff);
    this.scaleXMod = 0.88;
    this.scaleYMod = 1.1;

    if (slowMs > 0) {
      this.slowTimer = Math.max(this.slowTimer, slowMs);
    }

    this.vx = attackerFacing * knockback;
    if (launchY < 0) {
      this.vy = launchY;
      this.isGrounded = false;
    }

    SoundFX.playHit(heavy || triggerKnockdown);
    if (splashVfx) {
      this.scene.spawnVFX('vfx_sanitizer_splash', sx, sy, 0.95, 320);
    }
    this.scene.spawnVFX('vfx_hit_spark', sx, sy, heavy || triggerKnockdown ? 1.12 : 0.75, heavy ? 230 : 170);

    if (this.hp <= 0) {
      this.state = 'ko';
      this.stunTimer = 9999;
      this.dizzyTimer = 0;
      this.vy = -370;
      this.vx = attackerFacing * Math.max(320, knockback);
      this.isGrounded = false;
      this.setStaticFrame(FRAME_INDEX.KNOCKDOWN);
      return { blocked: false, ko: true, ignored: false, heavy: true };
    }

    if (triggerKnockdown) {
      this.state = 'knockdown';
      this.knockdownTimer = 500;
      this.knockdownBounced = false;
      this.hitsTakenInCombo = 0;
      this.dizzyTimer = 0;
      this.vy = Math.min(launchY || -290, -270);
      this.vx = attackerFacing * Math.max(270, knockback);
      this.isGrounded = false;
      this.setStaticFrame(FRAME_INDEX.KNOCKDOWN);
      return { blocked: false, ko: false, ignored: false, heavy: true, knockdown: true };
    }

    this.state = 'hurt';
    if (dizzyMs > 0) {
      this.dizzyTimer = dizzyMs;
      this.stunTimer = Math.max(hitstunMs, dizzyMs);
    } else {
      this.dizzyTimer = 0;
      this.stunTimer = hitstunMs;
    }
    this.setStaticFrame(FRAME_INDEX.HURT);
    return { blocked: false, ko: false, ignored: false, heavy };
  }

  setVictory() {
    this.state = 'victory';
    this.vx = 0;
    this.currentMove = null;
    this.currentMoveKey = null;
    this.isBlocking = false;
    this.isCrouching = false;
    this.phasingTimer = 0;
    this.sprite.setAlpha(1);
    this._clearTint();
    this.setStaticFrame(FRAME_INDEX.VICTORY);
  }

  update(dtMs, input, opponent, canControl = true) {
    const dt = dtMs / 1000;

    // Smooth squash & stretch recovery
    this.scaleXMod += (1 - this.scaleXMod) * Math.min(1, dt * 14);
    this.scaleYMod += (1 - this.scaleYMod) * Math.min(1, dt * 14);

    // Cooldowns & status timers
    if (this.cooldowns.special1 > 0) this.cooldowns.special1 = Math.max(0, this.cooldowns.special1 - dtMs);
    if (this.cooldowns.special2 > 0) this.cooldowns.special2 = Math.max(0, this.cooldowns.special2 - dtMs);
    if (this.cooldowns.dash > 0) this.cooldowns.dash = Math.max(0, this.cooldowns.dash - dtMs);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dtMs);

    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - dtMs);
      if (this.slowTimer === 0 && this.hitFlashTimer <= 0) this._clearTint();
    }
    if (this.speedBoostTimer > 0) {
      this.speedBoostTimer = Math.max(0, this.speedBoostTimer - dtMs);
      if (this.speedBoostTimer === 0 && this.hitFlashTimer <= 0) this._clearTint();
    }
    if (this.buffTimer > 0) {
      this.buffTimer = Math.max(0, this.buffTimer - dtMs);
      if (this.buffTimer === 0) {
        this.buffAtkMult = 1;
        this.buffDefMult = 1;
        this.buffSpeedMult = 1;
        this.buffTint = null;
        if (this.hitFlashTimer <= 0) this._clearTint();
      }
    }
    if (this.dizzyTimer > 0) {
      this.dizzyTimer = Math.max(0, this.dizzyTimer - dtMs);
    }
    if (this.phasingTimer > 0) {
      this.phasingTimer = Math.max(0, this.phasingTimer - dtMs);
      this.sprite.setAlpha(0.55);
      this.afterimageTimer -= dtMs;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 55;
        this._spawnAfterimage(0xc084fc, 0.55);
      }
      if (this.phasingTimer === 0) {
        this.sprite.setAlpha(1);
        this._clearTint();
      }
    }
    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dtMs);
      if (this.hitFlashTimer === 0) this._clearTint();
    }
    if (this.comboResetTimer > 0) {
      this.comboResetTimer = Math.max(0, this.comboResetTimer - dtMs);
      if (this.comboResetTimer === 0) this.comboCount = 0;
    }

    // Face opponent automatically when grounded & neutral
    if (this.isGrounded && (this.state === 'idle' || this.state === 'walk' || this.state === 'crouch' || this.state === 'block')) {
      const desiredFacing = opponent.x >= this.x ? 1 : -1;
      if (desiredFacing !== this.facing) {
        this.facing = desiredFacing;
        this._applyFacing();
      }
    }

    // State machine
    if (this.state === 'ko') {
      this.vx *= Math.pow(0.08, dt);
      if (this.isGrounded) {
        this.setStaticFrame(FRAME_INDEX.KO);
      }
    } else if (this.state === 'victory') {
      this.vx = 0;
    } else if (this.state === 'knockdown') {
      this.vx *= Math.pow(0.09, dt);
      if (this.isGrounded) {
        this.setStaticFrame(FRAME_INDEX.KO);
        this.knockdownTimer -= dtMs;
        if (this.knockdownTimer <= 0) {
          this.state = 'wakeup';
          this.wakeupTimer = 310;
          this.invulnTimer = 390;
          this.vx = 0;
          this.setStaticFrame(FRAME_INDEX.WAKEUP);
        }
      }
    } else if (this.state === 'wakeup') {
      this.wakeupTimer -= dtMs;
      this.vx = 0;
      if (this.wakeupTimer <= 0) {
        this.state = 'idle';
        this.playIdle();
      }
    } else if (this.state === 'hurt') {
      this.stunTimer -= dtMs;
      this.vx *= Math.pow(0.02, dt);
      if (this.stunTimer <= 0 && this.isGrounded) {
        this.state = 'idle';
        this.hitsTakenInCombo = 0;
        this.playIdle();
      }
    } else if (this.state === 'dash') {
      this.dashTimer -= dtMs;
      this.afterimageTimer -= dtMs;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 58;
        this._spawnAfterimage(this.charDef.accentColor, 0.36);
      }
      // Allow canceling forward dash into attacks!
      if (canControl && !this.dashIsBack && this._tryAttackInput(input)) {
        // transitioned into attack
      } else if (this.dashTimer <= 0) {
        this.vx *= 0.25;
        this.state = 'idle';
        this.playIdle();
      }
    } else if (this.state === 'attack' && this.currentMove) {
      // Combo cancelling on hit!
      if (canControl && this.attackLanded && this._tryCancelInput(input)) {
        // cancelled smoothly into next move
      } else {
        this._updateAttack(dtMs, dt);
      }
    } else if (canControl) {
      this._updateControl(dtMs, dt, input, opponent);
    } else {
      this.vx *= Math.pow(0.005, dt);
      this.isBlocking = false;
      this.isCrouching = false;
      if (this.isGrounded) {
        this.state = 'idle';
        this.playIdle();
      }
    }

    // Track left/right edges for double-tap dash
    this._prevLeft = !!input.left;
    this._prevRight = !!input.right;

    // Physics integration
    if (!this.isGrounded) {
      this.vy += GAME_CONFIG.GRAVITY * dt;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Ground landing
    if (this.y >= GAME_CONFIG.GROUND_Y) {
      this.y = GAME_CONFIG.GROUND_Y;
      const impactVy = this.vy;
      this.vy = 0;
      if (!this.isGrounded) {
        this.isGrounded = true;
        if (this.state === 'knockdown' && !this.knockdownBounced && impactVy > 180) {
          this.knockdownBounced = true;
          this.scene.spawnVFX('vfx_dust', this.x, GAME_CONFIG.GROUND_Y - 12, 0.82, 280);
          SoundFX.playHit(false);
          this.scene.cameras.main.shake(90, 0.0045);
          this.setStaticFrame(FRAME_INDEX.KO);
        } else if (this.state === 'jump' || (this.state === 'attack' && this.currentMoveKey === 'jump_attack')) {
          this.state = 'idle';
          this.currentMove = null;
          this.currentMoveKey = null;
          this.vx = 0;
          this.scaleXMod = 1.12;
          this.scaleYMod = 0.88;
          this.scene.spawnVFX('vfx_dust', this.x, GAME_CONFIG.GROUND_Y - 10, 0.55, 220);
          this.playIdle();
        } else if (this.state === 'ko') {
          this.scene.spawnVFX('vfx_dust', this.x, GAME_CONFIG.GROUND_Y - 12, 0.9, 320);
          this.setStaticFrame(FRAME_INDEX.KO);
        }
      }
    }

    // Stage bounds clamping
    this.x = Phaser.Math.Clamp(this.x, GAME_CONFIG.STAGE_PAD_X, GAME_CONFIG.STAGE_W - GAME_CONFIG.STAGE_PAD_X);

    this.syncVisuals(dtMs);
  }

  _tryAttackInput(input) {
    if (input.superJustPressed && this.isGrounded && this.meter >= GAME_CONFIG.MAX_METER) {
      return this.startAttack('super');
    }
    if (input.special1JustPressed && this.isGrounded) {
      return this.startAttack('special1');
    }
    if (input.special2JustPressed && this.isGrounded) {
      return this.startAttack('special2');
    }
    if (!this.isGrounded && (input.lightJustPressed || input.heavyJustPressed)) {
      return this.startAttack('jump_attack');
    }
    if (this.isGrounded && input.down && input.heavyJustPressed) {
      return this.startAttack('crouch_heavy');
    }
    if (this.isGrounded && input.down && input.lightJustPressed) {
      return this.startAttack('crouch_light');
    }
    if (this.isGrounded && input.heavyJustPressed) {
      return this.startAttack('heavy');
    }
    if (this.isGrounded && input.lightJustPressed) {
      return this.startAttack('light');
    }
    return false;
  }

  _tryCancelInput(input) {
    if (input.superJustPressed && this.canCancelInto('super') && this.meter >= GAME_CONFIG.MAX_METER) {
      return this.startAttack('super');
    }
    if (input.special1JustPressed && this.canCancelInto('special1')) {
      return this.startAttack('special1');
    }
    if (input.special2JustPressed && this.canCancelInto('special2')) {
      return this.startAttack('special2');
    }
    if (input.down && input.heavyJustPressed && this.canCancelInto('crouch_heavy')) {
      return this.startAttack('crouch_heavy');
    }
    if (input.heavyJustPressed && this.canCancelInto('heavy')) {
      return this.startAttack('heavy');
    }
    return false;
  }

  _updateAttack(dtMs, dt) {
    const move = this.currentMove;
    this.attackElapsed += dtMs;

    const totalMs = move.startupMs + move.activeMs + move.recoveryMs;
    const inActive = this.attackElapsed >= move.startupMs && this.attackElapsed < move.startupMs + move.activeMs;

    if (inActive) {
      // Dynamic multi-frame active pose (finisher frame on last hit of multi-hit super!)
      const isLastHit = move.multiHits && this.attackHitIndex >= move.multiHits;
      if (isLastHit && move.finisherFrame !== undefined) {
        this.setStaticFrame(move.finisherFrame);
      } else if (move.altFrame !== undefined && Math.floor(this.attackElapsed / 100) % 2 === 1) {
        this.setStaticFrame(move.altFrame);
      } else {
        this.setStaticFrame(move.frame);
      }

      // Forward rush movement
      if (move.dashSpeed) {
        const dashFactor = isLastHit && move.finisherFrame !== undefined ? 0.35 : 1.0;
        this.vx = this.facing * move.dashSpeed * dashFactor;
      } else if (this.isGrounded) {
        this.vx *= Math.pow(0.02, dt);
      }

      // Spawn projectile on entering active frames
      if (move.projectile && !this.attackProjectileSpawned) {
        this.attackProjectileSpawned = true;
        this._spawnConfiguredProjectile(move.projectile);
      }

      // Super special projectile/beam waves
      if (move.superType && !this.attackProjectileSpawned) {
        this.attackProjectileSpawned = true;
        this.scene.spawnSuperEffects(this, move);
      }

      // Multi-hit reset window
      if (move.multiHits && move.multiHits > 1) {
        const hitSpacing = move.activeMs / move.multiHits;
        if (this.attackElapsed >= this.nextMultiHitAt) {
          this.attackHasHit = false;
          this.attackHitIndex++;
          this.nextMultiHitAt += hitSpacing;
          if (move.superType === 'nick_phase' && this.attackHitIndex > 1) {
            SoundFX.playDash();
          } else if (this.currentMoveKey === 'special2' && this.charDef.id === 'mysterious' && this.attackHitIndex > 1) {
            SoundFX.playGloveSnap();
          }
        }
      }
    } else if (this.attackElapsed >= move.startupMs + move.activeMs) {
      // Recovery phase
      this.vx *= Math.pow(0.01, dt);
    }

    if (this.attackElapsed >= totalMs) {
      this.currentMove = null;
      this.currentMoveKey = null;
      this.vx = 0;
      this.isCrouching = false;
      if (this.isGrounded) {
        this.state = 'idle';
        this.playIdle();
      } else {
        this.state = 'jump';
        this.setStaticFrame(FRAME_INDEX.JUMP);
      }
    }
  }

  _spawnConfiguredProjectile(projDef) {
    if (projDef.type === 'alternating_quit' && projDef.alternates?.length) {
      const chosen = projDef.alternates[this.throwIndex % projDef.alternates.length];
      this.throwIndex++;
      this.scene.spawnMoveProjectile(this, chosen);
      return;
    }
    if (projDef.cycleBeltColor) {
      const tint = BELT_COLORS[this.beltColorIdx % BELT_COLORS.length];
      this.beltColorIdx++;
      this.scene.spawnMoveProjectile(this, { ...projDef, tint });
      return;
    }
    this.scene.spawnMoveProjectile(this, projDef);
  }

  _updateControl(dtMs, dt, input, opponent) {
    // Check blockstun
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dtMs);
      this.vx *= Math.pow(0.03, dt);
      this.isBlocking = true;
      this.setStaticFrame(FRAME_INDEX.BLOCK);
      return;
    }

    const slowMult = this.slowTimer > 0 ? 0.72 : 1.0;
    const boostMult = (this.speedBoostTimer > 0 ? 1.28 : 1.0) * (this.buffTimer > 0 ? this.buffSpeedMult : 1.0);
    const speedMult = slowMult * boostMult;
    const movingRight = input.right && !input.left;
    const movingLeft = input.left && !input.right;
    const holdingBack = (this.facing === 1 && movingLeft) || (this.facing === -1 && movingRight);

    // Attack inputs take priority!
    if (this._tryAttackInput(input)) return;

    // Air state
    if (!this.isGrounded) {
      this.state = 'jump';
      this.isBlocking = false;
      this.isCrouching = false;
      this.setStaticFrame(FRAME_INDEX.JUMP);
      return;
    }

    // Double-tap dash detection (or explicit dash button)
    const now = this.scene.time.now;
    const justLeft = input.left && !this._prevLeft;
    const justRight = input.right && !this._prevRight;
    if (justRight) {
      if (this._lastDirTap.dir === 1 && now - this._lastDirTap.time < 240) {
        this._lastDirTap.dir = 0;
        if (this.startDash(1)) return;
      } else {
        this._lastDirTap = { dir: 1, time: now };
      }
    } else if (justLeft) {
      if (this._lastDirTap.dir === -1 && now - this._lastDirTap.time < 240) {
        this._lastDirTap.dir = 0;
        if (this.startDash(-1)) return;
      } else {
        this._lastDirTap = { dir: -1, time: now };
      }
    }

    // Blocking (dedicated block button OR holding back when threat incoming)
    const threatIncoming =
      opponent.isAttacking() || this.scene.hasIncomingProjectileFor(this);
    const wantsBlock = input.block || (holdingBack && threatIncoming);

    if (wantsBlock) {
      this.state = 'block';
      this.isBlocking = true;
      this.usingDedicatedBlock = !!input.block;
      this.isCrouching = !!input.down;
      this.vx = 0;
      this.setStaticFrame(this.isCrouching ? FRAME_INDEX.CROUCH : FRAME_INDEX.BLOCK);
      return;
    }

    this.isBlocking = false;
    this.usingDedicatedBlock = false;

    // Jump
    if (input.up) {
      this.isGrounded = false;
      this.isCrouching = false;
      this.state = 'jump';
      this.vy = this.charDef.jumpVelocity;
      if (movingRight) this.vx = this.derived.walkSpeed * 0.94 * speedMult;
      else if (movingLeft) this.vx = -this.derived.walkSpeed * 0.94 * speedMult;
      else this.vx = 0;
      this.scaleXMod = 0.88;
      this.scaleYMod = 1.12;
      this.setStaticFrame(FRAME_INDEX.JUMP);
      this.scene.spawnVFX('vfx_dust', this.x, GAME_CONFIG.GROUND_Y - 10, 0.52, 220);
      SoundFX.playSwing(false);
      return;
    }

    // Crouch
    if (input.down) {
      this.isCrouching = true;
      this.state = 'crouch';
      this.vx = 0;
      this.setStaticFrame(FRAME_INDEX.CROUCH);
      return;
    }

    this.isCrouching = false;

    // Horizontal walk
    if (movingRight) {
      const speed = (this.facing === 1 ? this.derived.walkSpeed : this.derived.backWalkSpeed) * speedMult;
      this.vx = speed;
      this.state = 'walk';
      this.playWalk(this.facing !== 1);
    } else if (movingLeft) {
      const speed = (this.facing === -1 ? this.derived.walkSpeed : this.derived.backWalkSpeed) * speedMult;
      this.vx = -speed;
      this.state = 'walk';
      this.playWalk(this.facing !== -1);
    } else {
      this.vx = 0;
      this.state = 'idle';
      this.playIdle();
    }
  }

  syncVisuals() {
    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
    this.sprite.setScale(
      GAME_CONFIG.SPRITE_SCALE * this.scaleXMod,
      GAME_CONFIG.SPRITE_SCALE * this.scaleYMod
    );

    // Wakeup invulnerability subtle flicker
    if (this.invulnTimer > 0 && this.phasingTimer <= 0) {
      this.sprite.setAlpha(Math.floor(this.scene.time.now / 55) % 2 === 0 ? 0.55 : 1);
    } else if (this.phasingTimer <= 0) {
      this.sprite.setAlpha(1);
    }

    // Ground shadow shrinks slightly when airborne
    const heightAboveGround = Math.max(0, GAME_CONFIG.GROUND_Y - this.y);
    const shadowScale = Math.max(0.42, 1 - heightAboveGround / 360);
    this.shadow.setPosition(Math.round(this.x), GAME_CONFIG.GROUND_Y + 4);
    this.shadow.setScale(shadowScale, shadowScale * 0.9);
    this.shadow.setAlpha(0.55 * shadowScale);

    // Glowing aura when super meter is full, speed boost, or buff active
    if ((this.meter >= GAME_CONFIG.MAX_METER || this.speedBoostTimer > 0 || this.buffTimer > 0) && this.state !== 'ko') {
      const pulse = 0.14 + Math.sin(this.scene.time.now * 0.012) * 0.08;
      const auraColor = this.buffTimer > 0 && this.buffTint
        ? this.buffTint
        : this.speedBoostTimer > 0
          ? 0xfef08a
          : this.charDef.accentColor;
      this.superAura.setFillStyle(auraColor);
      this.superAura.setPosition(Math.round(this.x), Math.round(this.y - 102));
      this.superAura.setAlpha(pulse);
    } else {
      this.superAura.setAlpha(0);
    }

    // Floating dizzy badge when stunned by Andre's camera flash
    if (this.dizzyTimer > 0 && this.state === 'hurt') {
      this.dizzyBadge
        .setVisible(true)
        .setPosition(Math.round(this.x), Math.round(this.y - 216 + Math.sin(this.scene.time.now * 0.02) * 5));
    } else {
      this.dizzyBadge.setVisible(false);
    }
  }

  destroy() {
    this.sprite.destroy();
    this.shadow.destroy();
    this.superAura.destroy();
    this.dizzyBadge.destroy();
  }
}
