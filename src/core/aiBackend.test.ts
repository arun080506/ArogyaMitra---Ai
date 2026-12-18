import { describe, expect, it } from 'vitest';
import {
  normalizeAudioMimeType,
  parseStructuredAssistantJson,
  resolveAiConfig,
} from '../../server/aiAssistant.js';

describe('resolveAiConfig', () => {
  it('reports unconfigured when no API keys are present', () => {
    const config = resolveAiConfig({});
    expect(config.configured).toBe(false);
    expect(config.provider).toBeNull();
    expect(config.availableProviders).toEqual([]);
  });

  it('selects gemini automatically when GEMINI_API_KEY is set', () => {
    const config = resolveAiConfig({ GEMINI_API_KEY: 'test-gemini-key' });
    expect(config.configured).toBe(true);
    expect(config.provider).toBe('gemini');
    expect(config.geminiModel).toBe('gemini-3.5-flash-lite');
    expect(config.availableProviders).toEqual(['gemini']);
  });

  it('selects openai automatically when only OPENAI_API_KEY is set', () => {
    const config = resolveAiConfig({ OPENAI_API_KEY: 'test-openai-key' });
    expect(config.configured).toBe(true);
    expect(config.provider).toBe('openai');
    expect(config.availableProviders).toEqual(['openai']);
  });

  it('honors AI_PROVIDER override when both keys are present', () => {
    const config = resolveAiConfig({
      GEMINI_API_KEY: 'g-key',
      OPENAI_API_KEY: 'o-key',
      AI_PROVIDER: 'openai',
    });
    expect(config.provider).toBe('openai');
    expect(config.availableProviders).toEqual(['gemini', 'openai']);
  });
});

describe('parseStructuredAssistantJson', () => {
  it('parses markdown-fenced JSON responses cleanly', () => {
    const parsed = parseStructuredAssistantJson(
      '```json\n{"category":"REFER_NOW","transcript":"Bleeding in pregnancy","message":"Urgent referral needed.","details":["Go to nearest hospital immediately."],"sources":[]}\n```',
      undefined,
    );
    expect(parsed.category).toBe('REFER_NOW');
    expect(parsed.transcript).toBe('Bleeding in pregnancy');
    expect(parsed.message).toBe('A possible urgent warning sign was reported. Arrange immediate assessment at the nearest health facility.');
    expect(parsed.details).toEqual(['Do not delay referral while using this assistant. Follow the local emergency pathway.']);
    expect(parsed.sources).toEqual([]);
  });

  it('falls back safely when model output is plain text', () => {
    const parsed = parseStructuredAssistantJson('Drink clean ORS water.\nWash hands first.', 'How to make ORS');
    expect(parsed.category).toBe('REFUSE');
    expect(parsed.message).toBe('I could not verify a safe structured response.');
    expect(parsed.details).toEqual(['Please use the source-linked Protocol Library or contact an ANM, Medical Officer, or doctor.']);
    expect(parsed.transcript).toBe('How to make ORS');
  });
});

describe('normalizeAudioMimeType', () => {
  it('strips codec parameters and defaults non-audio strings', () => {
    expect(normalizeAudioMimeType('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(normalizeAudioMimeType('invalid/type')).toBe('audio/webm');
  });
});
