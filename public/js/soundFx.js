// Festive 132 BPM Tết Lân-Sư-Rồng + Pentatonic Electronic Groove (64 16th-note steps = 4 bars in D Major Pentatonic)
const BGM_STEPS = Array.from({ length: 64 }, (_, i) => i);

const LEAD_MELODY = [
  'D5', null, 'F#5', null, 'A5', null, 'B5', 'A5',
  null, 'F#5', 'D5', null, 'E5', 'F#5', 'A5', null,
  'B5', null, 'A5', null, 'F#5', 'E5', 'D5', null,
  'E5', null, 'F#5', 'A5', 'E5', null, null, null,
  'D5', null, 'F#5', null, 'A5', null, 'D6', 'B5',
  null, 'A5', 'F#5', null, 'B5', 'D6', 'A5', null,
  'F#5', null, 'A5', 'B5', 'D6', null, 'B5', 'A5',
  'F#5', null, 'E5', 'F#5', 'D5', null, null, null
];

const BASS_LINE = [
  'D2', null, 'D3', null, 'D2', null, 'D3', null,
  'D2', null, 'D3', 'F#2', 'A2', null, 'D3', null,
  'A1', null, 'A2', null, 'A1', null, 'A2', null,
  'A1', null, 'E2', null, 'A2', null, 'E2', null,
  'B1', null, 'B2', null, 'B1', null, 'B2', null,
  'B1', null, 'F#2', null, 'B2', null, 'F#2', null,
  'G1', null, 'G2', null, 'A1', null, 'A2', null,
  'G2', null, 'A2', null, 'D2', null, 'A2', null
];

const CHORD_STABS = {
  0: ['D4', 'F#4', 'A4'],
  6: ['D4', 'F#4', 'A4'],
  12: ['D4', 'F#4', 'A4'],
  16: ['A3', 'E4', 'A4'],
  22: ['A3', 'E4', 'A4'],
  28: ['A3', 'E4', 'A4'],
  32: ['B3', 'D4', 'F#4'],
  38: ['B3', 'D4', 'F#4'],
  44: ['B3', 'D4', 'F#4'],
  48: ['G3', 'B3', 'D4'],
  52: ['A3', 'E4', 'A4'],
  58: ['A3', 'E4', 'A4']
};

export class SoundFXController {
  constructor() {
    this.enabled = false;
    this.muted = false;
    this.ready = false;
    this.volumePct = 80;
    this.bgmEnabled = true;
    this.bgmVolumePct = 45;
    this.bgmPlaying = false;
    this.bgmDucked = false;

    this.sfxGain = null;
    this.bgmGain = null;
    this.drum = null;
    this.crackle = null;
    this.chime = null;
    this.bass = null;

    this.bgmNodes = null;
    this.bgmSequence = null;
    this.onChange = null;
  }

  applySfxVolume() {
    if (!this.ready || !this.sfxGain) return;
    const pct = Math.max(0, Math.min(100, this.volumePct));
    const gain = pct <= 0 ? 0 : Math.pow(pct / 100, 1.4);
    try {
      this.sfxGain.gain.rampTo(gain, 0.08);
    } catch {}
  }

  applyBgmVolume() {
    if (!this.ready || !this.bgmGain) return;
    const pct = Math.max(0, Math.min(100, this.bgmVolumePct));
    const duckFactor = this.bgmDucked ? 0.32 : 1.0;
    const gain = pct <= 0 ? 0 : Math.pow(pct / 100, 1.5) * duckFactor * 0.85;
    try {
      this.bgmGain.gain.rampTo(gain, 0.25);
    } catch {}
  }

  applyVolume() {
    this.applySfxVolume();
    this.applyBgmVolume();
  }

  setVolume(pct) {
    const num = Number(pct);
    if (!Number.isFinite(num)) return;
    this.volumePct = Math.max(0, Math.min(100, num));
    this.applySfxVolume();
  }

  setBgmVolume(pct) {
    const num = Number(pct);
    if (!Number.isFinite(num)) return;
    this.bgmVolumePct = Math.max(0, Math.min(100, num));
    this.applyBgmVolume();
  }

  setBgmDucking(isSpeaking) {
    const next = Boolean(isSpeaking);
    if (this.bgmDucked === next) return;
    this.bgmDucked = next;
    this.applyBgmVolume();
  }

  async init() {
    if (this.ready || typeof window.Tone === 'undefined') return;
    try {
      const Tone = window.Tone;
      await Tone.start();

      this.sfxGain = new Tone.Gain(0.8).toDestination();
      this.bgmGain = new Tone.Gain(0.38).toDestination();

      this.drum = new Tone.MembraneSynth({
        pitchDecay: 0.05,
        octaves: 3,
        envelope: { attack: 0.002, decay: 0.22, sustain: 0 }
      }).connect(this.sfxGain);
      this.drum.volume.value = -10;

      this.crackle = new Tone.NoiseSynth({
        noise: { type: 'brown' },
        envelope: { attack: 0.002, decay: 0.09, sustain: 0 }
      }).connect(this.sfxGain);
      this.crackle.volume.value = -14;

      this.chime = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.01, decay: 0.45, sustain: 0.02, release: 0.6 }
      }).connect(this.sfxGain);
      this.chime.volume.value = -12;

      this.bass = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.02, decay: 0.35, sustain: 0.08, release: 0.3 }
      }).connect(this.sfxGain);
      this.bass.volume.value = -10;

      // BGM instrument rig (Lân drum + festive upbeat synth groove)
      const bgmKick = new Tone.MembraneSynth({
        pitchDecay: 0.045,
        octaves: 4,
        oscillator: { type: 'sine' },
        envelope: { attack: 0.002, decay: 0.19, sustain: 0 }
      }).connect(this.bgmGain);
      bgmKick.volume.value = -7;

      const snareFilter = new Tone.Filter(1850, 'bandpass').connect(this.bgmGain);
      const bgmSnare = new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.002, decay: 0.11, sustain: 0 }
      }).connect(snareFilter);
      bgmSnare.volume.value = -13;

      const hatFilter = new Tone.Filter(7500, 'highpass').connect(this.bgmGain);
      const bgmHat = new Tone.NoiseSynth({
        noise: { type: 'white' },
        envelope: { attack: 0.001, decay: 0.028, sustain: 0 }
      }).connect(hatFilter);
      bgmHat.volume.value = -21;

      const bgmBass = new Tone.Synth({
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.006, decay: 0.16, sustain: 0.12, release: 0.08 }
      }).connect(this.bgmGain);
      bgmBass.volume.value = -10;

      const leadFilter = new Tone.Filter(3400, 'lowpass').connect(this.bgmGain);
      const bgmLead = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'triangle' },
        envelope: { attack: 0.008, decay: 0.18, sustain: 0.1, release: 0.18 }
      }).connect(leadFilter);
      bgmLead.volume.value = -11;

      const bgmChord = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sine' },
        envelope: { attack: 0.012, decay: 0.22, sustain: 0.08, release: 0.2 }
      }).connect(this.bgmGain);
      bgmChord.volume.value = -18;

      this.bgmNodes = {
        bgmKick,
        bgmSnare,
        snareFilter,
        bgmHat,
        hatFilter,
        bgmBass,
        bgmLead,
        leadFilter,
        bgmChord
      };

      Tone.Transport.bpm.value = 132;
      this.bgmSequence = new Tone.Sequence(
        (time, step) => {
          if (!this.bgmEnabled || this.muted || !this.bgmPlaying) return;
          const barStep = step % 16;

          // Four-on-the-floor kick + lion drum fill at end of each bar
          if (barStep % 4 === 0 || barStep === 14 || barStep === 15) {
            const kickPitch = barStep >= 14 ? 'G1' : 'C1';
            bgmKick.triggerAttackRelease(kickPitch, '16n', time, barStep >= 14 ? 0.72 : 0.95);
          }

          // Festive clap/cymbal snap on backbeats + upbeat push
          if (barStep === 4 || barStep === 12 || step === 30 || step === 62) {
            bgmSnare.triggerAttackRelease('16n', time, 0.8);
          }

          // Driving 8th / off-beat 16th hi-hats
          if (step % 2 === 1) {
            bgmHat.triggerAttackRelease('32n', time, barStep % 4 === 2 ? 0.75 : 0.45);
          }

          const bassNote = BASS_LINE[step];
          if (bassNote) {
            bgmBass.triggerAttackRelease(bassNote, '16n', time, 0.85);
          }

          const leadNote = LEAD_MELODY[step];
          if (leadNote) {
            bgmLead.triggerAttackRelease(leadNote, '16n', time, 0.82);
          }

          const chordNotes = CHORD_STABS[step];
          if (chordNotes) {
            bgmChord.triggerAttackRelease(chordNotes, '8n', time, 0.65);
          }
        },
        BGM_STEPS,
        '16n'
      );

      this.ready = true;
      this.applyVolume();
      if (this.bgmEnabled && !this.muted) {
        this.startBgm();
      }
    } catch {
      // Ignore autoplay blocks until next user gesture
    }
  }

  startBgm() {
    if (!this.ready || !this.bgmSequence || this.muted || !this.bgmEnabled) return;
    if (this.bgmPlaying) return;
    try {
      const Tone = window.Tone;
      Tone.Transport.bpm.value = 132;
      if (Tone.Transport.state !== 'started') {
        Tone.Transport.start();
      }
      this.bgmSequence.start(0);
      this.bgmPlaying = true;
      this.applyBgmVolume();
    } catch {}
  }

  stopBgm() {
    if (!this.bgmPlaying) return;
    this.bgmPlaying = false;
    try {
      this.bgmSequence?.stop();
    } catch {}
  }

  unlockIfNeeded() {
    if (this.muted) return;
    if (!this.enabled && !this.bgmEnabled) return;
    if (!this.ready) {
      this.init();
      return;
    }
    try {
      const ctx = window.Tone?.context;
      if (ctx && ctx.state === 'suspended') {
        ctx.resume?.().then(() => {
          if (this.bgmEnabled && !this.muted) this.startBgm();
        }).catch(() => {});
      } else if (this.bgmEnabled && !this.muted && !this.bgmPlaying) {
        this.startBgm();
      }
    } catch {}
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopBgm();
    } else if (this.bgmEnabled) {
      this.unlockIfNeeded();
    }
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
    if (this.enabled && !this.muted && !this.ready) {
      this.init();
    }
    this.onChange?.(this.enabled);
    return this.enabled;
  }

  setBgmEnabled(enabled) {
    this.bgmEnabled = Boolean(enabled);
    if (this.muted) {
      this.stopBgm();
      return this.bgmEnabled;
    }
    if (this.bgmEnabled) {
      if (!this.ready) {
        this.init();
      } else {
        this.startBgm();
      }
    } else {
      this.stopBgm();
    }
    return this.bgmEnabled;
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
