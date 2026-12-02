import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { StudyBuddyDB } from './db';
import {
  upsertPiece,
  upsertWordList,
  markSentence,
  markWord,
  addTask,
} from './repos';
import {
  getReviewSuggestions,
  addSuggestionToPlan,
} from './review';
import type { ReviewSuggestion } from './review';

let db: StudyBuddyDB;

beforeEach(async () => {
  db = new StudyBuddyDB('test-review-db-' + Math.random().toString(36).substring(7));
  await db.open();
});

describe('getReviewSuggestions', () => {
  it('sticky_sentences_aggregate_into_recite_suggestion', async () => {
    // Create a piece with 4 sentences
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: '静夜思',
      sentences: ['床前明月光', '疑是地上霜', '举头望明月', '低头思故乡'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    // Mark sentences 0 and 2 as sticky (well outside 48h window)
    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(); // 72h ago
    await db.sentenceStatuses.add({
      id: 'piece-1:0',
      pieceId: 'piece-1',
      idx: 0,
      level: 'sticky',
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });
    await db.sentenceStatuses.add({
      id: 'piece-1:2',
      pieceId: 'piece-1',
      idx: 2,
      level: 'sticky',
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    const suggestions = await getReviewSuggestions(db);

    // Should aggregate into one recite suggestion for piece-1
    const reciteSuggestions = suggestions.filter(s => s.kind === 'recite');
    expect(reciteSuggestions).toHaveLength(1);
    expect(reciteSuggestions[0].refId).toBe('piece-1');
    expect(reciteSuggestions[0].title).toBe('静夜思');
    expect(reciteSuggestions[0].detail.stickyIdxs).toEqual([0, 2]);
  });

  it('wrong_words_from_two_lists_make_two_suggestions', async () => {
    // Create two word lists
    await upsertWordList(db, {
      id: 'list-1',
      name: 'Unit 1',
      words: ['apple', 'banana', 'cherry'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });
    await upsertWordList(db, {
      id: 'list-2',
      name: 'Unit 2',
      words: ['dog', 'elephant'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(); // 72h ago

    // Mark some words wrong in list-1
    await db.wordStatuses.add({
      id: 'list-1:apple',
      listId: 'list-1',
      word: 'apple',
      lastResult: 'wrong',
      wrongCount: 2,
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });
    await db.wordStatuses.add({
      id: 'list-1:banana',
      listId: 'list-1',
      word: 'banana',
      lastResult: 'wrong',
      wrongCount: 1,
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    // Mark one word wrong in list-2
    await db.wordStatuses.add({
      id: 'list-2:dog',
      listId: 'list-2',
      word: 'dog',
      lastResult: 'wrong',
      wrongCount: 3,
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    const suggestions = await getReviewSuggestions(db);

    const dictationSuggestions = suggestions.filter(s => s.kind === 'dictation');
    expect(dictationSuggestions).toHaveLength(2);

    const list1Sug = dictationSuggestions.find(s => s.refId === 'list-1');
    expect(list1Sug).toBeDefined();
    expect(list1Sug!.title).toBe('Unit 1');
    expect(list1Sug!.detail.wrongWords).toEqual(['apple', 'banana']);

    const list2Sug = dictationSuggestions.find(s => s.refId === 'list-2');
    expect(list2Sug).toBeDefined();
    expect(list2Sug!.title).toBe('Unit 2');
    expect(list2Sug!.detail.wrongWords).toEqual(['dog']);
  });

  it('recently_practiced_items_not_suggested', async () => {
    // Create a piece
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: '春晓',
      sentences: ['春眠不觉晓', '处处闻啼鸟'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    // Mark a sentence as sticky but recently (within 48h)
    const recentDate = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(); // 24h ago
    await db.sentenceStatuses.add({
      id: 'piece-1:0',
      pieceId: 'piece-1',
      idx: 0,
      level: 'sticky',
      lastSeenAt: recentDate,
      updatedAt: recentDate,
      deleted: false,
    });

    // Mark another sentence as sticky but old (outside 48h)
    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(); // 72h ago
    await db.sentenceStatuses.add({
      id: 'piece-1:1',
      pieceId: 'piece-1',
      idx: 1,
      level: 'sticky',
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    const suggestions = await getReviewSuggestions(db);

    const reciteSuggestions = suggestions.filter(s => s.kind === 'recite');
    expect(reciteSuggestions).toHaveLength(1);
    // Only the old sticky sentence should be suggested (idx 1), not the recent one (idx 0)
    expect(reciteSuggestions[0].detail.stickyIdxs).toEqual([1]);
  });

  it('recently_practiced_words_not_suggested', async () => {
    await upsertWordList(db, {
      id: 'list-1',
      name: 'Unit 1',
      words: ['apple', 'banana'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    const recentDate = new Date(Date.now() - 12 * 60 * 60 * 1000).toISOString(); // 12h ago
    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(); // 72h ago

    // apple: recently practiced wrong
    await db.wordStatuses.add({
      id: 'list-1:apple',
      listId: 'list-1',
      word: 'apple',
      lastResult: 'wrong',
      wrongCount: 1,
      lastSeenAt: recentDate,
      updatedAt: recentDate,
      deleted: false,
    });

    // banana: old wrong
    await db.wordStatuses.add({
      id: 'list-1:banana',
      listId: 'list-1',
      word: 'banana',
      lastResult: 'wrong',
      wrongCount: 2,
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    const suggestions = await getReviewSuggestions(db);
    const dictationSuggestions = suggestions.filter(s => s.kind === 'dictation');
    expect(dictationSuggestions).toHaveLength(1);
    // Only banana should be suggested, not apple
    expect(dictationSuggestions[0].detail.wrongWords).toEqual(['banana']);
  });

  it('no_suggestions_when_nothing_sticky_or_wrong', async () => {
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: '春晓',
      sentences: ['春眠不觉晓'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    // Mark as 'known' (not sticky)
    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    await db.sentenceStatuses.add({
      id: 'piece-1:0',
      pieceId: 'piece-1',
      idx: 0,
      level: 'known',
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    const suggestions = await getReviewSuggestions(db);
    expect(suggestions).toHaveLength(0);
  });

  it('skips_deleted_pieces_and_wordlists', async () => {
    // Create a deleted piece with sticky sentences
    await upsertPiece(db, {
      id: 'piece-deleted',
      kind: 'poem',
      title: 'Deleted Piece',
      sentences: ['Hello'],
      updatedAt: new Date().toISOString(),
      deleted: true,
    });

    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    await db.sentenceStatuses.add({
      id: 'piece-deleted:0',
      pieceId: 'piece-deleted',
      idx: 0,
      level: 'sticky',
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    const suggestions = await getReviewSuggestions(db);
    const reciteSuggestions = suggestions.filter(s => s.kind === 'recite');
    expect(reciteSuggestions).toHaveLength(0);
  });

  it('skips_deleted_sentence_statuses', async () => {
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: 'Test',
      sentences: ['Hello'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    await db.sentenceStatuses.add({
      id: 'piece-1:0',
      pieceId: 'piece-1',
      idx: 0,
      level: 'sticky',
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: true, // deleted
    });

    const suggestions = await getReviewSuggestions(db);
    expect(suggestions).toHaveLength(0);
  });
});

describe('addSuggestionToPlan', () => {
  it('addSuggestionToPlan_creates_isReview_task', async () => {
    const suggestion: ReviewSuggestion = {
      kind: 'recite',
      refId: 'piece-1',
      title: '静夜思',
      detail: { stickyIdxs: [0, 2] },
      lastSeenAt: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(),
    };

    const task = await addSuggestionToPlan(db, suggestion, '2026-12-02');

    expect(task.type).toBe('recite');
    expect(task.refId).toBe('piece-1');
    expect(task.title).toBe('静夜思');
    expect(task.isReview).toBe(true);
    expect(task.date).toBe('2026-12-02');
    expect(task.done).toBe(false);
    expect(task.deleted).toBe(false);
  });

  it('addSuggestionToPlan_for_dictation', async () => {
    const suggestion: ReviewSuggestion = {
      kind: 'dictation',
      refId: 'list-1',
      title: 'Unit 1',
      detail: { wrongWords: ['apple', 'banana'] },
      lastSeenAt: new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString(),
    };

    const task = await addSuggestionToPlan(db, suggestion, '2026-12-03');

    expect(task.type).toBe('dictation');
    expect(task.refId).toBe('list-1');
    expect(task.isReview).toBe(true);
  });
});
