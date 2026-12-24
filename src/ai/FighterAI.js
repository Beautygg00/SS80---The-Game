import { GAME_CONFIG } from '../core/Config.js';

export class FighterAI {
  constructor(difficulty = 'normal') {
    this.difficulty = difficulty; // 'normal' or 'hard'
    this.thinkTimer = 0;
    this.action = 'approach';
    this.actionTimer = 0;
  }

  getInput(dtMs, fighter, opponent, scene) {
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
    const isHard = this.difficulty === 'hard';

    // React to incoming projectiles
    if (scene.hasIncomingProjectileFor(fighter)) {
      const reactChance = isHard ? 0.82 : 0.55;
      if (this.thinkTimer <= 0) {
        const roll = Math.random();
        if (roll < reactChance * 0.55) {
          this.action = 'block';
          this.actionTimer = 280;
        } else if (roll < reactChance) {
          input.up = true;
          if (towardRight) input.right = true;
          else input.left = true;
        }
        this.thinkTimer = 140;
      }
    }

    // React to opponent attacking up close
    if (opponent.isAttacking() && dist < 175 && Math.random() < (isHard ? 0.18 : 0.08)) {
      this.action = 'block';
      this.actionTimer = isHard ? 260 : 190;
    }

    this.thinkTimer -= dtMs;
    this.actionTimer -= dtMs;

    if (this.actionTimer <= 0 || this.thinkTimer <= 0) {
      this.thinkTimer = isHard ? Phaser.Math.Between(120, 240) : Phaser.Math.Between(210, 390);

      // Full meter? Unleash SUPER when opponent is in range!
      if (fighter.meter >= GAME_CONFIG.MAX_METER && dist < 440 && Math.random() < (isHard ? 0.65 : 0.42)) {
        input.superJustPressed = true;
        return input;
      }

      if (dist > 310) {
        // Long range: throw projectile or advance
        const r = Math.random();
        if (r < (isHard ? 0.45 : 0.34) && fighter.cooldowns.special1 <= 0) {
          input.special1JustPressed = true;
          return input;
        } else if (r < 0.6 && fighter.charDef.id === 'nick' && fighter.cooldowns.special2 <= 0) {
          input.special2JustPressed = true;
          return input;
        } else {
          this.action = 'approach';
          this.actionTimer = Phaser.Math.Between(240, 460);
        }
      } else if (dist > 145) {
        // Mid range: special, approach, jump-in, or feint back
        const r = Math.random();
        if (r < 0.25 && fighter.cooldowns.special2 <= 0) {
          input.special2JustPressed = true;
          return input;
        } else if (r < 0.44 && fighter.cooldowns.special1 <= 0) {
          input.special1JustPressed = true;
          return input;
        } else if (r < 0.6) {
          input.up = true;
          if (towardRight) input.right = true;
          else input.left = true;
          this.action = 'jump_in';
          this.actionTimer = 320;
          return input;
        } else if (r < 0.86) {
          this.action = 'approach';
          this.actionTimer = Phaser.Math.Between(180, 320);
        } else {
          this.action = 'retreat';
          this.actionTimer = 180;
        }
      } else {
        // Close range brawl!
        const r = Math.random();
        if (r < 0.32) {
          input.lightJustPressed = true;
          return input;
        } else if (r < 0.56) {
          input.heavyJustPressed = true;
          return input;
        } else if (r < 0.72) {
          input.down = true;
          input.heavyJustPressed = true;
          return input;
        } else if (r < 0.85 && fighter.cooldowns.special2 <= 0) {
          input.special2JustPressed = true;
          return input;
        } else if (r < 0.94) {
          this.action = 'block';
          this.actionTimer = 240;
        } else {
          this.action = 'retreat';
          this.actionTimer = 220;
        }
      }
    }

    // Air attack during jump-in
    if (!fighter.isGrounded && dist < 170 && fighter.vy > -120 && Math.random() < 0.28) {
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
