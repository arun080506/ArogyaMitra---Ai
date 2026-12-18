import { describe, expect, it } from 'vitest';
import { generateAiAssistantReply, parseStructuredAssistantJson } from './aiAssistant.js';

describe('parseStructuredAssistantJson', () => {
  it('does not expose model-written treatment details for a refusal', () => {
    const result = parseStructuredAssistantJson(JSON.stringify({
      category: 'REFUSE',
      message: 'Give this medicine at 5 mg.',
      details: ['Take one tablet now.'],
      sources: [{ document: 'Invented guideline', section: 'Fake source' }],
    }));

    expect(result.category).toBe('REFUSE');
    expect(result.details.join(' ')).not.toContain('tablet');
    expect(result.sources).toEqual([]);
  });

  it('uses fixed referral guidance instead of model-written treatment instructions', () => {
    const result = parseStructuredAssistantJson(JSON.stringify({
      category: 'REFER_NOW',
      message: 'Try home treatment first.',
      details: ['Wait and observe.'],
    }));

    expect(result.category).toBe('REFER_NOW');
    expect(result.message).toContain('immediate assessment');
    expect(result.details.join(' ')).toContain('Do not delay referral');
  });

  it('refuses malformed JSON instead of showing unverified free text as an answer', () => {
    const result = parseStructuredAssistantJson('Here is a treatment plan.');
    expect(result.category).toBe('REFUSE');
    expect(result.message).toContain('could not verify');
    expect(result.sources).toEqual([]);
  });

  it('does not display model-generated citations for an answer', () => {
    const result = parseStructuredAssistantJson(JSON.stringify({
      category: 'ANSWER',
      message: 'General education.',
      details: ['Use age-appropriate play and responsive caregiving.'],
      sources: [{ document: 'Invented source', section: 'Invented section' }],
    }));

    expect(result.category).toBe('ANSWER');
    expect(result.sources).toEqual([]);
  });
});

describe('generateAiAssistantReply input validation', () => {
  it('rejects questions above the application character limit before calling a provider', async () => {
    await expect(
      generateAiAssistantReply({ question: 'x'.repeat(501) }, { GEMINI_API_KEY: 'test-key' }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });

  it('rejects malformed audio payloads before calling a provider', async () => {
    await expect(
      generateAiAssistantReply({ audioBase64: 'not base64!' }, { GEMINI_API_KEY: 'test-key' }),
    ).rejects.toMatchObject({ code: 'INVALID_INPUT' });
  });
});
