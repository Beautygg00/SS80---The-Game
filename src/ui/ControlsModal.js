import { GAME_CONFIG, CHARACTERS, ROSTER_ORDER } from '../core/Config.js';
import { SoundFX } from '../audio/SoundFX.js';

/**
 * Reusable, crystal-clear Italian Controls & Moves modal showing:
 *  - Tab 1: COMANDI (Controller PlayStation PS4/PS5 with colored PS badges + PC Keyboard G1 & G2)
 *  - Tab 2: MOSSE SPECIALI (all active fighters' moves with both PC and PlayStation buttons)
 */
export class ControlsModal {
  constructor(scene, onClose) {
    this.scene = scene;
    this.onClose = onClose;
    this.activeTab = 'controls'; // 'controls' | 'moves'
    this.container = scene.add.container(0, 0).setScrollFactor(0).setDepth(200);
    this.tabContent = null;

    this._buildFrame();
    this._renderTab();
  }

  _buildFrame() {
    const { VIEW_W, VIEW_H } = GAME_CONFIG;
    const s = this.scene;

    const backdrop = s.add.rectangle(VIEW_W / 2, VIEW_H / 2, VIEW_W, VIEW_H, 0x020617, 0.88)
      .setInteractive();
    const panel = s.add.rectangle(VIEW_W / 2, VIEW_H / 2, 920, 504, 0x0f172a, 0.98)
      .setStrokeStyle(4, 0xf5a623);

    // Header
    const header = s.add.text(VIEW_W / 2, 68, 'COMANDI DI GIOCO', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '30px',
      color: '#fbbf24',
      stroke: '#000000',
      strokeThickness: 6,
    }).setOrigin(0.5);

    // Tab buttons
    this.tabBtns = {};
    const tabs = [
      { id: 'controls', label: '🎮  COMANDI PC & PLAYSTATION', x: VIEW_W / 2 - 190, w: 350 },
      { id: 'moves', label: '⚡  MOSSE SPECIALI', x: VIEW_W / 2 + 190, w: 280 },
    ];

    const tabObjs = [];
    tabs.forEach((t) => {
      const box = s.add.rectangle(t.x, 112, t.w, 34, 0x1e293b)
        .setStrokeStyle(2, 0x475569)
        .setInteractive({ useHandCursor: true });
      const txt = s.add.text(t.x, 112, t.label, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '9px',
        color: '#e2e8f0',
      }).setOrigin(0.5);
      box.on('pointerdown', () => {
        if (this.activeTab !== t.id) {
          SoundFX.playMenuMove();
          this.setTab(t.id);
        }
      });
      this.tabBtns[t.id] = { box, txt };
      tabObjs.push(box, txt);
    });

    // Close button
    const closeBtn = s.add.rectangle(VIEW_W / 2, 506, 290, 40, 0xf5a623)
      .setStrokeStyle(2, 0xffffff)
      .setInteractive({ useHandCursor: true });
    const closeLbl = s.add.text(VIEW_W / 2, 506, 'CHIUDI  [ESC / ○]', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '10.5px',
      color: '#0f172a',
    }).setOrigin(0.5);
    closeBtn.on('pointerover', () => closeBtn.setStrokeStyle(3, 0xfde047));
    closeBtn.on('pointerout', () => closeBtn.setStrokeStyle(2, 0xffffff));
    closeBtn.on('pointerdown', () => this.close());

    // Footer switch hint
    const hint = s.add.text(VIEW_W / 2, 474, 'CAMBIA SCHEDA: ◀ / ▶ oppure L1 / R1', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '7.5px',
      color: '#94a3b8',
    }).setOrigin(0.5);

    this.container.add([backdrop, panel, header, ...tabObjs, hint, closeBtn, closeLbl]);
  }

  setTab(tabId) {
    this.activeTab = tabId;
    this._renderTab();
  }

  toggleTab() {
    this.setTab(this.activeTab === 'controls' ? 'moves' : 'controls');
  }

  _renderTab() {
    // Update tab styles
    Object.entries(this.tabBtns).forEach(([id, { box, txt }]) => {
      const active = id === this.activeTab;
      box.setFillStyle(active ? 0xf5a623 : 0x1e293b);
      box.setStrokeStyle(active ? 3 : 2, active ? 0xffffff : 0x475569);
      txt.setColor(active ? '#0f172a' : '#cbd5e1');
    });

    if (this.tabContent) {
      this.tabContent.destroy();
    }
    this.tabContent = this.scene.add.container(0, 0);
    this.container.add(this.tabContent);

    if (this.activeTab === 'controls') {
      this._renderControlsTab();
    } else {
      this._renderMovesTab();
    }
  }

  _renderControlsTab() {
    const s = this.scene;
    const c = this.tabContent;

    // ── LEFT BOX: CONTROLLER PLAYSTATION (PS4 / PS5) ─────────────────────────
    const leftX = 286;
    const boxY = 294;
    const boxW = 420;
    const boxH = 316;

    c.add(s.add.rectangle(leftX, boxY, boxW, boxH, 0x070d1f, 0.96).setStrokeStyle(2.5, 0x38bdf8));
    c.add(s.add.rectangle(leftX, boxY - boxH / 2 + 18, boxW, 36, 0x0c2442));
    c.add(s.add.text(leftX, boxY - boxH / 2 + 18, 'CONTROLLER PLAYSTATION (PS4 / PS5)', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '16px',
      color: '#7dd3fc',
    }).setOrigin(0.5));

    const psRows = [
      { badge: 'STICK / ✚', badgeCol: 0x334155, txtCol: '#f8fafc', desc: 'Muovi / Salta / Accovacciati' },
      { badge: '2× ◀ / ▶', badgeCol: 0x334155, txtCol: '#fde047', desc: 'Scatto avanti / Schivata indietro' },
      { badge: '□', badgeCol: 0xec4899, txtCol: '#ffffff', desc: 'Attacco Leggero  (Giù+□ = Basso)' },
      { badge: '○', badgeCol: 0xef4444, txtCol: '#ffffff', desc: 'Attacco Pesante  (Giù+○ = Spazzata)' },
      { badge: '×', badgeCol: 0x3b82f6, txtCol: '#ffffff', desc: 'Special 1  (Lanciabile / Proiettile)' },
      { badge: 'L2 / R2', badgeCol: 0x0ea5e9, txtCol: '#ffffff', desc: 'Special 2  (Mossa secondaria)' },
      { badge: 'L1 / R1', badgeCol: 0x6366f1, txtCol: '#ffffff', desc: 'Parata  (o tieni Indietro)' },
      { badge: '△', badgeCol: 0x22c55e, txtCol: '#020617', desc: 'MOSSA SUPER  (barra al 100%!)' },
      { badge: 'OPTIONS', badgeCol: 0x475569, txtCol: '#f8fafc', desc: 'Pausa / Menu' },
    ];

    psRows.forEach((row, i) => {
      const y = 186 + i * 29;
      const bx = leftX - 144;
      const pillW = row.badge.length <= 2 ? 36 : 96;
      c.add(
        s.add.rectangle(bx, y, pillW, 22, row.badgeCol)
          .setStrokeStyle(1.5, 0xffffff)
      );
      c.add(
        s.add.text(bx, y, row.badge, {
          fontFamily: row.badge.length <= 2 ? 'sans-serif' : '"Press Start 2P", monospace',
          fontSize: row.badge.length <= 2 ? '16px' : '7.5px',
          fontStyle: 'bold',
          color: row.txtCol,
        }).setOrigin(0.5)
      );
      c.add(
        s.add.text(leftX - 84, y, row.desc, {
          fontFamily: 'sans-serif',
          fontSize: '13.5px',
          fontStyle: 'bold',
          color: '#f1f5f9',
        }).setOrigin(0, 0.5)
      );
    });

    // ── RIGHT BOX: TASTIERA PC (G1 & G2) ─────────────────────────────────────
    const rightX = 738;
    c.add(s.add.rectangle(rightX, boxY, boxW, boxH, 0x070d1f, 0.96).setStrokeStyle(2.5, 0xf5a623));
    c.add(s.add.rectangle(rightX, boxY - boxH / 2 + 18, boxW, 36, 0x3b2407));
    c.add(s.add.text(rightX, boxY - boxH / 2 + 18, 'TASTIERA PC (G1 & G2 LOCALE)', {
      fontFamily: '"Russo One", sans-serif',
      fontSize: '16px',
      color: '#fde047',
    }).setOrigin(0.5));

    // P1 section
    c.add(s.add.text(rightX - 190, 182, 'GIOCATORE 1 (G1)', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8.5px',
      color: '#38bdf8',
    }).setOrigin(0, 0.5));

    const p1Rows = [
      ['W A S D', 'Muovi / Salta / Giù  (2× A/D = Scatto)'],
      ['F  /  G', 'Leggero (S+F basso) / Pesante (S+G spazzata)'],
      ['R  /  T', 'Special 1 (Lanciabile) / Special 2'],
      ['C  /  E', 'Parata  /  MOSSA SUPER (anche Spazio)'],
    ];
    p1Rows.forEach(([key, desc], i) => {
      const y = 206 + i * 26;
      c.add(s.add.rectangle(rightX - 144, y, 88, 20, 0x1e293b).setStrokeStyle(1.5, 0x38bdf8));
      c.add(s.add.text(rightX - 144, y, key, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7.5px',
        color: '#fde047',
      }).setOrigin(0.5));
      c.add(s.add.text(rightX - 92, y, desc, {
        fontFamily: 'sans-serif',
        fontSize: '12.5px',
        color: '#f1f5f9',
      }).setOrigin(0, 0.5));
    });

    // Divider
    c.add(s.add.rectangle(rightX, 314, boxW - 32, 1.5, 0x334155));

    // P2 section
    c.add(s.add.text(rightX - 190, 330, 'GIOCATORE 2 (SFIDA 2G LOCALE)', {
      fontFamily: '"Press Start 2P", monospace',
      fontSize: '8.5px',
      color: '#fb7185',
    }).setOrigin(0, 0.5));

    const p2Rows = [
      ['FRECCE', 'Muovi / Salta / Giù  (2× ◀/▶ = Scatto)'],
      ['J ,  /  K .', 'Leggero  /  Pesante (Giù+K spazzata)'],
      ['U  /  I', 'Special 1 (Lanciabile) / Special 2'],
      ['L /  /  O', 'Parata  /  MOSSA SUPER (anche Invio)'],
    ];
    p2Rows.forEach(([key, desc], i) => {
      const y = 354 + i * 26;
      c.add(s.add.rectangle(rightX - 144, y, 88, 20, 0x1e293b).setStrokeStyle(1.5, 0xfb7185));
      c.add(s.add.text(rightX - 144, y, key, {
        fontFamily: '"Press Start 2P", monospace',
        fontSize: '7.5px',
        color: '#fde047',
      }).setOrigin(0.5));
      c.add(s.add.text(rightX - 92, y, desc, {
        fontFamily: 'sans-serif',
        fontSize: '12.5px',
        color: '#f1f5f9',
      }).setOrigin(0, 0.5));
    });

    // Bottom combat tip strip inside controls tab
    c.add(
      s.add.text(
        GAME_CONFIG.VIEW_W / 2,
        458,
        'TRUCCHI: Concatena Leggero → Pesante → Special/Super!  •  H: Hitbox  •  M: Audio  •  ESC: Pausa',
        {
          fontFamily: 'sans-serif',
          fontSize: '12.5px',
          fontStyle: 'bold',
          color: '#fde68a',
        }
      ).setOrigin(0.5)
    );
  }

  _renderMovesTab() {
    const s = this.scene;
    const c = this.tabContent;
    const fighters = ROSTER_ORDER.map((id) => CHARACTERS[id]).filter(Boolean);

    const cols = fighters.length <= 2 ? 2 : 3;
    const cardW = cols === 2 ? 420 : 284;
    const cardH = fighters.length <= 2 ? 280 : 148;
    const gapX = 12;
    const gapY = 12;
    const totalW = cols * cardW + (cols - 1) * gapX;
    const startX = GAME_CONFIG.VIEW_W / 2 - totalW / 2 + cardW / 2;

    fighters.slice(0, 6).forEach((ch, idx) => {
      const col = idx % cols;
      const row = Math.floor(idx / cols);
      const cx = startX + col * (cardW + gapX);
      const cy = fighters.length <= 2 ? 290 : 216 + row * (cardH + gapY);

      c.add(s.add.rectangle(cx, cy, cardW, cardH, 0x070d1f, 0.96).setStrokeStyle(2.5, ch.accentColor));
      c.add(s.add.text(cx, cy - cardH / 2 + 18, ch.name, {
        fontFamily: '"Russo One", sans-serif',
        fontSize: cols === 2 ? '18px' : '16px',
        color: ch.accentHex,
      }).setOrigin(0.5));

      const lines = [
        `Pesante [G/○]: ${ch.heavyName || ch.moves.heavy.name}`,
        `SP1 [R/×]: ${ch.special1Name}`,
        `SP2 [T/L2-R2]: ${ch.special2Name}`,
        `SUPER [E/△]: ${ch.superName}`,
      ];

      c.add(s.add.text(cx - cardW / 2 + 12, cy + 12, lines.join('\n'), {
        fontFamily: 'sans-serif',
        fontSize: cols === 2 ? '14px' : '11.5px',
        color: '#e2e8f0',
        lineSpacing: cols === 2 ? 11 : 6,
      }).setOrigin(0, 0.5));
    });
  }

  close() {
    SoundFX.playMenuMove();
    this.container.destroy();
    if (this.onClose) this.onClose();
  }
}
