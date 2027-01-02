import type { EnemyType } from './types';
// Sonidos grabados de public/foley.mp3; mientras carga, y para lo que no tiene grabación, se sintetizan.

import { PLACES, type Ambience } from './ambience';
import { hear, type Spot, type Surface } from './foley';
import { CLIPS, type Clip } from './foleyClips';

/** Tono de la voz según quién la hace. */
const VOICE: Record<EnemyType, number> = { errante: 1, chasqueador: 1.25, trepador: 1.35, bruto: 0.68, jefe: 0.55, saqueador: 0.95 };

class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer = 0;
  private musicBeat = 0;
  private beds: { wind: GainNode; rain: GainNode; water: GainNode; hum: GainNode; windTone: BiquadFilterNode; rainTone: BiquadFilterNode } | null = null;
  private bedTimer = 0;
  private soundTimer = 4;
  private gustT = 0;
  private takes: AudioBuffer | null = null;
  private lastTake: Partial<Record<Clip, number>> = {};
  /** Salida de los efectos: limitador y eco del lugar. */
  private fx: { dry: GainNode; room: GainNode } | null = null;
  /** Por dónde sale lo que suena ahora, si tiene un lugar en el mundo. */
  private out: AudioNode | null = null;
  ear = { x: 0, y: 0, z: 0, yaw: 0 };
  /** Hay un muro entre quien oye y ese punto. */
  walled: (at: Spot) => boolean = () => false;

  public unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    try {
      this.ctx = new AudioCtx();
      const bufferSize = this.ctx.sampleRate * 0.5;
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
      this.openFx(this.ctx);
      void this.load(this.ctx);
    } catch {
      this.ctx = null;
    }
  }

  private openFx(ctx: AudioContext) {
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -9;
    limit.ratio.value = 8;
    limit.attack.value = 0.002;
    limit.release.value = 0.12;
    limit.connect(ctx.destination);
    const dry = ctx.createGain();
    dry.connect(limit);
    // Eco: ruido que se apaga, cada vez más opaco.
    const len = Math.round(ctx.sampleRate * 1.5);
    const tail = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const data = tail.getChannelData(c);
      let soft = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len;
        soft += (Math.random() * 2 - 1 - soft) * (0.55 - 0.45 * k);
        data[i] = soft * (1 - k) ** 3.2;
      }
    }
    const echo = ctx.createConvolver();
    echo.buffer = tail;
    const room = ctx.createGain();
    room.gain.value = 0;
    dry.connect(room).connect(echo).connect(limit);
    this.fx = { dry, room };
  }

  private async load(ctx: AudioContext) {
    try {
      const file = await fetch(`${import.meta.env.BASE_URL}foley.mp3`);
      if (file.ok) this.takes = await ctx.decodeAudioData(await file.arrayBuffer());
    } catch {
      // Sin el archivo siguen sonando los sintetizados.
    }
  }

  /** Cuánto eco tiene el lugar, de 0 a 1. */
  public setRoom(echo: number) {
    if (this.ctx) this.fx?.room.gain.setTargetAtTime(echo, this.ctx.currentTime, 0.4);
  }

  /** Lo que suene dentro de `play` sale de ese punto del mundo; `reach` mayor que 1 se oye más lejos. */
  public from(at: Spot, play: (a: this) => void, reach = 1) {
    if (this.muted || !this.ctx || !this.fx || this.ctx.state !== 'running') return;
    const first = hear(this.ear, at, reach, false);
    if (!first.gain) return;
    const h = this.walled(at) ? hear(this.ear, at, reach, true) : first;
    if (!h.gain) return;
    const gain = this.ctx.createGain();
    gain.gain.value = h.gain;
    const tone = this.ctx.createBiquadFilter();
    tone.type = 'lowpass';
    tone.frequency.value = h.tone;
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = h.pan;
    gain.connect(tone).connect(pan).connect(this.fx.dry);
    setTimeout(() => pan.disconnect(), 4000);
    const was = this.out;
    this.out = gain;
    play(this);
    this.out = was;
  }

  /** Suena una toma al azar, nunca la misma dos veces seguidas. Falso si las grabaciones no han cargado. */
  private clip(name: Clip, vol: number, rate = 1, after = 0): boolean {
    if (this.muted || !this.ctx || !this.fx || this.ctx.state !== 'running') return true;
    if (!this.takes) return false;
    const list = CLIPS[name];
    const last = this.lastTake[name] ?? -1;
    const i = list.length < 2 ? 0 : (last + 1 + Math.floor(Math.random() * (list.length - 1))) % list.length;
    this.lastTake[name] = i;
    const src = this.ctx.createBufferSource();
    src.buffer = this.takes;
    src.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    const gain = this.ctx.createGain();
    gain.gain.value = vol * (0.88 + Math.random() * 0.24);
    src.connect(gain).connect(this.out ?? this.fx.dry);
    src.start(this.ctx.currentTime + after, list[i][0], list[i][1]);
    return true;
  }

  public setMuted(m: boolean) {
    this.muted = m;
    if (m) this.silenceAmbience();
  }

  public isMuted() {
    return this.muted;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number, after = 0) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + after;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.out ?? this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, filterFreq: number, vol: number, type: BiquadFilterType = 'bandpass', after = 0) {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime + after;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.setValueAtTime(filterFreq, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.out ?? this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  /** Un pie toca el piso. `pace`: de 0, agachado, a 1, corriendo. */
  public footstep(on: Surface, pace: number, heavy = false, wet = false) {
    const vol = (0.1 + 0.3 * pace) * (heavy ? 1.5 : 1);
    const rate = (heavy ? 0.68 : 1) * (1.06 - 0.1 * pace);
    if (!this.clip(on, on === 'chapa' ? vol * 0.45 : vol, rate)) return this.noise(0.06, 210, 0.03 + 0.05 * pace, 'lowpass');
    if (on === 'chapa') this.clip('concreto', vol * 0.7, rate);
    if (heavy) this.clip('bulto', vol * 0.5, 0.7);
    if (wet && (on === 'concreto' || on === 'losa')) this.clip('agua', vol * 0.22, 1.25);
  }

  /** Ropa y correas de quien juega, al moverse. */
  public rustle(pace: number, pack: boolean) {
    this.clip('tela', 0.05 + 0.13 * pace, 0.95);
    if (pack && Math.random() < 0.35) this.clip('correa', 0.04 + 0.1 * pace);
  }

  /** Caer de pie. */
  public land(on: Surface, power: number) {
    this.clip(on, 0.45 + 0.5 * power, 0.85);
    this.clip('bulto', 0.15 + 0.5 * power, 0.9);
    this.clip('tela', 0.15 + 0.15 * power);
  }

  /** Voz de quien juega: esfuerzo o dolor. */
  public effort(body: 'm' | 'f', chance: number, vol = 0.3) {
    if (Math.random() < chance) this.clip(body === 'f' ? 'esfuerzo_m' : 'esfuerzo_h', vol);
  }

  /** Un infectado que anda por ahí. */
  public moan(type: EnemyType, angry: boolean) {
    this.clip(angry ? 'grune' : 'gime', angry ? 0.4 : 0.3, VOICE[type]);
    if (type === 'chasqueador') this.clicks();
  }

  private clicks() {
    const n = 3 + Math.floor(Math.random() * 4);
    for (let i = 0; i < n; i++) this.tone(1500 + Math.random() * 450, 950, 0.03, 'square', 0.05, 0.05 + i * (0.06 + Math.random() * 0.03));
  }

  /** Una parte del cuerpo da contra el piso. */
  public thud(power: number, heavy: boolean) {
    this.clip('cuerpo', 0.25 + 0.6 * power, heavy ? 0.66 : 0.95);
    if (power > 0.4) this.clip('bulto', 0.55 * power, heavy ? 0.6 : 0.85);
    this.clip('tela', 0.2 * power);
  }

  /** El arma que se suelta al morir. */
  public gunDrop() {
    this.clip('metal', 0.4, 0.9);
    this.clip('tabla', 0.25, 1.1, 0.07);
  }

  public vault() {
    if (this.clip('tela', 0.4) && this.clip('bulto', 0.25, 1.2) && this.clip('correa', 0.25, 1, 0.12)) return;
    this.noise(0.14, 340, 0.1, 'bandpass');
    this.tone(140, 260, 0.12, 'triangle', 0.06);
  }

  public dodge() {
    if (this.clip('tela', 0.45, 1.1) && this.clip('tierra', 0.35, 1.1, 0.05)) return;
    this.noise(0.18, 520, 0.12, 'bandpass');
    this.tone(110, 65, 0.15, 'sine', 0.08);
  }

  public meleeSwing(heavy: boolean) {
    const pitchVar = 0.92 + Math.random() * 0.16;
    this.noise(heavy ? 0.18 : 0.11, (heavy ? 360 : 720) * pitchVar, heavy ? 0.14 : 0.09, 'bandpass');
  }

  public meleeHit(heavy: boolean) {
    const pitchVar = 0.92 + Math.random() * 0.16;
    if (this.clip(heavy ? 'golpe' : 'punio', heavy ? 0.9 : 0.6)) return;
    this.tone((heavy ? 120 : 185) * pitchVar, 42, heavy ? 0.16 : 0.1, 'sawtooth', heavy ? 0.18 : 0.12);
    this.noise(0.09, 980 * pitchVar, 0.14, 'lowpass');
  }

  /** Golpe que llega a un cuerpo: bajo que empuja, carne y crujido. */
  public impact(power: number, metal: boolean) {
    const v = 0.92 + Math.random() * 0.16;
    if (this.clip('golpe', 0.55 + 0.5 * power) && this.clip('cuerpo', 0.3 * power, 1.1, 0.02)) {
      if (power >= 1) this.clip('hueso', 0.35, 1, 0.01);
      if (metal) this.clip('metal', 0.3, 0.8);
      // El bajo que empuja no sale de una grabación.
      return this.tone(118 * v, 34, 0.12 + 0.1 * power, 'sine', 0.2 + 0.16 * power);
    }
    this.tone(118 * v, 34, 0.12 + 0.1 * power, 'sine', 0.26 + 0.2 * power);
    this.noise(0.06 + 0.05 * power, 340 * v, 0.3 + 0.2 * power, 'lowpass');
    this.noise(0.035, 1900 * v, 0.1 + 0.12 * power, 'bandpass');
    if (metal) this.tone(690 * v, 520, 0.16, 'triangle', 0.05);
  }

  /** Queja de quien recibe el golpe. */
  public hurtVoice(type: EnemyType) {
    const v = 0.88 + Math.random() * 0.24;
    if (this.clip(type === 'saqueador' ? 'bandido' : 'queja', 0.5, VOICE[type])) return;
    if (type === 'saqueador') {
      this.tone(215 * v, 128, 0.16, 'sawtooth', 0.07);
      this.noise(0.1, 900, 0.05, 'bandpass');
      return;
    }
    const base = type === 'bruto' || type === 'jefe' ? 74 : type === 'chasqueador' ? 240 : 132;
    this.tone(base * v, base * 0.6, 0.2, 'sawtooth', 0.09);
    this.noise(0.14, base * 5, 0.06, 'bandpass');
  }

  public parry() {
    this.clip('plancha', 0.5, 1.15);
    this.tone(920, 540, 0.18, 'triangle', 0.16);
    this.tone(1480, 1180, 0.22, 'sine', 0.1);
  }

  public stealthKill() {
    if (this.clip('tela', 0.5) && this.clip('hueso', 0.4, 0.9, 0.15) && this.clip('punio', 0.5)) return;
    this.tone(140, 38, 0.22, 'sawtooth', 0.2);
    this.noise(0.16, 480, 0.18, 'lowpass');
  }

  public gunshot(type: 'pistol' | 'shotgun' | 'bow' | 'raider') {
    if (type === 'bow') {
      if (this.clip('correa', 0.4, 1.4) && this.clip('tabla', 0.4, 1.5)) return this.noise(0.08, 1800, 0.05, 'highpass');
      this.tone(280, 120, 0.12, 'triangle', 0.1);
      this.noise(0.08, 1800, 0.05, 'highpass');
      return;
    }
    if (type === 'shotgun') {
      if (this.clip('escopeta', 1.6)) {
        this.clip('bombeo', 0.45, 1, 0.42);
        return this.tone(120, 30, 0.25, 'sine', 0.3);
      }
      this.noise(0.32, 620, 0.28, 'lowpass');
      this.tone(130, 30, 0.25, 'sawtooth', 0.22);
      return;
    }
    if (this.clip('pistola', 1.3, type === 'raider' ? 0.82 : 0.95) && this.clip('escopeta', 0.3, 1.5)) return this.tone(190, 45, 0.11, 'sine', 0.24);
    const vol = type === 'raider' ? 0.14 : 0.2;
    this.noise(0.16, 1200, vol, 'lowpass');
    this.tone(type === 'raider' ? 210 : 260, 52, 0.12, 'square', vol * 0.55);
  }

  public molotovBreak() {
    this.clip('vidrio', 0.7);
    this.noise(0.45, 2200, 0.18, 'highpass');
    this.noise(0.6, 540, 0.16, 'bandpass');
    this.tone(420, 110, 0.18, 'triangle', 0.12);
  }

  public pickup() {
    if (this.clip('correa', 0.4) && this.clip('tela', 0.3, 1, 0.08) && this.clip('monedas', 0.14, 0.8, 0.14)) return;
    this.tone(520, 740, 0.09, 'sine', 0.09);
    this.tone(740, 980, 0.11, 'sine', 0.07, 0.055);
  }

  public craft() {
    if (this.clip('tabla', 0.35) && this.clip('metal', 0.3, 1, 0.16) && this.clip('correa', 0.3, 1, 0.3)) return;
    this.tone(360, 540, 0.09, 'triangle', 0.1);
    this.tone(540, 720, 0.12, 'triangle', 0.09, 0.07);
  }

  public heal() {
    this.clip('tela', 0.35);
    this.tone(400, 620, 0.18, 'sine', 0.09);
    this.tone(520, 820, 0.22, 'sine', 0.08, 0.09);
  }

  public playerHurt(body: 'm' | 'f') {
    if (this.clip('golpe', 0.6, 0.9) && this.clip(body === 'f' ? 'dolor_m' : 'dolor_h', 0.55, 1, 0.03)) return;
    this.tone(135, 48, 0.18, 'sawtooth', 0.18);
    this.noise(0.14, 380, 0.16, 'lowpass');
  }

  public enemyAlert(type: EnemyType) {
    if (type === 'jefe') {
      this.bossRoar();
      return;
    }
    if (type === 'saqueador') { if (this.clip('bandido', 0.5)) return; }
    else if (this.clip('grune', 0.55, VOICE[type])) {
      if (type === 'chasqueador') this.clicks();
      return;
    }
    if (type === 'chasqueador') {
      this.tone(1600, 900, 0.04, 'square', 0.08);
      this.tone(1850, 1100, 0.04, 'square', 0.08, 0.065);
      return;
    }
    if (type === 'trepador') {
      this.tone(520, 1480, 0.22, 'sawtooth', 0.07);
      this.tone(1500, 760, 0.3, 'sawtooth', 0.08, 0.19);
      this.noise(0.4, 2400, 0.05, 'bandpass');
      return;
    }
    if (type === 'bruto') {
      this.tone(95, 52, 0.34, 'sawtooth', 0.18);
      return;
    }
    if (type === 'saqueador') {
      this.tone(340, 290, 0.12, 'triangle', 0.09);
      return;
    }
    this.tone(190, 110, 0.18, 'sawtooth', 0.07);
  }

  /** Sube y baja, y se oye más al acercarse. */
  public siren(dist: number) {
    const vol = Math.min(0.13, 1.1 / (8 + dist));
    this.tone(430, 860, 1.25, 'triangle', vol);
    this.tone(860, 430, 1.25, 'triangle', vol, 1.25);
  }

  public hordeHorn() {
    this.tone(110, 98, 0.75, 'sawtooth', 0.14);
    this.tone(165, 146, 0.75, 'triangle', 0.1);
  }

  /** Último quejido, distinto cada vez y según quién cae. */
  public enemyKill(type: EnemyType) {
    const v = 0.82 + Math.random() * 0.36;
    const long = 0.32 + Math.random() * 0.3;
    if (this.clip(type === 'saqueador' ? 'bandido_muere' : 'muere', 0.55, VOICE[type])) return;
    if (type === 'saqueador') {
      this.tone(250 * v, 92, long, 'sawtooth', 0.07);
      this.tone(380 * v, 150, long * 0.7, 'triangle', 0.05);
      this.noise(long * 0.8, 780 * v, 0.05);
      return;
    }
    const base = type === 'bruto' || type === 'jefe' ? 82 : type === 'chasqueador' ? 300 : 165;
    this.tone(base * v, base * 0.38, long, 'sawtooth', 0.1);
    this.noise(long, base * 3.4 * v, 0.1, 'bandpass');
    // Gorgoteo.
    for (let i = 1; i < 4; i++) this.noise(0.05, (260 + Math.random() * 260) * v, 0.09, 'bandpass', (long * 260 * i) / 1000);
  }

  /** Filo que entra en la carne. */
  public gash() {
    const v = 0.9 + Math.random() * 0.25;
    if (this.clip('filo', 0.6) && this.clip('hueso', 0.35, 1.1, 0.03)) return;
    this.noise(0.05, 3400 * v, 0.13, 'highpass');
    this.noise(0.13, 520 * v, 0.2, 'bandpass', 0.022);
  }

  /** Rasga la venda y le da vueltas al brazo. */
  public clothRip() {
    if (this.clip('filo', 0.25, 1.5)) {
      for (const t of [0.05, 0.34, 0.6, 0.85]) this.clip('tela', 0.35, 1.1, t);
      return;
    }
    this.noise(0.16, 2600, 0.07, 'bandpass');
    for (const t of [320, 560, 800]) this.noise(0.1, 1500, 0.035, 'bandpass', (t) / 1000);
  }

  /** El cuerpo llega al piso. */
  public bodyFall(heavy: boolean) {
    if (this.takes) return this.thud(0.7, heavy);
    this.tone(heavy ? 62 : 88, 30, 0.16, 'sine', heavy ? 0.34 : 0.22);
    this.noise(0.13, 300, heavy ? 0.2 : 0.13, 'lowpass');
    this.noise(0.08, 420, 0.06, 'lowpass', 0.13);
  }

  public headshot() {
    this.clip('hueso', 0.6);
    this.tone(1180, 1680, 0.09, 'triangle', 0.14);
    this.tone(540, 160, 0.11, 'sine', 0.1);
  }

  public disarm() {
    if (this.clip('metal', 0.5) && this.clip('punio', 0.5) && this.clip('plancha', 0.3, 1.2, 0.3)) return;
    this.tone(720, 320, 0.14, 'square', 0.1);
    this.tone(1040, 620, 0.12, 'triangle', 0.09, 0.065);
  }

  public execution() {
    if (this.clip('golpe', 0.9, 0.85) && this.clip('hueso', 0.6, 0.9, 0.02)) return this.tone(110, 32, 0.24, 'sine', 0.3);
    this.tone(160, 34, 0.34, 'sawtooth', 0.24);
    this.noise(0.28, 420, 0.22, 'lowpass');
    this.tone(92, 32, 0.22, 'triangle', 0.18, 0.16);
  }

  public rebarClang() {
    if (this.clip('plancha', 0.6)) return;
    this.tone(680, 420, 0.19, 'square', 0.12);
    this.tone(1280, 960, 0.16, 'sine', 0.08);
  }

  public guardBlock() {
    if (this.clip('punio', 0.6) && this.clip('tabla', 0.4)) return;
    this.tone(360, 180, 0.12, 'triangle', 0.12);
    this.noise(0.08, 740, 0.1, 'bandpass');
  }

  public slide() {
    if (this.clip('tierra', 0.5, 0.7) && this.clip('tela', 0.4) && this.clip('tierra', 0.35, 0.8, 0.18)) return;
    this.noise(0.32, 460, 0.11, 'bandpass');
  }

  public flashlightClick() {
    this.tone(980, 640, 0.04, 'square', 0.06);
  }

  /** Capas continuas: viento, lluvia, agua y zumbido. Se crean una vez y solo cambia su volumen. */
  private openBeds(ctx: AudioContext) {
    const len = ctx.sampleRate * 5;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    const fade = ctx.sampleRate * 0.5;
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    // El final se funde con el comienzo para que la vuelta no suene.
    for (let i = 0; i < fade; i++) data[len - fade + i] = data[len - fade + i] * (1 - i / fade) + data[i] * (i / fade);
    const bed = (type: BiquadFilterType, freq: number, q: number, rate: number) => {
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;
      src.loopStart = 0.5;
      src.playbackRate.value = rate;
      const filter = ctx.createBiquadFilter();
      filter.type = type;
      filter.frequency.value = freq;
      filter.Q.value = q;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(0, Math.random() * 4);
      return { filter, gain };
    };
    const wind = bed('bandpass', 380, 0.9, 0.5);
    const rain = bed('bandpass', 3200, 0.4, 1);
    const water = bed('bandpass', 900, 0.7, 0.8);
    const hum = ctx.createGain();
    hum.gain.value = 0;
    hum.connect(ctx.destination);
    for (const [f, v] of [[58, 0.6], [87.4, 0.3], [116.7, 0.12]]) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'triangle';
      o.frequency.value = f;
      g.gain.value = v;
      o.connect(g).connect(hum);
      o.start();
    }
    this.beds = { wind: wind.gain, rain: rain.gain, water: water.gain, hum, windTone: wind.filter, rainTone: rain.filter };
    return this.beds;
  }

  public silenceAmbience() {
    if (!this.beds || !this.ctx) return;
    for (const g of [this.beds.wind, this.beds.rain, this.beds.water, this.beds.hum]) g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25);
  }

  /** Sonido del lugar: capas continuas y, cada tanto, algo que se oye a lo lejos. */
  public updateAmbience(dt: number, place: Ambience, air: { night: boolean; rain: number; roofed: boolean; calm: number }) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const p = PLACES[place];
    this.gustT += dt;
    this.bedTimer -= dt;
    if (this.bedTimer <= 0) {
      this.bedTimer = 0.35;
      const b = this.beds ?? this.openBeds(this.ctx);
      const now = this.ctx.currentTime;
      // Ráfagas: tres ondas que no calzan entre sí.
      const gust = 0.55 + 0.25 * Math.sin(this.gustT * 0.31) + 0.2 * Math.sin(this.gustT * 0.83 + 1);
      b.wind.gain.setTargetAtTime(p.wind * 1.6 * gust, now, 0.7);
      b.windTone.frequency.setTargetAtTime(p.windTone * (0.75 + 0.5 * gust), now, 0.7);
      b.rain.gain.setTargetAtTime(air.rain < 0.2 || place === 'tunel' ? 0 : air.rain * (air.roofed ? 0.045 : 0.05), now, 0.5);
      // Bajo techo la lluvia llega apagada.
      b.rainTone.frequency.setTargetAtTime(air.roofed ? 620 : 3200, now, 0.3);
      b.water.gain.setTargetAtTime(p.water, now, 0.8);
      b.hum.gain.setTargetAtTime(p.hum, now, 0.8);
    }
    this.soundTimer -= dt * (0.4 + 0.6 * air.calm);
    if (this.soundTimer > 0) return;
    this.soundTimer = p.every * (0.5 + Math.random());
    const list = air.night ? p.night : p.day;
    this.far(list[Math.floor(Math.random() * list.length)]);
  }

  /** Un sonido lejano, a un lado o al otro. */
  private far(what: string) {
    const ctx = this.ctx!;
    const pan = ctx.createStereoPanner();
    pan.pan.value = Math.random() * 1.6 - 0.8;
    pan.connect(ctx.destination);
    setTimeout(() => pan.disconnect(), 4000);
    const v = 0.85 + Math.random() * 0.3;
    /** Tono con ataque suave; `bend` es la frecuencia final. */
    const note = (at: number, f: number, bend: number, dur: number, vol: number, type: OscillatorType = 'sine') => {
      const t = ctx.currentTime + at;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f * v, t);
      o.frequency.exponentialRampToValueAtTime(bend * v, t + dur);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 2, t + Math.min(0.04, dur * 0.25));
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(pan);
      o.start(t);
      o.stop(t + dur + 0.02);
    };
    const hiss = (at: number, f: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass') => {
      const t = ctx.currentTime + at;
      const s = ctx.createBufferSource();
      s.buffer = this.noiseBuffer;
      s.loop = true;
      const fl = ctx.createBiquadFilter();
      fl.type = type;
      fl.frequency.value = f * v;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol * 2, t + dur * 0.3);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      s.connect(fl).connect(g).connect(pan);
      s.start(t);
      s.stop(t + dur + 0.02);
    };
    const times = (n: number, gap: number, f: (at: number, i: number) => void) => { for (let i = 0; i < n; i++) f(i * gap * (0.9 + Math.random() * 0.2), i); };
    switch (what) {
      case 'perro': times(2 + Math.floor(Math.random() * 3), 0.34, (t) => { note(t, 430, 210, 0.13, 0.03, 'sawtooth'); hiss(t, 900, 0.1, 0.025); }); break;
      case 'lata': note(0, 1240, 980, 0.18, 0.02, 'triangle'); times(3, 0.14, (t, i) => note(t + 0.15, 1500 - i * 130, 1100, 0.1, 0.014 / (i + 1), 'triangle')); break;
      case 'paloma': times(3, 0.5, (t) => note(t, 330, 395, 0.38, 0.018)); break;
      case 'copeton': note(0, 3100, 3900, 0.1, 0.018); note(0.13, 4100, 3300, 0.1, 0.018); times(4, 0.07, (t) => note(t + 0.28, 3700, 3500, 0.05, 0.014)); break;
      case 'grillos': times(14, 0.11, (t) => note(t, 4300, 4350, 0.05, 0.011, 'triangle')); break;
      case 'buho': note(0, 390, 370, 0.35, 0.03); note(0.55, 400, 330, 0.7, 0.034); break;
      case 'rana': times(5, 0.22, (t) => note(t, 950, 1350, 0.07, 0.016, 'triangle')); break;
      case 'rama': hiss(0, 1700, 0.05, 0.06); hiss(0.09, 1100, 0.08, 0.04); break;
      case 'hojas': hiss(0, 3600, 1.5, 0.022, 'highpass'); break;
      case 'gota': note(0, 900, 1700, 0.07, 0.04); note(0.16, 900, 1600, 0.07, 0.014); note(0.34, 880, 1500, 0.07, 0.006); break;
      case 'metal': note(0, 210, 148, 2.2, 0.026, 'sawtooth'); note(0.1, 313, 236, 1.8, 0.012, 'triangle'); break;
      case 'quejido': note(0, 155, 98, 1.3, 0.024, 'sawtooth'); hiss(0.1, 520, 1.1, 0.02); break;
      case 'grito': note(0, 620, 940, 0.3, 0.012, 'sawtooth'); note(0.28, 940, 380, 0.9, 0.014, 'sawtooth'); break;
      case 'disparos': times(1 + Math.floor(Math.random() * 4), 0.28, (t) => hiss(t, 520, 0.4, 0.07, 'lowpass')); break;
      case 'chispa': times(4, 0.06, (t) => hiss(t, 4200, 0.03, 0.035, 'highpass')); note(0, 118, 118, 0.35, 0.016, 'square'); break;
      case 'crujido': note(0, 128, 176, 0.5, 0.02, 'sawtooth'); hiss(0.05, 700, 0.4, 0.012); break;
      case 'campana': note(0, 523, 521, 2.8, 0.022); note(0, 1256, 1250, 1.6, 0.009); note(0, 262, 261, 3, 0.014); break;
      case 'lona': times(3, 0.2, (t) => hiss(t, 420, 0.2, 0.04)); break;
    }
  }

  public thunder() {
    this.noise(1.1, 145, 0.24, 'lowpass');
    this.tone(72, 28, 0.95, 'sawtooth', 0.14);
    this.noise(0.75, 190, 0.14, 'lowpass', 0.22);
  }

  public electricZap() {
    this.tone(1850, 420, 0.09, 'sawtooth', 0.09);
    this.noise(0.1, 3200, 0.08, 'highpass');
  }

  public doorCreak(open: boolean) {
    if (this.clip(open ? 'abre' : 'cierra', 0.6)) {
      this.clip('cerrojo', 0.3);
      if (open) this.clip('chirrido', 0.25, 0.9, 0.12);
      return;
    }
    this.tone(open ? 190 : 280, open ? 265 : 155, 0.24, 'triangle', 0.07);
    this.noise(0.16, 480, 0.07, 'bandpass');
  }

  public placeBuild() {
    if (this.clip('tabla', 0.6) && this.clip('tabla', 0.5, 0.9, 0.18) && this.clip('metal', 0.3, 1, 0.32)) return;
    this.tone(180, 82, 0.11, 'triangle', 0.14);
    this.noise(0.12, 520, 0.12, 'lowpass');
    this.tone(260, 140, 0.08, 'square', 0.07, 0.07);
  }

  public wallRun() {
    if (this.clip('losa', 0.6) && this.clip('losa', 0.5, 1.1, 0.14) && this.clip('tela', 0.3)) return;
    this.noise(0.13, 620, 0.09, 'bandpass');
    this.tone(170, 310, 0.11, 'triangle', 0.07);
  }

  public landingRoll() {
    if (this.clip('bulto', 0.6) && this.clip('tela', 0.5) && this.clip('cuero', 0.4, 1, 0.14)) return;
    this.noise(0.24, 300, 0.13, 'lowpass');
    this.tone(110, 52, 0.16, 'sine', 0.09);
  }

  public silencedShot() {
    this.noise(0.09, 1450, 0.1, 'bandpass');
    this.tone(320, 110, 0.06, 'triangle', 0.08);
  }

  public bottleBreak() {
    if (this.clip('vidrio', 0.9) && this.clip('vidrio', 0.3, 1.3, 0.06)) return;
    this.noise(0.24, 3400, 0.18, 'highpass');
    this.tone(1850, 920, 0.08, 'triangle', 0.09);
    this.tone(2420, 1120, 0.06, 'sine', 0.06, 0.045);
  }

  public smokeHiss() {
    this.noise(0.85, 1650, 0.14, 'bandpass');
    this.tone(220, 95, 0.35, 'sine', 0.05);
  }

  /** Estática de radio, con una voz que no se alcanza a entender. */
  public radioStatic() {
    for (let i = 0; i < 4; i++) {
      this.noise(0.16 + Math.random() * 0.22, 1700 + Math.random() * 1600, 0.06, 'bandpass', i * 0.3);
      this.tone(180 + Math.random() * 90, 150 + Math.random() * 90, 0.14, 'sawtooth', 0.02, 0.1 + i * 0.3);
    }
  }

  public radioChime() {
    this.noise(0.09, 2400, 0.05, 'bandpass');
    this.tone(880, 880, 0.08, 'sine', 0.07);
    this.tone(1174, 1174, 0.12, 'sine', 0.07, 0.09);
  }

  public skillUnlock() {
    this.tone(440, 554, 0.12, 'triangle', 0.09);
    this.tone(659, 880, 0.2, 'triangle', 0.08, 0.085);
  }

  public bossRoar() {
    this.tone(82, 34, 0.85, 'sawtooth', 0.22);
    this.noise(0.7, 240, 0.18, 'lowpass');
  }

  public tapePickup() {
    if (this.clip('papel', 0.5)) return;
    this.tone(520, 660, 0.08, 'sine', 0.08);
    this.tone(784, 988, 0.14, 'triangle', 0.07, 0.07);
  }

  /** Roce de la correa y golpe seco al tomar la otra arma. */
  public weaponSwap() {
    if (this.clip('correa', 0.4) && this.clip('sacar', 0.25, 1, 0.42) && this.clip('cerrojo', 0.25, 1, 0.5)) return;
    this.noise(0.24, 420, 0.07, 'bandpass');
    this.noise(0.06, 1600, 0.07, 'bandpass', 0.45);
  }

  public reloadMechanical(weapon: string, secs: number) {
    if (this.takes) {
      if (weapon === 'pistol') this.clip('cargador', 0.5);
      else if (weapon === 'shotgun') {
        // Un cartucho tras otro y el bombeo al final.
        for (let t = 0.15; t < secs - 0.5; t += 0.42) this.clip('cartucho', 0.5, 1, t);
        this.clip('bombeo', 0.55, 1, secs - 0.4);
      } else {
        this.clip('correa', 0.4);
        this.clip('tabla', 0.25, 1.3, secs * 0.6);
      }
      return;
    }
    this.noise(0.06, 1900, 0.07, 'bandpass');
    this.tone(420, 640, 0.06, 'square', 0.05, 0.11);
  }

  public ziplineWhoosh() {
    this.noise(0.65, 1300, 0.14, 'bandpass');
    this.tone(360, 210, 0.55, 'triangle', 0.06);
  }

  /** Motor y poleas del teleférico, un tirón cada vez. */
  public cableCar() {
    this.noise(1.1, 240, 0.12, 'lowpass');
    this.tone(74, 68, 1.1, 'sawtooth', 0.05);
    this.tone(1180, 940, 0.35, 'triangle', 0.025);
  }

  public grabStruggle() {
    if (this.clip('tela', 0.5, 1.1) && this.clip('punio', 0.35)) return;
    this.tone(110, 62, 0.12, 'sawtooth', 0.12);
    this.noise(0.08, 420, 0.09, 'lowpass');
  }

  public sporeBurst() {
    this.noise(0.55, 620, 0.16, 'lowpass');
    this.tone(190, 72, 0.28, 'sine', 0.1);
  }

  public flareLaunch() {
    this.noise(0.45, 2200, 0.1, 'highpass');
    this.tone(440, 920, 0.4, 'sine', 0.06);
  }

  /** Procedural adaptive Andean tension soundtrack scaled by combat tension (0..1). */
  public updateMusic(dt: number, tension: number) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const interval = tension > 0.72 ? 0.56 : tension > 0.35 ? 0.92 : 1.75;
    this.musicTimer -= dt;
    if (this.musicTimer > 0) return;
    this.musicTimer = interval;

    const beat = this.musicBeat++;
    const calmNotes = [146.83, 174.61, 164.81, 130.81];
    const tenseNotes = [73.42, 77.78, 73.42, 65.41, 87.31, 77.78];

    if (tension > 0.72) {
      this.tone(tenseNotes[beat % tenseNotes.length], 42, 0.24, 'sawtooth', 0.055 * (0.7 + tension * 0.4));
      if (beat % 2 === 0) {
        this.noise(0.08, 190, 0.06, 'lowpass');
      }
      if (beat % 4 === 0) {
        this.tone(293.66, 277.18, 0.48, 'triangle', 0.032);
      }
    } else if (tension > 0.35) {
      this.tone(calmNotes[beat % calmNotes.length] * 0.5, calmNotes[beat % calmNotes.length] * 0.49, 0.7, 'triangle', 0.032);
    } else if (beat % 2 === 0) {
      const n = calmNotes[(beat / 2) % calmNotes.length | 0];
      this.tone(n, n * 0.99, 1.3, 'sine', 0.022);
    }
  }
}

export const gameAudio = new GameAudio();
