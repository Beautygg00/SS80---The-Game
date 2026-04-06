import Phaser from 'phaser';
import { CONSTANTS } from '../core/Constants.js';
import { ALL_CARDS } from '../core/CardData.js';

const { WIDTH, HEIGHT, COLORS, FONTS, GAME, CHAR_COLORS, CHAR_NAMES } = CONSTANTS;

// Layout constants
const CARD_X      = WIDTH / 2;
const CARD_Y      = 255;
const CARD_W      = 750;
const CARD_H      = 360;
const PORTRAIT_X  = 115;
const PORTRAIT_Y  = 255;
const TEXT_X      = 215;
const TITLE_Y     = 95;
const DESC_Y      = 140;
const TEXT_WRAP   = 515;
const BTN_Y       = 490;
const BTN_CENTERS = [165, 400, 635];
const BTN_W       = 205;
const BTN_H       = 52;
const TIMER_Y     = 450;
const TIMER_W     = 700;
const SUSP_BAR_X  = 430;    // left edge of suspicion bar
const SUSP_BAR_W  = 300;

export class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  create() {
    this.suspicion       = GAME.STARTING_SUSPICION;
    this.currentIdx      = 0;
    this.cardTimer       = null;
    this.choiceMade      = false;

    // Shuffle and pick cards
    this.cards = Phaser.Utils.Array.Shuffle([...ALL_CARDS]).slice(0, GAME.CARDS_PER_ROUND);

    this._buildBackground();
    this._buildTopBar();
    this._buildCardFrame();
    this._buildPortraitArea();
    this._buildTextArea();
    this._buildButtons();
    this._buildTimerBar();
    this._buildBackButton();

    this.updateSuspicionBar();

    this.cameras.main.fadeIn(300, 0, 0, 0);
    this.showCard(0);
  }

  // ── UI builders ───────────────────────────────────────────────────────────

  _buildBackground() {
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, COLORS.BG);
    const g = this.add.graphics();
    g.lineStyle(1, 0xffffff, 0.025);
    for (let x = 0; x < WIDTH; x += 8) g.lineBetween(x, 0, x, HEIGHT);
    for (let y = 0; y < HEIGHT; y += 8) g.lineBetween(0, y, WIDTH, y);
  }

  _buildTopBar() {
    // Card counter
    this.cardCounterText = this.add.text(20, 14, '', {
      fontFamily: FONTS.PIXEL, fontSize: '8px', color: '#888888',
    });

    // Suspicion label
    this.add.text(425, 14, 'SUSPICION', {
      fontFamily: FONTS.PIXEL, fontSize: '7px', color: '#e94560',
    });

    // Bar background
    this.add.rectangle(SUSP_BAR_X + SUSP_BAR_W / 2, 32, SUSP_BAR_W, 12, COLORS.SUSPICION_BG);

    // Bar fill — origin (0, 0.5) so it grows rightward
    this.suspicionBarFill = this.add.rectangle(SUSP_BAR_X, 32, 1, 8, COLORS.SUSPICION_BAR)
      .setOrigin(0, 0.5);

    // Percent text
    this.suspicionPctText = this.add.text(SUSP_BAR_X + SUSP_BAR_W + 8, 26, '0%', {
      fontFamily: FONTS.PIXEL, fontSize: '8px', color: '#e94560',
    });
  }

  _buildCardFrame() {
    this.add.rectangle(CARD_X, CARD_Y, CARD_W, CARD_H, COLORS.CARD_BG);
    this.cardBorder = this.add.rectangle(CARD_X, CARD_Y, CARD_W, CARD_H, 0)
      .setStrokeStyle(3, COLORS.CARD_BORDER);
  }

  _buildPortraitArea() {
    // Frame box
    this.add.rectangle(PORTRAIT_X, PORTRAIT_Y, 150, 160, 0x0a0e1a);
    this.portraitBorder = this.add.rectangle(PORTRAIT_X, PORTRAIT_Y, 150, 160, 0)
      .setStrokeStyle(2, COLORS.CARD_BORDER);

    // Image (texture set in showCard)
    this.portraitImage = this.add.sprite(PORTRAIT_X, PORTRAIT_Y - 8, 'ale').setAlpha(0);

    // Character name badge
    this.charNameText = this.add.text(PORTRAIT_X, PORTRAIT_Y + 66, '', {
      fontFamily: FONTS.PIXEL, fontSize: '8px', color: '#e8c170',
    }).setOrigin(0.5);
  }

  _buildTextArea() {
    // Vertical divider between portrait and text
    this.add.rectangle(192, CARD_Y, 2, CARD_H - 20, 0x0f3460);

    // Event title
    this.titleText = this.add.text(TEXT_X, TITLE_Y, '', {
      fontFamily: FONTS.PIXEL,
      fontSize: '13px',
      color: '#e8c170',
      wordWrap: { width: TEXT_WRAP },
    });

    // Divider under title
    this.titleDivider = this.add.rectangle(TEXT_X + TEXT_WRAP / 2, 128, TEXT_WRAP, 1, 0x0f3460);

    // Event description
    this.descText = this.add.text(TEXT_X, DESC_Y, '', {
      fontFamily: FONTS.PIXEL,
      fontSize: '8px',
      color: '#f0e6d3',
      wordWrap: { width: TEXT_WRAP },
      lineSpacing: 8,
    });

    // Feedback text (hidden until choice made)
    this.feedbackText = this.add.text(WIDTH / 2, 405, '', {
      fontFamily: FONTS.PIXEL,
      fontSize: '8px',
      color: '#4ecca3',
      wordWrap: { width: 680 },
      align: 'center',
    }).setOrigin(0.5).setAlpha(0);
  }

  _buildButtons() {
    this.btnBgs     = [];
    this.btnBorders = [];
    this.btnLabels  = [];

    BTN_CENTERS.forEach((bx, i) => {
      const bg = this.add.rectangle(bx, BTN_Y, BTN_W, BTN_H, COLORS.BUTTON_BG)
        .setInteractive({ useHandCursor: true });
      const border = this.add.rectangle(bx, BTN_Y, BTN_W, BTN_H, 0)
        .setStrokeStyle(2, COLORS.BUTTON_BORDER);
      const label = this.add.text(bx, BTN_Y, '', {
        fontFamily: FONTS.PIXEL,
        fontSize: '7px',
        color: '#f0e6d3',
        wordWrap: { width: BTN_W - 16 },
        align: 'center',
      }).setOrigin(0.5);

      bg.on('pointerover', () => { if (!this.choiceMade) bg.setFillStyle(COLORS.BUTTON_HOVER); });
      bg.on('pointerout',  () => { if (!this.choiceMade) bg.setFillStyle(COLORS.BUTTON_BG); });
      bg.on('pointerdown', () => { if (!this.choiceMade) this.handleChoice(i); });

      this.btnBgs.push(bg);
      this.btnBorders.push(border);
      this.btnLabels.push(label);
    });
  }

  _buildTimerBar() {
    const leftEdge = CARD_X - TIMER_W / 2;
    this.add.rectangle(CARD_X, TIMER_Y, TIMER_W, 8, 0x0a0e1a);
    this.timerFill = this.add.rectangle(leftEdge, TIMER_Y, TIMER_W, 8, COLORS.TIMER_BAR)
      .setOrigin(0, 0.5);
    this.timerLeftEdge = leftEdge;
  }

  _buildBackButton() {
    const bg = this.add.rectangle(750, 575, 80, 26, COLORS.BUTTON_BG)
      .setInteractive({ useHandCursor: true });
    this.add.rectangle(750, 575, 80, 26, 0).setStrokeStyle(1, COLORS.BUTTON_BORDER);
    this.add.text(750, 575, '◀ HOME', {
      fontFamily: FONTS.PIXEL, fontSize: '6px', color: '#888888',
    }).setOrigin(0.5);

    bg.on('pointerover', () => bg.setFillStyle(COLORS.BUTTON_HOVER));
    bg.on('pointerout',  () => bg.setFillStyle(COLORS.BUTTON_BG));
    bg.on('pointerdown', () => {
      if (this.cardTimer) this.cardTimer.remove(false);
      this.cameras.main.fadeOut(300, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start('IntroScene'));
    });
  }

  // ── Card logic ─────────────────────────────────────────────────────────────

  showCard(index) {
    if (index >= this.cards.length) {
      this.endGame();
      return;
    }

    this.currentIdx = index;
    this.choiceMade = false;
    const card = this.cards[index];

    // Counter
    this.cardCounterText.setText(`EVENT  ${index + 1} / ${this.cards.length}`);

    // Portrait
    this.portraitImage.setTexture(card.character, 0).setAlpha(1);
    this.portraitImage.setScale(130 / 48).setPosition(PORTRAIT_X, PORTRAIT_Y - 8);
    this.portraitImage.play(`${card.character}-walk`);

    // Idle float animation on portrait
    this.tweens.killTweensOf(this.portraitImage);
    this.tweens.add({
      targets: this.portraitImage,
      y: PORTRAIT_Y - 8 - 6,
      yoyo: true,
      repeat: -1,
      duration: 900,
      ease: 'Sine.easeInOut',
    });

    // Character name + border colour
    const charColor = CHAR_COLORS[card.character] || '#f0e6d3';
    const hexColor  = parseInt(charColor.replace('#', ''), 16);
    this.charNameText.setText(CHAR_NAMES[card.character]).setColor(charColor);
    this.portraitBorder.setStrokeStyle(2, hexColor);

    // Tonino card = red border for drama
    if (card.character === 'tonino') {
      this.cardBorder.setStrokeStyle(3, 0xe94560);
    } else {
      this.cardBorder.setStrokeStyle(3, COLORS.CARD_BORDER);
    }

    // Text
    this.titleText.setText(card.title);
    this.descText.setText(card.text);

    // Buttons
    card.choices.forEach((choice, i) => {
      this.btnBgs[i].setFillStyle(COLORS.BUTTON_BG).setVisible(true).setInteractive();
      this.btnBorders[i].setVisible(true);
      this.btnLabels[i].setText(choice.text).setVisible(true);
    });
    for (let i = card.choices.length; i < 3; i++) {
      this.btnBgs[i].setVisible(false);
      this.btnBorders[i].setVisible(false);
      this.btnLabels[i].setVisible(false);
    }

    // Feedback hidden
    this.feedbackText.setAlpha(0);

    // Timer reset
    if (this.cardTimer) this.cardTimer.remove(false);
    this.timerFill.setSize(TIMER_W, 8).setFillStyle(COLORS.TIMER_BAR);
    this.cardTimer = this.time.addEvent({
      delay: GAME.CARD_TIMER_MS,
      callback: this.handleTimeout,
      callbackScope: this,
    });

    // Fade in text elements
    this.tweens.add({
      targets: [this.titleText, this.descText, this.portraitImage],
      alpha: { from: 0, to: 1 },
      duration: 250,
    });
  }

  update(time, delta) {
    if (!this.cardTimer || this.choiceMade) return;
    const progress = 1 - (this.cardTimer.elapsed / GAME.CARD_TIMER_MS);
    this.timerFill.displayWidth = Math.max(0, TIMER_W * progress);
    this.timerFill.setFillStyle(progress < 0.3 ? COLORS.TIMER_DANGER : COLORS.TIMER_BAR);
  }

  handleTimeout() {
    if (this.choiceMade) return;
    this.choiceMade = true;

    if (this.cardTimer) this.cardTimer.paused = true;
    this.btnBgs.forEach(b => b.disableInteractive());

    this.suspicion = Math.min(100, this.suspicion + GAME.TIMEOUT_SUSPICION_PENALTY);
    this.updateSuspicionBar();

    this.feedbackText
      .setText('TIME\'S UP! You froze. Tonino noticed something...')
      .setColor('#e94560')
      .setAlpha(1);

    this._screenFlash(0xe94560);

    if (this.suspicion >= GAME.MAX_SUSPICION) {
      this.time.delayedCall(1600, () => this._goToLose('caught'));
      return;
    }
    this.time.delayedCall(2000, () => this.showCard(this.currentIdx + 1));
  }

  handleChoice(choiceIndex) {
    if (this.choiceMade) return;
    this.choiceMade = true;

    if (this.cardTimer) this.cardTimer.paused = true;
    this.btnBgs.forEach(b => b.disableInteractive());

    const card   = this.cards[this.currentIdx];
    const choice = card.choices[choiceIndex];
    if (!choice) return;

    this.suspicion = Math.max(0, Math.min(100, this.suspicion + choice.suspicion));
    this.updateSuspicionBar();

    const isGood    = choice.suspicion <= 0;
    const isNeutral = choice.suspicion > 0 && choice.suspicion <= 10;
    const isBad     = choice.suspicion > 10;
    const fbColor   = isGood ? '#4ecca3' : isBad ? '#e94560' : '#f5a623';
    const flashHex  = isGood ? 0x4ecca3 : 0xe94560;

    const delta     = choice.suspicion;
    const deltaStr  = delta > 0 ? `+${delta}% suspicion` : delta < 0 ? `${delta}% suspicion` : 'no change';

    this.btnBgs[choiceIndex].setFillStyle(isGood ? COLORS.GOOD_FLASH : COLORS.BAD_FLASH);

    this.feedbackText
      .setText(`${choice.feedback}\n[ ${deltaStr} ]`)
      .setColor(fbColor)
      .setAlpha(1);

    this._screenFlash(flashHex);

    if (this.suspicion >= GAME.MAX_SUSPICION) {
      this.time.delayedCall(1600, () => this._goToLose('caught'));
      return;
    }
    this.time.delayedCall(2200, () => this.showCard(this.currentIdx + 1));
  }

  endGame() {
    if (this.suspicion >= GAME.WIN_SUSPICION_CLOSE) {
      this._goToLose('too_suspicious');
    } else {
      this.cameras.main.fadeOut(400, 0, 0, 0);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        this.scene.start('WinScene', { suspicion: this.suspicion });
      });
    }
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  updateSuspicionBar() {
    const pct = this.suspicion / GAME.MAX_SUSPICION;
    this.suspicionBarFill.displayWidth = Math.max(1, SUSP_BAR_W * pct);
    this.suspicionPctText.setText(`${Math.round(this.suspicion)}%`);

    if (this.suspicion > 70) {
      this.suspicionBarFill.setFillStyle(0xff2244);
    } else if (this.suspicion > 45) {
      this.suspicionBarFill.setFillStyle(0xff6600);
    } else {
      this.suspicionBarFill.setFillStyle(COLORS.SUSPICION_BAR);
    }
  }

  _screenFlash(color) {
    const flash = this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, color).setAlpha(0.18);
    this.tweens.add({
      targets: flash, alpha: 0, duration: 350,
      onComplete: () => flash.destroy(),
    });
  }

  _goToLose(reason) {
    this.cameras.main.fadeOut(400, 0, 0, 0);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.scene.start('LoseScene', { reason });
    });
  }
}
