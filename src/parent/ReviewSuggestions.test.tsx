import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReviewSuggestions } from './ReviewSuggestions';
import { StudyBuddyDB } from '../data/db';
import {
  upsertPiece,
  upsertWordList,
} from '../data/repos';

let db: StudyBuddyDB;

beforeEach(async () => {
  db = new StudyBuddyDB('test-review-ui-db-' + Math.random().toString(36).substring(7));
  await db.open();
});

describe('ReviewSuggestions', () => {
  it('renders_empty_state_when_no_suggestions', async () => {
    render(<ReviewSuggestions db={db} currentDate="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText(/暂无回炉建议/i)).toBeInTheDocument();
    });
  });

  it('renders_recite_suggestion_with_details', async () => {
    // Create a piece with sticky sentences
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: '静夜思',
      sentences: ['床前明月光', '疑是地上霜', '举头望明月', '低头思故乡'],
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

    render(<ReviewSuggestions db={db} currentDate="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText('静夜思')).toBeInTheDocument();
      expect(screen.getByText(/第1、3句/i)).toBeInTheDocument();
    });
  });

  it('renders_dictation_suggestion_with_details', async () => {
    await upsertWordList(db, {
      id: 'list-1',
      name: 'Unit 1',
      words: ['apple', 'banana', 'cherry'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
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

    render(<ReviewSuggestions db={db} currentDate="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText('Unit 1')).toBeInTheDocument();
      expect(screen.getByText(/apple, banana/i)).toBeInTheDocument();
    });
  });

  it('add_to_plan_button_creates_task', async () => {
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: '静夜思',
      sentences: ['床前明月光'],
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
      deleted: false,
    });

    render(<ReviewSuggestions db={db} currentDate="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText('静夜思')).toBeInTheDocument();
    });

    const addButton = screen.getByRole('button', { name: /加入计划/i });
    await userEvent.click(addButton);

    // Wait for async task creation to complete
    await waitFor(() => {
      return db.tasks.where('date').equals('2026-12-02').toArray().then(tasks => {
        expect(tasks).toHaveLength(1);
      });
    }, { timeout: 3000 });

    const tasks = await db.tasks.where('date').equals('2026-12-02').toArray();
    expect(tasks).toHaveLength(1);
    expect(tasks[0].type).toBe('recite');
    expect(tasks[0].refId).toBe('piece-1');
    expect(tasks[0].isReview).toBe(true);
  });

  it('shows_multiple_suggestions', async () => {
    // Create a piece
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: '静夜思',
      sentences: ['床前明月光'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    // Create a word list
    await upsertWordList(db, {
      id: 'list-1',
      name: 'Unit 1',
      words: ['apple'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();

    // Sticky sentence
    await db.sentenceStatuses.add({
      id: 'piece-1:0',
      pieceId: 'piece-1',
      idx: 0,
      level: 'sticky',
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    // Wrong word
    await db.wordStatuses.add({
      id: 'list-1:apple',
      listId: 'list-1',
      word: 'apple',
      lastResult: 'wrong',
      wrongCount: 1,
      lastSeenAt: oldDate,
      updatedAt: oldDate,
      deleted: false,
    });

    render(<ReviewSuggestions db={db} currentDate="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText('静夜思')).toBeInTheDocument();
      expect(screen.getByText('Unit 1')).toBeInTheDocument();
    });

    // Should have 2 add buttons
    const addButtons = screen.getAllByRole('button', { name: /加入计划/i });
    expect(addButtons).toHaveLength(2);
  });
});
