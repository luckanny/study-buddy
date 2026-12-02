import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { FocusTimer } from './FocusTimer';
import type { Task } from '../data/types';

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

function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 'task-1',
    date: '2026-12-02',
    type: 'recite',
    title: '背诵古诗',
    order: 1,
    done: false,
    updatedAt: '2026-12-02T00:00:00.000Z',
    deleted: false,
    ...overrides,
  };
}

describe('FocusTimer', () => {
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
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders start button in idle state', () => {
    const tasks = [makeTask()];
    render(<FocusTimer tasks={tasks} onComplete={vi.fn()} />);

    // Should show start button
    expect(screen.getByText(/开始专注/i)).toBeInTheDocument();
    // Should not show timer yet
    expect(screen.queryByText('20:00')).not.toBeInTheDocument();
  });

  it('starts timer and shows focus state after clicking start', async () => {
    const tasks = [makeTask()];
    render(<FocusTimer tasks={tasks} onComplete={vi.fn()} />);

    // Click start button and flush the speech synthesis setTimeout
    await act(async () => {
      fireEvent.click(screen.getByText(/开始专注/i));
      // Advance just enough time for the speech synthesis to complete
      await vi.advanceTimersByTimeAsync(10);
    });

    // Should show focus state (timer started)
    expect(screen.getByText('20:00')).toBeInTheDocument();
    expect(screen.getByText('🐟')).toBeInTheDocument();
  });

  it('transitions to rest state visually', async () => {
    const tasks = [makeTask()];
    render(<FocusTimer tasks={tasks} onComplete={vi.fn()} />);

    // Click start button
    await act(async () => {
      fireEvent.click(screen.getByText(/开始专注/i));
      await vi.advanceTimersByTimeAsync(10);
    });

    // Fast forward through focus phase
    act(() => {
      vi.advanceTimersByTime(20 * 60 * 1000);
    });

    // Should show rest state
    expect(screen.getByText(/休息/i)).toBeInTheDocument();
    expect(screen.getByText('03:00')).toBeInTheDocument();
  });

  it('requires user gesture to start timer (iOS speech requirement)', async () => {
    const tasks = [makeTask()];
    render(<FocusTimer tasks={tasks} onComplete={vi.fn()} />);

    // Timer should not start automatically - requires user click
    expect(screen.queryByText('20:00')).not.toBeInTheDocument();
    
    // Only after clicking the start button does the timer begin
    // This ensures speech synthesis is unlocked via user gesture on iOS
    await act(async () => {
      fireEvent.click(screen.getByText(/开始专注/i));
      await vi.advanceTimersByTimeAsync(10);
    });
    
    // Now timer should be running
    expect(screen.getByText('20:00')).toBeInTheDocument();
  });
});
