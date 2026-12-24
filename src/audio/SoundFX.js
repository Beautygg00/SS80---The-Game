// Retro 16-bit Web Audio arcade synthesizer & combat SFX engine
class SoundFXManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmPlaying = false;
    this.bgmStep = 0;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBGM();
    }
    return this.muted;
  }

  _tone(freq, endFreq, duration, type = 'square', gainVal = 0.14, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  _noise(duration, filterFreq = 1200, filterType = 'bandpass', gainVal = 0.16, delay = 0) {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(filterFreq, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  playMenuMove() {
    this._tone(520, 660, 0.055, 'square', 0.08);
  }

  playMenuSelect() {
    this._tone(440, 880, 0.09, 'square', 0.12, 0);
    this._tone(660, 1180, 0.12, 'triangle', 0.12, 0.06);
  }

  playSwing(heavy = false) {
    this._noise(heavy ? 0.13 : 0.08, heavy ? 600 : 1200, 'bandpass', heavy ? 0.13 : 0.09);
    this._tone(heavy ? 240 : 380, heavy ? 90 : 150, heavy ? 0.11 : 0.07, 'triangle', 0.07);
  }

  playHit(heavy = false) {
    this._noise(heavy ? 0.16 : 0.09, heavy ? 900 : 1600, 'lowpass', heavy ? 0.24 : 0.16);
    this._tone(heavy ? 180 : 280, 42, heavy ? 0.16 : 0.09, 'sawtooth', heavy ? 0.22 : 0.14);
    if (heavy) {
      this._tone(95, 34, 0.2, 'square', 0.16, 0.02);
    }
  }

  playBlock() {
    this._tone(920, 420, 0.08, 'square', 0.13);
    this._tone(1320, 740, 0.06, 'triangle', 0.1, 0.02);
    this._noise(0.06, 2600, 'highpass', 0.11);
  }

  playBelt() {
    // Whip crack!
    this._noise(0.11, 2400, 'highpass', 0.2);
    this._tone(900, 180, 0.12, 'sawtooth', 0.14);
    this._tone(1400, 320, 0.07, 'square', 0.09, 0.04);
  }

  playCash() {
    // Crisp fluttering bills + cha-ching shimmer
    this._noise(0.07, 3200, 'bandpass', 0.13, 0);
    this._noise(0.07, 2900, 'bandpass', 0.11, 0.05);
    this._tone(1046, 1568, 0.1, 'triangle', 0.12, 0.02);
    this._tone(1568, 2093, 0.14, 'sine', 0.11, 0.07);
  }

  playSanitizer() {
    // Pressurized liquid squirt
    this._noise(0.16, 1900, 'bandpass', 0.2);
    this._tone(640, 1280, 0.08, 'sine', 0.11);
    this._tone(920, 360, 0.12, 'triangle', 0.1, 0.05);
  }

  playGloveSnap() {
    // Rubber latex SNAP!
    this._tone(260, 980, 0.055, 'triangle', 0.16, 0);
    this._noise(0.06, 2800, 'highpass', 0.2, 0.045);
    this._tone(880, 220, 0.07, 'square', 0.12, 0.05);
  }

  playSuperFlash() {
    this._tone(220, 880, 0.28, 'sawtooth', 0.18, 0);
    this._tone(330, 1320, 0.28, 'square', 0.14, 0.05);
    this._tone(440, 1760, 0.35, 'triangle', 0.16, 0.12);
    this._noise(0.25, 1600, 'bandpass', 0.18, 0.04);
  }

  playRoundAnnounce() {
    this._tone(330, 330, 0.1, 'square', 0.11, 0);
    this._tone(440, 440, 0.1, 'square', 0.11, 0.11);
    this._tone(660, 880, 0.22, 'sawtooth', 0.14, 0.22);
  }

  playKO() {
    this._noise(0.45, 500, 'lowpass', 0.3, 0);
    this._tone(220, 36, 0.45, 'sawtooth', 0.24, 0);
    this._tone(160, 30, 0.5, 'square', 0.18, 0.06);
  }

  playVictory() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => {
      this._tone(f, f * 1.01, i === 3 ? 0.34 : 0.11, 'square', 0.11, i * 0.11);
    });
  }

  startBGM() {
    if (this.muted || this.bgmPlaying) return;
    this.ensureContext();
    this.bgmPlaying = true;
    this.bgmStep = 0;

    // Energetic 16-bit Street Fighter rooftop bassline + lead riff (142 BPM 8th notes)
    const bass = [110, 110, 130.8, 110, 146.8, 110, 130.8, 98, 110, 110, 164.8, 146.8, 130.8, 110, 98, 123.5];
    const lead = [440, 0, 523.2, 587.3, 659.3, 0, 587.3, 523.2, 440, 0, 659.3, 784, 659.3, 587.3, 523.2, 493.9];

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || !this.bgmPlaying) return;
      const idx = this.bgmStep % bass.length;
      this._tone(bass[idx], bass[idx] * 0.98, 0.12, 'sawtooth', 0.042);
      if (lead[idx] > 0 && this.bgmStep % 32 >= 8) {
        this._tone(lead[idx], lead[idx], 0.11, 'square', 0.032);
      }
      if (idx % 4 === 0) {
        this._tone(95, 38, 0.07, 'sine', 0.055);
      } else if (idx % 4 === 2) {
        this._noise(0.04, 3400, 'highpass', 0.03);
      }
      this.bgmStep++;
    }, 185);
  }

  stopBGM() {
    this.bgmPlaying = false;
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const SoundFX = new SoundFXManager();
