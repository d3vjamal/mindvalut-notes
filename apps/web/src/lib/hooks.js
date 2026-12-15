import { messages } from './uiErrors';
import { useState, useCallback, useRef } from 'react';
import { useAction } from 'convex/react';
import { api } from '@convex/_generated/api';

export const VOICE_LANGS = [
  { code: 'auto', label: 'Auto', bcp: '' },
  { code: 'en', label: 'English', bcp: 'en-US' },
  { code: 'bn', label: 'বাংলা', bcp: 'bn-BD' },
  { code: 'hi', label: 'हिन्दी', bcp: 'hi-IN' },
  { code: 'ar', label: 'العربية', bcp: 'ar-SA' },
];

export function useVoiceDictation(onResult, lang = 'auto') {
  const [isListening, setIsListening] = useState(false);
  const [detectedLang, setDetectedLang] = useState(null);
  const recognitionRef = useRef(null);

  const toggleListening = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in this browser.');
      return;
    }

    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognitionRef.current = recognition;
    recognition.continuous = true;
    recognition.interimResults = true;

    // If auto, try all 4 langs by leaving lang empty (browser picks) or use a broad locale
    const selected = VOICE_LANGS.find(l => l.code === lang);
    recognition.lang = selected?.bcp || '';

    recognition.onstart = () => setIsListening(true);
    recognition.onend = () => setIsListening(false);
    recognition.onerror = () => setIsListening(false);

    recognition.onresult = (event) => {
      let finalTranscript = '';
      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        }
      }
      if (finalTranscript) {
        // Detect language from transcript characters
        const detected = detectLang(finalTranscript);
        setDetectedLang(detected);
        onResult(finalTranscript, detected);
      }
    };
    recognition.start();
  }, [isListening, onResult, lang]);

  return { isListening, toggleListening, detectedLang };
}

function detectLang(text) {
  if (/[\u0600-\u06FF]/.test(text)) return 'ar';
  if (/[\u0980-\u09FF]/.test(text)) return 'bn';
  if (/[\u0900-\u097F]/.test(text)) return 'hi';
  return 'en';
}

// Triggers grammar check after user completes a sentence (ends with . ! ?)
// Debounces 1.5s after last keystroke on a sentence-ending character
export function useGrammarCheck() {
  const [suggestion, setSuggestion] = useState(null);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState(null);
  const timerRef = useRef(null);
  const lastCheckedRef = useRef('');
  const checkAction = useAction(api.grammar.check);

  const check = useCallback((htmlContent) => {
    const text = htmlContent.replace(/<[^>]+>/g, '').trim();
    if (!text || !/[.!?]$/.test(text) || text === lastCheckedRef.current) return;

    clearTimeout(timerRef.current);
    setSuggestion(null);
    setError(null);
    setChecking(true);
    timerRef.current = setTimeout(async () => {
      lastCheckedRef.current = text;
      try {
        const data = await checkAction({ text });
        if (data.hasErrors) setSuggestion(data);
      } catch {
        lastCheckedRef.current = '';
        setError(messages.grammar);
      } finally {
        setChecking(false);
      }
    }, 1500);
  }, [checkAction]);

  const dismiss = useCallback(() => { setSuggestion(null); setError(null); }, []);

  return { suggestion, checking, check, dismiss, error };
}
