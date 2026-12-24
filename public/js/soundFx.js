// Festive 132 BPM Tết Lân-Sư-Rồng + Pentatonic Electronic Groove (backup / copyright-free synth)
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

const BGM_TRACK_URLS = {
  tet_remix: '/audio/ngay-tet-que-em-remix.mp3',
  tet_dong_day: '/audio/tet-dong-day.mp3',
  tet_que_em: '/audio/ngay-tet-que-em.mp3'
};

/** Shortest gap in ms between two plays of the same cue, so a busy room stays listenable. */
const CUE_GAPS = {
  pop: 90, thud: 160, shield: 260, cracker: 140, level: 450, follow: 500, heal: 500, lion: 700, horn: 400, boss: 900, fortune: 400, sos: 1500, countdown: 300
};

const CUES = {
  pop: (s) => s.crackle.triggerAttackRelease('32n'),
  cracker: (s, t) => {
    for (let i = 0; i < 5; i++) s.crackle.triggerAttackRelease('32n', t + i * 0.07, 0.6 + (i % 2) * 0.4);
    s.drum.triggerAttackRelease('G3', '32n', t + 0.36);
  },
  thud: (s) => s.drum.triggerAttackRelease('D1', '8n'),
  shield: (s) => s.chime.triggerAttackRelease(['B5', 'F#6'], '32n'),
  heal: (s, t) => ['D5', 'F#5', 'A5', 'D6'].forEach((n, i) => s.chime.triggerAttackRelease(n, '16n', t + i * 0.09)),
  horn: (s, t) => { s.brass.triggerAttackRelease(['F4', 'A4'], 0.12, t); s.brass.triggerAttackRelease(['F4', 'A4'], 0.3, t + 0.2); },
  dragon: (s, t) => {
    s.drum.triggerAttackRelease('C1', '2n', t);
    s.brass.triggerAttackRelease(['D3', 'A3', 'D4'], 0.5, t + 0.1);
    s.brass.triggerAttackRelease(['G3', 'B3', 'G4'], 0.5, t + 0.62);
    s.brass.triggerAttackRelease(['A3', 'D4', 'F#4', 'A4'], 1.4, t + 1.14);
    s.gong.triggerAttackRelease('C2', 1.6, t + 1.14, 0.5);
  },
  blackout: (s, t) => ['A4', 'E4', 'C4', 'A3', 'E3', 'A2'].forEach((n, i) => s.brass.triggerAttackRelease(n, 0.1, t + i * 0.09, 0.8 - i * 0.1)),
  burst: (s, t) => {
    s.crackle.triggerAttackRelease('2n', t);
    s.drum.triggerAttackRelease('C1', '4n', t + 0.02);
    ['D4', 'A4', 'D5', 'F#5'].forEach((n, i) => s.brass.triggerAttackRelease(n, 0.22, t + i * 0.08));
  },
  level: (s, t) => ['A5', 'D6'].forEach((n, i) => s.chime.triggerAttackRelease(n, '16n', t + i * 0.08)),
  follow: (s, t) => ['F#5', 'B5', 'D6'].forEach((n, i) => s.chime.triggerAttackRelease(n, '8n', t + i * 0.12)),
  share: (s, t) => ['G5', 'E5', 'C5', 'G5'].forEach((n, i) => s.chime.triggerAttackRelease(n, '8n', t + i * 0.2)),
  fortune: (s, t) => ['B5', 'E6', 'G#6'].forEach((n, i) => s.chime.triggerAttackRelease(n, '16n', t + i * 0.06)),
  throne: (s, t) => {
    [['D4', 'F#4'], ['D4', 'F#4'], ['A4', 'D5']].forEach((n, i) => s.brass.triggerAttackRelease(n, i === 2 ? 0.55 : 0.12, t + i * 0.17));
    s.drum.triggerAttackRelease('C2', '8n', t + 0.34);
  },
  quiz: (s, t) => ['C5', 'E5', 'G5', 'C6'].forEach((n, i) => s.chime.triggerAttackRelease(n, '8n', t + i * 0.13)),
  answer: (s, t) => { s.chime.triggerAttackRelease(['C5', 'E5', 'G5'], '4n', t); s.drum.triggerAttackRelease('C2', '8n', t); },
  sos: (s, t) => { for (let i = 0; i < 6; i++) s.brass.triggerAttackRelease(i % 2 ? ['A3', 'A4'] : ['E4', 'E5'], 0.14, t + i * 0.2); },
  countdown: (s, t) => { s.drum.triggerAttackRelease('C2', '8n', t); s.chime.triggerAttackRelease('D6', '16n', t, 0.6); },
  gong: (s, t) => {
    s.gong.triggerAttackRelease('C2', 3, t);
    s.drum.triggerAttackRelease('C1', '2n', t);
    [['D4', 'A4'], ['F#4', 'D5'], ['A4', 'D5', 'F#5']].forEach((n, i) => s.brass.triggerAttackRelease(n, i === 2 ? 1.3 : 0.24, t + 0.35 + i * 0.28));
  },
  defeat: (s, t) => ['D4', 'C#4', 'C4', 'B3'].forEach((n, i) => s.brass.triggerAttackRelease(n, i === 3 ? 0.9 : 0.24, t + i * 0.3, 0.7))
};

export class SoundFXController {
  constructor() {
    this.enabled = false;
    this.muted = false;
    this.ready = false;
    this.volumePct = 80;
    this.bgmEnabled = true;
    this.bgmVolumePct = 45;
    this.bgmTrack = 'tet_remix';
    this.bgmCustomUrl = '';
    this.bgmPlaying = false;
    this.bgmDucked = false;
    this.bgmNeedsGesture = false;

    this.bgmAudio = null;
    this.bgmAudioSrc = '';
    this.bgmVolumeTimer = null;

    this.sfxGain = null;
    this.bgmGain = null;
    this.drum = null;
    this.crackle = null;
    this.chime = null;
    this.bass = null;
    this.brass = null;
    this.gong = null;
    this.lastPlayed = {};

    this.bgmNodes = null;
    this.bgmSequence = null;
    this.onChange = null;
  }

  resolveBgmUrl() {
    if (this.bgmTrack === 'synth_lan') return null;
    if (this.bgmTrack === 'custom') {
      const u = String(this.bgmCustomUrl || '').trim();
      return u || BGM_TRACK_URLS.tet_remix;
    }
    return BGM_TRACK_URLS[this.bgmTrack] || BGM_TRACK_URLS.tet_remix;
  }

  getTargetBgmGain() {
    const pct = Math.max(0, Math.min(100, this.bgmVolumePct));
    if (pct <= 0) return 0;
    const duck = this.bgmDucked ? 0.24 : 1.0;
    return Math.max(0, Math.min(1, Math.pow(pct / 100, 1.25) * duck));
  }

  ensureBgmAudio(url) {
    if (!this.bgmAudio) {
      this.bgmAudio = new Audio();
      this.bgmAudio.loop = true;
      this.bgmAudio.preload = 'auto';
      this.bgmAudio.volume = this.getTargetBgmGain();
      this.bgmAudio.addEventListener('error', () => {
        if (this.bgmAudioSrc !== BGM_TRACK_URLS.tet_remix) {
          this.bgmTrack = 'tet_remix';
          this.ensureBgmAudio(BGM_TRACK_URLS.tet_remix);
          if (this.bgmEnabled && !this.muted) {
            this.bgmAudio.play().catch(() => {});
          }
        }
      });
    }
    if (this.bgmAudioSrc !== url) {
      this.bgmAudioSrc = url;
      this.bgmAudio.src = url;
      this.bgmAudio.load();
    }
    return this.bgmAudio;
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
    const target = this.getTargetBgmGain();

    if (this.bgmAudio) {
      if (this.bgmVolumeTimer) {
        clearInterval(this.bgmVolumeTimer);
        this.bgmVolumeTimer = null;
      }
      const startVol = Number.isFinite(this.bgmAudio.volume) ? this.bgmAudio.volume : target;
      const diff = target - startVol;
      if (Math.abs(diff) < 0.015) {
        this.bgmAudio.volume = target;
      } else {
        let step = 0;
        const steps = 9;
        this.bgmVolumeTimer = setInterval(() => {
          step += 1;
          if (!this.bgmAudio || step >= steps) {
            if (this.bgmAudio) this.bgmAudio.volume = target;
            clearInterval(this.bgmVolumeTimer);
            this.bgmVolumeTimer = null;
            return;
          }
          this.bgmAudio.volume = Math.max(0, Math.min(1, startVol + (diff * step) / steps));
        }, 25);
      }
    }

    if (this.ready && this.bgmGain) {
      try {
        this.bgmGain.gain.rampTo(target * 0.85, 0.25);
      } catch {}
    }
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
    if (this.ready) return;
    if (typeof window.Tone === 'undefined') {
      // Tone.js loads in the background so a slow CDN never delays the stage.
      document.getElementById('toneScript')?.addEventListener('load', () => this.init(), { once: true });
      return;
    }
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

      const brassFilter = new Tone.Filter(1900, 'lowpass').connect(this.sfxGain);
      this.brass = new Tone.PolySynth(Tone.Synth, {
        oscillator: { type: 'sawtooth' },
        envelope: { attack: 0.02, decay: 0.12, sustain: 0.5, release: 0.22 }
      }).connect(brassFilter);
      this.brass.volume.value = -17;

      this.gong = new Tone.MetalSynth({
        envelope: { attack: 0.004, decay: 3.2, release: 1.6 },
        harmonicity: 3.1, modulationIndex: 20, resonance: 1200, octaves: 1.2
      }).connect(this.sfxGain);
      this.gong.volume.value = -20;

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
          if (!this.bgmEnabled || this.muted || !this.bgmPlaying || this.resolveBgmUrl() !== null) return;
          const barStep = step % 16;

          if (barStep % 4 === 0 || barStep === 14 || barStep === 15) {
            const kickPitch = barStep >= 14 ? 'G1' : 'C1';
            bgmKick.triggerAttackRelease(kickPitch, '16n', time, barStep >= 14 ? 0.72 : 0.95);
          }

          if (barStep === 4 || barStep === 12 || step === 30 || step === 62) {
            bgmSnare.triggerAttackRelease('16n', time, 0.8);
          }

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
      if (this.bgmEnabled && !this.muted && this.resolveBgmUrl() === null) {
        this.startBgm();
      }
    } catch {
      // Ignore autoplay blocks until next user gesture
    }
  }

  startBgm() {
    if (this.muted || !this.bgmEnabled) return;

    const url = this.resolveBgmUrl();
    if (url) {
      try { this.bgmSequence?.stop(); } catch {}
      const audio = this.ensureBgmAudio(url);
      this.applyBgmVolume();
      this.bgmPlaying = true;
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            this.bgmNeedsGesture = false;
          })
          .catch(() => {
            this.bgmNeedsGesture = true;
          });
      }
      return;
    }

    if (this.bgmAudio) {
      try { this.bgmAudio.pause(); } catch {}
    }
    if (!this.ready) {
      this.init();
      return;
    }
    if (!this.bgmSequence || this.bgmPlaying) return;
    try {
      const Tone = window.Tone;
      Tone.Transport.bpm.value = 132;
      if (Tone.Transport.state !== 'started') {
        Tone.Transport.start();
      }
      this.bgmSequence.start(0);
      this.bgmPlaying = true;
      this.bgmNeedsGesture = false;
      this.applyBgmVolume();
    } catch {}
  }

  stopBgm() {
    this.bgmPlaying = false;
    this.bgmNeedsGesture = false;
    if (this.bgmAudio) {
      try { this.bgmAudio.pause(); } catch {}
    }
    try {
      this.bgmSequence?.stop();
    } catch {}
  }

  unlockIfNeeded() {
    if (this.muted) return;
    const usesSynthBgm = this.bgmEnabled && this.resolveBgmUrl() === null;
    if ((this.enabled || usesSynthBgm) && !this.ready) {
      this.init();
    } else if (this.enabled || usesSynthBgm) {
      try {
        const ctx = window.Tone?.context;
        if (ctx && ctx.state === 'suspended') {
          ctx.resume?.().catch(() => {});
        }
      } catch {}
    }

    if (this.bgmEnabled && !this.muted && (this.bgmNeedsGesture || !this.bgmPlaying || this.bgmAudio?.paused)) {
      this.startBgm();
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) {
      this.stopBgm();
    } else if (this.bgmEnabled) {
      this.startBgm();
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
      this.startBgm();
    } else {
      this.stopBgm();
    }
    return this.bgmEnabled;
  }

  setBgmTrack(track, customUrl = undefined) {
    const nextTrack = track || 'tet_remix';
    const nextCustom = customUrl !== undefined ? String(customUrl || '').trim() : this.bgmCustomUrl;
    const changed = nextTrack !== this.bgmTrack || nextCustom !== this.bgmCustomUrl;
    this.bgmTrack = nextTrack;
    this.bgmCustomUrl = nextCustom;
    if (changed && this.bgmEnabled && !this.muted) {
      this.bgmPlaying = false;
      this.startBgm();
    }
  }

  toggle() {
    return this.setEnabled(!this.enabled);
  }

  canPlay() {
    return this.enabled && !this.muted && this.ready && typeof window.Tone !== 'undefined';
  }

  /** Plays a named cue; unknown names stay silent. */
  play(name) {
    if (!name || !this.canPlay()) return;
    const now = performance.now();
    if (now - (this.lastPlayed[name] ?? -1e9) < (CUE_GAPS[name] ?? 0)) return;
    this.lastPlayed[name] = now;
    if (name === 'lion') this.playLionDrum();
    else if (name === 'boss') this.playBossAlert();
    else if (name === 'firework') this.playFirework();
    else {
      try { CUES[name]?.(this, window.Tone.now()); } catch {}
    }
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
