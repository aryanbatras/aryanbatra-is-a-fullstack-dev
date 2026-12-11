import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Browser voice: dictation through SpeechRecognition, replies through
 * speechSynthesis. Both are optional; every app still works by typing when
 * the browser has neither.
 */

type RecognitionResult = {
  isFinal: boolean;
  0: { transcript: string };
};

type RecognitionEvent = {
  resultIndex: number;
  results: { length: number } & Record<number, RecognitionResult>;
};

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: RecognitionEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

type RecognitionConstructor = new () => SpeechRecognitionLike;

interface VoiceOptions {
  /** Recognition language, e.g. en-IN or en-US. */
  lang?: string;
  /** Keep listening after a final phrase instead of stopping. */
  continuous?: boolean;
}

const getRecognition = (): RecognitionConstructor | undefined => {
  if (typeof window === "undefined") return undefined;
  const w = window as unknown as {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition;
};

export function useVoice(onFinal: (text: string) => void, options: VoiceOptions = {}) {
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interim, setInterim] = useState("");
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const canDictate =
    typeof window !== "undefined" && Boolean(getRecognition());
  const supported =
    typeof window !== "undefined" &&
    (canDictate ||
      Boolean((window as unknown as { speechSynthesis?: unknown }).speechSynthesis));

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      window.speechSynthesis?.cancel();
    };
  }, []);

  const start = useCallback(() => {
    const Recognition = getRecognition();
    if (!Recognition) return;
    recognitionRef.current?.stop();
    const { lang = "en-IN", continuous = false } = optionsRef.current;
    const recognition = new Recognition();
    recognition.lang = lang;
    recognition.interimResults = true;
    recognition.continuous = continuous;
    recognition.onresult = (event) => {
      let transcript = "";
      let final = false;
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
        if (event.results[i].isFinal) final = true;
      }
      if (!final) {
        setInterim(transcript);
        return;
      }
      setInterim("");
      if (transcript.trim()) onFinalRef.current(transcript.trim());
      if (!continuous) setListening(false);
    };
    recognition.onerror = () => {
      setListening(false);
      setInterim("");
    };
    recognition.onend = () => {
      setListening(false);
      setInterim("");
    };
    recognitionRef.current = recognition;
    setInterim("");
    setListening(true);
    try {
      recognition.start();
    } catch {
      setListening(false);
    }
  }, []);

  const stop = useCallback(() => {
    recognitionRef.current?.stop();
    setListening(false);
  }, []);

  const speak = useCallback((text: string) => {
    if (typeof window === "undefined" || !window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text.replace(/[*_`#]/g, ""));
    utterance.rate = 1.02;
    utterance.pitch = 0.98;
    const voice = window.speechSynthesis
      .getVoices()
      .find((v) => /en-IN|en-GB|Samantha|Google UK English/i.test(v.name + v.lang));
    if (voice) utterance.voice = voice;
    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);
    utterance.onerror = () => setSpeaking(false);
    window.speechSynthesis.speak(utterance);
  }, []);

  const silence = useCallback(() => {
    window.speechSynthesis?.cancel();
    setSpeaking(false);
  }, []);

  return {
    listening,
    speaking,
    interim,
    supported,
    canDictate,
    start,
    stop,
    speak,
    silence,
  };
}
