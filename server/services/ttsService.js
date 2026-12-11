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
const MAX_CONCURRENT_TTS = 3;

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

function escapeXmlForSsml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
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
    geminiConfigured: isGeminiConfigured(),
    model: getModelName(),
    defaultVoice: 'hoaimy',
    edgeVoices: Object.entries(EDGE_VOICES).map(([id, v]) => ({ id, label: v.label })),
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
  const cleanText = String(text || '').trim().slice(0, 240);
  if (!cleanText) {
    return { ok: false, status: 400, fallback: false, reason: 'Empty text' };
  }

  if (inFlightCount >= MAX_CONCURRENT_TTS) {
    return { ok: false, status: 429, fallback: true, reason: 'TTS queue busy' };
  }

  inFlightCount += 1;
  try {
    // 1. Edge Neural Voices (HoaiMy, NamMinh, Ava, Emma)
    if (Object.hasOwn(EDGE_VOICES, voiceName)) {
      try {
        return await synthesizeEdgeSpeech(cleanText, voiceName, mood);
      } catch (err) {
        return {
          ok: false,
          status: 502,
          fallback: true,
          reason: err?.message || 'Edge TTS error'
        };
      }
    }

    // 2. Gemini Voices (if selected & configured; otherwise gracefully fall back to HoaiMy)
    if (GEMINI_VOICES.has(voiceName)) {
      if (isGeminiConfigured()) {
        try {
          return await synthesizeGeminiSpeech(cleanText, voiceName, mood);
        } catch (err) {
          console.warn('[tts] Gemini TTS failed, falling back to HoaiMyNeural:', err?.message);
        }
      }
      try {
        return await synthesizeEdgeSpeech(cleanText, 'hoaimy', mood);
      } catch (err) {
        return {
          ok: false,
          status: 502,
          fallback: true,
          reason: err?.message || 'TTS fallback failed'
        };
      }
    }

    // Unknown voice -> default HoaiMy
    try {
      return await synthesizeEdgeSpeech(cleanText, 'hoaimy', mood);
    } catch (err) {
      return {
        ok: false,
        status: 502,
        fallback: true,
        reason: err?.message || 'Edge TTS error'
      };
    }
  } finally {
    inFlightCount = Math.max(0, inFlightCount - 1);
  }
}
