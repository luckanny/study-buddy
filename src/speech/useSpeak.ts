import { useCallback } from 'react';
import { speak, stopSpeak } from './speak';

interface UseSpeakOptions {
  rate?: number;
  onDegrade?: () => void;
}

/**
 * React hook for speech synthesis
 * Returns speak and stop functions bound to the speech module
 * 
 * Usage:
 * const { speak, stopSpeak } = useSpeak({ rate: 1.0 });
 * 
 * All speak calls should happen inside click handlers (convention)
 * because iOS requires user gesture for first speech.
 */
export function useSpeak(opts: UseSpeakOptions = {}) {
  const speakWithOpts = useCallback((text: string, speakOpts?: UseSpeakOptions) => {
    return speak(text, { ...opts, ...speakOpts });
  }, [opts]);

  const stop = useCallback(() => {
    stopSpeak();
  }, []);

  return {
    speak: speakWithOpts,
    stopSpeak: stop,
  };
}
