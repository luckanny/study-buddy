import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import DictationPage from './DictationPage';
import type { StudyBuddyDB } from '../data/db';
import type { WordList, Task } from '../data/types';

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

// Mock database
const mockDb = {
  wordLists: {
    get: vi.fn(),
    put: vi.fn(),
  },
  sessions: {
    put: vi.fn(),
  },
  wordStatuses: {
    get: vi.fn(),
    add: vi.fn(),
    update: vi.fn(),
  },
} as unknown as StudyBuddyDB;

function makeWordList(overrides: Partial<WordList> = {}): WordList {
  return {
    id: 'wordlist-1',
    name: '测试词表',
    words: ['苹果', '香蕉', '橙子'],
    updatedAt: new Date().toISOString(),
    deleted: false,
    ...overrides,
  };
}

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    date: '2026-12-02',
    type: 'dictation',
    refId: 'wordlist-1',
    title: '默写词语',
    order: 1,
    done: false,
    updatedAt: '2026-12-02T00:00:00.000Z',
    deleted: false,
    ...overrides,
  };
}

describe('DictationPage', () => {
  beforeEach(() => {
    vi.useFakeTimers();

    // @ts-ignore
    globalThis.speechSynthesis = mockSpeechSynthesis;
    // @ts-ignore
    globalThis.SpeechSynthesisUtterance = MockSpeechSynthesisUtterance;

    mockSpeechSynthesis.getVoices.mockReturnValue([]);
    mockSpeechSynthesis.speak.mockImplementation((utterance: MockSpeechSynthesisUtterance) => {
      setTimeout(() => {
        if (utterance.onend) utterance.onend();
      }, 0);
    });

    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows_current_word_number', async () => {
    const wordList = makeWordList();
    const task = makeTask();

    render(<DictationPage db={mockDb} task={task} wordList={wordList} />);

    // Click start button
    await act(async () => {
      fireEvent.click(screen.getByText(/开始默写/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Should show word number
    expect(screen.getByText(/第 1\/3 个/i)).toBeInTheDocument();
  });

  it('has_repeat_button_with_aria_label', async () => {
    const wordList = makeWordList();
    const task = makeTask();

    render(<DictationPage db={mockDb} task={task} wordList={wordList} />);

    // Click start button
    await act(async () => {
      fireEvent.click(screen.getByText(/开始默写/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Should have repeat button with aria-label
    const repeatButton = screen.getByRole('button', { name: /再读一遍/i });
    expect(repeatButton).toBeInTheDocument();
  });

  it('has_wroteIt_button_with_aria_label', async () => {
    const wordList = makeWordList();
    const task = makeTask();

    render(<DictationPage db={mockDb} task={task} wordList={wordList} />);

    // Click start button
    await act(async () => {
      fireEvent.click(screen.getByText(/开始默写/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Should have wroteIt button with aria-label
    const wroteItButton = screen.getByRole('button', { name: /写好了/i });
    expect(wroteItButton).toBeInTheDocument();
  });

  it('has_next_button_with_aria_label', async () => {
    const wordList = makeWordList();
    const task = makeTask();

    render(<DictationPage db={mockDb} task={task} wordList={wordList} />);

    // Click start button
    await act(async () => {
      fireEvent.click(screen.getByText(/开始默写/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Should have next button with aria-label
    const nextButton = screen.getByRole('button', { name: /下一个/i });
    expect(nextButton).toBeInTheDocument();
  });

  it('speaks_word_when_repeat_clicked', async () => {
    const wordList = makeWordList();
    const task = makeTask();

    render(<DictationPage db={mockDb} task={task} wordList={wordList} />);

    // Click start button
    await act(async () => {
      fireEvent.click(screen.getByText(/开始默写/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Clear previous speech calls
    mockSpeechSynthesis.speak.mockClear();

    // Click repeat button
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /再读一遍/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Should have spoken the word
    expect(mockSpeechSynthesis.speak).toHaveBeenCalled();
  });

  it('shows_summary_after_all_words', async () => {
    const wordList = makeWordList({ words: ['苹果', '香蕉'] });
    const task = makeTask();

    render(<DictationPage db={mockDb} task={task} wordList={wordList} />);

    // Click start button
    await act(async () => {
      fireEvent.click(screen.getByText(/开始默写/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Complete first word
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /写好了/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Grade as right
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /对/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Move to next
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /下一个/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Complete second word
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /写好了/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Grade as wrong
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /错/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Move to next (should show summary)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /下一个/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Should show summary with wrong count
    expect(screen.getByText(/错 1 个/i)).toBeInTheDocument();
  });

  it('has_complete_button_on_summary', async () => {
    const wordList = makeWordList({ words: ['苹果'] });
    const task = makeTask();

    render(<DictationPage db={mockDb} task={task} wordList={wordList} />);

    // Click start button
    await act(async () => {
      fireEvent.click(screen.getByText(/开始默写/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Complete the word
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /写好了/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Grade as right
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /对/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Move to next (should show summary)
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: /下一个/i }));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Should have complete button
    const completeButton = screen.getByRole('button', { name: /完成/i });
    expect(completeButton).toBeInTheDocument();
  });

  it('speech_triggered_in_click_handlers', async () => {
    const wordList = makeWordList();
    const task = makeTask();

    render(<DictationPage db={mockDb} task={task} wordList={wordList} />);

    // Speech should not be called before any click
    expect(mockSpeechSynthesis.speak).not.toHaveBeenCalled();

    // Click start button (user gesture)
    await act(async () => {
      fireEvent.click(screen.getByText(/开始默写/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Now speech should be called (iOS gesture requirement)
    expect(mockSpeechSynthesis.speak).toHaveBeenCalled();
  });
});
