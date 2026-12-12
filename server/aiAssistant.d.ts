import type { AssistantResult } from '../src/types';

export interface AiConfig {
  configured: boolean;
  provider: 'gemini' | 'openai' | null;
  availableProviders: ('gemini' | 'openai')[];
  geminiKey: string;
  openaiKey: string;
  geminiModel: string;
  openaiModel: string;
  openaiTranscribeModel: string;
}

export function resolveAiConfig(env?: Record<string, string | undefined>): AiConfig;

export function normalizeAudioMimeType(mimeType?: string): string;

export function parseStructuredAssistantJson(
  rawText: string,
  fallbackTranscript?: string,
): Pick<AssistantResult, 'category' | 'message' | 'details' | 'sources' | 'transcript'>;

export function generateAiAssistantReply(
  payload: Record<string, unknown>,
  env?: Record<string, string | undefined>,
): Promise<AssistantResult>;
