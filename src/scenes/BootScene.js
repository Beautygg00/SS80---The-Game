import Phaser from 'phaser';
import { GAME_CONFIG, FRAME_INDEX } from '../core/Config.js';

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

    const barW = 360;
    const barH = 18;
    const barBg = this.add.rectangle(VIEW_W / 2, VIEW_H / 2 + 12, barW, barH, 0x1a2038).setStrokeStyle(2, 0xf5a623);
    const barFill = this.add.rectangle(VIEW_W / 2 - barW / 2 + 2, VIEW_H / 2 + 12, 0, barH - 4, 0x38bdf8).setOrigin(0, 0.5);

    this.load.on('progress', (p) => {
      barFill.width = Math.max(4, (barW - 4) * p);
    });

    this.load.on('complete', () => {
      title.destroy();
      barBg.destroy();
      barFill.destroy();
    });

    // Stage & Portraits & Cut-ins
    this.load.image('stage_rooftop', 'assets/stage_rooftop.jpg');
    this.load.image('nick_portrait', 'assets/nick_portrait.jpg');
    this.load.image('juan_portrait', 'assets/juan_portrait.jpg');
    this.load.image('nick_cutin', 'assets/nick_cutin.jpg');
    this.load.image('juan_cutin', 'assets/juan_cutin.jpg');

    // Fighter 4x4 spritesheets (256x256 per frame)
    this.load.spritesheet('nick_fighter', 'assets/nick_fighter.png', {
      frameWidth: 256,
      frameHeight: 256,
    });
    this.load.spritesheet('juan_fighter', 'assets/juan_fighter.png', {
      frameWidth: 256,
      frameHeight: 256,
    });

    // Projectiles & VFX
    const vfxKeys = [
      'vfx_belt_spin',
      'vfx_belt_whip',
      'vfx_cash',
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
    ['nick', 'juan'].forEach((id) => {
      const sheetKey = `${id}_fighter`;
      if (!this.anims.exists(`${id}_idle`)) {
        this.anims.create({
          key: `${id}_idle`,
          frames: [
            { key: sheetKey, frame: FRAME_INDEX.IDLE_1 },
            { key: sheetKey, frame: FRAME_INDEX.IDLE_2 },
          ],
          frameRate: 4.5,
          repeat: -1,
        });
      }
      if (!this.anims.exists(`${id}_walk`)) {
        this.anims.create({
          key: `${id}_walk`,
          frames: [
            { key: sheetKey, frame: FRAME_INDEX.WALK_1 },
            { key: sheetKey, frame: FRAME_INDEX.IDLE_1 },
            { key: sheetKey, frame: FRAME_INDEX.WALK_2 },
            { key: sheetKey, frame: FRAME_INDEX.IDLE_2 },
          ],
          frameRate: 8,
          repeat: -1,
        });
      }
    });

    this.scene.start('TitleScene');
  }
}
