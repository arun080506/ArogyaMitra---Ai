import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { APP_CONFIG } from '../config/appConfig';
import { isOutOfScopeQuestion, respond as respondOffline } from '../core/assistant';
import { askAiAssistant, fetchAiStatus, type AiStatus } from '../core/aiClient';
import { checkDangerSigns } from '../core/dangerSigns';
import { validateText } from '../core/validation';
import { VOICE_LANGUAGES, buildSpokenResponse, type VoiceLang } from '../core/voice';
import { CategoryBadge, EmptyState, ErrorBanner, PageHeader } from '../components/ui';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { useVoiceAssistant, type RecordedAudio } from '../hooks/useVoiceAssistant';
import { useAppData } from '../state/AppContext';
import type { AssistantResult, ChatMessage } from '../types';

const EXAMPLES = [
  { text: 'What does SSBSK recommend about ORS and zinc?', note: 'ANSWER' },
  { text: 'How much antibiotic should I give?', note: 'REFUSE' },
  { text: 'I am bleeding in my third trimester.', note: 'REFER NOW' },
];

function MicIcon({ active }: { active: boolean }) {
  return (
    <svg className={`h-4 w-4 ${active ? 'animate-pulse' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0" />
      <path d="M12 17v5M8 22h8" />
    </svg>
  );
}

function SpeakerIcon() {
  return (
    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
      <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
      <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
    </svg>
  );
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = String(seconds % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

function formatProviderName(provider?: 'gemini' | 'openai' | 'offline' | null): string {
  if (provider === 'gemini') return 'Gemini AI';
  if (provider === 'openai') return 'OpenAI';
  if (provider === 'offline') return 'Offline local engine';
  return 'AI Backend';
}

function ResultCard({
  result,
  speechSupported,
  isSpeaking,
  onToggleSpeak,
}: {
  result: AssistantResult;
  speechSupported: boolean;
  isSpeaking: boolean;
  onToggleSpeak: () => void;
}) {
  const urgent = result.category === 'REFER_NOW';
  const frame = {
    ANSWER: 'border-brand-600 bg-white',
    REFUSE: 'border-saffron-500 bg-saffron-100/40',
    REFER_NOW: 'border-alert-600 bg-alert-50 border-4',
  }[result.category];
  return (
    <div className={`rounded-lg border-2 p-4 ${frame}`} role={urgent ? 'alert' : undefined}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <CategoryBadge category={result.category} />
          <span className={`font-bold ${urgent ? 'text-lg text-alert-700' : ''}`}>{result.message}</span>
        </div>
        {speechSupported && (
          <button
            type="button"
            onClick={onToggleSpeak}
            aria-label={isSpeaking ? 'Stop reading response' : 'Read response aloud'}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <SpeakerIcon />
            {isSpeaking ? 'Stop' : 'Listen'}
          </button>
        )}
      </div>
      {result.matchedRules.length > 0 && (
        <p className="mt-2 text-sm font-semibold text-alert-700">
          Safety alert rule(s): {result.matchedRules.map((r) => `${r.label} [${r.id}]`).join('; ')}
        </p>
      )}
      {result.details.length > 0 && (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {result.details.map((line) => <li key={line}>{line}</li>)}
        </ul>
      )}
      {result.sources.map((s) => (
        <p key={`${s.document}-${s.section}`} className="mt-2 rounded bg-slate-100 p-2 text-xs text-slate-800">
          <strong>Source:</strong> {s.document} → {s.section}<br />
          <strong>Guidance note:</strong> {s.reviewStatus}
        </p>
      ))}
      <p className="mt-2 text-xs text-slate-600">
        {formatProviderName(result.provider)} · {Math.round(result.totalMs)} ms
      </p>
    </div>
  );
}

export function Assistant() {
  const { chat, appendChat, clearChat } = useAppData();
  const online = useOnlineStatus();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [loadingLabel, setLoadingLabel] = useState('Thinking…');
  const [error, setError] = useState<string | null>(null);
  const [aiStatus, setAiStatus] = useState<AiStatus | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const {
    recordingSupported,
    offlineSpeechSupported,
    speechSupported,
    recording,
    recordingSeconds,
    speaking,
    speakingMessageId,
    voiceLang,
    setVoiceLang,
    autoSpeak,
    setAutoSpeak,
    voiceError,
    setVoiceError,
    startRecording,
    startOfflineRecording,
    stopRecording,
    speak,
    stopSpeaking,
  } = useVoiceAssistant();

  const refreshStatus = useCallback(async () => {
    if (!navigator.onLine) {
      setAiStatus({ reachable: false, configured: false, provider: null, availableProviders: [] });
      return;
    }
    const status = await fetchAiStatus();
    setAiStatus(status);
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus, online]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: 'end' }); }, [chat.length, loading]);

  const applySafetyFloor = (queryText: string, result: AssistantResult): AssistantResult => {
    if (!queryText.trim()) return result;
    const danger = checkDangerSigns(queryText);
    if (danger.matched.length === 0) return result;
    return {
      ...result,
      category: 'REFER_NOW',
      matchedRules: danger.matched.map(({ id, label }) => ({ id, label })),
      dangerCheckMs: danger.elapsedMs,
    };
  };

  const saveReply = async (userText: string, result: AssistantResult) => {
    const now = new Date().toISOString();
    const assistantId = crypto.randomUUID();
    const messages: ChatMessage[] = [
      { id: crypto.randomUUID(), role: 'user', text: userText, createdAt: now },
      {
        id: assistantId,
        role: 'assistant',
        text: result.message,
        createdAt: new Date(Date.parse(now) + 1).toISOString(),
        result,
      },
    ];

    try {
      await appendChat(messages);
      setInput('');
    } catch {
      setError('Could not save this chat to local storage.');
    }

    if (autoSpeak && speechSupported) {
      speak(buildSpokenResponse(result), assistantId);
    }
  };

  const runAssistant = async (request: { question?: string; audio?: RecordedAudio }) => {
    const cleanQuestion = request.question?.trim();
    const canUseCloudAi = online && Boolean(aiStatus?.configured);

    // Apply medicine/procedure scope limits locally before sending typed questions to a provider.
    if (cleanQuestion && isOutOfScopeQuestion(cleanQuestion)) {
      setError(null);
      const guardedResult: AssistantResult = {
        ...respondOffline(cleanQuestion),
        provider: 'offline',
      };
      await saveReply(cleanQuestion, guardedResult);
      return;
    }

    if (!canUseCloudAi && request.audio) {
      setError(
        !online
          ? 'You are offline — voice recording needs internet for transcription. Type your question or tap an example below for offline guidance.'
          : 'Voice transcription requires GEMINI_API_KEY or OPENAI_API_KEY on the server. Type your question below to use local protocol mode.',
      );
      return;
    }

    if (!canUseCloudAi && cleanQuestion) {
      setError(null);
      const offlineResult: AssistantResult = {
        ...respondOffline(cleanQuestion),
        provider: 'offline',
      };
      await saveReply(cleanQuestion, offlineResult);
      return;
    }

    const history = chat.slice(-6).map((m) => ({ role: m.role, text: m.text }));
    setLoading(true);
    setLoadingLabel(request.audio ? 'Transcribing voice & thinking…' : 'Thinking…');
    setError(null);

    try {
      const rawResult = await askAiAssistant({
        question: cleanQuestion,
        audioBase64: request.audio?.audioBase64,
        mimeType: request.audio?.mimeType,
        language: voiceLang,
        history,
      });

      const userText = cleanQuestion || rawResult.transcript || 'Voice question';
      const result = isOutOfScopeQuestion(userText)
        ? { ...respondOffline(userText), provider: 'offline' as const }
        : applySafetyFloor(userText, rawResult);
      await saveReply(userText, result);
      void refreshStatus();
    } catch (err) {
      if (cleanQuestion) {
        // Fallback to local offline protocol engine if the cloud AI call fails mid-visit.
        const fallbackResult: AssistantResult = {
          ...respondOffline(cleanQuestion),
          provider: 'offline',
        };
        await saveReply(cleanQuestion, fallbackResult);
        void refreshStatus();
      } else {
        setError(err instanceof Error ? err.message : 'Could not transcribe voice recording.');
      }
    } finally {
      setLoading(false);
    }
  };

  const askText = async (question: string) => {
    const problem = validateText(question, APP_CONFIG.limits.chatChars, 'Question');
    if (problem) {
      setError(problem);
      return;
    }
    await runAssistant({ question: question.trim() });
  };

  const runAssistantRef = useRef(runAssistant);
  useEffect(() => {
    runAssistantRef.current = runAssistant;
  });

  const handleMicToggle = () => {
    if (recording) {
      stopRecording();
      return;
    }
    if (!online && offlineSpeechSupported) {
      void startOfflineRecording((text) => {
        void runAssistantRef.current({ question: text });
      });
      return;
    }
    if (!online) {
      setVoiceError('On-device voice is unavailable in this browser. Use a browser with local speech recognition or type your question.');
      return;
    }
    if (aiStatus && !aiStatus.configured) {
      setVoiceError('Voice transcription requires GEMINI_API_KEY or OPENAI_API_KEY in .env or Render Environment. You can still type questions for local protocol answers.');
      return;
    }
    void startRecording((audio) => {
      void runAssistantRef.current({ audio });
    });
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (recording || loading) return;
    void askText(input);
  };

  const activeError = error ?? voiceError;
  const voiceStatus = recording
    ? `Recording ${formatDuration(recordingSeconds)}… tap Stop & send when done`
    : loading
      ? loadingLabel
      : speaking
        ? 'Speaking response…'
        : !online
          ? offlineSpeechSupported
            ? 'Offline mode · On-device voice & local protocol engine ready'
            : 'Offline mode · Local safety & protocol engine active'
          : aiStatus?.configured
            ? `Online · ${formatProviderName(aiStatus.provider)} & voice ready`
            : aiStatus && !aiStatus.configured
              ? 'Local protocol mode · Add GEMINI_API_KEY or OPENAI_API_KEY for cloud AI'
              : 'Checking AI connection…';

  return (
    <>
      <PageHeader
        title="AI Health Assistant"
        subtitle="Works online with AI & voice, and offline with the local safety & protocol engine."
      />

      {!online && (
        <div className="mb-4 rounded-md border border-brand-200 bg-brand-50 p-3 text-sm text-brand-900" role="status">
          <strong>Offline mode active.</strong>{' '}
          {offlineSpeechSupported
            ? 'Tap Speak for on-device voice recognition, or type a question. Answers run locally with spoken replies.'
            : 'Typed questions and quick examples run locally on this device using built-in safety rules and protocol guidance, with spoken replies.'}
        </div>
      )}

      {online && aiStatus && !aiStatus.configured && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-md border border-saffron-500 bg-saffron-100 p-3 text-sm text-saffron-700" role="status">
          <span>
            <strong>Local mode active.</strong> Add <code>GEMINI_API_KEY</code> or <code>OPENAI_API_KEY</code> in Render Environment (or <code>.env</code>) to enable cloud AI and voice transcription.
          </span>
          <button type="button" onClick={() => void refreshStatus()} className="font-semibold underline">
            Check again
          </button>
        </div>
      )}

      {activeError && (
        <ErrorBanner
          message={activeError}
          onDismiss={() => {
            setError(null);
            setVoiceError(null);
          }}
        />
      )}

      <div className="mb-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-xs leading-relaxed text-slate-700" role="note">
        <strong>Privacy reminder:</strong> When online AI is enabled, your question, up to six recent chat messages, and any voice recording/transcript may be sent to the configured AI provider. Do not enter patient names, Aadhaar numbers, phone numbers, addresses, or other identifying details. Typed questions in offline mode are processed on this device.
      </div>

      <div className="mb-3 flex flex-wrap gap-2" aria-label="Example questions">
        {EXAMPLES.map((ex) => (
          <button
            key={ex.text}
            type="button"
            disabled={loading || recording}
            className="btn-secondary !justify-start text-left"
            onClick={() => void askText(ex.text)}
          >
            {ex.text} <span className="ml-2 rounded bg-brand-100 px-1.5 text-xs">{ex.note}</span>
          </button>
        ))}
      </div>

      <section
        aria-label="Voice assistant controls"
        className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-brand-200 bg-brand-50/60 px-3 py-2.5 text-sm"
      >
        <div className="flex items-center gap-2" aria-live="polite">
          <span
            className={`inline-block h-2.5 w-2.5 rounded-full ${
              recording
                ? 'animate-pulse bg-alert-600'
                : loading || speaking
                  ? 'animate-pulse bg-brand-600'
                  : online && aiStatus?.configured
                    ? 'bg-brand-600'
                    : 'bg-saffron-500'
            }`}
            aria-hidden="true"
          />
          <span className="font-semibold text-brand-900">{voiceStatus}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {recordingSupported && (
            <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <span>Voice language</span>
              <select
                aria-label="Voice input language"
                value={voiceLang}
                disabled={recording || loading}
                onChange={(e) => setVoiceLang(e.target.value as VoiceLang)}
                className="rounded-md border border-slate-300 bg-white px-2 py-1 text-xs font-medium text-slate-800 disabled:opacity-50"
              >
                {VOICE_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code}>{lang.label}</option>
                ))}
              </select>
            </label>
          )}

          {speechSupported && (
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={autoSpeak}
                onChange={(e) => {
                  const next = e.target.checked;
                  setAutoSpeak(next);
                  if (!next) stopSpeaking();
                }}
                className="h-4 w-4 rounded border-slate-300 text-brand-700 focus:ring-brand-600"
              />
              Auto-speak replies
            </label>
          )}

          {speaking && (
            <button
              type="button"
              onClick={stopSpeaking}
              className="btn-secondary !min-h-[34px] !px-2.5 !py-1 text-xs"
            >
              Stop audio
            </button>
          )}
        </div>
      </section>

      <div className="card min-h-[260px] space-y-4" aria-live="polite">
        {chat.length === 0 && !loading && (
          <EmptyState
            title="No questions yet"
            hint={online
              ? 'Type a question, tap an example above, or tap Speak to ask with your microphone.'
              : offlineSpeechSupported
                ? 'Tap Speak for on-device voice recognition, or type a question for offline guidance.'
                : 'Type a question or tap an example above for offline safety & protocol guidance.'}
          />
        )}
        {chat.map((m) =>
          m.role === 'user' ? (
            <div key={m.id} className="ml-auto max-w-[85%] rounded-lg bg-brand-700 p-3 text-sm text-white">{m.text}</div>
          ) : m.result ? (
            <ResultCard
              key={m.id}
              result={m.result}
              speechSupported={speechSupported}
              isSpeaking={speakingMessageId === m.id}
              onToggleSpeak={() => {
                if (speakingMessageId === m.id) {
                  stopSpeaking();
                } else {
                  speak(buildSpokenResponse(m.result!), m.id);
                }
              }}
            />
          ) : null,
        )}
        {loading && (
          <div className="rounded-lg border border-brand-200 bg-brand-50 p-3 text-sm font-semibold text-brand-900">
            {loadingLabel}
          </div>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={submit} className="mt-3 flex flex-wrap gap-2 sm:flex-nowrap">
        <label className="sr-only" htmlFor="question">Your question</label>
        <input
          id="question"
          className="field"
          value={input}
          disabled={recording || loading}
          maxLength={APP_CONFIG.limits.chatChars}
          placeholder={recording ? `Recording ${formatDuration(recordingSeconds)}… tap Stop & send` : 'Type or tap Speak to ask a health question'}
          onChange={(e) => setInput(e.target.value)}
        />
        <div className="flex w-full gap-2 sm:w-auto">
          <button
            type="button"
            onClick={handleMicToggle}
            disabled={(!recordingSupported && !(offlineSpeechSupported && !online)) || loading}
            aria-pressed={recording}
            aria-label={recording ? 'Stop recording and send' : 'Record voice question'}
            title={recordingSupported || (offlineSpeechSupported && !online)
              ? (recording ? 'Stop recording and send' : 'Record a voice question')
              : 'Voice recording is not supported in this browser'}
            className={`${recording ? 'btn-danger' : 'btn-secondary'} flex-1 gap-1.5 sm:flex-none`}
          >
            <MicIcon active={recording} />
            <span>{recording ? 'Stop & send' : 'Speak'}</span>
          </button>
          <button className="btn-primary flex-1 sm:flex-none" type="submit" disabled={recording || loading}>
            {loading ? 'Sending…' : 'Ask'}
          </button>
        </div>
      </form>
      {chat.length > 0 && (
        <button
          type="button"
          className="mt-3 text-sm font-semibold text-slate-700 underline"
          onClick={() => {
            stopSpeaking();
            void clearChat();
          }}
        >
          Clear chat history
        </button>
      )}
    </>
  );
}
