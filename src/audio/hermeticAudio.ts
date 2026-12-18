declare global {
  interface Window {
    AmentiNativeBridge?: {
      vibrate?: (patternCsv: string) => void;
    };
  }
}

export type HapticCue =
  | 'tap'
  | 'curveDash'
  | 'staffHit'
  | 'powerWord'
  | 'circleSeal'
  | 'damage'
  | 'sealBreak';

const HAPTIC_PATTERNS: Record<HapticCue, number[]> = {
  tap: [12],
  curveDash: [18],
  staffHit: [22],
  powerWord: [35, 25, 75],
  circleSeal: [25, 20, 45],
  damage: [55, 30, 55],
  sealBreak: [40, 25, 40, 25, 95]
};

/**
 * Dynamischer WebAudio-Resonanz-Synthesizer & Android-Haptics-Brücke.
 * Benötigt keinerlei externe Audio-Dateien – erzeugt Smaragd-Klangschalen,
 * tiefe Pyramiden-Drones, scharfe Winkel-Impulse und das Klangwort KININIGEN.
 */
export class HermeticAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private droneOscA: OscillatorNode | null = null;
  private droneOscB: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private muted = false;
  private currentMood: 'calm' | 'combat' = 'calm';

  constructor() {
    try {
      this.muted = localStorage.getItem('amenti_audio_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('amenti_audio_muted', this.muted ? '1' : '0');
    } catch {
      // ignore storage restrictions
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.32, this.ctx.currentTime, 0.05);
    }
    if (!this.muted) {
      this.ensureContext();
      this.haptic('tap');
    }
    return this.muted;
  }

  public haptic(cue: HapticCue): void {
    const pattern = HAPTIC_PATTERNS[cue];
    try {
      if (window.AmentiNativeBridge?.vibrate) {
        window.AmentiNativeBridge.vibrate(pattern.join(','));
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Haptics optional on desktop browsers
    }
  }

  public setMood(mood: 'calm' | 'combat'): void {
    this.currentMood = mood;
    if (!this.ctx || !this.droneOscA || !this.droneOscB || !this.droneGain) return;
    const now = this.ctx.currentTime;
    if (mood === 'calm') {
      this.droneOscA.frequency.setTargetAtTime(108, now, 0.4);
      this.droneOscB.frequency.setTargetAtTime(162, now, 0.4); // Reine Quinte
      this.droneGain.gain.setTargetAtTime(0.08, now, 0.4);
    } else {
      this.droneOscA.frequency.setTargetAtTime(73.42, now, 0.3); // D2
      this.droneOscB.frequency.setTargetAtTime(110.0, now, 0.3); // A2
      this.droneGain.gain.setTargetAtTime(0.11, now, 0.3);
    }
  }

  public unlock(): void {
    this.ensureContext();
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      this.ctx = new AudioCtor();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.32;
      this.masterGain.connect(this.ctx.destination);
      this.startAmbientDrone();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private startAmbientDrone(): void {
    if (!this.ctx || !this.masterGain) return;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 260;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.08;

    this.droneOscA = this.ctx.createOscillator();
    this.droneOscA.type = 'sine';
    this.droneOscA.frequency.value = 108;

    this.droneOscB = this.ctx.createOscillator();
    this.droneOscB.type = 'triangle';
    this.droneOscB.frequency.value = 162;

    this.droneOscA.connect(filter);
    this.droneOscB.connect(filter);
    filter.connect(this.droneGain);
    this.droneGain.connect(this.masterGain);

    this.droneOscA.start();
    this.droneOscB.start();
    this.setMood(this.currentMood);
  }

  public playUiChoice(): void {
    this.haptic('tap');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playTone(432, 540, 0.16, 'sine', 0.16);
  }

  public playStaffSlash(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playTone(340, 170, 0.11, 'triangle', 0.22);
  }

  public playStaffImpact(criticalAngleBreak = false): void {
    this.haptic(criticalAngleBreak ? 'circleSeal' : 'staffHit');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    if (criticalAngleBreak) {
      this.playTone(587.33, 880, 0.24, 'triangle', 0.28);
      this.playTone(293.66, 440, 0.28, 'sine', 0.22);
    } else {
      this.playTone(220, 140, 0.12, 'sawtooth', 0.18);
    }
  }

  public playCurveDash(): void {
    this.haptic('curveDash');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playTone(260, 520, 0.2, 'sine', 0.2);
  }

  public playSlowMoEnter(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playTone(396, 198, 0.25, 'sine', 0.18);
  }

  public playCircleSealed(): void {
    this.haptic('circleSeal');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    // Klangschalen-Quinte
    this.playTone(264, 264, 0.55, 'sine', 0.25);
    this.playTone(396, 398, 0.65, 'sine', 0.2);
    this.playTone(528, 528, 0.75, 'triangle', 0.14);
  }

  public playCurveRelease(): void {
    this.haptic('curveDash');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playTone(330, 660, 0.32, 'sine', 0.22);
    this.playTone(495, 740, 0.28, 'triangle', 0.14);
  }

  public playPowerWordKininigen(): void {
    this.haptic('powerWord');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    // Tiefer hermetischer Resonanz-Akkord
    this.playTone(146.83, 146.83, 0.85, 'sawtooth', 0.2, 700);
    this.playTone(220.0, 221.0, 0.85, 'triangle', 0.24, 1200);
    this.playTone(440.0, 438.0, 0.75, 'sine', 0.22);
    this.playTone(659.25, 659.25, 0.6, 'sine', 0.14);
  }

  public playZinnoberWard(): void {
    this.haptic('circleSeal');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playTone(293.66, 440, 0.45, 'sine', 0.22);
    this.playTone(587.33, 587.33, 0.5, 'triangle', 0.16);
  }

  public playUnalFlame(): void {
    this.haptic('curveDash');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playTone(240, 720, 0.38, 'sawtooth', 0.18, 1400);
    this.playTone(480, 960, 0.34, 'sine', 0.16);
  }

  public playHoundLock(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    // Scharfe, kantige Winkel-Warnung
    this.playTone(620, 580, 0.09, 'square', 0.11, 1100);
  }

  public playPlayerHit(): void {
    this.haptic('damage');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    this.playTone(155, 68, 0.22, 'sawtooth', 0.26, 480);
  }

  public playSealVictory(): void {
    this.haptic('sealBreak');
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;
    const notes = [293.66, 369.99, 440, 587.33];
    notes.forEach((freq, idx) => {
      setTimeout(() => {
        this.playTone(freq, freq, 0.85, 'sine', 0.2);
      }, idx * 110);
    });
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    peakGain: number,
    lowpassHz = 2400
  ): void {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    if (Math.abs(endFreq - startFreq) > 0.5) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + durationSec);
    }

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(lowpassHz, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + durationSec);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }
}
