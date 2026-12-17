import type { AssistantResult } from '../types';

export type VoiceLang = 'en-IN' | 'en-US' | 'hi-IN';

export type OnDeviceSpeechAvailability = 'available' | 'downloadable' | 'downloading' | 'unavailable';

export interface OnDeviceSpeechRecognition {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: {
    results: ArrayLike<{
      isFinal: boolean;
      0: { transcript: string };
    }>;
  }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export interface OnDeviceSpeechRecognitionConstructor {
  new (options: { lang: string; processLocally: true }): OnDeviceSpeechRecognition;
  available: (options: { langs: string[]; processLocally: true }) => Promise<OnDeviceSpeechAvailability>;
}

export const VOICE_LANGUAGES: readonly { code: VoiceLang; label: string }[] = [
  { code: 'en-IN', label: 'English (India)' },
  { code: 'en-US', label: 'English (US)' },
  { code: 'hi-IN', label: 'Hindi (India)' },
];

const PREFERRED_AUDIO_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/ogg;codecs=opus',
  'audio/mp4',
];

/** Checks whether browser SpeechSynthesis playback is available. */
export function isSpeechSynthesisSupported(
  host: unknown = typeof window !== 'undefined' ? window : undefined,
): boolean {
  if (!host || typeof host !== 'object') return false;
  const candidate = host as {
    speechSynthesis?: { speak?: unknown; cancel?: unknown };
    SpeechSynthesisUtterance?: unknown;
  };
  return (
    typeof candidate.speechSynthesis?.speak === 'function' &&
    typeof candidate.speechSynthesis?.cancel === 'function' &&
    typeof candidate.SpeechSynthesisUtterance === 'function'
  );
}

/** Checks whether standard microphone capture via MediaDevices + MediaRecorder is supported. */
export function isMicrophoneRecordingSupported(
  host: unknown = typeof window !== 'undefined' ? window : undefined,
): boolean {
  if (!host || typeof host !== 'object') return false;
  const candidate = host as {
    navigator?: { mediaDevices?: { getUserMedia?: unknown } };
    MediaRecorder?: unknown;
  };
  return (
    typeof candidate.navigator?.mediaDevices?.getUserMedia === 'function' &&
    typeof candidate.MediaRecorder === 'function'
  );
}

/** Returns the browser's on-device speech recognizer when it is available. */
export function getOnDeviceSpeechRecognition(
  host: unknown = typeof window !== 'undefined' ? window : undefined,
): OnDeviceSpeechRecognitionConstructor | null {
  if (!host || typeof host !== 'object') return null;
  const candidate = host as {
    SpeechRecognition?: OnDeviceSpeechRecognitionConstructor;
  };
  const ctor = candidate.SpeechRecognition;
  return typeof ctor === 'function' && typeof ctor.available === 'function' ? ctor : null;
}

/** Picks the best supported audio MIME type for MediaRecorder. */
export function pickRecorderMimeType(
  recorderCtor: { isTypeSupported?: (mimeType: string) => boolean } | undefined =
    typeof MediaRecorder !== 'undefined' ? MediaRecorder : undefined,
): string {
  if (!recorderCtor || typeof recorderCtor.isTypeSupported !== 'function') return '';
  return PREFERRED_AUDIO_TYPES.find((type) => recorderCtor.isTypeSupported!(type)) ?? '';
}

/** Converts an audio Blob into a raw base64 string (without data URL prefix). */
export function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIndex = result.indexOf(',');
      if (commaIndex === -1) {
        reject(new Error('Could not encode recorded audio.'));
        return;
      }
      resolve(result.slice(commaIndex + 1));
    };
    reader.onerror = () => reject(new Error('Could not read recorded audio.'));
    reader.readAsDataURL(blob);
  });
}

/** Formats an assistant response into natural sentences for speech playback. */
export function buildSpokenResponse(result: AssistantResult): string {
  const parts = [result.message, ...result.details]
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => (/[.!?]$/.test(part) ? part : `${part}.`));

  if (parts.length === 0) return '';
  const prefix = result.category === 'REFER_NOW' ? 'Urgent alert. ' : '';
  return `${prefix}${parts.join(' ')}`;
}

/** Maps MediaDevices / MediaRecorder errors to clear user guidance. */
export function describeMicrophoneError(error: unknown): string {
  const name = error && typeof error === 'object' && 'name' in error ? String(error.name) : '';
  switch (name) {
    case 'NotAllowedError':
    case 'PermissionDeniedError':
      return 'Microphone permission was denied. Allow microphone access in your browser settings and try again.';
    case 'NotFoundError':
    case 'DevicesNotFoundError':
      return 'No microphone was found on this device.';
    case 'NotReadableError':
    case 'TrackStartError':
      return 'Your microphone is currently busy in another app. Close it and try again.';
    case 'SecurityError':
      return 'Microphone access requires localhost or HTTPS.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Could not start microphone recording. Please try again or type your question.';
  }
}
