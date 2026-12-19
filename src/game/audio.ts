// Motor de audio procedural espacial con 4 canales independientes (Maestro, Radio/Música, Combate/SFX, Motores/Jetpack)
// Funciona 100% offline sin archivos MP3 externos
import { RADIO_STATIONS, type RadioStation } from './types';

export class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private engineBusGain: GainNode | null = null;

  private engineOsc: OscillatorNode | null = null;
  private engineSubOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private jetGain: GainNode | null = null;
  private jetFilter: BiquadFilterNode | null = null;

  private stationIndex = 0;
  private muted = false;
  private radioStep = 0;
  private radioTimer: number | null = null;

  // Volúmenes configurables desde el menú de Ajustes (0..1)
  private volMaster = 0.72;
  private volMusic = 0.65;
  private volSfx = 0.82;
  private volEngine = 0.6;

  public unlock(): void {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : this.volMaster * 0.42;
      this.masterGain.connect(this.ctx.destination);

      this.radioGain = this.ctx.createGain();
      this.radioGain.gain.value = this.volMusic * 0.38;
      this.radioGain.connect(this.masterGain);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = this.volSfx;
      this.sfxGain.connect(this.masterGain);

      this.engineBusGain = this.ctx.createGain();
      this.engineBusGain.gain.value = this.volEngine;
      this.engineBusGain.connect(this.masterGain);

      // Osciladores duales de motor (auto 1958 + turbina hover/nave orbital)
      this.engineOsc = this.ctx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 55;

      this.engineSubOsc = this.ctx.createOscillator();
      this.engineSubOsc.type = 'sine';
      this.engineSubOsc.frequency.value = 110;

      const engineFilter = this.ctx.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 320;
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;
      this.engineOsc.connect(engineFilter);
      this.engineSubOsc.connect(engineFilter);
      engineFilter.connect(this.engineGain);
      this.engineGain.connect(this.engineBusGain);
      this.engineOsc.start();
      this.engineSubOsc.start();

      // Oscilador continuo de sirena policial / alerta orbital
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'triangle';
      this.sirenOsc.frequency.value = 640;
      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0;
      this.sirenOsc.connect(this.sirenGain);
      this.sirenGain.connect(this.sfxGain);
      this.sirenOsc.start();

      // Bucle de ruido filtrado para el Jetpack Orbital
      const noiseLen = this.ctx.sampleRate * 1.5;
      const noiseBuf = this.ctx.createBuffer(1, noiseLen, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) data[i] = Math.random() * 2 - 1;
      const jetSrc = this.ctx.createBufferSource();
      jetSrc.buffer = noiseBuf;
      jetSrc.loop = true;
      this.jetFilter = this.ctx.createBiquadFilter();
      this.jetFilter.type = 'bandpass';
      this.jetFilter.frequency.value = 720;
      this.jetFilter.Q.value = 1.6;
      this.jetGain = this.ctx.createGain();
      this.jetGain.gain.value = 0;
      jetSrc.connect(this.jetFilter);
      this.jetFilter.connect(this.jetGain);
      this.jetGain.connect(this.engineBusGain);
      jetSrc.start();

      this.startRadioLoop();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setVolumes(master: number, music: number, sfx: number, engine: number): void {
    this.volMaster = Math.max(0, Math.min(1, master));
    this.volMusic = Math.max(0, Math.min(1, music));
    this.volSfx = Math.max(0, Math.min(1, sfx));
    this.volEngine = Math.max(0, Math.min(1, engine));

    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volMaster * 0.42, now, 0.04);
    }
    if (this.radioGain) {
      this.radioGain.gain.setTargetAtTime(this.volMusic * 0.38, now, 0.04);
    }
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.volSfx, now, 0.04);
    }
    if (this.engineBusGain) {
      this.engineBusGain.gain.setTargetAtTime(this.volEngine, now, 0.04);
    }
  }

  public getCurrentStation(): RadioStation {
    return RADIO_STATIONS[this.stationIndex];
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volMaster * 0.42, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  public nextStation(): RadioStation {
    this.unlock();
    this.stationIndex = (this.stationIndex + 1) % RADIO_STATIONS.length;
    this.radioStep = 0;
    this.playStaticClick();
    return this.getCurrentStation();
  }

  public setStationById(id: string): void {
    const idx = RADIO_STATIONS.findIndex((s) => s.id === id);
    if (idx >= 0) {
      this.stationIndex = idx;
      this.radioStep = 0;
    }
  }

  public updateContinuous(
    speedRatio: number,
    inVehicle: boolean,
    policeNearby: boolean,
    timeSec: number,
    isOrbitalCraft = false,
    jetpackActive = false,
  ): void {
    if (
      !this.ctx ||
      !this.engineOsc ||
      !this.engineSubOsc ||
      !this.engineGain ||
      !this.sirenOsc ||
      !this.sirenGain ||
      !this.jetGain ||
      !this.jetFilter
    ) {
      return;
    }
    const now = this.ctx.currentTime;

    const targetEngineVol = inVehicle && !this.muted ? 0.13 + Math.min(0.18, speedRatio * 0.16) : 0;
    const baseFreq = isOrbitalCraft ? 92 + speedRatio * 175 : 46 + speedRatio * 115;
    this.engineGain.gain.setTargetAtTime(targetEngineVol, now, 0.08);
    this.engineOsc.frequency.setTargetAtTime(baseFreq, now, 0.08);
    this.engineSubOsc.frequency.setTargetAtTime(isOrbitalCraft ? baseFreq * 1.5 : baseFreq * 0.5, now, 0.08);

    const targetSirenVol = policeNearby && !this.muted ? 0.085 : 0;
    const sirenFreq = isOrbitalCraft
      ? 720 + (Math.sin(timeSec * 8.5) > 0 ? 240 : -130)
      : 580 + Math.sin(timeSec * 5.2) * 210;
    this.sirenGain.gain.setTargetAtTime(targetSirenVol, now, 0.09);
    this.sirenOsc.frequency.setTargetAtTime(sirenFreq, now, 0.04);

    const targetJetVol = jetpackActive && !this.muted ? 0.22 : 0;
    this.jetGain.gain.setTargetAtTime(targetJetVol, now, 0.06);
    this.jetFilter.frequency.setTargetAtTime(jetpackActive ? 920 + Math.sin(timeSec * 24) * 140 : 480, now, 0.06);
  }

  public playGunshot(heavy = false): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    const dur = heavy ? 0.24 : 0.14;
    const bufferSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 1100 : 1900, now);
    filter.frequency.exponentialRampToValueAtTime(160, now + dur);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.52 : 0.34, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playCyberShot(kind: 'plasma' | 'emp' | 'gravity'): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    if (kind === 'plasma') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1480, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.13);
      gain.gain.setValueAtTime(0.26, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (kind === 'emp') {
      osc.type = 'square';
      osc.frequency.setValueAtTime(940, now);
      osc.frequency.exponentialRampToValueAtTime(140, now + 0.22);
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1100, now);
      gain.gain.setValueAtTime(0.3, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.23);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.24);
    } else {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.42);
      gain.gain.setValueAtTime(0.48, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.45);
    }
  }

  public playDroneLaser(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(860, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.11);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.13);
  }

  public playWaveAlert(isBoss = false): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const notes = isBoss ? [220, 277.2, 330, 440] : [330, 440, 659.2];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = isBoss ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      gain.gain.setValueAtTime(0.22, now + idx * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.28);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.3);
    });
  }

  public playExplosion(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const dur = 0.52;
    const bufSize = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufSize * 0.32));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(620, now);
    filter.frequency.exponentialRampToValueAtTime(68, now + dur);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.58, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start(now);
  }

  public playDash(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(1180, now + 0.14);
    gain.gain.setValueAtTime(0.24, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playHorn(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [380, 475].forEach((f) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    });
  }

  public playImpact(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(135, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.16);
    gain.gain.setValueAtTime(0.38, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  public playCashRegister(): void {
    this.unlock();
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [880, 1318.5];
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.sfxGain) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      gain.gain.setValueAtTime(0.24, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.32);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.34);
    });
  }

  private playStaticClick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1200, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.05);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  // Secuenciador musical mejorado (Synthwave Cyber707 funk-futurista estilo Jet Set Radio + 3 estaciones de 1958)
  private startRadioLoop(): void {
    if (this.radioTimer !== null) return;
    const boleroNotes = [220, 261.6, 329.6, 392, 329.6, 293.6, 261.6, 246.9];
    const nortenaNotes = [196, 293.6, 246.9, 293.6, 220, 329.6, 293.6, 392];
    const mamboNotes = [261.6, 329.6, 392, 440, 392, 329.6, 466.1, 392];
    const orbitalBass = [110, 110, 130.8, 146.8, 110, 110, 98, 130.8];
    const orbitalLead = [440, 523.2, 659.2, 587.3, 440, 659.2, 783.9, 659.2];

    this.radioTimer = window.setInterval(() => {
      if (!this.ctx || !this.radioGain || this.muted || this.ctx.state !== 'running') return;
      const station = this.getCurrentStation();
      if (station.id === 'off') return;

      const now = this.ctx.currentTime;
      if (station.id === 'orb') {
        const bassF = orbitalBass[this.radioStep % orbitalBass.length];
        const oscB = this.ctx.createOscillator();
        const filtB = this.ctx.createBiquadFilter();
        const gainB = this.ctx.createGain();
        oscB.type = 'sawtooth';
        oscB.frequency.setValueAtTime(bassF, now);
        filtB.type = 'lowpass';
        filtB.frequency.setValueAtTime(520, now);
        gainB.gain.setValueAtTime(0.14, now);
        gainB.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
        oscB.connect(filtB);
        filtB.connect(gainB);
        gainB.connect(this.radioGain);
        oscB.start(now);
        oscB.stop(now + 0.26);

        if (this.radioStep % 2 === 0) {
          const leadF = orbitalLead[(this.radioStep / 2) % orbitalLead.length];
          const oscL = this.ctx.createOscillator();
          const gainL = this.ctx.createGain();
          oscL.type = 'triangle';
          oscL.frequency.setValueAtTime(leadF, now);
          gainL.gain.setValueAtTime(0.08, now);
          gainL.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
          oscL.connect(gainL);
          gainL.connect(this.radioGain);
          oscL.start(now);
          oscL.stop(now + 0.34);
        }
        this.radioStep++;
        return;
      }

      let freq = 220;
      let wave: OscillatorType = 'triangle';
      let dur = 0.24;
      if (station.id === 'xebk') {
        freq = boleroNotes[this.radioStep % boleroNotes.length];
        wave = 'sine';
        dur = 0.32;
      } else if (station.id === 'xeh') {
        freq = nortenaNotes[this.radioStep % nortenaNotes.length];
        wave = 'sawtooth';
        dur = 0.16;
      } else if (station.id === 'xew') {
        freq = mamboNotes[this.radioStep % mamboNotes.length];
        wave = 'square';
        dur = 0.15;
      }

      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = wave;
      osc.frequency.setValueAtTime(freq, now);
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(780, now);
      filter.Q.value = 1.4;

      gain.gain.setValueAtTime(0.11, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.radioGain);
      osc.start(now);
      osc.stop(now + dur + 0.02);

      this.radioStep++;
    }, 260);
  }

  public dispose(): void {
    if (this.radioTimer !== null) {
      window.clearInterval(this.radioTimer);
      this.radioTimer = null;
    }
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
