'use strict';
/* Procedural WebAudio: no audio files, everything synthesized. */

const VBSound = {
  ctx: null, muted: false,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  tone(freq, dur, type, gain, slideTo) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    amp.gain.setValueAtTime(gain || 0.08, ctx.currentTime);
    amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    osc.connect(amp); amp.connect(ctx.destination);
    osc.start(); osc.stop(ctx.currentTime + dur);
  },
  play(name) {
    if (this.muted) return;
    switch (name) {
      case 'deal': this.tone(620, 0.09, 'triangle', 0.05, 880); break;
      case 'summon': this.tone(330, 0.22, 'triangle', 0.09, 660); break;
      case 'attack': this.tone(180, 0.16, 'sawtooth', 0.07, 70); break;
      case 'damage': this.tone(120, 0.2, 'square', 0.06, 55); break;
      case 'heal': this.tone(523, 0.3, 'sine', 0.07, 784); break;
      case 'spell': this.tone(880, 0.35, 'sine', 0.08, 1760); break;
      case 'eclipse':
        this.tone(196, 0.9, 'sine', 0.12, 98);
        setTimeout(() => this.tone(392, 0.8, 'triangle', 0.08, 587), 160);
        break;
      case 'death': this.tone(300, 0.35, 'sawtooth', 0.05, 60); break;
      case 'victory':
        [523, 659, 784, 1046].forEach((f, i) =>
          setTimeout(() => this.tone(f, 0.45, 'triangle', 0.1), i * 150));
        break;
      case 'defeat':
        [392, 330, 262, 196].forEach((f, i) =>
          setTimeout(() => this.tone(f, 0.5, 'sine', 0.09), i * 190));
        break;
      case 'click': this.tone(740, 0.05, 'triangle', 0.04); break;
      default: break;
    }
  },
};
