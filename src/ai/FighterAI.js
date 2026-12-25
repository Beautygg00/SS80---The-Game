import Phaser from 'phaser';
import { GAME_CONFIG } from '../core/Config.js';

export const DIFFICULTY_PRESETS = {
  easy: {
    id: 'easy',
    label: 'FACILE',
    color: '#4ade80',
    colorInt: 0x4ade80,
    thinkMin: 680,
    thinkMax: 1150,
    reactCooldown: 850,
    projReactChance: 0.12,
    blockChance: 0.12,
    antiAirChance: 0.0,
    superChance: 0.20,
    specialRate: 0.14,
    attackChance: 0.42,
    idleChance: 0.34,
    airAttackChance: 0.18,
    blockDur: 220,
    damageMult: 0.58,
  },
  normal: {
    id: 'normal',
    label: 'NORMALE',
    color: '#38bdf8',
    colorInt: 0x38bdf8,
    thinkMin: 360,
    thinkMax: 600,
    reactCooldown: 460,
    projReactChance: 0.38,
    blockChance: 0.28,
    antiAirChance: 0.12,
    superChance: 0.45,
    specialRate: 0.26,
    attackChance: 0.65,
    idleChance: 0.18,
    airAttackChance: 0.40,
    blockDur: 240,
    damageMult: 0.82,
  },
  hard: {
    id: 'hard',
    label: 'DIFFICILE',
    color: '#f59e0b',
    colorInt: 0xf59e0b,
    thinkMin: 190,
    thinkMax: 330,
    reactCooldown: 240,
    projReactChance: 0.65,
    blockChance: 0.48,
    antiAirChance: 0.32,
    superChance: 0.72,
    specialRate: 0.40,
    attackChance: 0.82,
    idleChance: 0.07,
    airAttackChance: 0.65,
    blockDur: 270,
    damageMult: 1.0,
  },
  insane: {
    id: 'insane',
    label: 'FOLLE',
    color: '#f43f5e',
    colorInt: 0xf43f5e,
    thinkMin: 105,
    thinkMax: 190,
    reactCooldown: 125,
    projReactChance: 0.86,
    blockChance: 0.68,
    antiAirChance: 0.55,
    superChance: 0.92,
    specialRate: 0.52,
    attackChance: 0.94,
    idleChance: 0.02,
    airAttackChance: 0.82,
    blockDur: 300,
    damageMult: 1.15,
  },
};

export const DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'insane'];

export class FighterAI {
  constructor(difficulty = 'normal') {
    this.preset = DIFFICULTY_PRESETS[difficulty] || DIFFICULTY_PRESETS.normal;
    this.difficulty = this.preset.id;
    this.thinkTimer = 450;
    this.reactTimer = 350;
    this.airAttackRolled = false;
    this.action = 'idle';
    this.actionTimer = 300;
  }

  getDamageMultiplier() {
    return this.preset.damageMult ?? 1.0;
  }

  getInput(dtMs, fighter, opponent, scene) {
    const p = this.preset;
    const input = {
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

    const dx = opponent.x - fighter.x;
    const dist = Math.abs(dx);
    const towardRight = dx > 0;

    if (fighter.isGrounded) {
      this.airAttackRolled = false;
    }

    this.thinkTimer -= dtMs;
    this.actionTimer -= dtMs;
    this.reactTimer = Math.max(0, this.reactTimer - dtMs);

    // Defensive reactions gated by reactTimer
    if (this.reactTimer <= 0 && fighter.isGrounded && !fighter.isAttacking()) {
      if (scene.hasIncomingProjectileFor(fighter)) {
        this.reactTimer = p.reactCooldown;
        const roll = Math.random();
        if (roll < p.projReactChance * 0.55) {
          this.action = 'block';
          this.actionTimer = p.blockDur;
        } else if (roll < p.projReactChance) {
          input.up = true;
          if (towardRight) input.right = true;
          else input.left = true;
          return input;
        }
      } else if (opponent.isAttacking() && dist < 175) {
        this.reactTimer = p.reactCooldown;
        if (Math.random() < p.blockChance) {
          this.action = 'block';
          this.actionTimer = p.blockDur;
        }
      } else if (!opponent.isGrounded && dist < 145 && p.antiAirChance > 0) {
        this.reactTimer = p.reactCooldown;
        if (Math.random() < p.antiAirChance) {
          input.heavyJustPressed = true;
          return input;
        }
      }
    }

    // Air attack check rolled once per jump
    if (!fighter.isGrounded && !this.airAttackRolled && dist < 175 && fighter.vy > -80) {
      this.airAttackRolled = true;
      if (Math.random() < p.airAttackChance) {
        input.heavyJustPressed = true;
        return input;
      }
    }

    // Combo follow-up on hit for Hard/Insane!
    if (fighter.attackLanded && (this.difficulty === 'hard' || this.difficulty === 'insane')) {
      if (fighter.canCancelInto('special1') && fighter.cooldowns.special1 <= 0 && Math.random() < 0.35) {
        input.special1JustPressed = true;
        return input;
      }
      if (fighter.canCancelInto('heavy') && Math.random() < 0.45) {
        input.heavyJustPressed = true;
        return input;
      }
    }

    // Main decision tick
    if (this.thinkTimer <= 0 || this.actionTimer <= 0) {
      this.thinkTimer = Phaser.Math.Between(p.thinkMin, p.thinkMax);

      if (Math.random() < p.idleChance) {
        this.action = Math.random() < 0.55 ? 'idle' : 'retreat';
        this.actionTimer = Phaser.Math.Between(p.thinkMin, p.thinkMax);
      } else if (fighter.meter >= GAME_CONFIG.MAX_METER && dist < 480 && Math.random() < p.superChance) {
        input.superJustPressed = true;
        return input;
      } else if (dist > 310) {
        const r = Math.random();
        if (r < p.specialRate && fighter.cooldowns.special1 <= 0) {
          input.special1JustPressed = true;
          return input;
        } else if (r < p.specialRate + 0.12 && fighter.charDef.id === 'nick' && fighter.cooldowns.special2 <= 0) {
          input.special2JustPressed = true;
          return input;
        } else {
          this.action = 'approach';
          this.actionTimer = Phaser.Math.Between(260, 480);
        }
      } else if (dist > 145) {
        const r = Math.random();
        if (r < p.specialRate * 0.55 && fighter.cooldowns.special2 <= 0) {
          input.special2JustPressed = true;
          return input;
        } else if (r < p.specialRate && fighter.cooldowns.special1 <= 0) {
          input.special1JustPressed = true;
          return input;
        } else if (r < p.specialRate + 0.14 * p.attackChance) {
          input.up = true;
          if (towardRight) input.right = true;
          else input.left = true;
          this.action = 'approach';
          this.actionTimer = 320;
          return input;
        } else if (r < 0.80) {
          this.action = 'approach';
          this.actionTimer = Phaser.Math.Between(180, 340);
        } else {
          this.action = 'retreat';
          this.actionTimer = 220;
        }
      } else {
        if (Math.random() > p.attackChance) {
          this.action = Math.random() < 0.5 ? 'idle' : 'retreat';
          this.actionTimer = Phaser.Math.Between(240, 440);
        } else {
          const r = Math.random();
          if (r < 0.34) {
            input.lightJustPressed = true;
            return input;
          } else if (r < 0.50) {
            input.down = true;
            input.lightJustPressed = true;
            return input;
          } else if (r < 0.72) {
            input.heavyJustPressed = true;
            return input;
          } else if (r < 0.86) {
            input.down = true;
            input.heavyJustPressed = true;
            return input;
          } else if (fighter.cooldowns.special2 <= 0) {
            input.special2JustPressed = true;
            return input;
          } else {
            input.lightJustPressed = true;
            return input;
          }
        }
      }
    }

    if (this.action === 'approach') {
      if (towardRight) input.right = true;
      else input.left = true;
    } else if (this.action === 'retreat') {
      if (towardRight) input.left = true;
      else input.right = true;
    } else if (this.action === 'block') {
      input.block = true;
    }

    return input;
  }
}
