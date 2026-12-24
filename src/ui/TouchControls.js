// Multi-touch arcade gamepad manager for mobile & tablet play
class TouchControlsManager {
  constructor() {
    this.root = null;
    this.initialized = false;
    this.visible = false;
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 900);

    this.held = {
      left: false,
      right: false,
      up: false,
      down: false,
      block: false,
    };
    this.justPressed = {
      up: false,
      light: false,
      heavy: false,
      special1: false,
      special2: false,
      super: false,
    };

    this.dpadPointerId = null;
    this.actionPointers = new Map();
    this.callbacks = { onPause: null, onMute: null, onHitbox: null };
  }

  init() {
    if (this.initialized) return;
    this.root = document.getElementById('touch-ui');
    if (!this.root) return;
    this.initialized = true;

    this.dpadEl = document.getElementById('t-dpad');
    this.dirEls = {
      up: document.getElementById('d-up'),
      down: document.getElementById('d-down'),
      left: document.getElementById('d-left'),
      right: document.getElementById('d-right'),
    };
    this.superBtn = document.getElementById('t-super');
    this.lblSp1 = document.getElementById('lbl-sp1');
    this.lblSp2 = document.getElementById('lbl-sp2');

    // Top bar utility buttons
    const bindTop = (id, cbName) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (this.callbacks[cbName]) this.callbacks[cbName]();
      });
    };
    bindTop('t-pause', 'onPause');
    bindTop('t-mute', 'onMute');
    bindTop('t-hitbox', 'onHitbox');

    // Thumb-slide multi-touch D-Pad
    const updateDpad = (clientX, clientY) => {
      const rect = this.dpadEl.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dead = rect.width * 0.12;

      const prevUp = this.held.up;
      this.held.left = dx < -dead;
      this.held.right = dx > dead;
      this.held.up = dy < -dead * 1.15;
      this.held.down = dy > dead * 1.15;

      if (this.held.up && !prevUp) {
        this.justPressed.up = true;
      }
      this._syncDpadVisuals();
    };

    const releaseDpad = () => {
      this.dpadPointerId = null;
      this.held.left = false;
      this.held.right = false;
      this.held.up = false;
      this.held.down = false;
      this._syncDpadVisuals();
    };

    this.dpadEl.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.dpadPointerId = e.pointerId;
      this.dpadEl.setPointerCapture?.(e.pointerId);
      updateDpad(e.clientX, e.clientY);
    });
    this.dpadEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      e.preventDefault();
      updateDpad(e.clientX, e.clientY);
    });
    this.dpadEl.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      releaseDpad();
    });
    this.dpadEl.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this.dpadPointerId) return;
      releaseDpad();
    });

    // 6-Button Action Cluster
    const buttons = this.root.querySelectorAll('.t-btn');
    buttons.forEach((btn) => {
      const act = btn.getAttribute('data-act');
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        e.stopPropagation();
        btn.classList.add('pressed');
        this.actionPointers.set(e.pointerId, { act, btn });
        if (act === 'block') {
          this.held.block = true;
        } else if (act in this.justPressed) {
          this.justPressed[act] = true;
        }
      });

      const release = (e) => {
        const entry = this.actionPointers.get(e.pointerId);
        if (!entry) return;
        entry.btn.classList.remove('pressed');
        if (entry.act === 'block') {
          this.held.block = false;
        }
        this.actionPointers.delete(e.pointerId);
      };
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
    });

    // Auto-activate touch UI if user touches screen anywhere on desktop/hybrid
    window.addEventListener('touchstart', () => {
      this.isTouchDevice = true;
    }, { passive: true, once: true });
  }

  _syncDpadVisuals() {
    Object.entries(this.dirEls).forEach(([dir, el]) => {
      if (el) el.classList.toggle('pressed', !!this.held[dir]);
    });
  }

  showForFight(charId, callbacks = {}) {
    this.init();
    this.callbacks = callbacks;
    if (this.lblSp1 && this.lblSp2) {
      if (charId === 'juan') {
        this.lblSp1.textContent = 'SPRAY';
        this.lblSp2.textContent = 'GLOVES';
      } else {
        this.lblSp1.textContent = 'BELT';
        this.lblSp2.textContent = 'CASH';
      }
    }
    this.resetInput();
    this.setVisible(this.isTouchDevice);
  }

  setVisible(flag) {
    this.init();
    this.visible = !!flag;
    if (this.root) {
      this.root.classList.toggle('active', this.visible);
    }
    if (!this.visible) this.resetInput();
  }

  toggleVisible() {
    this.setVisible(!this.visible);
    return this.visible;
  }

  hide() {
    this.setVisible(false);
  }

  setSuperReady(isReady) {
    if (this.superBtn) {
      this.superBtn.classList.toggle('ready', !!isReady);
    }
  }

  resetInput() {
    this.held.left = false;
    this.held.right = false;
    this.held.up = false;
    this.held.down = false;
    this.held.block = false;
    this.consumeFrame();
    if (this.dirEls) this._syncDpadVisuals();
  }

  getInput() {
    return {
      left: this.held.left,
      right: this.held.right,
      up: this.justPressed.up,
      down: this.held.down,
      block: this.held.block,
      lightJustPressed: this.justPressed.light,
      heavyJustPressed: this.justPressed.heavy,
      special1JustPressed: this.justPressed.special1,
      special2JustPressed: this.justPressed.special2,
      superJustPressed: this.justPressed.super,
    };
  }

  consumeFrame() {
    this.justPressed.up = false;
    this.justPressed.light = false;
    this.justPressed.heavy = false;
    this.justPressed.special1 = false;
    this.justPressed.special2 = false;
    this.justPressed.super = false;
  }
}

export const TouchControls = new TouchControlsManager();
