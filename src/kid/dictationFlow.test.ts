import { describe, it, expect, vi } from 'vitest';
import { createDictationFlow } from './dictationFlow';
import type { WordList } from '../data/types';

function makeWordList(overrides: Partial<WordList> = {}): WordList {
  return {
    id: 'wordlist-1',
    name: '测试词表',
    words: ['苹果', '香蕉', '橙子', '葡萄'],
    updatedAt: new Date().toISOString(),
    deleted: false,
    ...overrides,
  };
}

describe('dictationFlow', () => {
  it('reports_words_one_by_one_after_wroteIt', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    // Start the flow
    flow.begin();

    // Should be at word 0 initially
    expect(flow.currentIndex).toBe(0);
    expect(flow.currentWord).toBe('苹果');

    // Move to next word
    flow.wroteIt();
    flow.grade('苹果', 'right');
    flow.next();

    // Should be at word 1
    expect(flow.currentIndex).toBe(1);
    expect(flow.currentWord).toBe('香蕉');

    // Move to next word
    flow.wroteIt();
    flow.grade('香蕉', 'wrong');
    flow.next();

    // Should be at word 2
    expect(flow.currentIndex).toBe(2);
    expect(flow.currentWord).toBe('橙子');
  });

  it('wrong_word_recorded_in_session_detail', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    flow.begin();

    // Grade first word as wrong
    flow.wroteIt();
    flow.grade('苹果', 'wrong');
    flow.next();

    // Grade second word as right
    flow.wroteIt();
    flow.grade('香蕉', 'right');
    flow.next();

    // Grade third word as wrong
    flow.wroteIt();
    flow.grade('橙子', 'wrong');
    flow.next();

    // Grade fourth word as right
    flow.wroteIt();
    flow.grade('葡萄', 'right');
    flow.next();

    // Finish and check wrong words
    const result = flow.finish();
    expect(result.wrong).toEqual(['苹果', '橙子']);
  });

  it('grading_is_idempotent_per_word_in_one_round', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    flow.begin();

    // Grade the same word multiple times
    flow.wroteIt();
    flow.grade('苹果', 'right');
    flow.grade('苹果', 'wrong');
    flow.grade('苹果', 'right');

    flow.next();

    // Finish and check that only the last grade counts
    const result = flow.finish();
    expect(result.wrong).not.toContain('苹果');
  });

  it('finish_marks_wrong_words_as_sticky_status', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    flow.begin();

    // Grade some words as wrong
    flow.wroteIt();
    flow.grade('苹果', 'wrong');
    flow.next();

    flow.wroteIt();
    flow.grade('香蕉', 'right');
    flow.next();

    flow.wroteIt();
    flow.grade('橙子', 'wrong');
    flow.next();

    flow.wroteIt();
    flow.grade('葡萄', 'right');
    flow.next();

    // Finish should return wrong words
    const result = flow.finish();
    expect(result.wrong).toContain('苹果');
    expect(result.wrong).toContain('橙子');
    expect(result.wrong).not.toContain('香蕉');
    expect(result.wrong).not.toContain('葡萄');
  });

  it('repeat_speaks_current_word_again', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    flow.begin();

    // Current word should be first word
    expect(flow.currentWord).toBe('苹果');

    // Repeat should not change index
    flow.repeat();
    expect(flow.currentIndex).toBe(0);
    expect(flow.currentWord).toBe('苹果');
  });

  it('cannot_grade_before_wroteIt', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    flow.begin();

    // Try to grade before wroteIt - should be ignored
    flow.grade('苹果', 'right');

    // Should still be at word 0
    expect(flow.currentIndex).toBe(0);
    expect(flow.currentWord).toBe('苹果');
  });

  it('cannot_next_before_grade', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    flow.begin();
    flow.wroteIt();

    // Try to move to next without grading - should be ignored
    flow.next();

    // Should still be at word 0
    expect(flow.currentIndex).toBe(0);
  });

  it('handles_empty_word_list', () => {
    const list = makeWordList({ words: [] });
    const flow = createDictationFlow(list);

    flow.begin();

    // Should be finished immediately
    const result = flow.finish();
    expect(result.wrong).toEqual([]);
  });

  it('tracks_progress_correctly', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    flow.begin();

    expect(flow.totalWords).toBe(4);
    expect(flow.currentIndex).toBe(0);

    flow.wroteIt();
    flow.grade('苹果', 'right');
    flow.next();

    expect(flow.currentIndex).toBe(1);

    flow.wroteIt();
    flow.grade('香蕉', 'wrong');
    flow.next();

    expect(flow.currentIndex).toBe(2);
  });

  it('finish_returns_summary_with_wrong_count', () => {
    const list = makeWordList();
    const flow = createDictationFlow(list);

    flow.begin();

    // Grade all words
    flow.wroteIt();
    flow.grade('苹果', 'wrong');
    flow.next();

    flow.wroteIt();
    flow.grade('香蕉', 'right');
    flow.next();

    flow.wroteIt();
    flow.grade('橙子', 'wrong');
    flow.next();

    flow.wroteIt();
    flow.grade('葡萄', 'right');
    flow.next();

    const result = flow.finish();

    expect(result.wrong).toHaveLength(2);
    expect(result.wrong).toContain('苹果');
    expect(result.wrong).toContain('橙子');
  });
});
