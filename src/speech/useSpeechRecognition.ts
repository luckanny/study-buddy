import { useState, useEffect, useRef, useCallback } from 'react';

interface UseSpeechRecognitionOptions {
  commands: Record<string, () => void>;
  continuous?: boolean;
  language?: string;
}

interface UseSpeechRecognitionResult {
  isListening: boolean;
  startListening: () => void;
  stopListening: () => void;
  supported: boolean;
  lastHeard: string;
}

/**
 * Speech recognition hook for voice commands.
 * Maps spoken phrases to callback functions.
 * 
 * Usage:
 * const { isListening, startListening, supported } = useSpeechRecognition({
 *   commands: {
 *     '再读一遍': () => handleRepeat(),
 *     '写好了': () => handleWroteIt(),
 *     '对': () => handleGrade('right'),
 *     '错': () => handleGrade('wrong'),
 *   },
 *   language: 'zh-CN',
 * });
 */
export function useSpeechRecognition(options: UseSpeechRecognitionOptions): UseSpeechRecognitionResult {
  const { commands, continuous = true, language = 'zh-CN' } = options;
  const [isListening, setIsListening] = useState(false);
  const [lastHeard, setLastHeard] = useState('');
  const recognitionRef = useRef<any>(null);
  const commandsRef = useRef(commands);

  // Keep commands ref current
  useEffect(() => {
    commandsRef.current = commands;
  }, [commands]);

  // Check browser support
  const SpeechRecognition = typeof window !== 'undefined' 
    ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
    : null;
  const supported = !!SpeechRecognition;

  // Start listening
  const startListening = useCallback(() => {
    if (!SpeechRecognition || recognitionRef.current) return;

    const recognition = new SpeechRecognition();
    recognition.lang = language;
    recognition.continuous = continuous;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    recognition.onresult = (event: any) => {
      const result = event.results[event.results.length - 1];
      const alternatives = Array.from(result).map((alt: any) => alt.transcript.trim());
      
      setLastHeard(alternatives[0]);

      // Match against commands
      for (const alt of alternatives) {
        for (const [command, callback] of Object.entries(commandsRef.current)) {
          // Check if spoken text contains the command
          if (alt.includes(command)) {
            callback();
            return;
          }
        }
      }
    };

    recognition.onerror = (event: any) => {
      console.log('Speech recognition error:', event.error);
      // Don't stop on transient errors
      if (event.error === 'no-speech' || event.error === 'aborted') {
        // Continue listening
        if (continuous && recognitionRef.current) {
          try {
            recognition.start();
          } catch (e) {
            // Already started
          }
        }
      }
    };

    recognition.onend = () => {
      // Auto-restart if still supposed to be listening
      if (continuous && recognitionRef.current) {
        try {
          recognition.start();
        } catch (e) {
          // Already started or stopped
        }
      }
    };

    recognitionRef.current = recognition;

    try {
      recognition.start();
      setIsListening(true);
    } catch (e) {
      console.log('Failed to start speech recognition:', e);
    }
  }, [SpeechRecognition, continuous, language]);

  // Stop listening
  const stopListening = useCallback(() => {
    if (recognitionRef.current) {
      recognitionRef.current.continuous = false;
      recognitionRef.current.stop();
      recognitionRef.current = null;
      setIsListening(false);
    }
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.continuous = false;
        recognitionRef.current.stop();
        recognitionRef.current = null;
      }
    };
  }, []);

  return {
    isListening,
    startListening,
    stopListening,
    supported,
    lastHeard,
  };
}
