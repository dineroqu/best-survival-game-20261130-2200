// Emberfall — tiny WebAudio bleeps. No sound files, no network: every effect
// is one oscillator or a burst of filtered noise, built when the player first
// touches the game.
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AudioContextClass = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContextClass();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone(freq, duration, type, gain, slideTo) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noise(duration, gain, lowpass) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const length = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = this.ctx.createGain();
    amp.gain.setValueAtTime(gain, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);
    source.connect(filter);
    filter.connect(amp);
    amp.connect(this.ctx.destination);
    source.start(now);
  }

  click() { this.tone(660, 0.06, 'sine', 0.08); }
  chop() { this.noise(0.09, 0.22, 900); this.tone(180, 0.08, 'triangle', 0.12, 90); }
  pickup() { this.tone(520, 0.09, 'sine', 0.12, 780); }
  craft() { this.tone(330, 0.1, 'triangle', 0.14); this.tone(495, 0.14, 'triangle', 0.12); }
  cook() { this.noise(0.25, 0.1, 1400); this.tone(440, 0.12, 'sine', 0.1, 660); }
  eat() { this.tone(300, 0.07, 'sine', 0.12, 420); this.tone(380, 0.07, 'sine', 0.1, 500); }
  hurt() { this.tone(140, 0.22, 'sawtooth', 0.18, 70); }
  howl() { this.tone(620, 0.7, 'sine', 0.07, 940); }
  wolfBite() { this.noise(0.12, 0.2, 700); }
  dayStart() { this.tone(392, 0.16, 'triangle', 0.12); this.tone(523, 0.2, 'triangle', 0.12); }
  gameOver() { this.tone(330, 0.4, 'triangle', 0.14, 165); this.tone(220, 0.6, 'triangle', 0.12, 110); }
}
