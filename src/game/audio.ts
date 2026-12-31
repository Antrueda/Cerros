// Zero-dependency procedural Web Audio synthesizer for Cerros de Ceniza

class GameAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer = 0;
  private musicBeat = 0;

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
    } catch {
      this.ctx = null;
    }
  }

  public setMuted(m: boolean) {
    this.muted = m;
  }

  public isMuted() {
    return this.muted;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType, vol: number) {
    if (this.muted || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  private noise(dur: number, filterFreq: number, vol: number, type: BiquadFilterType = 'bandpass') {
    if (this.muted || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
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
    gain.connect(this.ctx.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
  }

  public footstep(quiet: boolean) {
    const pitch = 190 + Math.random() * 55;
    this.noise(quiet ? 0.045 : 0.075, pitch, quiet ? 0.03 : 0.075, 'lowpass');
  }

  public vault() {
    this.noise(0.14, 340, 0.1, 'bandpass');
    this.tone(140, 260, 0.12, 'triangle', 0.06);
  }

  public dodge() {
    this.noise(0.18, 520, 0.12, 'bandpass');
    this.tone(110, 65, 0.15, 'sine', 0.08);
  }

  public meleeSwing(heavy: boolean) {
    const pitchVar = 0.92 + Math.random() * 0.16;
    this.noise(heavy ? 0.18 : 0.11, (heavy ? 360 : 720) * pitchVar, heavy ? 0.14 : 0.09, 'bandpass');
  }

  public meleeHit(heavy: boolean) {
    const pitchVar = 0.92 + Math.random() * 0.16;
    this.tone((heavy ? 120 : 185) * pitchVar, 42, heavy ? 0.16 : 0.1, 'sawtooth', heavy ? 0.18 : 0.12);
    this.noise(0.09, 980 * pitchVar, 0.14, 'lowpass');
  }

  /** Golpe que llega a un cuerpo: bajo que empuja, carne y crujido. */
  public impact(power: number, metal: boolean) {
    const v = 0.92 + Math.random() * 0.16;
    this.tone(118 * v, 34, 0.12 + 0.1 * power, 'sine', 0.26 + 0.2 * power);
    this.noise(0.06 + 0.05 * power, 340 * v, 0.3 + 0.2 * power, 'lowpass');
    this.noise(0.035, 1900 * v, 0.1 + 0.12 * power, 'bandpass');
    if (metal) this.tone(690 * v, 520, 0.16, 'triangle', 0.05);
  }

  /** Queja de quien recibe el golpe. */
  public hurtVoice(type: 'errante' | 'chasqueador' | 'bruto' | 'saqueador' | 'jefe') {
    const v = 0.88 + Math.random() * 0.24;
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
    this.tone(920, 540, 0.18, 'triangle', 0.16);
    this.tone(1480, 1180, 0.22, 'sine', 0.1);
  }

  public stealthKill() {
    this.tone(140, 38, 0.22, 'sawtooth', 0.2);
    this.noise(0.16, 480, 0.18, 'lowpass');
  }

  public gunshot(type: 'pistol' | 'shotgun' | 'bow' | 'raider') {
    if (type === 'bow') {
      this.tone(280, 120, 0.12, 'triangle', 0.1);
      this.noise(0.08, 1800, 0.05, 'highpass');
      return;
    }
    if (type === 'shotgun') {
      this.noise(0.32, 620, 0.28, 'lowpass');
      this.tone(130, 30, 0.25, 'sawtooth', 0.22);
      return;
    }
    const vol = type === 'raider' ? 0.14 : 0.2;
    this.noise(0.16, 1200, vol, 'lowpass');
    this.tone(type === 'raider' ? 210 : 260, 52, 0.12, 'square', vol * 0.55);
  }

  public molotovBreak() {
    this.noise(0.45, 2200, 0.18, 'highpass');
    this.noise(0.6, 540, 0.16, 'bandpass');
    this.tone(420, 110, 0.18, 'triangle', 0.12);
  }

  public pickup() {
    this.tone(520, 740, 0.09, 'sine', 0.09);
    setTimeout(() => this.tone(740, 980, 0.11, 'sine', 0.07), 55);
  }

  public craft() {
    this.tone(360, 540, 0.09, 'triangle', 0.1);
    setTimeout(() => this.tone(540, 720, 0.12, 'triangle', 0.09), 70);
  }

  public heal() {
    this.tone(400, 620, 0.18, 'sine', 0.09);
    setTimeout(() => this.tone(520, 820, 0.22, 'sine', 0.08), 90);
  }

  public playerHurt() {
    this.tone(135, 48, 0.18, 'sawtooth', 0.18);
    this.noise(0.14, 380, 0.16, 'lowpass');
  }

  public enemyAlert(type: 'errante' | 'chasqueador' | 'bruto' | 'saqueador' | 'jefe') {
    if (type === 'jefe') {
      this.bossRoar();
      return;
    }
    if (type === 'chasqueador') {
      this.tone(1600, 900, 0.04, 'square', 0.08);
      setTimeout(() => this.tone(1850, 1100, 0.04, 'square', 0.08), 65);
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

  public hordeHorn() {
    this.tone(110, 98, 0.75, 'sawtooth', 0.14);
    this.tone(165, 146, 0.75, 'triangle', 0.1);
  }

  public enemyKill() {
    this.tone(240, 75, 0.16, 'sawtooth', 0.12);
    this.noise(0.12, 620, 0.1, 'lowpass');
  }

  public headshot() {
    this.tone(1180, 1680, 0.09, 'triangle', 0.14);
    this.tone(540, 160, 0.11, 'sine', 0.1);
  }

  public disarm() {
    this.tone(720, 320, 0.14, 'square', 0.1);
    setTimeout(() => this.tone(1040, 620, 0.12, 'triangle', 0.09), 65);
  }

  public execution() {
    this.tone(160, 34, 0.34, 'sawtooth', 0.24);
    this.noise(0.28, 420, 0.22, 'lowpass');
    setTimeout(() => this.tone(92, 32, 0.22, 'triangle', 0.18), 160);
  }

  public rebarClang() {
    this.tone(680, 420, 0.19, 'square', 0.12);
    this.tone(1280, 960, 0.16, 'sine', 0.08);
  }

  public guardBlock() {
    this.tone(360, 180, 0.12, 'triangle', 0.12);
    this.noise(0.08, 740, 0.1, 'bandpass');
  }

  public slide() {
    this.noise(0.32, 460, 0.11, 'bandpass');
  }

  public flashlightClick() {
    this.tone(980, 640, 0.04, 'square', 0.06);
  }

  public rainTick(intensity: number) {
    if (this.muted || intensity < 0.25 || !this.ctx || !this.noiseBuffer || this.ctx.state !== 'running') return;
    if (Math.random() < intensity * 0.28) {
      this.noise(0.18, 2600 + Math.random() * 1400, 0.012 * intensity, 'highpass');
    }
  }

  public thunder() {
    this.noise(1.1, 145, 0.24, 'lowpass');
    this.tone(72, 28, 0.95, 'sawtooth', 0.14);
    setTimeout(() => this.noise(0.75, 190, 0.14, 'lowpass'), 220);
  }

  public electricZap() {
    this.tone(1850, 420, 0.09, 'sawtooth', 0.09);
    this.noise(0.1, 3200, 0.08, 'highpass');
  }

  public doorCreak(open: boolean) {
    this.tone(open ? 190 : 280, open ? 265 : 155, 0.24, 'triangle', 0.07);
    this.noise(0.16, 480, 0.07, 'bandpass');
  }

  public placeBuild() {
    this.tone(180, 82, 0.11, 'triangle', 0.14);
    this.noise(0.12, 520, 0.12, 'lowpass');
    setTimeout(() => this.tone(260, 140, 0.08, 'square', 0.07), 70);
  }

  public wallRun() {
    this.noise(0.13, 620, 0.09, 'bandpass');
    this.tone(170, 310, 0.11, 'triangle', 0.07);
  }

  public landingRoll() {
    this.noise(0.24, 300, 0.13, 'lowpass');
    this.tone(110, 52, 0.16, 'sine', 0.09);
  }

  public silencedShot() {
    this.noise(0.09, 1450, 0.1, 'bandpass');
    this.tone(320, 110, 0.06, 'triangle', 0.08);
  }

  public bottleBreak() {
    this.noise(0.24, 3400, 0.18, 'highpass');
    this.tone(1850, 920, 0.08, 'triangle', 0.09);
    setTimeout(() => this.tone(2420, 1120, 0.06, 'sine', 0.06), 45);
  }

  public smokeHiss() {
    this.noise(0.85, 1650, 0.14, 'bandpass');
    this.tone(220, 95, 0.35, 'sine', 0.05);
  }

  public radioChime() {
    this.noise(0.09, 2400, 0.05, 'bandpass');
    this.tone(880, 880, 0.08, 'sine', 0.07);
    setTimeout(() => this.tone(1174, 1174, 0.12, 'sine', 0.07), 90);
  }

  public skillUnlock() {
    this.tone(440, 554, 0.12, 'triangle', 0.09);
    setTimeout(() => this.tone(659, 880, 0.2, 'triangle', 0.08), 85);
  }

  public bossRoar() {
    this.tone(82, 34, 0.85, 'sawtooth', 0.22);
    this.noise(0.7, 240, 0.18, 'lowpass');
  }

  public tapePickup() {
    this.tone(520, 660, 0.08, 'sine', 0.08);
    setTimeout(() => this.tone(784, 988, 0.14, 'triangle', 0.07), 70);
  }

  /** Roce de la correa y golpe seco al tomar la otra arma. */
  public weaponSwap() {
    this.noise(0.24, 420, 0.07, 'bandpass');
    setTimeout(() => this.noise(0.06, 1600, 0.07, 'bandpass'), 450);
  }

  public reloadMechanical() {
    this.noise(0.06, 1900, 0.07, 'bandpass');
    setTimeout(() => this.tone(420, 640, 0.06, 'square', 0.05), 110);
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
