import { describe, it, expect, beforeEach, vi } from 'vitest';
import { speak, stopSpeak, pickZhVoice } from './speak';

// Mock window.speechSynthesis
const mockSpeechSynthesis = {
  speak: vi.fn(),
  cancel: vi.fn(),
  getVoices: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  addEventListener: vi.fn(),
  removeEventListener: vi.fn(),
  dispatchEvent: vi.fn(),
  paused: false,
  pending: false,
  speaking: false,
  onvoiceschanged: null,
};

// Mock SpeechSynthesisUtterance
class MockSpeechSynthesisUtterance {
  text: string;
  lang: string;
  rate: number;
  voice: SpeechSynthesisVoice | null = null;
  onend: (() => void) | null = null;
  onerror: ((event: Event) => void) | null = null;

  constructor(text: string) {
    this.text = text;
    this.lang = '';
    this.rate = 1;
  }
}

// Mock SpeechSynthesisVoice
class MockSpeechSynthesisVoice {
  lang: string;
  name: string;

  constructor(lang: string, name: string) {
    this.lang = lang;
    this.name = name;
  }
}

beforeEach(() => {
  vi.clearAllMocks();
  
  // @ts-ignore
  globalThis.speechSynthesis = mockSpeechSynthesis;
  // @ts-ignore
  globalThis.SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;
  
  mockSpeechSynthesis.getVoices.mockReturnValue([]);
});

describe('speak', () => {
  it('speak_queues_two_utterances_in_order', async () => {
    const onDegrade = vi.fn();
    
    // Setup zh-CN voice
    const zhVoice = new MockSpeechSynthesisVoice('zh-CN', 'Chinese Voice');
    mockSpeechSynthesis.getVoices.mockReturnValue([zhVoice]);
    
    // Track utterances
    const utterances: MockSpeechSynthesisUtterance[] = [];
    mockSpeechSynthesis.speak.mockImplementation((utterance: MockSpeechSynthesisUtterance) => {
      utterances.push(utterance);
      // Simulate async completion
      setTimeout(() => {
        if (utterance.onend) utterance.onend();
      }, 0);
    });
    
    // Call speak twice
    const promise1 = speak('你好', { onDegrade });
    const promise2 = speak('世界', { onDegrade });
    
    // Wait for both to complete
    await Promise.all([promise1, promise2]);
    
    // Verify both utterances were queued in order
    expect(utterances).toHaveLength(2);
    expect(utterances[0]?.text).toBe('你好');
    expect(utterances[1]?.text).toBe('世界');
    expect(mockSpeechSynthesis.speak).toHaveBeenCalledTimes(2);
  });

  it('speak_falls_back_silently_when_no_zh_voice', async () => {
    const onDegrade = vi.fn();
    
    // No voices available
    mockSpeechSynthesis.getVoices.mockReturnValue([]);
    
    mockSpeechSynthesis.speak.mockImplementation((utterance: MockSpeechSynthesisUtterance) => {
      setTimeout(() => {
        if (utterance.onend) utterance.onend();
      }, 0);
    });
    
    // Should not throw, should resolve, and should call onDegrade
    await expect(speak('测试', { onDegrade })).resolves.toBeUndefined();
    
    // onDegrade should be called
    expect(onDegrade).toHaveBeenCalled();
    
    // Speech should still be called (with fallback)
    expect(mockSpeechSynthesis.speak).toHaveBeenCalled();
  });

  it('stopSpeak_cancels_queue', async () => {
    const onDegrade = vi.fn();
    
    const zhVoice = new MockSpeechSynthesisVoice('zh-CN', 'Chinese Voice');
    mockSpeechSynthesis.getVoices.mockReturnValue([zhVoice]);
    
    // Don't auto-complete utterances
    mockSpeechSynthesis.speak.mockImplementation(() => {
      // Do nothing - simulate ongoing speech
    });
    
    // Start speaking
    const promise = speak('测试', { onDegrade });
    
    // Stop immediately
    stopSpeak();
    
    // Verify cancel was called
    expect(mockSpeechSynthesis.cancel).toHaveBeenCalled();
    
    // Clean up - manually trigger onend to prevent hanging test
    const utterance = mockSpeechSynthesis.speak.mock.calls[0]?.[0] as MockSpeechSynthesisUtterance;
    if (utterance?.onend) utterance.onend();
    
    await expect(promise).resolves.toBeUndefined();
  });
});

describe('pickZhVoice', () => {
  it('returns zh-CN voice when available', () => {
    const zhVoice = new MockSpeechSynthesisVoice('zh-CN', 'Chinese Voice');
    const enVoice = new MockSpeechSynthesisVoice('en-US', 'English Voice');
    mockSpeechSynthesis.getVoices.mockReturnValue([enVoice, zhVoice]);
    
    const result = pickZhVoice();
    expect(result).toBeDefined();
    expect(result?.lang).toBe('zh-CN');
  });

  it('returns undefined when no zh-CN voice', () => {
    const enVoice = new MockSpeechSynthesisVoice('en-US', 'English Voice');
    mockSpeechSynthesis.getVoices.mockReturnValue([enVoice]);
    
    const result = pickZhVoice();
    expect(result).toBeUndefined();
  });

  it('returns undefined when no voices at all', () => {
    mockSpeechSynthesis.getVoices.mockReturnValue([]);
    
    const result = pickZhVoice();
    expect(result).toBeUndefined();
  });
});
