import { GAME_CONFIG, FRAME_INDEX } from '../core/Config.js';
import { SoundFX } from '../audio/SoundFX.js';

const ANCHOR_X_RIGHT = 112 / 256;
const ANCHOR_X_LEFT = (256 - 112) / 256;
const ANCHOR_Y = 248 / 256;

export class Fighter {
  constructor(scene, { slot, charDef, x, facing, isMirrorAlt = false }) {
    this.scene = scene;
    this.slot = slot; // 1 or 2
    this.charDef = charDef;
    this.isMirrorAlt = isMirrorAlt;

    this.x = x;
    this.y = GAME_CONFIG.GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 = right, -1 = left

    this.hp = GAME_CONFIG.MAX_HP;
    this.meter = 0;
    this.state = 'idle'; // idle, walk, jump, crouch, block, attack, hurt, ko, victory
    this.isCrouching = false;
    this.isBlocking = false;
    this.isGrounded = true;

    // Timers
    this.stateTimer = 0;
    this.stunTimer = 0;
    this.hitFlashTimer = 0;
    this.slowTimer = 0;
    this.comboCount = 0;
    this.comboResetTimer = 0;
    this.cooldowns = { special1: 0, special2: 0 };

    // Active attack state
    this.currentMoveKey = null;
    this.currentMove = null;
    this.attackElapsed = 0;
    this.attackHasHit = false;
    this.attackProjectileSpawned = false;
    this.attackHitIndex = 0;
    this.nextMultiHitAt = 0;

    // Shadow ellipse on rooftop floor
    this.shadow = scene.add.ellipse(this.x, GAME_CONFIG.GROUND_Y + 4, 118, 22, 0x050712, 0.58);
    this.shadow.setDepth(5);

    // Main sprite
    this.sprite = scene.add.sprite(this.x, this.y, charDef.spriteKey, FRAME_INDEX.IDLE_1);
    this.sprite.setScale(GAME_CONFIG.SPRITE_SCALE);
    this.sprite.setDepth(10 + slot);
    if (isMirrorAlt) {
      this.sprite.setTint(0xd8e8ff);
    }

    // Visual aura for full super meter
    this.superAura = scene.add.ellipse(this.x, this.y - 105, 130, 210, charDef.accentColor, 0);
    this.superAura.setDepth(9);

    this._applyFacing();
    this.playIdle();
  }

  resetForRound(x, facing) {
    this.x = x;
    this.y = GAME_CONFIG.GROUND_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing;
    this.hp = GAME_CONFIG.MAX_HP;
    // Keep 35% of meter between rounds like classic arcade fighters!
    this.meter = Math.min(GAME_CONFIG.MAX_METER, Math.floor(this.meter * 0.4));
    this.state = 'idle';
    this.isCrouching = false;
    this.isBlocking = false;
    this.isGrounded = true;
    this.stunTimer = 0;
    this.hitFlashTimer = 0;
    this.slowTimer = 0;
    this.comboCount = 0;
    this.comboResetTimer = 0;
    this.cooldowns = { special1: 0, special2: 0 };
    this.currentMoveKey = null;
    this.currentMove = null;
    this.attackElapsed = 0;
    this.attackHasHit = false;
    this.attackProjectileSpawned = false;
    this.sprite.setAlpha(1);
    this.sprite.setAngle(0);
    this._clearTint();
    this._applyFacing();
    this.playIdle();
    this.syncVisuals();
  }

  _clearTint() {
    if (this.isMirrorAlt) {
      this.sprite.setTint(0xd8e8ff);
    } else if (this.slowTimer > 0) {
      this.sprite.setTint(0x9be7ff);
    } else {
      this.sprite.clearTint();
    }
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
    this.sprite.anims.msPerFrame = reverse ? 150 : 125;
  }

  setStaticFrame(frameIdx) {
    if (this.sprite.anims.isPlaying) {
      this.sprite.stop();
    }
    this.sprite.setFrame(frameIdx);
  }

  addMeter(amount) {
    this.meter = Math.min(GAME_CONFIG.MAX_METER, this.meter + amount);
  }

  isAttacking() {
    return this.state === 'attack';
  }

  isInActiveFrames() {
    if (this.state !== 'attack' || !this.currentMove) return false;
    return (
      this.attackElapsed >= this.currentMove.startupMs &&
      this.attackElapsed < this.currentMove.startupMs + this.currentMove.activeMs
    );
  }

  getPushbox() {
    const w = 64;
    const h = this.isCrouching ? 120 : 185;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  getHurtbox() {
    if (this.state === 'ko') {
      return { x: this.x - 60, y: this.y - 40, w: 120, h: 40 };
    }
    const w = this.isCrouching ? 84 : 78;
    const h = this.isCrouching ? 132 : this.isGrounded ? 198 : 162;
    return { x: this.x - w / 2, y: this.y - h, w, h };
  }

  getGuardbox() {
    if (!this.isBlocking) return null;
    const w = 44;
    const h = this.isCrouching ? 124 : 184;
    const gx = this.facing === 1 ? this.x + 6 : this.x - 6 - w;
    return { x: gx, y: this.y - h, w, h };
  }

  getActiveHitbox() {
    if (!this.isInActiveFrames() || !this.currentMove?.hitbox) return null;
    const hb = this.currentMove.hitbox;
    const x = this.facing === 1 ? this.x + hb.x : this.x - hb.x - hb.w;
    return { x, y: this.y + hb.y, w: hb.w, h: hb.h };
  }

  canAct() {
    return (
      this.state === 'idle' ||
      this.state === 'walk' ||
      this.state === 'crouch' ||
      this.state === 'block' ||
      this.state === 'jump'
    );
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
    this.attackProjectileSpawned = false;
    this.attackHitIndex = 0;
    this.nextMultiHitAt = move.startupMs;
    this.isBlocking = false;

    if (this.isGrounded) {
      this.vx = 0;
    }

    // Play startup sound / swing sound
    if (move.sfx === 'belt') SoundFX.playBelt();
    else if (move.sfx === 'cash') SoundFX.playCash();
    else if (move.sfx === 'sanitizer') SoundFX.playSanitizer();
    else if (move.sfx === 'glove_snap') SoundFX.playGloveSnap();
    else if (move.sfx === 'heavy') SoundFX.playSwing(true);
    else if (move.sfx === 'light' || move.sfx === 'slap') SoundFX.playSwing(false);

    // Show move name callout for specials
    if (moveKey === 'special1' || moveKey === 'special2' || moveKey === 'super') {
      this.scene.showMoveCallout(this, move.name);
    }

    // Brief startup anticipation frame before active strike
    if (moveKey === 'crouch_heavy') {
      this.setStaticFrame(FRAME_INDEX.CROUCH);
    } else if (moveKey === 'jump_attack') {
      this.setStaticFrame(FRAME_INDEX.JUMP);
    } else {
      this.setStaticFrame(FRAME_INDEX.IDLE_2);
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
    slowMs = 0,
    splashVfx = false,
    hitX = null,
    hitY = null,
  }) {
    if (this.state === 'ko' || this.state === 'victory') return { blocked: false, ko: false };

    // Geometric guard check: must be blocking, facing attacker, and matching high/low stance (dedicated block handles all!)
    const facingAttacker = this.facing !== attackerFacing;
    let blocked = false;
    if (this.isBlocking && facingAttacker) {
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
      SoundFX.playBlock();
      this.scene.spawnVFX('vfx_block_spark', sx, sy, 0.72, 220);
      return { blocked: true, ko: false };
    }

    // Direct hit!
    this.hp = Math.max(0, this.hp - damage);
    this.addMeter(Math.max(4, Math.floor(damage * 0.6)));
    this.currentMove = null;
    this.currentMoveKey = null;
    this.isBlocking = false;
    this.hitFlashTimer = 110;
    this.sprite.setTintFill(0xffffff);

    if (slowMs > 0) {
      this.slowTimer = Math.max(this.slowTimer, slowMs);
    }

    this.vx = attackerFacing * knockback;
    if (launchY < 0) {
      this.vy = launchY;
      this.isGrounded = false;
    }

    SoundFX.playHit(heavy);
    if (splashVfx) {
      this.scene.spawnVFX('vfx_sanitizer_splash', sx, sy, 0.9, 320);
    }
    this.scene.spawnVFX('vfx_hit_spark', sx, sy, heavy ? 1.05 : 0.72, heavy ? 220 : 165);

    if (this.hp <= 0) {
      this.state = 'ko';
      this.stunTimer = 9999;
      this.vy = -340;
      this.vx = attackerFacing * Math.max(300, knockback);
      this.isGrounded = false;
      this.setStaticFrame(FRAME_INDEX.HURT);
      return { blocked: false, ko: true };
    }

    this.state = 'hurt';
    this.stunTimer = hitstunMs;
    this.setStaticFrame(FRAME_INDEX.HURT);
    return { blocked: false, ko: false };
  }

  setVictory() {
    this.state = 'victory';
    this.vx = 0;
    this.currentMove = null;
    this.currentMoveKey = null;
    this.isBlocking = false;
    this.isCrouching = false;
    this.setStaticFrame(FRAME_INDEX.VICTORY);
  }

  update(dtMs, input, opponent, canControl = true) {
    const dt = dtMs / 1000;

    // Cooldowns & status timers
    if (this.cooldowns.special1 > 0) this.cooldowns.special1 = Math.max(0, this.cooldowns.special1 - dtMs);
    if (this.cooldowns.special2 > 0) this.cooldowns.special2 = Math.max(0, this.cooldowns.special2 - dtMs);
    if (this.slowTimer > 0) {
      this.slowTimer = Math.max(0, this.slowTimer - dtMs);
      if (this.slowTimer === 0 && this.hitFlashTimer <= 0) this._clearTint();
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
    } else if (this.state === 'hurt') {
      this.stunTimer -= dtMs;
      this.vx *= Math.pow(0.02, dt);
      if (this.stunTimer <= 0 && this.isGrounded) {
        this.state = 'idle';
        this.playIdle();
      }
    } else if (this.state === 'attack' && this.currentMove) {
      this._updateAttack(dtMs, dt);
    } else if (canControl) {
      this._updateControl(dtMs, dt, input, opponent);
    } else {
      // Round intro/freeze neutral idle
      this.vx *= Math.pow(0.005, dt);
      this.isBlocking = false;
      this.isCrouching = false;
      if (this.isGrounded) {
        this.state = 'idle';
        this.playIdle();
      }
    }

    // Physics integration
    if (!this.isGrounded) {
      this.vy += GAME_CONFIG.GRAVITY * dt;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    // Ground landing
    if (this.y >= GAME_CONFIG.GROUND_Y) {
      this.y = GAME_CONFIG.GROUND_Y;
      this.vy = 0;
      if (!this.isGrounded) {
        this.isGrounded = true;
        if (this.state === 'jump' || (this.state === 'attack' && this.currentMoveKey === 'jump_attack')) {
          this.state = 'idle';
          this.currentMove = null;
          this.currentMoveKey = null;
          this.vx = 0;
          this.playIdle();
        } else if (this.state === 'ko') {
          this.setStaticFrame(FRAME_INDEX.KO);
        }
      }
    }

    // Stage bounds clamping
    this.x = Phaser.Math.Clamp(this.x, GAME_CONFIG.STAGE_PAD_X, GAME_CONFIG.STAGE_W - GAME_CONFIG.STAGE_PAD_X);

    this.syncVisuals(dtMs);
  }

  _updateAttack(dtMs, dt) {
    const move = this.currentMove;
    this.attackElapsed += dtMs;

    const totalMs = move.startupMs + move.activeMs + move.recoveryMs;
    const inActive = this.attackElapsed >= move.startupMs && this.attackElapsed < move.startupMs + move.activeMs;

    if (inActive) {
      // Alternate frames during multi-hit supers for dynamic animation!
      if (move.altFrame !== undefined && Math.floor(this.attackElapsed / 110) % 2 === 1) {
        this.setStaticFrame(move.altFrame);
      } else {
        this.setStaticFrame(move.frame);
      }

      // Forward rush movement (e.g. Glove Snap Flurry, Nick Super)
      if (move.dashSpeed) {
        this.vx = this.facing * move.dashSpeed;
      }

      // Spawn projectile on entering active frames
      if (move.projectile && !this.attackProjectileSpawned) {
        this.attackProjectileSpawned = true;
        this.scene.spawnMoveProjectile(this, move.projectile);
      }

      // Super special projectile/beam waves
      if (move.superType && !this.attackProjectileSpawned) {
        this.attackProjectileSpawned = true;
        this.scene.spawnSuperEffects(this, move);
      }

      // Multi-hit reset window (the attack-span trick from the video!)
      if (move.multiHits && move.multiHits > 1) {
        const hitSpacing = move.activeMs / move.multiHits;
        if (this.attackElapsed >= this.nextMultiHitAt) {
          this.attackHasHit = false;
          this.attackHitIndex++;
          this.nextMultiHitAt += hitSpacing;
          if (move.superType === 'nick_hustle' && this.attackHitIndex > 1) {
            SoundFX.playBelt();
          } else if (this.currentMoveKey === 'special2' && this.charDef.id === 'juan' && this.attackHitIndex > 1) {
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
      if (this.isGrounded) {
        this.state = 'idle';
        this.playIdle();
      } else {
        this.state = 'jump';
        this.setStaticFrame(FRAME_INDEX.JUMP);
      }
    }
  }

  _updateControl(dtMs, dt, input, opponent) {
    // Check stun from blockstun
    if (this.stunTimer > 0) {
      this.stunTimer = Math.max(0, this.stunTimer - dtMs);
      this.vx *= Math.pow(0.03, dt);
      this.isBlocking = true;
      this.setStaticFrame(FRAME_INDEX.BLOCK);
      return;
    }

    const slowMult = this.slowTimer > 0 ? 0.72 : 1.0;
    const movingRight = input.right && !input.left;
    const movingLeft = input.left && !input.right;
    const holdingBack = (this.facing === 1 && movingLeft) || (this.facing === -1 && movingRight);

    // Attack inputs take priority!
    if (input.superJustPressed && this.isGrounded && this.meter >= GAME_CONFIG.MAX_METER) {
      if (this.startAttack('super')) return;
    }
    if (input.special1JustPressed && this.isGrounded) {
      if (this.startAttack('special1')) return;
    }
    if (input.special2JustPressed && this.isGrounded) {
      if (this.startAttack('special2')) return;
    }
    if (!this.isGrounded && (input.lightJustPressed || input.heavyJustPressed)) {
      if (this.startAttack('jump_attack')) return;
    }
    if (this.isGrounded && input.down && input.heavyJustPressed) {
      if (this.startAttack('crouch_heavy')) return;
    }
    if (this.isGrounded && input.heavyJustPressed) {
      if (this.startAttack('heavy')) return;
    }
    if (this.isGrounded && input.lightJustPressed) {
      if (this.startAttack('light')) return;
    }

    // Air control (limited drift)
    if (!this.isGrounded) {
      this.state = 'jump';
      this.isBlocking = false;
      this.isCrouching = false;
      this.setStaticFrame(FRAME_INDEX.JUMP);
      return;
    }

    // Blocking (dedicated block button OR holding back when opponent is attacking or projectile incoming)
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
      if (movingRight) this.vx = this.charDef.walkSpeed * 0.92 * slowMult;
      else if (movingLeft) this.vx = -this.charDef.walkSpeed * 0.92 * slowMult;
      else this.vx = 0;
      this.setStaticFrame(FRAME_INDEX.JUMP);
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
      const speed = (this.facing === 1 ? this.charDef.walkSpeed : this.charDef.backWalkSpeed) * slowMult;
      this.vx = speed;
      this.state = 'walk';
      this.playWalk(this.facing !== 1);
    } else if (movingLeft) {
      const speed = (this.facing === -1 ? this.charDef.walkSpeed : this.charDef.backWalkSpeed) * slowMult;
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

    // Ground shadow shrinks slightly when airborne
    const heightAboveGround = Math.max(0, GAME_CONFIG.GROUND_Y - this.y);
    const shadowScale = Math.max(0.45, 1 - heightAboveGround / 360);
    this.shadow.setPosition(Math.round(this.x), GAME_CONFIG.GROUND_Y + 4);
    this.shadow.setScale(shadowScale, shadowScale * 0.9);
    this.shadow.setAlpha(0.55 * shadowScale);

    // Glowing super-ready aura pulse
    if (this.meter >= GAME_CONFIG.MAX_METER && this.state !== 'ko') {
      const pulse = 0.14 + Math.sin(this.scene.time.now * 0.01) * 0.08;
      this.superAura.setPosition(Math.round(this.x), Math.round(this.y - 102));
      this.superAura.setAlpha(pulse);
    } else {
      this.superAura.setAlpha(0);
    }
  }

  destroy() {
    this.sprite.destroy();
    this.shadow.destroy();
    this.superAura.destroy();
  }
}
