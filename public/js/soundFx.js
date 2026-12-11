export class SoundFXController {
  constructor() {
    this.enabled = false;
    this.muted = false;
    this.ready = false;
    this.volumePct = 80;
    this.drum = null;
    this.crackle = null;
    this.chime = null;
    this.bass = null;
    this.onChange = null;
  }

  applyVolume() {
    if (!this.ready || typeof window.Tone === 'undefined') return;
    const pct = Math.max(0, Math.min(100, this.volumePct));
    const db = pct <= 0 ? -60 : 20 * Math.log10(pct / 100);
    try {
      window.Tone.Destination.volume.value = db;
    } catch {}
  }

  setVolume(pct) {
    const num = Number(pct);
    if (!Number.isFinite(num)) return;
    this.volumePct = Math.max(0, Math.min(100, num));
    this.applyVolume();
  }

  async init() {
    if (this.ready || typeof window.Tone === 'undefined') return;
    try {
      const Tone = window.Tone;
      await Tone.start();
      this.drum = new Tone.MembraneSynth({
        pitchDecay: 0.05,
        octaves: 3,
        envelope: { attack: 0.002, decay: 0.22, sustain: 0 }
      }).toDestination();
      this.drum.volume.value = -12;

      this.crackle = new Tone.NoiseSynth({
        noise: { type: 'brown' },
        envelope: { attack: 0.002, decay: 0.09, sustain: 0 }
      }).toDestination();
      this.crackle.volume.value = -16;

      this.chime = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.01, decay: 0.45, sustain: 0.02, release: 0.6 }
      }).toDestination();
      this.chime.volume.value = -14;

      this.bass = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.02, decay: 0.35, sustain: 0.08, release: 0.3 }
      }).toDestination();
      this.bass.volume.value = -12;

      this.ready = true;
      this.applyVolume();
    } catch {
      // Ignore autoplay blocks until next user gesture
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.enabled && !this.muted && !this.ready) {
      this.init();
    }
    this.onChange?.(this.enabled);
    return this.enabled;
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  canPlay() {
    return this.enabled && !this.muted && this.ready && typeof window.Tone !== 'undefined';
  }

  playSpark() {
    if (!this.canPlay()) return;
    try { this.crackle.triggerAttackRelease('32n'); } catch {}
  }

  playFirecracker() {
    if (!this.canPlay()) return;
    try {
      this.crackle.triggerAttackRelease('16n');
      this.drum.triggerAttackRelease('G3', '32n', '+0.03');
    } catch {}
  }

  playLionDrum() {
    if (!this.canPlay()) return;
    try {
      const t = window.Tone.now();
      this.drum.triggerAttackRelease('C2', '8n', t);
      this.drum.triggerAttackRelease('G2', '8n', t + 0.14);
      this.drum.triggerAttackRelease('C2', '8n', t + 0.28);
      this.crackle.triggerAttackRelease('8n', t + 0.32);
    } catch {}
  }

  playBossAlert() {
    if (!this.canPlay()) return;
    try {
      const t = window.Tone.now();
      this.bass.triggerAttackRelease('D2', '8n', t);
      this.bass.triggerAttackRelease('A1', '4n', t + 0.2);
    } catch {}
  }

  playChime() {
    if (!this.canPlay()) return;
    try { this.chime.triggerAttackRelease(['E5', 'G#5', 'B5'], '8n'); } catch {}
  }

  playFirework() {
    if (!this.canPlay()) return;
    try {
      const t = window.Tone.now();
      this.drum.triggerAttackRelease('F1', '4n', t);
      this.crackle.triggerAttackRelease('4n', t + 0.04);
      this.chime.triggerAttackRelease(['C6', 'E6', 'G6'], '4n', t + 0.12);
    } catch {}
  }
}
