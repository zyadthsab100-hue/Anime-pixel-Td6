import { Rarity, VfxType } from './types';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, endFreq: number, dur: number, type: OscillatorType = 'square', gainPeak = 0.08, delay = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + dur);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playAttack(vfx: VfxType) {
    const jitter = 0.92 + Math.random() * 0.16;
    switch (vfx) {
      case 'beam':
      case 'galick_wave':
      case 'dragon_aura':
        this.tone(520 * jitter, 140, 0.14, 'sawtooth', 0.045);
        break;
      case 'hollow_purple':
      case 'spirit_bomb':
        this.tone(240 * jitter, 80, 0.22, 'triangle', 0.065);
        this.tone(480 * jitter, 160, 0.16, 'sine', 0.04, 0.02);
        break;
      case 'lightning_slash':
      case 'malevolent_slash':
      case 'king_slash':
      case 'getsuga':
      case 'sun_slash':
        this.tone(860 * jitter, 220, 0.09, 'square', 0.04);
        break;
      default:
        this.tone(360 * jitter, 160, 0.09, 'triangle', 0.04);
        break;
    }
  }

  public playPlace() {
    this.tone(320, 640, 0.09, 'square', 0.07);
    this.tone(480, 880, 0.09, 'triangle', 0.06, 0.06);
  }

  public playUpgrade() {
    this.tone(440, 660, 0.08, 'square', 0.06);
    this.tone(660, 990, 0.12, 'triangle', 0.06, 0.07);
  }

  public playBossSpawn() {
    this.tone(110, 75, 0.45, 'sawtooth', 0.09);
    this.tone(165, 92, 0.4, 'square', 0.06, 0.1);
  }

  public playSummon(rarity: Rarity) {
    if (rarity === 'secret') {
      [523, 659, 784, 1046, 1318].forEach((n, i) => this.tone(n, n * 1.03, 0.18, 'triangle', 0.08, i * 0.08));
    } else if (rarity === 'mythic') {
      [440, 554, 659, 880].forEach((n, i) => this.tone(n, n * 1.02, 0.16, 'triangle', 0.07, i * 0.07));
    } else if (rarity === 'legendary') {
      [392, 494, 587, 784].forEach((n, i) => this.tone(n, n, 0.14, 'square', 0.055, i * 0.06));
    } else {
      this.tone(330, 523, 0.12, 'square', 0.045);
    }
  }

  public playVictory() {
    [523, 659, 784, 1046].forEach((n, i) => this.tone(n, n, 0.2, 'square', 0.06, i * 0.11));
  }

  public playDefeat() {
    [320, 260, 200, 140].forEach((n, i) => this.tone(n, n * 0.9, 0.22, 'sawtooth', 0.06, i * 0.12));
  }

  public playHitBase() {
    this.tone(180, 70, 0.18, 'sawtooth', 0.08);
  }
}

export const sound = new SoundEngine();
