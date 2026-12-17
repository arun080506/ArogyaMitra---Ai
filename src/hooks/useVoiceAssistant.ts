import { useCallback, useEffect, useRef, useState } from 'react';
import {
  blobToBase64,
  describeMicrophoneError,
  getOnDeviceSpeechRecognition,
  isMicrophoneRecordingSupported,
  isSpeechSynthesisSupported,
  pickRecorderMimeType,
  type OnDeviceSpeechRecognition,
  type VoiceLang,
} from '../core/voice';

export interface RecordedAudio {
  audioBase64: string;
  mimeType: string;
}

export function useVoiceAssistant() {
  const recordingSupported = isMicrophoneRecordingSupported();
  const speechSupported = isSpeechSynthesisSupported();

  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [speaking, setSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [voiceLang, setVoiceLang] = useState<VoiceLang>('en-IN');
  const [autoSpeak, setAutoSpeak] = useState(true);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const offlineSpeechSupported = getOnDeviceSpeechRecognition() !== null;

  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<BlobPart[]>([]);
  const timerRef = useRef<number | null>(null);
  const cancelledRef = useRef(false);
  const recognitionRef = useRef<OnDeviceSpeechRecognition | null>(null);

  const stopTracks = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
  }, []);

  const stopSpeaking = useCallback(() => {
    if (!isSpeechSynthesisSupported()) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
    setSpeakingMessageId(null);
  }, []);

  const speak = useCallback((text: string, messageId?: string) => {
    const clean = text.trim();
    if (!clean || !isSpeechSynthesisSupported()) return;

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(clean);
    utterance.lang = 'en-IN';
    utterance.rate = 0.98;

    const resetSpeaking = () => {
      setSpeaking(false);
      setSpeakingMessageId(null);
    };
    utterance.onstart = () => {
      setSpeaking(true);
      setSpeakingMessageId(messageId ?? null);
    };
    utterance.onend = resetSpeaking;
    utterance.onerror = resetSpeaking;

    setSpeaking(true);
    setSpeakingMessageId(messageId ?? null);
    window.speechSynthesis.speak(utterance);
  }, []);

  const startRecording = useCallback(
    async (onRecorded: (audio: RecordedAudio) => void) => {
      if (!isMicrophoneRecordingSupported()) {
        setVoiceError('Microphone recording is not supported in this browser.');
        return;
      }

      stopSpeaking();
      setVoiceError(null);
      cancelledRef.current = false;

      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        streamRef.current = stream;

        const mimeType = pickRecorderMimeType();
        const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
        const actualMime = recorder.mimeType || mimeType || 'audio/webm';
        chunksRef.current = [];

        recorder.ondataavailable = (event) => {
          if (event.data.size > 0) chunksRef.current.push(event.data);
        };

        recorder.onerror = () => {
          stopTracks();
          recorderRef.current = null;
          setRecording(false);
          setVoiceError('Microphone recording stopped unexpectedly. Please try again.');
        };

        recorder.onstop = () => {
          const chunks = chunksRef.current;
          chunksRef.current = [];
          recorderRef.current = null;
          stopTracks();
          setRecording(false);

          if (cancelledRef.current) return;

          const blob = new Blob(chunks, { type: actualMime });
          if (blob.size === 0) {
            setVoiceError('No audio was captured. Please hold Speak a moment longer and try again.');
            return;
          }

          void blobToBase64(blob)
            .then((audioBase64) => {
              onRecorded({ audioBase64, mimeType: actualMime });
            })
            .catch((err) => {
              setVoiceError(describeMicrophoneError(err));
            });
        };

        recorderRef.current = recorder;
        setRecordingSeconds(0);
        setRecording(true);
        timerRef.current = window.setInterval(() => {
          setRecordingSeconds((s) => s + 1);
        }, 1000);
        recorder.start(250);
      } catch (err) {
        stopTracks();
        setRecording(false);
        setVoiceError(describeMicrophoneError(err));
      }
    },
    [stopSpeaking, stopTracks],
  );

  const stopRecording = useCallback(() => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.stop();
      return;
    }
    const recorder = recorderRef.current;
    if (recorder && recorder.state !== 'inactive') {
      recorder.stop();
    }
  }, []);

  const startOfflineRecording = useCallback(
    async (onTranscript: (text: string) => void) => {
      const SpeechRecognition = getOnDeviceSpeechRecognition();
      if (!SpeechRecognition) {
        setVoiceError('On-device voice is not available in this browser. Use a browser with local speech recognition or type your question.');
        return;
      }

      stopSpeaking();
      setVoiceError(null);
      cancelledRef.current = false;

      try {
        const availability = await SpeechRecognition.available({
          langs: [voiceLang],
          processLocally: true,
        });
        if (availability !== 'available') {
          setVoiceError(
            availability === 'downloadable' || availability === 'downloading'
              ? 'The on-device voice language is not ready. Connect once to download it, then try offline voice again.'
              : 'On-device voice recognition is unavailable for this language.',
          );
          return;
        }

        const recognition = new SpeechRecognition({ lang: voiceLang, processLocally: true });
        recognition.continuous = false;
        recognition.interimResults = false;
        recognitionRef.current = recognition;

        let transcript = '';
        recognition.onresult = (event) => {
          for (let i = 0; i < event.results.length; i += 1) {
            const result = event.results[i];
            if (result.isFinal) transcript += result[0].transcript;
          }
        };
        recognition.onerror = (event) => {
          recognitionRef.current = null;
          cancelledRef.current = true;
          stopTracks();
          setRecording(false);
          setVoiceError(
            event.error === 'not-allowed'
              ? 'Microphone permission was denied. Allow microphone access in your browser settings and try again.'
              : 'On-device voice recognition failed. Please try again or type your question.',
          );
        };
        recognition.onend = () => {
          recognitionRef.current = null;
          stopTracks();
          setRecording(false);
          if (cancelledRef.current) return;
          const cleanTranscript = transcript.trim();
          if (!cleanTranscript) {
            setVoiceError('No speech was recognized. Please try again or type your question.');
            return;
          }
          onTranscript(cleanTranscript);
        };

        setRecordingSeconds(0);
        setRecording(true);
        timerRef.current = window.setInterval(() => {
          setRecordingSeconds((s) => s + 1);
        }, 1000);
        recognition.start();
      } catch (error) {
        recognitionRef.current = null;
        stopTracks();
        setRecording(false);
        setVoiceError(describeMicrophoneError(error));
      }
    },
    [stopSpeaking, stopTracks, voiceLang],
  );

  useEffect(() => {
    return () => {
      cancelledRef.current = true;
      const recorder = recorderRef.current;
      const recognition = recognitionRef.current;
      if (recognition) recognition.stop();
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
      stopTracks();
      if (isSpeechSynthesisSupported()) {
        window.speechSynthesis.cancel();
      }
    };
  }, [stopTracks]);

  return {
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
  };
}
