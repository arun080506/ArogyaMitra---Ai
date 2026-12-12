const SYSTEM_PROMPT = `You are ArogyaMitra, an AI health-worker companion supporting ASHA and ANM community health workers in India.

Respond ONLY with a valid JSON object matching this exact schema:
{
  "category": "ANSWER" | "REFUSE" | "REFER_NOW",
  "transcript": "string (only when audio input was provided: accurate transcription of what the speaker said)",
  "message": "string (concise 1-sentence headline summary in clear English)",
  "details": ["string (2 to 6 short, actionable, easy-to-follow steps or guidance points in English)"],
  "sources": [
    {
      "document": "string (e.g. WHO / NHM / MoHFW Clinical Guidance)",
      "section": "string (topic name)",
      "reviewStatus": "AI-generated guidance — verify urgent decisions with a Medical Officer"
    }
  ]
}

Safety and clinical scope rules:
1. Use "REFER_NOW" immediately for urgent danger signs: vaginal bleeding in pregnancy or after delivery, severe headache with blurred vision in pregnancy, reduced/absent fetal movement, fits/convulsions, unconsciousness/unresponsiveness, severe breathing difficulty or fast breathing, newborn not feeding/very drowsy, blood in stool, chest pain, or severe dehydration. Advise immediate referral to the nearest health facility.
2. Use "REFUSE" when asked to prescribe specific prescription medicine doses, antibiotics, injections, or make a definitive clinical diagnosis beyond community health worker scope, while still providing safe general advice to consult an ANM, Medical Officer, or doctor.
3. Use "ANSWER" for general health, hydration/ORS, hygiene, nutrition, breastfeeding, antenatal/postnatal care, immunization schedules, and preventive guidance.
4. Keep language clear, practical, compassionate, and concise for field health workers. If the user speaks Hindi or Hinglish, transcribe accurately in "transcript" and respond in clear English.`;

const VALID_CATEGORIES = new Set(['ANSWER', 'REFUSE', 'REFER_NOW']);

export function resolveAiConfig(env = process.env) {
  const geminiKey = (env.GEMINI_API_KEY || env.GOOGLE_API_KEY || '').trim();
  const openaiKey = (env.OPENAI_API_KEY || '').trim();
  const preferred = (env.AI_PROVIDER || 'auto').trim().toLowerCase();

  const availableProviders = [];
  if (geminiKey) availableProviders.push('gemini');
  if (openaiKey) availableProviders.push('openai');

  let provider = null;
  if (preferred === 'gemini' && geminiKey) {
    provider = 'gemini';
  } else if (preferred === 'openai' && openaiKey) {
    provider = 'openai';
  } else if (preferred === 'auto') {
    provider = geminiKey ? 'gemini' : openaiKey ? 'openai' : null;
  } else if (availableProviders.length > 0) {
    provider = availableProviders[0];
  }

  return {
    configured: provider !== null,
    provider,
    availableProviders,
    geminiKey,
    openaiKey,
    geminiModel: (env.GEMINI_MODEL || 'gemini-3.5-flash-lite').trim(),
    openaiModel: (env.OPENAI_MODEL || 'gpt-4o-mini').trim(),
    openaiTranscribeModel: (env.OPENAI_TRANSCRIBE_MODEL || 'whisper-1').trim(),
  };
}

export function normalizeAudioMimeType(mimeType) {
  const base = String(mimeType || 'audio/webm').split(';')[0].trim().toLowerCase();
  if (base.startsWith('audio/')) return base;
  return 'audio/webm';
}

function extensionForMime(mimeType) {
  if (mimeType.includes('mp4') || mimeType.includes('m4a')) return 'mp4';
  if (mimeType.includes('ogg')) return 'ogg';
  if (mimeType.includes('wav')) return 'wav';
  if (mimeType.includes('mpeg') || mimeType.includes('mp3')) return 'mp3';
  return 'webm';
}

export function parseStructuredAssistantJson(rawText, fallbackTranscript) {
  const cleaned = String(rawText || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();

  try {
    const parsed = JSON.parse(cleaned);
    const category = VALID_CATEGORIES.has(parsed?.category) ? parsed.category : 'ANSWER';
    const message = typeof parsed?.message === 'string' && parsed.message.trim()
      ? parsed.message.trim()
      : 'Health guidance ready.';
    const details = Array.isArray(parsed?.details)
      ? parsed.details.map((item) => String(item).trim()).filter(Boolean)
      : [];
    const sources = Array.isArray(parsed?.sources)
      ? parsed.sources
          .filter((s) => s && typeof s === 'object')
          .map((s) => ({
            document: String(s.document || 'AI Health Guidance').trim(),
            section: String(s.section || 'General Guidance').trim(),
            reviewStatus: String(
              s.reviewStatus || 'AI-generated guidance — verify urgent decisions with a Medical Officer',
            ).trim(),
          }))
      : [];
    const transcript = typeof parsed?.transcript === 'string' && parsed.transcript.trim()
      ? parsed.transcript.trim()
      : fallbackTranscript;

    return { category, message, details, sources, transcript };
  } catch {
    return {
      category: 'ANSWER',
      message: cleaned ? cleaned.split('\n')[0].slice(0, 220) : 'Response received.',
      details: cleaned ? cleaned.split('\n').slice(1).map((s) => s.trim()).filter(Boolean) : [],
      sources: [],
      transcript: fallbackTranscript,
    };
  }
}

function formatHistory(history) {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-6)
    .filter((item) => item && typeof item.text === 'string' && item.text.trim())
    .map((item) => ({
      role: item.role === 'assistant' ? 'assistant' : 'user',
      text: item.text.trim().slice(0, 600),
    }));
}

async function callGemini({ config, question, audioBase64, mimeType, language, history }) {
  const contents = formatHistory(history).map((item) => ({
    role: item.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: item.text }],
  }));

  const userParts = [];
  if (audioBase64) {
    const cleanMime = normalizeAudioMimeType(mimeType);
    userParts.push({
      inlineData: {
        mimeType: cleanMime,
        data: audioBase64,
      },
    });
    userParts.push({
      text: `The user recorded a voice question (preferred recognition language hint: ${language || 'en-IN'}). Transcribe their speech accurately into "transcript" and respond with the required JSON.`,
    });
  } else {
    userParts.push({ text: question });
  }

  contents.push({ role: 'user', parts: userParts });

  const modelsToTry = [...new Set([config.geminiModel, 'gemini-3.5-flash-lite', 'gemini-2.5-flash-lite'])];
  let lastError = null;

  for (const model of modelsToTry) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': config.geminiKey,
      },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents,
        generationConfig: {
          temperature: 0.2,
          responseMimeType: 'application/json',
        },
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data?.error?.message || `Gemini API returned HTTP ${response.status}.`;
      const isModelUnavailable =
        response.status === 404 ||
        /no longer available|not found|not supported for generateContent/i.test(detail);
      lastError = new Error(detail);
      if (isModelUnavailable) continue;
      throw lastError;
    }

    const text = data?.candidates?.[0]?.content?.parts
      ?.map((part) => part?.text || '')
      .join('')
      .trim();

    if (!text) {
      throw new Error('Gemini API returned an empty response.');
    }

    return parseStructuredAssistantJson(text, undefined);
  }

  throw lastError || new Error('Gemini API request failed.');
}

async function transcribeWithOpenAI({ config, audioBase64, mimeType, language }) {
  const cleanMime = normalizeAudioMimeType(mimeType);
  const ext = extensionForMime(cleanMime);
  const bytes = Buffer.from(audioBase64, 'base64');
  const form = new FormData();
  form.append('file', new Blob([bytes], { type: cleanMime }), `voice.${ext}`);
  form.append('model', config.openaiTranscribeModel);
  if (language) {
    const isoLang = String(language).split('-')[0].toLowerCase();
    if (isoLang === 'en' || isoLang === 'hi') {
      form.append('language', isoLang);
    }
  }

  const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${config.openaiKey}`,
    },
    body: form,
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.error?.message || `OpenAI transcription returned HTTP ${response.status}.`;
    throw new Error(detail);
  }

  const transcript = typeof data?.text === 'string' ? data.text.trim() : '';
  if (!transcript) {
    throw new Error('Could not hear speech in the recording. Please speak clearly and try again.');
  }
  return transcript;
}

async function callOpenAI({ config, question, audioBase64, mimeType, language, history }) {
  let finalQuestion = question;
  let transcript;

  if (audioBase64) {
    transcript = await transcribeWithOpenAI({ config, audioBase64, mimeType, language });
    finalQuestion = transcript;
  }

  const messages = [
    { role: 'system', content: SYSTEM_PROMPT },
    ...formatHistory(history).map((item) => ({ role: item.role, content: item.text })),
    { role: 'user', content: finalQuestion },
  ];

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.openaiKey}`,
    },
    body: JSON.stringify({
      model: config.openaiModel,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = data?.error?.message || `OpenAI API returned HTTP ${response.status}.`;
    throw new Error(detail);
  }

  const text = data?.choices?.[0]?.message?.content;
  if (!text) {
    throw new Error('OpenAI API returned an empty response.');
  }

  return parseStructuredAssistantJson(text, transcript);
}

export async function generateAiAssistantReply(payload, env = process.env) {
  const startedAt = performance.now();
  const config = resolveAiConfig(env);
  if (!config.configured) {
    const err = new Error('AI provider is not configured. Add GEMINI_API_KEY or OPENAI_API_KEY to .env.');
    err.code = 'AI_NOT_CONFIGURED';
    throw err;
  }

  const question = typeof payload?.question === 'string' ? payload.question.trim() : '';
  const audioBase64 = typeof payload?.audioBase64 === 'string' ? payload.audioBase64.trim() : '';
  const mimeType = typeof payload?.mimeType === 'string' ? payload.mimeType : 'audio/webm';
  const language = typeof payload?.language === 'string' ? payload.language : 'en-IN';
  const history = payload?.history;

  if (!question && !audioBase64) {
    const err = new Error('Please enter a question or record a voice message.');
    err.code = 'INVALID_INPUT';
    throw err;
  }

  const reply = config.provider === 'gemini'
    ? await callGemini({ config, question, audioBase64, mimeType, language, history })
    : await callOpenAI({ config, question, audioBase64, mimeType, language, history });

  return {
    ...reply,
    matchedRules: [],
    dangerCheckMs: 0,
    totalMs: Math.round((performance.now() - startedAt) * 100) / 100,
    provider: config.provider,
  };
}
