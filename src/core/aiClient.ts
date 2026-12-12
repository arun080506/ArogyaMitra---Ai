import type { AssistantResult, ChatMessage } from '../types';
import type { VoiceLang } from './voice';

export interface AiStatus {
  reachable: boolean;
  configured: boolean;
  provider: 'gemini' | 'openai' | null;
  availableProviders: ('gemini' | 'openai')[];
}

export class AiBackendError extends Error {
  code?: string;
  status: number;

  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export async function fetchAiStatus(): Promise<AiStatus> {
  try {
    const response = await fetch('/api/assistant/status', { cache: 'no-store' });
    if (!response.ok) {
      return { reachable: false, configured: false, provider: null, availableProviders: [] };
    }
    const data = (await response.json()) as Partial<AiStatus>;
    return {
      reachable: true,
      configured: Boolean(data.configured),
      provider: data.provider ?? null,
      availableProviders: Array.isArray(data.availableProviders) ? data.availableProviders : [],
    };
  } catch {
    return { reachable: false, configured: false, provider: null, availableProviders: [] };
  }
}

export interface AskAiPayload {
  question?: string;
  audioBase64?: string;
  mimeType?: string;
  language: VoiceLang;
  history: Pick<ChatMessage, 'role' | 'text'>[];
}

export async function askAiAssistant(payload: AskAiPayload): Promise<AssistantResult> {
  let response: Response;
  try {
    response = await fetch('/api/assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AiBackendError(
      'Could not reach the ArogyaMitra AI server. Start it with `npm run server` and try again.',
      0,
      'SERVER_UNREACHABLE',
    );
  }

  const data = (await response.json().catch(() => ({}))) as Partial<AssistantResult> & {
    error?: string;
    code?: string;
  };

  if (!response.ok) {
    throw new AiBackendError(
      data.error || `AI request failed with HTTP ${response.status}.`,
      response.status,
      data.code,
    );
  }

  return {
    category: data.category ?? 'ANSWER',
    message: data.message ?? 'Response received.',
    details: Array.isArray(data.details) ? data.details : [],
    sources: Array.isArray(data.sources) ? data.sources : [],
    matchedRules: Array.isArray(data.matchedRules) ? data.matchedRules : [],
    dangerCheckMs: typeof data.dangerCheckMs === 'number' ? data.dangerCheckMs : 0,
    totalMs: typeof data.totalMs === 'number' ? data.totalMs : 0,
    transcript: typeof data.transcript === 'string' ? data.transcript : undefined,
    provider: data.provider,
  };
}
