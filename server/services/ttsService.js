import { GoogleGenAI } from '@google/genai';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

export const EDGE_VOICES = {
  hoaimy: {
    voice: 'vi-VN-HoaiMyNeural',
    baseRate: 0,
    label: 'Nữ HoaiMy (mặc định)',
    shortTag: 'NỮ HOAIMY'
  },
  hoaimy_slow: {
    voice: 'vi-VN-HoaiMyNeural',
    baseRate: -12,
    label: 'Nữ HoaiMy chậm rãi',
    shortTag: 'HOAIMY CHẬM'
  },
  namminh: {
    voice: 'vi-VN-NamMinhNeural',
    baseRate: 0,
    label: 'Nam NamMinh trầm ấm',
    shortTag: 'NAM NAMMINH'
  },
  ava: {
    voice: 'en-US-AvaMultilingualNeural',
    baseRate: 0,
    label: 'Nữ Ava (đa ngôn ngữ, tự nhiên)',
    shortTag: 'NỮ AVA'
  },
  emma: {
    voice: 'en-US-EmmaMultilingualNeural',
    baseRate: 0,
    label: 'Nữ Emma (đa ngôn ngữ, mềm)',
    shortTag: 'NỮ EMMA'
  }
};

const GEMINI_VOICES = new Set(['Fenrir', 'Puck', 'Aoede', 'Kore', 'Sulafat']);

const MOOD_STYLES = {
  excited: 'Vietnamese, lively and enthusiastic TikTok livestream MC',
  dramatic: 'Vietnamese, urgent, dramatic and comedic',
  sarcastic: 'Vietnamese, playful, witty and teasing',
  celebrate: 'Vietnamese, joyful and celebratory Lunar New Year countdown'
};

const CLASSIC_MOOD_PREFIX = {
  excited: 'Đọc bằng tiếng Việt tự nhiên, sôi nổi như MC livestream TikTok chuyên nghiệp: ',
  dramatic: 'Đọc bằng tiếng Việt giọng gấp gáp, kịch tính và hài hước: ',
  sarcastic: 'Đọc bằng tiếng Việt giọng cà khịa vui nhộn, nhấn nhá dí dỏm: ',
  celebrate: 'Đọc bằng tiếng Việt giọng vỡ òa hân hoan chúc mừng năm mới: '
};

const EDGE_MOOD_RATE_DELTA = {
  excited: 5,
  dramatic: 8,
  sarcastic: 3,
  celebrate: 4
};

let clientInstance = null;
let cachedKey = '';
let inFlightCount = 0;
const MAX_CONCURRENT_TTS = 6;
const MAX_TTS_CACHE = 40;
const ttsAudioCache = new Map();

function getCachedTts(key) {
  if (!ttsAudioCache.has(key)) return null;
  const val = ttsAudioCache.get(key);
  ttsAudioCache.delete(key);
  ttsAudioCache.set(key, val);
  return val;
}

function setCachedTts(key, value) {
  if (!value?.ok) return;
  if (ttsAudioCache.has(key)) ttsAudioCache.delete(key);
  ttsAudioCache.set(key, value);
  while (ttsAudioCache.size > MAX_TTS_CACHE) {
    const oldestKey = ttsAudioCache.keys().next().value;
    ttsAudioCache.delete(oldestKey);
  }
}

function getApiKey() {
  return String(process.env.GEMINI_API_KEY || '').trim();
}

function getModelName() {
  return String(process.env.GEMINI_TTS_MODEL || 'gemini-3.8-flash-tts').trim();
}

function getClient() {
  const apiKey = getApiKey();
  if (!apiKey) return null;
  if (!clientInstance || cachedKey !== apiKey) {
    clientInstance = new GoogleGenAI({
      apiKey,
      httpOptions: { apiVersion: 'v1beta' }
    });
    cachedKey = apiKey;
  }
  return clientInstance;
}

function normalizeVietnameseTtsText(rawText) {
  let out = String(rawText || '')
    .replace(/[\p{Extended_Pictographic}\uFE0F]/gu, ' ')
    .replace(/\b(\d{1,2}):00\b/g, '$1 giờ')
    .replace(/(\d+)\s*%/g, '$1 phần trăm')
    .replace(/\bKPI\b/gi, 'ca pê i')
    .replace(/\bHP\b/g, 'máu')
    .replace(/\bVIP\b/gi, 'víp')
    .replace(/([A-Za-z0-9])_([A-Za-z0-9])/g, '$1 $2')
    .replace(/_/g, ' ')
    .replace(/([A-Za-z0-9])\.([A-Za-z]{2,})/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim();
  return out.slice(0, 240);
}

function escapeXmlForSsml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function splitTextForGoogleTts(text, maxLen = 175) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxLen) return [clean];

  const chunks = [];
  const clauses = clean.split(/(?<=[.!?…,;:])\s+/);
  let buf = '';

  const pushWordChunks = (segment) => {
    const words = segment.split(/\s+/).filter(Boolean);
    let cur = '';
    for (const w of words) {
      if (w.length > maxLen) {
        if (cur) {
          chunks.push(cur);
          cur = '';
        }
        for (let i = 0; i < w.length; i += maxLen) {
          chunks.push(w.slice(i, i + maxLen));
        }
        continue;
      }
      const next = cur ? `${cur} ${w}` : w;
      if (next.length > maxLen) {
        chunks.push(cur);
        cur = w;
      } else {
        cur = next;
      }
    }
    if (cur) chunks.push(cur);
  };

  for (const clause of clauses) {
    if (!clause) continue;
    if (clause.length > maxLen) {
      if (buf) {
        chunks.push(buf);
        buf = '';
      }
      pushWordChunks(clause);
      continue;
    }
    const next = buf ? `${buf} ${clause}` : clause;
    if (next.length > maxLen) {
      chunks.push(buf);
      buf = clause;
    } else {
      buf = next;
    }
  }
  if (buf) chunks.push(buf);
  return chunks.filter(Boolean);
}

async function synthesizeGoogleViSpeech(cleanText, labelTag = 'GOOGLE VIỆT (FREE)') {
  const chunks = splitTextForGoogleTts(cleanText, 175);
  if (chunks.length === 0) {
    throw new Error('Empty text for Google TTS');
  }

  const buffers = [];
  for (const chunk of chunks) {
    const url = `https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=vi&q=${encodeURIComponent(chunk)}`;
    const res = await fetch(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
        Referer: 'https://translate.google.com/'
      },
      signal: AbortSignal.timeout(8000)
    });
    if (!res.ok) {
      throw new Error(`Google TTS HTTP ${res.status}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    if (!buf || buf.length === 0) {
      throw new Error('Empty Google TTS chunk');
    }
    buffers.push(buf);
  }

  const fullBuf = Buffer.concat(buffers);
  if (!fullBuf || fullBuf.length === 0) {
    throw new Error('Empty Google TTS buffer');
  }

  return {
    ok: true,
    status: 200,
    audioBase64: fullBuf.toString('base64'),
    mimeType: 'audio/mpeg',
    engine: 'google_free',
    model: 'google-translate-vi',
    voiceName: 'gtts_vi',
    voiceLabel: labelTag
  };
}

export function isGeminiConfigured() {
  return Boolean(getApiKey());
}

export function isTtsConfigured() {
  return true;
}

export function getTtsConfigInfo() {
  return {
    configured: true,
    edgeReady: true,
    googleFreeReady: true,
    backupVoice: 'gtts_vi',
    geminiConfigured: isGeminiConfigured(),
    model: getModelName(),
    defaultVoice: 'hoaimy',
    edgeVoices: [
      ...Object.entries(EDGE_VOICES).map(([id, v]) => ({ id, label: v.label })),
      { id: 'gtts_vi', label: 'Nữ Google Tiếng Việt (Miễn phí - Dự phòng ổn định)' }
    ],
    geminiVoices: Array.from(GEMINI_VOICES)
  };
}

async function synthesizeEdgeOnce(cleanText, voice, rateStr) {
  const tts = new MsEdgeTTS({ connectionTimeoutMs: 7000, synthesisTimeoutMs: 9000 });
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXmlForSsml(cleanText), { rate: rateStr });
    const chunks = [];
    for await (const chunk of audioStream) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);
    if (!buffer || buffer.length === 0) {
      throw new Error('Empty Edge TTS audio buffer');
    }
    return buffer;
  } finally {
    try { tts.close(); } catch {}
  }
}

async function synthesizeEdgeSpeech(cleanText, voiceKey, mood) {
  const cfg = EDGE_VOICES[voiceKey] || EDGE_VOICES.hoaimy;
  const delta = voiceKey === 'hoaimy_slow' ? 0 : (EDGE_MOOD_RATE_DELTA[mood] || 0);
  const ratePct = Math.max(-40, Math.min(40, cfg.baseRate + delta));
  const rateStr = `${ratePct >= 0 ? '+' : ''}${ratePct}%`;

  let lastErr = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const buffer = await synthesizeEdgeOnce(cleanText, cfg.voice, rateStr);
      return {
        ok: true,
        status: 200,
        audioBase64: buffer.toString('base64'),
        mimeType: 'audio/mpeg',
        engine: 'edge',
        model: 'msedge-neural',
        voiceName: voiceKey,
        voiceLabel: cfg.shortTag
      };
    } catch (err) {
      lastErr = err;
      if (attempt < 2) {
        await new Promise((r) => setTimeout(r, 250 * (attempt + 1)));
      }
    }
  }
  throw lastErr || new Error('Edge TTS failed');
}

async function synthesizeGeminiSpeech(cleanText, voiceName, mood) {
  const client = getClient();
  if (!client) {
    throw new Error('GEMINI_API_KEY chưa được cấu hình');
  }

  const safeMood = Object.hasOwn(MOOD_STYLES, mood) ? mood : 'excited';
  const model = getModelName();

  if (model.includes('2.5')) {
    const prefix = CLASSIC_MOOD_PREFIX[safeMood] || CLASSIC_MOOD_PREFIX.excited;
    const resp = await client.models.generateContent({
      model,
      contents: [{ role: 'user', parts: [{ text: prefix + cleanText }] }],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName }
          }
        }
      }
    });
    const inline = resp?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
    if (!inline?.data) {
      throw new Error('No audio returned from Gemini 2.5 TTS');
    }
    return {
      ok: true,
      status: 200,
      audioBase64: inline.data,
      mimeType: inline.mimeType || 'audio/L16;rate=24000',
      engine: 'gemini',
      model,
      voiceName,
      voiceLabel: `GEMINI • ${voiceName.toUpperCase()}`
    };
  }

  const interaction = await client.interactions.create({
    model,
    input: [
      {
        type: 'user_input',
        content: [
          {
            type: 'text',
            text: cleanText,
            annotations: [
              {
                type: 'speech_metadata',
                style: MOOD_STYLES[safeMood]
              }
            ]
          }
        ]
      }
    ],
    response_format: { type: 'audio' },
    generation_config: {
      speech_config: [{ voice: voiceName }]
    }
  });

  const audioBlock =
    interaction?.output_audio?.data
      ? interaction.output_audio
      : Array.isArray(interaction?.outputs)
        ? [...interaction.outputs].reverse().find((o) => o?.type === 'audio' && o?.data)
        : null;

  if (!audioBlock?.data) {
    throw new Error('No audio returned from Gemini TTS');
  }

  return {
    ok: true,
    status: 200,
    audioBase64: audioBlock.data,
    mimeType: audioBlock.mime_type || 'audio/wav',
    engine: 'gemini',
    model,
    voiceName,
    voiceLabel: `GEMINI • ${voiceName.toUpperCase()}`
  };
}

export async function synthesizeSpeech({ text, voiceName = 'hoaimy', mood = 'excited' } = {}) {
  const rawClean = String(text || '').trim().slice(0, 240);
  if (!rawClean) {
    return { ok: false, status: 400, fallback: false, reason: 'Empty text' };
  }

  const spokenText = normalizeVietnameseTtsText(rawClean) || rawClean;
  const cacheKey = `${voiceName}|${mood}|${spokenText}`;
  const cached = getCachedTts(cacheKey);
  if (cached) {
    return cached;
  }

  if (inFlightCount >= MAX_CONCURRENT_TTS) {
    return { ok: false, status: 429, fallback: true, reason: 'TTS queue busy' };
  }

  inFlightCount += 1;
  try {
    let result = null;

    // 1. Free Google Vietnamese TTS (explicitly selected)
    if (voiceName === 'gtts_vi') {
      try {
        result = await synthesizeGoogleViSpeech(spokenText, 'GOOGLE VIỆT (FREE)');
      } catch (gErr) {
        console.warn('[tts] Google Vietnamese TTS failed, trying HoaiMy:', gErr?.message);
        try {
          result = await synthesizeEdgeSpeech(spokenText, 'hoaimy', mood);
        } catch (eErr) {
          return {
            ok: false,
            status: 502,
            fallback: true,
            reason: eErr?.message || gErr?.message || 'Google & Edge TTS failed'
          };
        }
      }
      setCachedTts(cacheKey, result);
      return result;
    }

    // 2. Edge Neural Voices (HoaiMy, NamMinh, Ava, Emma) -> auto-backup Google Tiếng Việt (miễn phí)
    if (Object.hasOwn(EDGE_VOICES, voiceName)) {
      try {
        result = await synthesizeEdgeSpeech(spokenText, voiceName, mood);
        setCachedTts(cacheKey, result);
        return result;
      } catch (err) {
        console.warn(`[tts] Edge TTS (${voiceName}) failed, falling back to Google Vietnamese:`, err?.message);
        try {
          result = await synthesizeGoogleViSpeech(spokenText, 'GOOGLE VIỆT (BACKUP)');
          setCachedTts(cacheKey, result);
          return result;
        } catch (gErr) {
          return {
            ok: false,
            status: 502,
            fallback: true,
            reason: gErr?.message || err?.message || 'Edge & Google TTS error'
          };
        }
      }
    }

    // 3. Gemini Voices (if selected & configured; fallback Edge HoaiMy -> Google Tiếng Việt)
    if (GEMINI_VOICES.has(voiceName)) {
      if (isGeminiConfigured()) {
        try {
          result = await synthesizeGeminiSpeech(spokenText, voiceName, mood);
          setCachedTts(cacheKey, result);
          return result;
        } catch (err) {
          console.warn('[tts] Gemini TTS failed, falling back to HoaiMyNeural:', err?.message);
        }
      }
      try {
        result = await synthesizeEdgeSpeech(spokenText, 'hoaimy', mood);
        setCachedTts(cacheKey, result);
        return result;
      } catch (edgeErr) {
        console.warn('[tts] Edge backup failed, falling back to Google Vietnamese:', edgeErr?.message);
        try {
          result = await synthesizeGoogleViSpeech(spokenText, 'GOOGLE VIỆT (BACKUP)');
          setCachedTts(cacheKey, result);
          return result;
        } catch (gErr) {
          return {
            ok: false,
            status: 502,
            fallback: true,
            reason: gErr?.message || edgeErr?.message || 'TTS fallback failed'
          };
        }
      }
    }

    // 4. Unknown voice -> default HoaiMy -> Google Tiếng Việt
    try {
      result = await synthesizeEdgeSpeech(spokenText, 'hoaimy', mood);
      setCachedTts(cacheKey, result);
      return result;
    } catch (err) {
      try {
        result = await synthesizeGoogleViSpeech(spokenText, 'GOOGLE VIỆT (BACKUP)');
        setCachedTts(cacheKey, result);
        return result;
      } catch (gErr) {
        return {
          ok: false,
          status: 502,
          fallback: true,
          reason: gErr?.message || err?.message || 'Edge & Google TTS error'
        };
      }
    }
  } finally {
    inFlightCount = Math.max(0, inFlightCount - 1);
  }
}
