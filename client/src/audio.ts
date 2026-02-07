export class AudioBus {
  private ctx: AudioContext | null = null;
  enabled = true;

  private ensure() {
    if (!this.ctx) this.ctx = new AudioContext();
  }

  setEnabled(value: boolean) {
    this.enabled = value;
  }

  beep(freq: number, duration = 0.08, type: OscillatorType = 'sine', gain = 0.08) {
    if (!this.enabled) return;
    this.ensure();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(freq, now);
    osc.type = type;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g).connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  hit() { this.beep(520, 0.05, 'triangle', 0.09); }
  score() { this.beep(220, 0.2, 'square', 0.1); }
  select() { this.beep(720, 0.06, 'sine', 0.06); }
}
