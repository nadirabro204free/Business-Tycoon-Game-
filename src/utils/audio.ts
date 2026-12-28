// Synthesized Web Audio API tactile sound effects for Meridian Tycoon
class TycoonAudio {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.08,
    delay = 0,
    slideTo?: number
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(slideTo, now + duration);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  click() {
    this.tone(420, 0.055, 'triangle', 0.04, 0, 320);
  }

  build() {
    this.tone(260, 0.09, 'triangle', 0.07, 0, 390);
    this.tone(520, 0.14, 'sine', 0.06, 0.06, 650);
  }

  upgrade() {
    this.tone(392, 0.11, 'sine', 0.06, 0);
    this.tone(493.88, 0.12, 'sine', 0.06, 0.06);
    this.tone(587.33, 0.2, 'sine', 0.07, 0.12);
  }

  coin() {
    this.tone(880, 0.09, 'sine', 0.04, 0);
    this.tone(1318.5, 0.18, 'sine', 0.045, 0.055);
  }

  trade() {
    this.tone(540, 0.08, 'triangle', 0.05, 0, 680);
  }

  alert() {
    this.tone(330, 0.16, 'triangle', 0.07, 0, 290);
    this.tone(262, 0.24, 'triangle', 0.06, 0.14, 240);
  }

  milestone() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => this.tone(n, 0.26, 'sine', 0.065, i * 0.08));
  }

  ipoBell() {
    this.tone(1046.5, 0.55, 'sine', 0.08, 0);
    this.tone(1568, 0.45, 'triangle', 0.04, 0.02);
    this.tone(1046.5, 0.55, 'sine', 0.07, 0.28);
    this.tone(1568, 0.45, 'triangle', 0.04, 0.3);
  }

  error() {
    this.tone(190, 0.12, 'sawtooth', 0.035, 0, 150);
  }
}

export const sound = new TycoonAudio();
