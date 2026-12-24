import { GAME_CONFIG } from '../core/Config.js';

export const DIFFICULTY_PRESETS = {
  easy: {
    id: 'easy',
    label: 'EASY',
    color: '#4ade80',
    colorInt: 0x4ade80,
    thinkMin: 360,
    thinkMax: 620,
    projReactChance: 0.22,
    blockChance: 0.04,
    superChance: 0.22,
    specialRate: 0.18,
    aggression: 0.45,
    airAttackChance: 0.12,
    blockDur: 160,
  },
  normal: {
    id: 'normal',
    label: 'NORMAL',
    color: '#38bdf8',
    colorInt: 0x38bdf8,
    thinkMin: 200,
    thinkMax: 370,
    projReactChance: 0.55,
    blockChance: 0.10,
    superChance: 0.45,
    specialRate: 0.34,
    aggression: 0.65,
    airAttackChance: 0.28,
    blockDur: 210,
  },
  hard: {
    id: 'hard',
    label: 'HARD',
    color: '#f59e0b',
    colorInt: 0xf59e0b,
    thinkMin: 115,
    thinkMax: 220,
    projReactChance: 0.80,
    blockChance: 0.20,
    superChance: 0.72,
    specialRate: 0.48,
    aggression: 0.82,
    airAttackChance: 0.48,
    blockDur: 260,
  },
  insane: {
    id: 'insane',
    label: 'INSANE',
    color: '#f43f5e',
    colorInt: 0xf43f5e,
    thinkMin: 65,
    thinkMax: 135,
    projReactChance: 0.94,
    blockChance: 0.34,
    superChance: 0.92,
    specialRate: 0.58,
    aggression: 0.94,
    airAttackChance: 0.68,
    blockDur: 300,
  },
};

export const DIFFICULTY_ORDER = ['easy', 'normal', 'hard', 'insane'];

export class FighterAI {
  constructor(difficulty = 'normal') {
    this.preset = DIFFICULTY_PRESETS[difficulty] || DIFFICULTY_PRESETS.normal;
    this.difficulty = this.preset.id;
    this.thinkTimer = 0;
    this.action = 'approach';
    this.actionTimer = 0;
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

    // React to incoming projectiles
    if (scene.hasIncomingProjectileFor(fighter)) {
      if (this.thinkTimer <= 0) {
        const roll = Math.random();
        if (roll < p.projReactChance * 0.52) {
          this.action = 'block';
          this.actionTimer = p.blockDur;
        } else if (roll < p.projReactChance) {
          input.up = true;
          if (towardRight) input.right = true;
          else input.left = true;
        }
        this.thinkTimer = Math.max(85, p.thinkMin);
      }
    }

    // React to opponent attacking up close
    if (opponent.isAttacking() && dist < 178 && Math.random() < p.blockChance) {
      this.action = 'block';
      this.actionTimer = p.blockDur;
    }

    // Insane/Hard anti-air punish when opponent jumps in close
    if (!opponent.isGrounded && dist < 150 && fighter.isGrounded && Math.random() < p.blockChance * 0.6) {
      input.heavyJustPressed = true;
      return input;
    }

    this.thinkTimer -= dtMs;
    this.actionTimer -= dtMs;

    if (this.actionTimer <= 0 || this.thinkTimer <= 0) {
      this.thinkTimer = Phaser.Math.Between(p.thinkMin, p.thinkMax);

      // Full meter? Unleash SUPER when opponent is in range!
      if (fighter.meter >= GAME_CONFIG.MAX_METER && dist < 480 && Math.random() < p.superChance) {
        input.superJustPressed = true;
        return input;
      }

      if (dist > 310) {
        // Long range: projectile zoning or advance
        const r = Math.random();
        if (r < p.specialRate && fighter.cooldowns.special1 <= 0) {
          input.special1JustPressed = true;
          return input;
        } else if (r < p.specialRate + 0.16 && fighter.charDef.id === 'nick' && fighter.cooldowns.special2 <= 0) {
          input.special2JustPressed = true;
          return input;
        } else if (r < p.aggression + 0.25) {
          this.action = 'approach';
          this.actionTimer = Phaser.Math.Between(220, 440);
        } else {
          this.action = 'idle';
          this.actionTimer = 220;
        }
      } else if (dist > 145) {
        // Mid range: special, approach, jump-in, or feint back
        const r = Math.random();
        if (r < p.specialRate * 0.65 && fighter.cooldowns.special2 <= 0) {
          input.special2JustPressed = true;
          return input;
        } else if (r < p.specialRate * 1.1 && fighter.cooldowns.special1 <= 0) {
          input.special1JustPressed = true;
          return input;
        } else if (r < p.specialRate * 1.1 + 0.18 * p.aggression) {
          input.up = true;
          if (towardRight) input.right = true;
          else input.left = true;
          this.action = 'jump_in';
          this.actionTimer = 300;
          return input;
        } else if (r < 0.86) {
          this.action = 'approach';
          this.actionTimer = Phaser.Math.Between(160, 300);
        } else {
          this.action = 'retreat';
          this.actionTimer = 180;
        }
      } else {
        // Close range brawl!
        const r = Math.random();
        if (r > p.aggression + 0.12) {
          this.action = r > 0.9 ? 'retreat' : 'block';
          this.actionTimer = p.blockDur;
        } else if (r < 0.30) {
          input.lightJustPressed = true;
          return input;
        } else if (r < 0.54) {
          input.heavyJustPressed = true;
          return input;
        } else if (r < 0.72) {
          input.down = true;
          input.heavyJustPressed = true;
          return input;
        } else if (r < 0.88 && fighter.cooldowns.special2 <= 0) {
          input.special2JustPressed = true;
          return input;
        } else {
          input.lightJustPressed = true;
          return input;
        }
      }
    }

    // Air attack during jump-in
    if (!fighter.isGrounded && dist < 175 && fighter.vy > -120 && Math.random() < p.airAttackChance) {
      input.heavyJustPressed = true;
    }

    // Execute sustained movement action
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
