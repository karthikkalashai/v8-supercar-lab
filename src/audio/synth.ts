/**
 * Procedural Web Audio synthesizer (muted by default).
 * - RPM-linked flat-plane V8 hum (fundamental firing frequency + 2nd harmonic + LP filter)
 * - Crisp mechanical click, magnetic snap, and blocked-warning cues
 */
export class EngineAudioSynth {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private oscMain: OscillatorNode | null = null;
  private oscHarmonic: OscillatorNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private enabled = false;

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (enabled) {
      this.ensureInitialized();
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(0.22, this.ctx.currentTime, 0.06);
      }
    } else if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.05);
    }
  }

  private ensureInitialized(): void {
    if (this.ctx || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0;
    masterGain.connect(ctx.destination);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;
    filter.Q.value = 2.4;

    const engineGain = ctx.createGain();
    engineGain.gain.value = 0.25;
    filter.connect(engineGain);
    engineGain.connect(masterGain);

    const oscMain = ctx.createOscillator();
    oscMain.type = 'sawtooth';
    oscMain.frequency.value = 73; // 1100 rpm V8 firing freq = (1100/60)*4 ≈ 73.3 Hz

    const oscHarmonic = ctx.createOscillator();
    oscHarmonic.type = 'triangle';
    oscHarmonic.frequency.value = 146;

    oscMain.connect(filter);
    oscHarmonic.connect(filter);
    oscMain.start();
    oscHarmonic.start();

    this.ctx = ctx;
    this.masterGain = masterGain;
    this.engineGain = engineGain;
    this.oscMain = oscMain;
    this.oscHarmonic = oscHarmonic;
    this.filter = filter;
  }

  updateEngine(rpm: number, running: boolean): void {
    if (!this.enabled || !this.ctx || !this.oscMain || !this.oscHarmonic || !this.filter || !this.engineGain) {
      return;
    }
    const now = this.ctx.currentTime;
    if (!running || rpm <= 0) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    // 4 firing events per crank revolution for a 4-stroke V8
    const firingHz = Math.max(18, (rpm / 60) * 4);
    this.oscMain.frequency.setTargetAtTime(firingHz, now, 0.04);
    this.oscHarmonic.frequency.setTargetAtTime(firingHz * 2.01, now, 0.04);

    const norm = Math.max(0, Math.min(1, (rpm - 1100) / 7400));
    this.filter.frequency.setTargetAtTime(220 + norm * 1150, now, 0.05);
    this.engineGain.gain.setTargetAtTime(0.18 + norm * 0.22, now, 0.05);
  }

  playClick(): void {
    this.playTone(620, 0.045, 'triangle', 0.14);
  }

  playSnap(): void {
    if (!this.enabled) return;
    this.playTone(520, 0.05, 'triangle', 0.18);
    window.setTimeout(() => this.playTone(880, 0.07, 'sine', 0.22), 38);
  }

  playBlocked(): void {
    if (!this.enabled) return;
    this.playTone(190, 0.12, 'sawtooth', 0.15);
  }

  private playTone(
    freq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number
  ): void {
    if (!this.enabled || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }

  dispose(): void {
    try {
      this.oscMain?.stop();
      this.oscHarmonic?.stop();
      void this.ctx?.close();
    } catch {
      // ignore close errors
    }
    this.ctx = null;
  }
}
