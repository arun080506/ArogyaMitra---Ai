import { describe, expect, it } from 'vitest';
import type { AssistantResult } from '../types';
import {
  buildSpokenResponse,
  describeMicrophoneError,
  getOnDeviceSpeechRecognition,
  isMicrophoneRecordingSupported,
  isSpeechSynthesisSupported,
  pickRecorderMimeType,
} from './voice';

function makeResult(overrides: Partial<AssistantResult>): AssistantResult {
  return {
    category: 'ANSWER',
    message: 'Preparing ORS solution',
    details: ['Wash your hands with soap and water', 'Empty the whole packet into clean water.'],
    sources: [],
    matchedRules: [],
    dangerCheckMs: 0,
    totalMs: 120,
    ...overrides,
  };
}

describe('buildSpokenResponse', () => {
  it('formats standard answers with sentence punctuation', () => {
    const spoken = buildSpokenResponse(makeResult({}));
    expect(spoken).toBe(
      'Preparing ORS solution. Wash your hands with soap and water. Empty the whole packet into clean water.',
    );
  });

  it('prefixes urgent referral alerts clearly', () => {
    const spoken = buildSpokenResponse(
      makeResult({
        category: 'REFER_NOW',
        message: 'Possible danger sign detected. Refer to the nearest health facility now.',
        details: ['Action: refer immediately'],
      }),
    );
    expect(spoken).toBe(
      'Urgent alert. Possible danger sign detected. Refer to the nearest health facility now. Action: refer immediately.',
    );
  });

  it('returns empty string when message and details are blank', () => {
    expect(buildSpokenResponse(makeResult({ message: '   ', details: [''] }))).toBe('');
  });
});

describe('describeMicrophoneError', () => {
  it('returns actionable messages for permission, missing device, and busy mic errors', () => {
    expect(describeMicrophoneError({ name: 'NotAllowedError' })).toContain('Microphone permission');
    expect(describeMicrophoneError({ name: 'NotFoundError' })).toContain('No microphone');
    expect(describeMicrophoneError({ name: 'NotReadableError' })).toContain('busy');
  });
});

describe('browser capability detection', () => {
  it('detects MediaDevices + MediaRecorder support', () => {
    class MockRecorder {}
    expect(
      isMicrophoneRecordingSupported({
        navigator: { mediaDevices: { getUserMedia: async () => ({}) } },
        MediaRecorder: MockRecorder,
      }),
    ).toBe(true);
    expect(isMicrophoneRecordingSupported({})).toBe(false);
  });

  it('picks preferred supported recorder MIME type', () => {
    expect(
      pickRecorderMimeType({ isTypeSupported: (type) => type === 'audio/webm' }),
    ).toBe('audio/webm');
    expect(pickRecorderMimeType({ isTypeSupported: () => false })).toBe('');
  });

  it('detects speechSynthesis support safely', () => {
    class MockUtterance {}
    expect(
      isSpeechSynthesisSupported({
        speechSynthesis: { speak: () => {}, cancel: () => {} },
        SpeechSynthesisUtterance: MockUtterance,
      }),
    ).toBe(true);
    expect(isSpeechSynthesisSupported({})).toBe(false);
  });

  it('detects on-device speech recognition support', () => {
    class MockSpeechRecognition {
      static available = async () => 'available' as const;
    }
    expect(getOnDeviceSpeechRecognition({ SpeechRecognition: MockSpeechRecognition })).toBe(MockSpeechRecognition);
    expect(getOnDeviceSpeechRecognition({})).toBeNull();
  });
});
