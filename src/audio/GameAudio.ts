import type { SoundEvent } from '../types';

const mtof = (m: number) => 440 * 2 ** ((m - 69) / 12);

/** Progresión lenta en Re: cada acorde son notas MIDI */
const CHORDS = [
  [50, 57, 61, 64, 66], // Dmaj9
  [47, 54, 57, 62, 64], // Bm7(11)
  [43, 50, 59, 66, 69], // Gmaj9
  [45, 52, 59, 61, 64], // Asus2
];
/** Re pentatónica aguda para las campanillas */
const BELLS = [74, 76, 78, 81, 83, 86, 88, 90];
const CHORD_SECONDS = 9;
const BEAT = 0.8;
const SETTINGS_KEY = 'faro.audio';
const MUSIC_LEVEL = 0.4;
const SFX_LEVEL = 0.7;

export interface AudioSettings { music: number; sfx: number }

/**
 * Música ambiental generativa y efectos, todo sintetizado con Web Audio.
 * El navegador solo deja sonar audio después de un gesto del jugador: llama a
 * unlock() desde un clic o una tecla.
 */
export class GameAudio {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private music!: GainNode;
  private sfx!: GainNode;
  private grind!: GainNode;
  private grindFilter!: BiquadFilterNode;
  private noise!: AudioBuffer;
  private timer = 0;
  private nextChord = 0;
  private chordIndex = 0;
  private nextNote = 0;
  /** Volúmenes de 0 a 1 */
  readonly settings: AudioSettings = { music: 0.8, sfx: 0.9 };

  constructor() {
    try { Object.assign(this.settings, JSON.parse(localStorage.getItem(SETTINGS_KEY) ?? '{}')); } catch { /* sin almacenamiento */ }
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  /** Crea o reanuda el audio. Debe llamarse dentro de un gesto del usuario. */
  unlock() {
    if (!this.ctx) this.init();
    if (this.ctx!.state !== 'running') void this.ctx!.resume();
  }

  /** Silencia todo mientras la app está en segundo plano */
  suspend() {
    if (this.ctx?.state === 'running') void this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state !== 'running') void this.ctx.resume();
  }

  setMusic(v: number) { this.settings.music = v; this.applySettings(); }
  setSfx(v: number) { this.settings.sfx = v; this.applySettings(); }

  private applySettings() {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings)); } catch { /* sin almacenamiento */ }
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.music.gain.setTargetAtTime(MUSIC_LEVEL * this.settings.music, t, 0.05);
    this.sfx.gain.setTargetAtTime(SFX_LEVEL * this.settings.sfx, t, 0.05);
  }

  play(e: SoundEvent, value = 0) {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const t = ctx.currentTime;
    switch (e) {
      case 'step': return this.step(t);
      case 'tap': return this.bell(BELLS[2 + Math.floor(Math.random() * 4)], t, 0.05, 0.9);
      case 'blocked':
        this.tone(196, t, 0.11, 0.35);
        return this.tone(174.6, t + 0.14, 0.1, 0.45);
      case 'turnStart': return this.thump(t, 0.12, 140);
      case 'turn': return this.turn(t, Math.abs(value));
      case 'settle':
        this.thump(t, 0.35, 95);
        this.bell(81, t + 0.06, 0.06, 1.6);
        return this.bell(86, t + 0.16, 0.05, 2);
      case 'win': return this.win(t);
      case 'ui': return this.bell(BELLS[5], t, 0.022, 0.35);
      case 'ignite': return this.ignite(t);
      case 'view': return this.whoosh(t);
      case 'illusion':
        // Dos notas altas y suaves al cruzar una unión imposible
        this.bell(84, t, 0.035, 1.6);
        return this.bell(91, t + 0.09, 0.025, 1.4);
      case 'press':
        this.thump(t, 0.25, 220);
        return this.bell(78, t + 0.04, 0.05, 1.2);
      case 'light': return this.light(t);
      case 'spark':
        // Chispa recogida: arpegio rápido y brillante hacia arriba
        [84, 88, 91, 96, 100].forEach((m, i) => this.bell(m, t + i * 0.055, 0.045 - i * 0.005, 1.4));
        return;
      case 'dark':
        // El cristal se apaga: dos notas de vidrio que bajan, muy suaves
        this.bell(86, t, 0.025, 0.9);
        return this.bell(79, t + 0.12, 0.022, 1.1);
    }
  }

  // ---------- Montaje ----------

  private init() {
    const ctx = (this.ctx = new AudioContext());
    this.master = this.gain(0.8, ctx.destination);
    const reverb = ctx.createConvolver();
    reverb.buffer = this.impulse(3.8);
    reverb.connect(this.gain(0.9, this.master));
    this.music = this.gain(MUSIC_LEVEL * this.settings.music, this.master);
    this.music.connect(this.gain(0.75, reverb));
    this.sfx = this.gain(SFX_LEVEL * this.settings.sfx, this.master);
    this.sfx.connect(this.gain(0.35, reverb));

    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

    this.startWind();
    this.startGrind();
    this.nextChord = this.nextNote = ctx.currentTime + 0.1;
    this.timer = window.setInterval(() => this.schedule(), 250);
    this.schedule();
  }

  private gain(value: number, dest: AudioNode | AudioParam) {
    const g = this.ctx!.createGain();
    g.gain.value = value;
    if (dest instanceof AudioParam) g.connect(dest);
    else g.connect(dest);
    return g;
  }

  /** Respuesta de reverberación: ruido estéreo con caída exponencial */
  private impulse(seconds: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3;
    }
    return buf;
  }

  private noiseSource(loop = false) {
    const s = this.ctx!.createBufferSource();
    s.buffer = this.noise;
    s.loop = loop;
    return s;
  }

  // ---------- Música ----------

  /** Programa con antelación lo que debe sonar en el próximo segundo */
  private schedule() {
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return;
    const horizon = ctx.currentTime + 1;
    while (this.nextChord < horizon) {
      this.pad(CHORDS[this.chordIndex % CHORDS.length], this.nextChord, CHORD_SECONDS);
      this.chordIndex++;
      this.nextChord += CHORD_SECONDS;
    }
    while (this.nextNote < horizon) {
      if (Math.random() < 0.3) {
        const n = BELLS[Math.floor(Math.random() * BELLS.length)];
        this.bell(n, this.nextNote, 0.03 + Math.random() * 0.03, 3, this.music);
        if (Math.random() < 0.25) this.bell(n - 12, this.nextNote + BEAT * 1.5, 0.025, 3, this.music);
      }
      this.nextNote += BEAT * (Math.random() < 0.3 ? 0.5 : 1);
    }
  }

  private pad(notes: number[], t: number, dur: number) {
    const ctx = this.ctx!;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 0.4;
    filter.frequency.setValueAtTime(500, t);
    filter.frequency.linearRampToValueAtTime(1100, t + dur / 2);
    filter.frequency.linearRampToValueAtTime(500, t + dur + 3);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.05, t + 3);
    g.gain.setValueAtTime(0.05, t + dur);
    g.gain.linearRampToValueAtTime(0, t + dur + 3);
    filter.connect(g).connect(this.music);
    for (const n of notes) {
      for (const detune of [-7, 7]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = mtof(n);
        o.detune.value = detune;
        o.connect(filter);
        o.start(t);
        o.stop(t + dur + 3.1);
      }
    }
  }

  private startWind() {
    const ctx = this.ctx!;
    const src = this.noiseSource(true);
    const band = ctx.createBiquadFilter();
    band.type = 'bandpass';
    band.frequency.value = 450;
    band.Q.value = 0.8;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.07;
    lfo.connect(this.gain(260, band.frequency));
    src.connect(band).connect(this.gain(0.06, this.music));
    src.start();
    lfo.start();
  }

  // ---------- Efectos ----------

  /** Campana: un parcial grave y dos inarmónicos que se apagan antes */
  private bell(midi: number, t: number, level: number, decay: number, dest: AudioNode = this.sfx) {
    const ctx = this.ctx!;
    const f = mtof(midi);
    for (const [ratio, amp, dec] of [[1, 1, 1], [2.76, 0.3, 0.5], [5.4, 0.1, 0.25]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * ratio;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(level * amp, t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + decay * dec);
      o.connect(g).connect(dest);
      o.start(t);
      o.stop(t + decay * dec + 0.05);
    }
  }

  private tone(freq: number, t: number, level: number, dur: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(level, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  /** Golpe grave de piedra: seno con caída de tono más un chasquido filtrado */
  private thump(t: number, level: number, freq: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(freq * 0.5, t + 0.18);
    const g = ctx.createGain();
    g.gain.setValueAtTime(level, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 0.3);

    const n = this.noiseSource();
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 900;
    const ng = ctx.createGain();
    ng.gain.setValueAtTime(level * 0.5, t);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.08);
    n.connect(lp).connect(ng).connect(this.sfx);
    n.start(t, Math.random());
    n.stop(t + 0.1);
  }

  private step(t: number) {
    const ctx = this.ctx!;
    const n = this.noiseSource();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1600 + Math.random() * 900;
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
    n.connect(bp).connect(g).connect(this.sfx);
    n.start(t, Math.random());
    n.stop(t + 0.06);
    this.tone(170 + Math.random() * 30, t, 0.06, 0.07);
  }

  /** Roce de piedra continuo: su volumen sigue a la velocidad de giro */
  private startGrind() {
    const ctx = this.ctx!;
    const src = this.noiseSource(true);
    this.grindFilter = ctx.createBiquadFilter();
    this.grindFilter.type = 'lowpass';
    this.grindFilter.frequency.value = 400;
    this.grindFilter.Q.value = 3;
    this.grind = this.gain(0, this.sfx);
    src.connect(this.grindFilter).connect(this.grind);
    src.start();
  }

  private turn(t: number, delta: number) {
    const level = Math.min(0.35, delta * 4);
    const g = this.grind.gain;
    g.cancelScheduledValues(t);
    g.setTargetAtTime(level, t, 0.03);
    g.setTargetAtTime(0, t + 0.1, 0.12);
    this.grindFilter.frequency.setTargetAtTime(300 + level * 1500, t, 0.05);
  }

  private win(t: number) {
    [74, 78, 81, 86, 88, 90, 93].forEach((n, i) => this.bell(n, t + i * 0.13, 0.1, 3.5));
    // Zumbido grave del faro al encenderse
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.value = mtof(38);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.12, t + 1.5);
    g.gain.linearRampToValueAtTime(0, t + 6);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 6.1);
    this.pad([62, 69, 73, 76, 78], t, 3);
  }

  /** Barrido de aire al girar la cámara */
  private whoosh(t: number) {
    const ctx = this.ctx!;
    const n = this.noiseSource();
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 1.5;
    bp.frequency.setValueAtTime(300, t);
    bp.frequency.exponentialRampToValueAtTime(1800, t + 0.35);
    bp.frequency.exponentialRampToValueAtTime(500, t + 0.8);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.3);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
    n.connect(bp).connect(g).connect(this.sfx);
    n.start(t, Math.random());
    n.stop(t + 0.9);
  }

  /**
   * El haz enciende el cristal: un zumbido cálido que crece y se apaga (la luz
   * llenando el vidrio) y un arpegio de campanitas agudas, como vidrio que suena.
   */
  private light(t: number) {
    const ctx = this.ctx!;
    for (const [midi, detune] of [[69, -6], [76, 5]]) {
      const o = ctx.createOscillator();
      o.frequency.value = mtof(midi);
      o.detune.value = detune;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.035, t + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g).connect(this.sfx);
      o.start(t);
      o.stop(t + 1.65);
    }
    [88, 93, 95, 100].forEach((m, i) => this.bell(m, t + 0.04 + i * 0.07, 0.03 - i * 0.004, 1.8, this.sfx));
  }

  /** El faro se enciende al empezar: zumbido que crece y dos campanadas */
  private ignite(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.value = mtof(38);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(0.1, t + 0.8);
    g.gain.linearRampToValueAtTime(0, t + 3.2);
    o.connect(g).connect(this.sfx);
    o.start(t);
    o.stop(t + 3.3);
    this.bell(74, t + 0.5, 0.09, 3);
    this.bell(81, t + 0.75, 0.08, 3.2);
    this.bell(86, t + 1.05, 0.06, 3.5);
  }

  dispose() {
    clearInterval(this.timer);
    void this.ctx?.close();
  }
}
