function base64ToArrayBuffer(base64) {
  const binaryStr = atob(base64);
  const len = binaryStr.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binaryStr.charCodeAt(i);
  }
  return bytes.buffer;
}

function pcmToWav(pcm16, sampleRate = 24000) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const byteRate = sampleRate * numChannels * (bitsPerSample / 8);
  const blockAlign = numChannels * (bitsPerSample / 8);
  const dataSize = pcm16.length * 2;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < pcm16.length; i++, offset += 2) {
    view.setInt16(offset, pcm16[i], true);
  }
  return new Blob([buffer], { type: 'audio/wav' });
}

export class AIVoiceController {
  constructor({ muted = false, onCaptionShow = null, onCaptionHide = null, onStatusChange = null, onSpeakingChange = null } = {}) {
    this.enabled = false;
    this.muted = Boolean(muted);
    this.voiceName = 'hoaimy';
    this.volume = 0.95;
    this.queue = [];
    this.isProcessing = false;
    this.currentAudio = null;
    this.lastSpokenAt = 0;
    this.onCaptionShow = onCaptionShow;
    this.onCaptionHide = onCaptionHide;
    this.onStatusChange = onStatusChange;
    this.onSpeakingChange = onSpeakingChange;
  }

  setVolume(pct) {
    const num = Number(pct);
    if (!Number.isFinite(num)) return;
    this.volume = Math.max(0, Math.min(1, num / 100));
    if (this.currentAudio) {
      this.currentAudio.volume = this.volume;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.muted) this.stopAll();
  }

  setVoice(voiceName) {
    if (voiceName) this.voiceName = voiceName;
  }

  setEnabled(enabled, announce = false) {
    this.enabled = Boolean(enabled);
    if (this.enabled) {
      this.onStatusChange?.('Đã kích hoạt • MC AI sẵn sàng lên sóng', true);
      if (announce) {
        this.enqueue(
          'Xin chào bà con đang có mặt trong bếp bánh chưng đêm ba mươi! Thả tim tiếp củi giữ lửa ngay nào!',
          'excited',
          true
        );
      }
    } else {
      this.stopAll();
      this.onStatusChange?.('Đang tắt • Bấm để bật giọng đọc Gemini AI', false);
    }
    return this.enabled;
  }

  toggle(announce = true) {
    return this.setEnabled(!this.enabled, announce);
  }

  stopAll() {
    this.queue = [];
    if (this.currentAudio) {
      try { this.currentAudio.pause(); } catch {}
      this.currentAudio = null;
    }
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch {}
    }
    this.isProcessing = false;
    this.onSpeakingChange?.(false);
    this.onCaptionHide?.();
  }

  enqueue(text, mood = 'excited', priority = false) {
    if (!this.enabled || !text) return;
    const now = Date.now();
    if (!priority && (now - this.lastSpokenAt < 4500 || this.queue.length >= 1)) {
      return;
    }
    if (priority) {
      this.queue = this.queue.slice(0, 1);
      this.queue.unshift({ text, mood });
    } else {
      this.queue.push({ text, mood });
    }
    if (!this.isProcessing) {
      this.processNext();
    }
  }

  async processNext() {
    if (!this.enabled || this.queue.length === 0) {
      this.isProcessing = false;
      this.onCaptionHide?.();
      if (this.enabled) {
        this.onStatusChange?.('Đang trực sóng • Chờ sự kiện mới...', true);
      }
      return;
    }

    this.isProcessing = true;
    const item = this.queue.shift();
    this.lastSpokenAt = Date.now();

    if (this.muted) {
      this.onCaptionShow?.(item.text, `GEMINI • ${this.voiceName.toUpperCase()}`);
      await new Promise((r) => setTimeout(r, 2200));
      this.processNext();
      return;
    }

    this.onStatusChange?.('Đang tạo giọng nói Gemini AI...', true);

    try {
      const { audioUrl, voiceLabel } = await this.fetchServerTTS(item.text, item.mood);
      if (!this.enabled) {
        URL.revokeObjectURL(audioUrl);
        return;
      }
      this.onStatusChange?.('MC AI đang nói trên sóng...', true);
      this.onCaptionShow?.(item.text, voiceLabel || this.voiceName.toUpperCase());
      this.onSpeakingChange?.(true);
      try {
        await this.playAudioUrl(audioUrl);
      } finally {
        this.onSpeakingChange?.(false);
        URL.revokeObjectURL(audioUrl);
      }
    } catch {
      if (this.enabled) {
        this.onStatusChange?.('Dùng giọng đọc trình duyệt (dự phòng)', true);
        this.onCaptionShow?.(item.text, 'GIỌNG DỰ PHÒNG');
        this.onSpeakingChange?.(true);
        try {
          await this.speakBrowserFallback(item.text);
        } finally {
          this.onSpeakingChange?.(false);
        }
      }
    }

    this.processNext();
  }

  async fetchServerTTS(text, mood) {
    const response = await fetch('/api/tts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        text,
        voiceName: this.voiceName,
        mood
      })
    });

    if (!response.ok) {
      throw new Error(`TTS HTTP ${response.status}`);
    }

    const result = await response.json();
    if (!result?.ok || !result?.audioBase64) {
      throw new Error(result?.reason || 'Missing audio payload');
    }

    const mimeType = String(result.mimeType || 'audio/mpeg').toLowerCase();
    const rawBuffer = base64ToArrayBuffer(result.audioBase64);

    let blob;
    if (mimeType.startsWith('audio/l16') || mimeType.includes('pcm')) {
      const rateMatch = mimeType.match(/rate=(\d+)/);
      const sampleRate = rateMatch ? parseInt(rateMatch[1], 10) : 24000;
      const pcm16 = new Int16Array(rawBuffer);
      blob = pcmToWav(pcm16, sampleRate);
    } else {
      blob = new Blob([rawBuffer], { type: mimeType });
    }
    return {
      audioUrl: URL.createObjectURL(blob),
      voiceLabel: result.voiceLabel || this.voiceName.toUpperCase()
    };
  }

  playAudioUrl(url) {
    return new Promise((resolve) => {
      const audio = new Audio(url);
      this.currentAudio = audio;
      audio.volume = this.volume;
      const done = () => {
        if (this.currentAudio === audio) this.currentAudio = null;
        resolve();
      };
      audio.onended = done;
      audio.onerror = done;
      audio.play().catch(done);
    });
  }

  speakBrowserFallback(text) {
    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        setTimeout(resolve, 1800);
        return;
      }
      try {
        const voices = window.speechSynthesis.getVoices();
        const viVoice =
          voices.find((v) => /hoaimy|namminh|google.*tiếng việt|vietnamese/i.test(`${v.name} ${v.lang}`) && v.lang.toLowerCase().startsWith('vi')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('vi'));

        // Do not read Vietnamese with an English voice when no vi voice is installed
        if (!viVoice) {
          setTimeout(resolve, 2600);
          return;
        }

        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = 'vi-VN';
        utter.rate = 1.05;
        utter.volume = this.volume;
        utter.voice = viVoice;
        utter.onend = () => resolve();
        utter.onerror = () => resolve();
        window.speechSynthesis.speak(utter);
      } catch {
        resolve();
      }
    });
  }
}
