import Phaser from 'phaser';
import { GAME_CONFIG, FRAME_INDEX, ROSTER_ORDER, CHARACTERS } from '../core/Config.js';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  preload() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    this.cameras.main.setBackgroundColor('#090b16');

    const title = this.add.text(VIEW_W / 2, VIEW_H / 2 - 44, 'SS80 FIGHTER', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '36px',
      color: '#f5a623',
      stroke: '#000000',
      strokeThickness: 6,
    }).setOrigin(0.5);

    const sub = this.add.text(VIEW_W / 2, VIEW_H / 2 + 44, 'CARICAMENTO LOTTATORI...', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '10px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    const barW = 360;
    const barH = 18;
    const barBg = this.add.rectangle(VIEW_W / 2, VIEW_H / 2 + 12, barW, barH, 0x1a2038).setStrokeStyle(2, 0xf5a623);
    const barFill = this.add.rectangle(VIEW_W / 2 - barW / 2 + 2, VIEW_H / 2 + 12, 0, barH - 4, 0x38bdf8).setOrigin(0, 0.5);

    this.load.on('progress', (p) => {
      barFill.width = Math.max(4, (barW - 4) * p);
    });

    this.load.on('complete', () => {
      title.destroy();
      sub.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    // Stages
    this.load.image('stage_fly', 'assets/stage_fly.jpg');
    this.load.image('stage_rooftop', 'assets/stage_rooftop.jpg');

    // Fly stage animated props
    this.load.image('fly_neon_gecko', 'assets/fly_neon_gecko.png');
    this.load.image('fly_tiny_gecko', 'assets/fly_tiny_gecko.png');
    this.load.image('fly_owner_idle', 'assets/fly_owner_idle.png');
    this.load.image('fly_owner_ko', 'assets/fly_owner_ko.png');

    // Automatically load portraits, cut-ins, and 32-frame 8x4 spritesheets for all fighters in ROSTER_ORDER!
    ROSTER_ORDER.forEach((id) => {
      const ch = CHARACTERS[id];
      this.load.image(ch.portraitKey, `assets/${ch.portraitKey}.jpg`);
      this.load.image(ch.cutinKey, `assets/${ch.cutinKey}.jpg`);
      this.load.spritesheet(ch.spriteKey, `assets/${ch.spriteKey}.png`, {
        frameWidth: 256,
        frameHeight: 256,
      });
    });

    // Projectiles & VFX
    const vfxKeys = [
      'vfx_belt_spin',
      'vfx_belt_whip',
      'vfx_cash',
      'vfx_cigarette',
      'vfx_bottle',
      'vfx_dust',
      'vfx_clash',
      'vfx_bike_wheel',
      'vfx_drone',
      'vfx_sickle',
      'vfx_hammer',
      'vfx_sanitizer_glob',
      'vfx_sanitizer_splash',
      'vfx_hit_spark',
      'vfx_block_spark',
      'vfx_sanitizer_beam',
    ];
    vfxKeys.forEach((key) => {
      this.load.image(key, `assets/${key}.png`);
    });
  }

  create() {
    // 4-frame fluid idle & 4-frame fluid walk cycles for every fighter
    ROSTER_ORDER.forEach((id) => {
      const sheetKey = CHARACTERS[id].spriteKey;
      if (!this.anims.exists(`${id}_idle`)) {
        this.anims.create({
          key: `${id}_idle`,
          frames: [
            { key: sheetKey, frame: FRAME_INDEX.IDLE_1 },
            { key: sheetKey, frame: FRAME_INDEX.IDLE_3 },
            { key: sheetKey, frame: FRAME_INDEX.IDLE_2 },
            { key: sheetKey, frame: FRAME_INDEX.IDLE_4 },
          ],
          frameRate: 6,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`${id}_walk`)) {
        this.anims.create({
          key: `${id}_walk`,
          frames: [
            { key: sheetKey, frame: FRAME_INDEX.WALK_1 },
            { key: sheetKey, frame: FRAME_INDEX.WALK_3 },
            { key: sheetKey, frame: FRAME_INDEX.WALK_2 },
            { key: sheetKey, frame: FRAME_INDEX.WALK_4 },
          ],
          frameRate: 9.5,
          repeat: -1,
        });
      }
    });

    this.scene.start('TitleScene');
  }
}
