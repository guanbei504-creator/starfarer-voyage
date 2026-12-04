// audio.js — 全部音效现場合成：WebAudio 振荡器，不带任何音频文件。
// 首次交互后才建 AudioContext；无头截图环境建失败也只静默。

export class SoundFX {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.thrustNodes = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (!this.muted) this.unlock();
    if (this.muted) this.stopThrust();
    return this.muted;
  }

  // 短促正弦音：freq 滑向 freqEnd，gain 包络收尾。
  blip(freq, freqEnd, seconds, gainValue, type = 'sine') {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), t0 + seconds);
      gain.gain.setValueAtTime(gainValue, t0);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
      osc.connect(gain).connect(this.ctx.destination);
      osc.start(t0);
      osc.stop(t0 + seconds + 0.02);
    } catch { /* 音频失败不影响游戏 */ }
  }

  scanPing() { this.blip(880, 220, 0.7, 0.12); this.blip(1320, 440, 0.5, 0.05); }
  discovery() { this.blip(523, 523, 0.14, 0.12); setTimeout(() => this.blip(784, 784, 0.22, 0.12), 130); setTimeout(() => this.blip(1046, 1046, 0.3, 0.10), 280); }
  dock() { this.blip(220, 110, 0.25, 0.14, 'triangle'); }
  thud() { this.blip(140, 60, 0.3, 0.2, 'sawtooth'); }
  surveyTick() { this.blip(1200, 1200, 0.06, 0.05, 'square'); }
  win() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.blip(f, f, 0.35, 0.12), i * 160)); }
  lose() { this.blip(330, 110, 0.9, 0.12, 'sawtooth'); }

  // 推进轰鸣：持续锯齿波 + 低通，推力停即停。
  startThrust() {
    if (!this.ctx || this.muted || this.thrustNodes) return;
    try {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = 55;
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      gain.gain.value = 0.05;
      osc.connect(filter).connect(gain).connect(this.ctx.destination);
      osc.start();
      this.thrustNodes = { osc, gain };
    } catch { this.thrustNodes = null; }
  }

  stopThrust() {
    if (!this.thrustNodes) return;
    try {
      this.thrustNodes.gain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
      this.thrustNodes.osc.stop(this.ctx.currentTime + 0.08);
    } catch { /* ignore */ }
    this.thrustNodes = null;
  }
}
