export class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfx: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineOsc2: OscillatorNode | null = null;
  private noise: AudioBufferSourceNode | null = null;
  private noiseFilter: BiquadFilterNode | null = null;
  private noiseGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private started = false;
  masterVol = 0.8;
  sfxVol = 0.85;

  unlock(): void {
    if (!this.ctx) {
      const Ctor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new Ctor({ latencyHint: "interactive" });
    }
    if (this.ctx.state === "suspended") void this.ctx.resume();
    this.ensureGraph();
  }

  private ensureGraph(): void {
    if (!this.ctx || this.started) return;
    const ctx = this.ctx;
    this.master = ctx.createGain();
    this.sfx = ctx.createGain();
    this.engineGain = ctx.createGain();
    this.windGain = ctx.createGain();
    this.noiseGain = ctx.createGain();
    this.noiseFilter = ctx.createBiquadFilter();
    this.noiseFilter.type = "bandpass";
    this.noiseFilter.frequency.value = 900;
    this.master.gain.value = this.masterVol * this.masterVol;
    this.sfx.gain.value = this.sfxVol * this.sfxVol;
    this.engineGain.gain.value = 0;
    this.windGain.gain.value = 0;
    this.noiseGain.gain.value = 0;

    this.engineOsc = ctx.createOscillator();
    this.engineOsc.type = "sawtooth";
    this.engineOsc.frequency.value = 70;
    this.engineOsc2 = ctx.createOscillator();
    this.engineOsc2.type = "square";
    this.engineOsc2.frequency.value = 35;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    this.engineOsc.connect(engineFilter);
    this.engineOsc2.connect(engineFilter);
    engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.master);

    const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.noise = ctx.createBufferSource();
    this.noise.buffer = noiseBuffer;
    this.noise.loop = true;
    this.noise.connect(this.noiseFilter);
    this.noiseFilter.connect(this.noiseGain);
    this.noiseGain.connect(this.sfx);

    const windSrc = ctx.createBufferSource();
    windSrc.buffer = noiseBuffer;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "lowpass";
    windFilter.frequency.value = 600;
    windSrc.connect(windFilter);
    windFilter.connect(this.windGain);
    this.windGain.connect(this.master);

    this.sfx.connect(this.master);
    this.master.connect(ctx.destination);
    this.engineOsc.start();
    this.engineOsc2.start();
    this.noise.start();
    windSrc.start();
    this.started = true;
  }

  dispose(): void {
    if (this.ctx && this.ctx.state !== "closed") void this.ctx.close();
    this.ctx = null;
    this.started = false;
  }

  setVolumes(master: number, sfx: number): void {
    this.masterVol = master;
    this.sfxVol = sfx;
    const now = this.ctx?.currentTime ?? 0;
    this.master?.gain.setTargetAtTime(master * master, now, 0.04);
    this.sfx?.gain.setTargetAtTime(sfx * sfx, now, 0.04);
  }

  setEngine(speedNorm: number, throttle: number, drifting: boolean, onFoot: boolean): void {
    if (!this.ctx || !this.started || !this.engineOsc || !this.engineOsc2) return;
    const now = this.ctx.currentTime;
    if (onFoot) {
      this.engineGain?.gain.setTargetAtTime(0, now, 0.08);
      this.windGain?.gain.setTargetAtTime(0.01, now, 0.1);
      this.noiseGain?.gain.setTargetAtTime(0, now, 0.08);
      return;
    }
    const rpm = 68 + speedNorm * 140 + throttle * 28;
    this.engineOsc.frequency.setTargetAtTime(rpm, now, 0.05);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 0.5, now, 0.05);
    const engineLevel = (0.04 + speedNorm * 0.08 + throttle * 0.05) * this.sfxVol;
    this.engineGain?.gain.setTargetAtTime(engineLevel, now, 0.06);
    this.windGain?.gain.setTargetAtTime(speedNorm * 0.045, now, 0.12);
    this.noiseGain?.gain.setTargetAtTime(drifting ? 0.07 + speedNorm * 0.05 : speedNorm * 0.012, now, 0.05);
    if (this.noiseFilter) this.noiseFilter.frequency.setTargetAtTime(drifting ? 1400 : 700, now, 0.05);
  }

  private blip(freq: number, dur: number, type: OscillatorType, gain = 0.12): void {
    if (!this.ctx || !this.sfx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, this.ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, this.ctx.currentTime + dur);
    osc.connect(g);
    g.connect(this.sfx);
    osc.start();
    osc.stop(this.ctx.currentTime + dur);
  }

  checkpoint(): void {
    this.blip(520, 0.12, "triangle", 0.1);
    setTimeout(() => this.blip(780, 0.16, "triangle", 0.1), 80);
  }

  celebrate(): void {
    this.blip(523, 0.18, "triangle", 0.1);
    setTimeout(() => this.blip(659, 0.18, "triangle", 0.1), 140);
    setTimeout(() => this.blip(784, 0.35, "triangle", 0.1), 280);
  }

  cash(): void {
    this.blip(880, 0.08, "sine", 0.08);
    setTimeout(() => this.blip(1180, 0.1, "sine", 0.07), 50);
  }

  boost(): void {
    this.blip(180, 0.22, "sawtooth", 0.08);
  }

  enter(): void {
    this.blip(240, 0.08, "square", 0.05);
  }

  bump(): void {
    this.blip(90, 0.12, "sine", 0.14);
  }

  buy(): void {
    this.blip(440, 0.1, "triangle", 0.08);
    setTimeout(() => this.blip(660, 0.14, "triangle", 0.08), 70);
  }
}
