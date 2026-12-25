// Retro 16-bit Web Audio arcade synthesizer & combat SFX engine
class SoundFXManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmTrack = null;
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

  playDash() {
    this._noise(0.11, 1400, 'bandpass', 0.13);
    this._tone(320, 580, 0.08, 'triangle', 0.08);
  }

  playThrow() {
    this._noise(0.09, 1750, 'bandpass', 0.14);
    this._tone(520, 210, 0.1, 'triangle', 0.11);
  }

  playClash() {
    this._tone(1180, 560, 0.1, 'square', 0.15);
    this._tone(1680, 920, 0.09, 'triangle', 0.13, 0.02);
    this._noise(0.08, 3200, 'highpass', 0.16);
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
    this._noise(0.11, 2400, 'highpass', 0.2);
    this._tone(900, 180, 0.12, 'sawtooth', 0.14);
    this._tone(1400, 320, 0.07, 'square', 0.09, 0.04);
  }

  playCash() {
    this._noise(0.07, 3200, 'bandpass', 0.13, 0);
    this._noise(0.07, 2900, 'bandpass', 0.11, 0.05);
    this._tone(1046, 1568, 0.1, 'triangle', 0.12, 0.02);
    this._tone(1568, 2093, 0.14, 'sine', 0.11, 0.07);
  }

  playSanitizer() {
    this._noise(0.16, 1900, 'bandpass', 0.2);
    this._tone(640, 1280, 0.08, 'sine', 0.11);
    this._tone(920, 360, 0.12, 'triangle', 0.1, 0.05);
  }

  playGloveSnap() {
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

  playFlash() {
    // Camera shutter click + dazzling high-voltage strobe
    this._noise(0.05, 4200, 'highpass', 0.22, 0);
    this._tone(1600, 2800, 0.16, 'sine', 0.16, 0.03);
    this._noise(0.18, 2200, 'bandpass', 0.14, 0.04);
  }

  playThunder() {
    // Electric trading chart lightning strike
    this._noise(0.32, 680, 'lowpass', 0.28, 0);
    this._tone(520, 48, 0.28, 'sawtooth', 0.2, 0);
    this._tone(1240, 260, 0.14, 'square', 0.13, 0.02);
  }

  playPowerUp() {
    [330, 440, 554, 659, 880].forEach((f, i) => {
      this._tone(f, f * 1.05, 0.12, 'triangle', 0.12, i * 0.055);
    });
  }

  playBikeBell() {
    // Racing bike ring-ring + whoosh!
    this._tone(1980, 2020, 0.09, 'sine', 0.14, 0);
    this._tone(2480, 2500, 0.11, 'sine', 0.12, 0.07);
    this._noise(0.22, 1100, 'bandpass', 0.15, 0.05);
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

  // Plays optional local MP3 (audio/menu_home.mp3 or audio/menu_select.mp3) if present,
  // seamlessly falling back to the built-in dark-pluck trap/arcade synth beat (~94 BPM).
  startMenuBGM(screen = 'home') {
    if (this.muted) return;
    const trackKey = `menu_${screen}`;
    if (this.bgmTrack === trackKey && (this.bgmTimer !== null || this.bgmAudio)) return;
    this.stopBGM();
    this.ensureContext();
    this.bgmTrack = trackKey;
    this.bgmStep = 0;

    const src = screen === 'select' ? 'audio/menu_select.mp3' : 'audio/menu_home.mp3';
    if (typeof Audio !== 'undefined') {
      const audio = new Audio(src);
      audio.loop = true;
      audio.volume = 0.42;
      this.bgmAudio = audio;
      let fellBack = false;
      const fallback = () => {
        if (fellBack || this.bgmTrack !== trackKey) return;
        fellBack = true;
        if (this.bgmAudio === audio) {
          this.bgmAudio = null;
        }
        this._startMenuSynth(trackKey);
      };
      audio.addEventListener('error', fallback, { once: true });
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          // If file is missing or autoplay blocked until first gesture, use synth fallback cleanly
          if (audio.error || audio.networkState === 3) {
            fallback();
          }
        });
      }
      return;
    }

    this._startMenuSynth(trackKey);
  }

  _startMenuSynth(trackKey) {
    if (this.muted || this.bgmTrack !== trackKey || this.bgmTimer !== null) return;
    const sub = [65.4, 0, 0, 65.4, 0, 0, 73.4, 0, 58.3, 0, 0, 58.3, 0, 73.4, 65.4, 0];
    const pluck = trackKey === 'menu_select'
      ? [329.6, 392.0, 440.0, 0, 392.0, 329.6, 392.0, 493.9, 293.7, 349.2, 392.0, 0, 440.0, 392.0, 349.2, 0]
      : [261.6, 311.1, 392.0, 0, 311.1, 0, 349.2, 311.1, 233.1, 293.7, 349.2, 0, 392.0, 349.2, 311.1, 0];
    const stepMs = trackKey === 'menu_select' ? 164 : 158;

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || this.bgmTrack !== trackKey) return;
      const idx = this.bgmStep % 16;
      if (sub[idx] > 0) {
        this._tone(sub[idx], sub[idx] * 0.94, 0.26, 'sine', 0.085);
      }
      if (pluck[idx] > 0) {
        this._tone(pluck[idx], pluck[idx] * 0.99, 0.09, 'triangle', 0.038);
      }
      if (idx % 4 === 2) {
        this._noise(0.055, 2200, 'bandpass', 0.045);
      }
      if (idx % 2 === 1 || idx === 14) {
        this._noise(0.025, 5800, 'highpass', 0.022);
      }
      this.bgmStep++;
    }, stepMs);
  }

  // High-energy arcade fighting music during actual matches!
  startFightBGM(track = 'fly') {
    if (this.muted) return;
    if (this.bgmTrack === track && this.bgmTimer !== null) return;
    this.stopBGM();
    this.ensureContext();
    this.bgmTrack = track;
    this.bgmStep = 0;

    if (track === 'fly') {
      // Punchy upbeat 16-bit arcade brawler groove (138 BPM)
      const bass = [130.8, 130.8, 155.6, 130.8, 174.6, 155.6, 130.8, 116.5, 130.8, 130.8, 196.0, 174.6, 155.6, 130.8, 116.5, 146.8];
      const lead = [523.2, 0, 622.2, 698.5, 784.0, 0, 698.5, 622.2, 523.2, 587.3, 622.2, 0, 784.0, 698.5, 622.2, 587.3];

      this.bgmTimer = window.setInterval(() => {
        if (this.muted || this.bgmTrack !== 'fly') return;
        const idx = this.bgmStep % 16;
        this._tone(bass[idx], bass[idx] * 0.98, 0.12, 'sawtooth', 0.046);
        if (lead[idx] > 0 && this.bgmStep % 32 >= 8) {
          this._tone(lead[idx], lead[idx], 0.11, 'square', 0.034);
        }
        if (idx % 4 === 0) {
          this._tone(105, 42, 0.075, 'sine', 0.065);
        } else if (idx % 4 === 2) {
          this._noise(0.045, 3200, 'highpass', 0.036);
        }
        this.bgmStep++;
      }, 178);
      return;
    }

    // Classic Street Fighter rooftop brawler riff
    const bass = [110, 110, 130.8, 110, 146.8, 110, 130.8, 98, 110, 110, 164.8, 146.8, 130.8, 110, 98, 123.5];
    const lead = [440, 0, 523.2, 587.3, 659.3, 0, 587.3, 523.2, 440, 0, 659.3, 784, 659.3, 587.3, 523.2, 493.9];

    this.bgmTimer = window.setInterval(() => {
      if (this.muted || this.bgmTrack !== 'rooftop') return;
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
    }, 182);
  }

  startBGM() {
    this.startFightBGM('fly');
  }

  stopBGM() {
    this.bgmTrack = null;
    if (this.bgmAudio) {
      try {
        this.bgmAudio.pause();
        this.bgmAudio.currentTime = 0;
      } catch {
        // ignore audio stop errors
      }
      this.bgmAudio = null;
    }
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const SoundFX = new SoundFXManager();
