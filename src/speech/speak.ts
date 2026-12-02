/**
 * Speech synthesis wrapper for StudyBuddy
 * 
 * Provides queued speech synthesis with Chinese voice selection.
 * All speak calls should happen inside click handlers (convention)
 * because iOS requires user gesture for first speech.
 */

interface SpeakOptions {
  rate?: number;
  onDegrade?: () => void;
}

interface QueuedUtterance {
  text: string;
  opts: SpeakOptions;
  resolve: () => void;
  reject: (error: Error) => void;
}

// Internal queue for serializing utterances
let queue: QueuedUtterance[] = [];
let isSpeaking = false;

/**
 * Selects a Chinese (zh-CN) voice if available
 * Returns undefined if no zh-CN voice found (graceful degradation)
 */
export function pickZhVoice(): SpeechSynthesisVoice | undefined {
  if (!window.speechSynthesis) return undefined;
  
  const voices = window.speechSynthesis.getVoices();
  return voices.find(v => v.lang === 'zh-CN');
}

/**
 * Process the next utterance in the queue
 */
function processQueue(): void {
  if (queue.length === 0 || isSpeaking) return;
  
  const item = queue.shift();
  if (!item) return;
  
  isSpeaking = true;
  
  const utterance = new SpeechSynthesisUtterance(item.text);
  
  // Try to use Chinese voice
  const zhVoice = pickZhVoice();
  if (zhVoice) {
    utterance.voice = zhVoice;
    utterance.lang = 'zh-CN';
  } else {
    // Graceful degradation: no zh voice found
    // Still speak with default voice, but notify via onDegrade
    if (item.opts.onDegrade) {
      item.opts.onDegrade();
    }
  }
  
  // Set rate if provided
  if (item.opts.rate !== undefined) {
    utterance.rate = item.opts.rate;
  }
  
  utterance.onend = () => {
    isSpeaking = false;
    item.resolve();
    // Process next in queue
    processQueue();
  };
  
  utterance.onerror = (event) => {
    isSpeaking = false;
    item.reject(new Error(`Speech synthesis error: ${event.type}`));
    // Continue with next utterance even on error
    processQueue();
  };
  
  window.speechSynthesis.speak(utterance);
}

/**
 * Queue text for speech synthesis
 * Resolves when the utterance completes
 * Multiple calls are queued and spoken serially
 */
export function speak(text: string, opts: SpeakOptions = {}): Promise<void> {
  return new Promise((resolve, reject) => {
    queue.push({
      text,
      opts,
      resolve,
      reject,
    });
    
    // Start processing if not already speaking
    processQueue();
  });
}

/**
 * Cancel all queued and ongoing speech
 */
export function stopSpeak(): void {
  if (!window.speechSynthesis) return;
  
  window.speechSynthesis.cancel();
  
  // Clear the queue and reject all pending promises
  const pendingQueue = queue;
  queue = [];
  isSpeaking = false;
  
  pendingQueue.forEach(item => {
    item.reject(new Error('Speech cancelled'));
  });
}
