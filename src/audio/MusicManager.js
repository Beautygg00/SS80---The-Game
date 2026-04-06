// MusicManager.js — Chill ambient lo-fi music for SS80: Una Serata Tranquilla
// Web Audio API only, zero dependencies. Warm Friday-night party vibes.

const MusicManager = (() => {
  let ctx = null;
  let masterGain = null;
  let reverbNode = null;
  let reverbGainNode = null;
  let isPlaying = false;
  let loopTimeout = null;
  let chordIndex = 0;

  // Chord progression: Fmaj7 → Am7 → Dm7 → Cmaj7
  // Each entry: { bass (Hz), pads: [Hz, ...] }
  const CHORDS = [
    { bass: 87.31,  pads: [174.61, 220.00, 261.63, 329.63] },  // Fmaj7
    { bass: 110.00, pads: [220.00, 261.63, 329.63, 392.00] },  // Am7
    { bass: 73.42,  pads: [146.83, 174.61, 220.00, 261.63] },  // Dm7
    { bass: 65.41,  pads: [130.81, 164.81, 196.00, 246.94] },  // Cmaj7
  ];

  const CHORD_DUR = 4.2; // seconds per chord

  function createReverb() {
    const conv = ctx.createConvolver();
    const len = Math.floor(ctx.sampleRate * 2.8);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.2);
      }
    }
    conv.buffer = buf;
    return conv;
  }

  function playChord(chord, when) {
    const atk = 0.8;
    const rel = 1.6;

    // Bass (sine, deep and warm)
    const bassOsc = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sine';
    bassOsc.frequency.value = chord.bass;
    bassGain.gain.setValueAtTime(0, when);
    bassGain.gain.linearRampToValueAtTime(0.30, when + atk);
    bassGain.gain.setValueAtTime(0.26, when + CHORD_DUR - rel);
    bassGain.gain.linearRampToValueAtTime(0, when + CHORD_DUR + 0.4);
    bassOsc.connect(bassGain);
    bassGain.connect(masterGain);
    bassOsc.start(when);
    bassOsc.stop(when + CHORD_DUR + 0.5);

    // Pad notes (sine + triangle alternating, slightly detuned for warmth)
    chord.pads.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = i % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (i * 5) - 7; // gentle detune spread

      gain.gain.setValueAtTime(0, when);
      gain.gain.linearRampToValueAtTime(0.07 - i * 0.005, when + atk + 0.15 * i);
      gain.gain.setValueAtTime(0.06 - i * 0.004, when + CHORD_DUR - rel);
      gain.gain.linearRampToValueAtTime(0, when + CHORD_DUR + 0.5);

      osc.connect(gain);
      gain.connect(masterGain);
      // Also route into reverb for depth
      if (reverbNode) gain.connect(reverbNode);

      osc.start(when);
      osc.stop(when + CHORD_DUR + 0.6);
    });
  }

  function tick() {
    if (!isPlaying) return;
    const when = ctx.currentTime + 0.05;
    playChord(CHORDS[chordIndex], when);
    chordIndex = (chordIndex + 1) % CHORDS.length;
    // Schedule next chord slightly before current ends for seamless blending
    loopTimeout = setTimeout(tick, (CHORD_DUR - 0.35) * 1000);
  }

  function setupGraph() {
    masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0, ctx.currentTime);
    masterGain.gain.linearRampToValueAtTime(0.7, ctx.currentTime + 3.5); // fade in over 3.5s
    masterGain.connect(ctx.destination);

    reverbNode = createReverb();
    reverbGainNode = ctx.createGain();
    reverbGainNode.gain.value = 0.32;
    reverbNode.connect(reverbGainNode);
    reverbGainNode.connect(ctx.destination);
  }

  return {
    /** Call once on page load. Creates AudioContext and starts the loop.
     *  Browsers may suspend the context until a user gesture — call resume()
     *  on first click/keydown to unlock. */
    start() {
      if (isPlaying) return;
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        console.warn('[MusicManager] Web Audio API not supported.');
        return;
      }
      setupGraph();
      isPlaying = true;
      chordIndex = 0;
      tick();
    },

    /** Resume a suspended AudioContext (call on first user interaction). */
    resume() {
      if (ctx && ctx.state === 'suspended') ctx.resume();
    },

    /** Fade out and stop all music. */
    stop() {
      isPlaying = false;
      if (loopTimeout) clearTimeout(loopTimeout);
      if (masterGain && ctx) {
        masterGain.gain.cancelScheduledValues(ctx.currentTime);
        masterGain.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2);
      }
    },

    /** Add a one-time listener so the first click/keydown unlocks the audio context. */
    initAutoResume() {
      const resume = () => {
        if (ctx && ctx.state === 'suspended') ctx.resume();
        document.removeEventListener('click', resume, true);
        document.removeEventListener('keydown', resume, true);
        document.removeEventListener('touchstart', resume, true);
      };
      document.addEventListener('click', resume, true);
      document.addEventListener('keydown', resume, true);
      document.addEventListener('touchstart', resume, true);
    },
  };
})();

export default MusicManager;
