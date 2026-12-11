import { GoogleGenAI } from '@google/genai';

const ALLOWED_VOICES = new Set(['Fenrir', 'Puck', 'Aoede', 'Kore', 'Sulafat']);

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

let clientInstance = null;
let cachedKey = '';
let inFlightCount = 0;
const MAX_CONCURRENT_TTS = 2;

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

export function isTtsConfigured() {
  return Boolean(getApiKey());
}

export function getTtsConfigInfo() {
  return {
    configured: isTtsConfigured(),
    model: getModelName(),
    voices: Array.from(ALLOWED_VOICES)
  };
}

export async function synthesizeSpeech({ text, voiceName = 'Fenrir', mood = 'excited' } = {}) {
  const cleanText = String(text || '').trim().slice(0, 240);
  if (!cleanText) {
    return { ok: false, status: 400, fallback: false, reason: 'Empty text' };
  }

  const client = getClient();
  if (!client) {
    return { ok: false, status: 503, fallback: true, reason: 'GEMINI_API_KEY chưa được cấu hình trong .env' };
  }

  if (inFlightCount >= MAX_CONCURRENT_TTS) {
    return { ok: false, status: 429, fallback: true, reason: 'TTS queue busy' };
  }

  const safeVoice = ALLOWED_VOICES.has(voiceName) ? voiceName : 'Fenrir';
  const safeMood = Object.hasOwn(MOOD_STYLES, mood) ? mood : 'excited';
  const model = getModelName();

  inFlightCount += 1;
  try {
    // Support classic 2.5 preview TTS via generateContent if explicitly configured
    if (model.includes('2.5')) {
      const prefix = CLASSIC_MOOD_PREFIX[safeMood] || CLASSIC_MOOD_PREFIX.excited;
      const resp = await client.models.generateContent({
        model,
        contents: [{ role: 'user', parts: [{ text: prefix + cleanText }] }],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: safeVoice }
            }
          }
        }
      });
      const inline = resp?.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (!inline?.data) {
        return { ok: false, status: 502, fallback: true, reason: 'No audio returned from Gemini 2.5 TTS' };
      }
      return {
        ok: true,
        status: 200,
        audioBase64: inline.data,
        mimeType: inline.mimeType || 'audio/L16;rate=24000',
        model,
        voiceName: safeVoice
      };
    }

    // Modern Gemini 3.8 TTS via Interactions API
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
        speech_config: [{ voice: safeVoice }]
      }
    });

    const audioBlock =
      interaction?.output_audio?.data
        ? interaction.output_audio
        : Array.isArray(interaction?.outputs)
          ? [...interaction.outputs].reverse().find((o) => o?.type === 'audio' && o?.data)
          : null;

    if (!audioBlock?.data) {
      return { ok: false, status: 502, fallback: true, reason: 'No audio returned from Gemini TTS' };
    }

    return {
      ok: true,
      status: 200,
      audioBase64: audioBlock.data,
      mimeType: audioBlock.mime_type || 'audio/wav',
      model,
      voiceName: safeVoice
    };
  } catch (err) {
    return {
      ok: false,
      status: 502,
      fallback: true,
      reason: err?.message || 'Gemini TTS error'
    };
  } finally {
    inFlightCount = Math.max(0, inFlightCount - 1);
  }
}
