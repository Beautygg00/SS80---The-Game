import Phaser from 'phaser';
import { GAME_CONFIG } from '../core/Config.js';

export class Projectile {
  constructor(scene, owner, config) {
    this.scene = scene;
    this.owner = owner;
    this.facing = owner.facing;
    this.type = config.type;
    this.damage = config.damage;
    this.chipDamage = config.chipDamage ?? 2;
    this.knockback = config.knockback ?? 240;
    this.launchY = config.launchY ?? 0;
    this.knockdown = !!config.knockdown;
    this.hitstunMs = config.hitstunMs ?? 260;
    this.slowMs = config.slowMs ?? 0;
    this.splashTexture = config.splashTexture ?? null;
    this.spinRate = config.spinRate ?? 0;
    this.boomerang = !!config.boomerang;
    this.maxDist = config.maxDist ?? 720;
    this.returning = false;
    this.multiHit = !!config.multiHit;
    this.isSuper = !!config.isSuper;
    this.isHighBeam = !!config.isHighBeam;
    this.smokeTrail = !!config.smokeTrail;
    this.smokeTimer = 0;
    this.hitCooldownMs = config.hitCooldownMs ?? 130;
    this.hitCooldown = 0;
    this.lifetimeMs = config.lifetimeMs ?? 2400;
    this.ageMs = 0;
    this.dead = false;

    const angleRad = Phaser.Math.DegToRad(config.angleDeg ?? 0);
    const speed = config.speed ?? 540;
    this.baseSpeed = speed;
    this.vx = Math.cos(angleRad) * speed * this.facing;
    this.vy = Math.sin(angleRad) * speed;

    this.startX = owner.x + (config.offsetX ?? 60) * this.facing;
    this.x = this.startX;
    this.y = owner.y + (config.offsetY ?? -135);

    this.sprite = scene.add.image(this.x, this.y, config.texture);
    this.sprite.setScale(config.scale ?? 0.75);
    this.sprite.setFlipX(this.facing === -1);
    this.sprite.setDepth(16);

    if (config.tint !== undefined && config.tint !== 0xffffff) {
      this.sprite.setTint(config.tint);
    }

    if (config.stretchX) {
      this.sprite.setScale(config.stretchX, config.scale ?? 1.0);
    }

    this.boxW = config.boxW ?? Math.max(36, this.sprite.displayWidth * 0.75);
    this.boxH = config.boxH ?? Math.max(30, this.sprite.displayHeight * 0.70);
  }

  getHitbox() {
    return {
      x: this.x - this.boxW / 2,
      y: this.y - this.boxH / 2,
      w: this.boxW,
      h: this.boxH,
    };
  }

  update(dtMs) {
    if (this.dead) return;
    const dt = dtMs / 1000;
    this.ageMs += dtMs;
    if (this.hitCooldown > 0) this.hitCooldown = Math.max(0, this.hitCooldown - dtMs);

    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.spinRate) {
      this.sprite.angle += this.spinRate * 60 * dt * this.facing;
    }

    // Subtle smoke puffs for lit cigarette projectile
    if (this.smokeTrail) {
      this.smokeTimer += dtMs;
      if (this.smokeTimer >= 65) {
        this.smokeTimer = 0;
        this.scene.spawnVFX('vfx_dust', this.x - this.facing * 18, this.y - 6, 0.24, 240);
      }
    }

    // Boomerang belt return arc!
    if (this.boomerang && !this.returning && Math.abs(this.x - this.startX) >= this.maxDist) {
      this.returning = true;
      this.vx = -this.vx * 0.85;
      this.facing = -this.facing;
    }

    if (this.returning && Math.abs(this.x - this.owner.x) < 44) {
      this.destroy();
      return;
    }

    if (
      this.ageMs >= this.lifetimeMs ||
      this.x < -140 ||
      this.x > GAME_CONFIG.STAGE_W + 140 ||
      this.y < -80 ||
      this.y > GAME_CONFIG.GROUND_Y + 40
    ) {
      this.destroy();
      return;
    }

    this.sprite.setPosition(Math.round(this.x), Math.round(this.y));
  }

  onHitTarget() {
    if (this.multiHit) {
      this.hitCooldown = this.hitCooldownMs;
      return;
    }
    this.destroy();
  }

  destroy() {
    if (this.dead) return;
    this.dead = true;
    this.sprite.destroy();
  }
}
