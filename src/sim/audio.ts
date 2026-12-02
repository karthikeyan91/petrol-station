/**
 * 100% procedural Web Audio soundscape for Duskline Mile 44.
 * Synthesizes subtle dry highway wind, neon sign ballast buzz, fuel pump hum, and register chime.
 */
export class StationAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private buzzOsc: OscillatorNode | null = null;
  private buzzGain: GainNode | null = null;
  private pumpOsc: OscillatorNode | null = null;
  private pumpGain: GainNode | null = null;
  private muted = true;
  private started = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    if (!this.started) {
      this.init();
    }
    this.muted = !this.muted;
    if (this.ctx && this.ctx.state === 'suspended' && !this.muted) {
      void this.ctx.resume();
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.24, this.ctx.currentTime, 0.08);
    }
    return this.muted;
  }

  private init(): void {
    if (this.started || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      this.masterGain = master;

      // 1. Soft dry wind noise through lowpass filter
      const bufferSize = ctx.sampleRate * 2;
      const noiseBuf = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const windFilter = ctx.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 260;
      windFilter.Q.value = 1.6;

      const windGain = ctx.createGain();
      windGain.gain.value = 0.16;
      noiseSrc.connect(windFilter).connect(windGain).connect(master);
      noiseSrc.start();
      this.windGain = windGain;

      // 2. Fluorescent sign ballast hum (120Hz sawtooth heavily filtered)
      const buzzOsc = ctx.createOscillator();
      buzzOsc.type = 'sawtooth';
      buzzOsc.frequency.value = 118;
      const buzzFilter = ctx.createBiquadFilter();
      buzzFilter.type = 'lowpass';
      buzzFilter.frequency.value = 340;
      const buzzGain = ctx.createGain();
      buzzGain.gain.value = 0.025;
      buzzOsc.connect(buzzFilter).connect(buzzGain).connect(master);
      buzzOsc.start();
      this.buzzOsc = buzzOsc;
      this.buzzGain = buzzGain;

      // 3. Fuel dispenser pump mechanical motor hum (modulated when pumping)
      const pumpOsc = ctx.createOscillator();
      pumpOsc.type = 'triangle';
      pumpOsc.frequency.value = 72;
      const pumpGain = ctx.createGain();
      pumpGain.gain.value = 0;
      pumpOsc.connect(pumpGain).connect(master);
      pumpOsc.start();
      this.pumpOsc = pumpOsc;
      this.pumpGain = pumpGain;

      this.started = true;
    } catch {
      // Ignore Web Audio autoplay restrictions gracefully
    }
  }

  public updateContinuous(flickerIntensity: number, isPumping: boolean): void {
    if (!this.ctx || !this.started || this.muted) return;
    const now = this.ctx.currentTime;
    if (this.buzzGain) {
      const targetBuzz = 0.015 + (1 - flickerIntensity) * 0.055;
      this.buzzGain.gain.setTargetAtTime(targetBuzz, now, 0.04);
    }
    if (this.pumpGain) {
      this.pumpGain.gain.setTargetAtTime(isPumping ? 0.12 : 0, now, 0.08);
    }
    if (this.windGain) {
      this.windGain.gain.setTargetAtTime(0.15, now, 0.2);
    }
  }

  public playChime(pitchMultiplier = 1.0): void {
    if (!this.ctx || this.muted || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520 * pitchMultiplier, now);
    osc.frequency.exponentialRampToValueAtTime(780 * pitchMultiplier, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playAlert(): void {
    if (!this.ctx || this.muted || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.linearRampToValueAtTime(165, now + 0.22);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    osc.connect(gain).connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  public playVictory(): void {
    if (!this.ctx || this.muted || !this.masterGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = this.ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const gain = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.09);
      gain.gain.setValueAtTime(0.16, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.32);
      osc.connect(gain).connect(this.masterGain!);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.34);
    });
  }

  public dispose(): void {
    try {
      this.buzzOsc?.stop();
      this.pumpOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.started = false;
  }
}
