// Sound for Monsoon Grand Prix, synthesised live with WebAudio: an engine
// whose pitch follows the speed, a skid hiss when the tyres let go, countdown
// beeps, a chequered-flag fanfare, and a soft thud when cars touch. No audio
// files, no network — the whole soundtrack is a few oscillators.

export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
    this.skidNode = null;
    this.skidGain = null;
  }

  /** Create the context on the first user gesture (browsers demand it). */
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext ?? window.webkitAudioContext;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
    if (!this.ctx) return;
    // Engine: two detuned saws through a low-pass, quiet under the game.
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineOsc.frequency.value = 55;
    const second = this.ctx.createOscillator();
    second.type = 'sawtooth';
    second.frequency.value = 55 * 1.01;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 620;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(filter);
    second.connect(filter);
    filter.connect(this.engineGain);
    this.engineGain.connect(this.ctx.destination);
    this.engineOsc.start();
    second.start();
    // Skid: looped noise through a band-pass, silent until a drift.
    const len = this.ctx.sampleRate * 0.5;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    this.skidNode = this.ctx.createBufferSource();
    this.skidNode.buffer = buffer;
    this.skidNode.loop = true;
    const band = this.ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 900;
    band.Q.value = 0.8;
    this.skidGain = this.ctx.createGain();
    this.skidGain.gain.value = 0;
    this.skidNode.connect(band);
    band.connect(this.skidGain);
    this.skidGain.connect(this.ctx.destination);
    this.skidNode.start();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.engineGain) this.engineGain.gain.value = 0;
    if (this.skidGain) this.skidGain.gain.value = 0;
  }

  /** Engine pitch and volume follow the player's speed and throttle. */
  updateEngine(speed, throttle, racing) {
    if (!this.ctx || this.muted) return;
    const rpm = 50 + Math.abs(speed) * 0.55 + throttle * 22;
    const t = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.06);
    this.engineGain.gain.setTargetAtTime(racing ? 0.05 + throttle * 0.03 : 0, t, 0.1);
  }

  /** Skid hiss while drifting or sliding off-track. */
  updateSkid(drifting) {
    if (!this.ctx || this.muted) return;
    this.skidGain.gain.setTargetAtTime(drifting ? 0.09 : 0, this.ctx.currentTime, 0.05);
  }

  beep(freq, when, dur = 0.14, vol = 0.16) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  /** Three short reds, one long green. */
  countdownBeeps() {
    this.beep(440, 0);
    this.beep(440, 0.6);
    this.beep(440, 1.2);
    this.beep(880, 1.8, 0.4, 0.2);
  }

  /** A little fanfare when the chequered flag falls. */
  fanfare() {
    const notes = [523, 659, 784, 1047, 784, 1047];
    notes.forEach((n, i) => this.beep(n, i * 0.13, 0.22, 0.14));
  }

  /** A soft thud for car-to-car contact. */
  thud() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(120, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + 0.16);
  }
}
