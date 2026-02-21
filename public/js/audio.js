// audio.js — Procedural sound effects using Web Audio API (no audio files)

const Audio = {
  context: null,

  /**
   * Create AudioContext lazily on first user interaction
   * to satisfy browser autoplay policy.
   */
  init() {
    if (this.context) return;
    this.context = new (window.AudioContext || window.webkitAudioContext)();
  },

  /**
   * Short white-noise burst (0.1s) with quick volume decay.
   * Used when a player tags another player.
   */
  playTagHit() {
    if (!this.context) return;
    const ctx = this.context;
    const duration = 0.1;

    // Create buffer filled with random samples (white noise)
    const buffer = ctx.createBuffer(1, ctx.sampleRate * duration, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    source.connect(gain);
    gain.connect(ctx.destination);
    source.start(ctx.currentTime);
    source.stop(ctx.currentTime + duration);
  },

  /**
   * 440Hz sine wave, 0.15s duration.
   * Used for countdown beeps (3, 2, 1).
   */
  playCountdownBeep() {
    if (!this.context) return;
    const ctx = this.context;
    const duration = 0.15;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.4, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  },

  /**
   * 880Hz sine wave, 0.3s duration (higher pitch for "GO!").
   * Used for the final countdown "GO!" signal.
   */
  playCountdownGo() {
    if (!this.context) return;
    const ctx = this.context;
    const duration = 0.3;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.5, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  },

  /**
   * Ascending chord: 523Hz (C5), 659Hz (E5), 784Hz (G5) simultaneously, 0.5s.
   * Used when a player wins.
   */
  playWin() {
    if (!this.context) return;
    const ctx = this.context;
    const duration = 0.5;
    const frequencies = [523, 659, 784];

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.3, ctx.currentTime);
    masterGain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    masterGain.connect(ctx.destination);

    for (const freq of frequencies) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      osc.connect(masterGain);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + duration);
    }
  },

  /**
   * Descending tones: 400Hz for 0.2s then 300Hz for 0.3s.
   * Used when a player loses.
   */
  playLose() {
    if (!this.context) return;
    const ctx = this.context;

    // First tone: 400Hz for 0.2s
    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(400, ctx.currentTime);

    const gain1 = ctx.createGain();
    gain1.gain.setValueAtTime(0.4, ctx.currentTime);
    gain1.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.2);

    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(ctx.currentTime);
    osc1.stop(ctx.currentTime + 0.2);

    // Second tone: 300Hz for 0.3s, starting after the first
    const osc2 = ctx.createOscillator();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(300, ctx.currentTime + 0.2);

    const gain2 = ctx.createGain();
    gain2.gain.setValueAtTime(0.4, ctx.currentTime + 0.2);
    gain2.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.5);

    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(ctx.currentTime + 0.2);
    osc2.stop(ctx.currentTime + 0.5);
  },

  /**
   * Very short click: 1000Hz sine, 0.05s duration.
   * Used for zone-capture progress ticks.
   */
  playCaptureTick() {
    if (!this.context) return;
    const ctx = this.context;
    const duration = 0.05;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1000, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.3, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  },

  /**
   * Low thump: 100Hz sine, 0.15s with quick decay.
   * Used when a player pushes another player.
   */
  playPush() {
    if (!this.context) return;
    const ctx = this.context;
    const duration = 0.15;

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(100, ctx.currentTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.6, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime);
    osc.stop(ctx.currentTime + duration);
  }
};

export default Audio;
