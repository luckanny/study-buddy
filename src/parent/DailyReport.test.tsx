import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { DailyReport } from './DailyReport';
import { StudyBuddyDB } from '../data/db';
import { addTask, upsertPiece, upsertWordList, markSentence, markWord } from '../data/repos';

// Mock speech synthesis
vi.mock('../speech/speak', () => ({
  speak: vi.fn().mockResolvedValue(undefined),
  stopSpeak: vi.fn(),
}));

let db: StudyBuddyDB;

describe('DailyReport', () => {
  beforeEach(async () => {
    db = new StudyBuddyDB('test-dailyreport-db-' + Math.random().toString(36).substring(7));
    await db.open();
  });

  it('report_shows_done_undone_and_sticky', async () => {
    // Pre-populate data: 2 done, 1 undone, 1 sticky piece, 1 wrong word
    const today = '2026-12-02';

    // Add 2 completed tasks
    await addTask(db, {
      date: today,
      type: 'recite',
      title: '静夜思',
      order: 1,
      done: true,
    });
    await addTask(db, {
      date: today,
      type: 'dictation',
      title: 'Unit 1',
      order: 2,
      done: true,
    });

    // Add 1 pending task
    await addTask(db, {
      date: today,
      type: 'recite',
      title: '春晓',
      order: 3,
      done: false,
    });

    // Add a piece with sticky sentences
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: '登鹳雀楼',
      sentences: ['白日依山尽', '黄河入海流', '欲穷千里目', '更上一层楼'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    // Mark some sentences as sticky - need old timestamps (>48 hours ago) for review suggestions
    const oldDate = new Date(Date.now() - 72 * 60 * 60 * 1000).toISOString();
    await markSentence(db, 'piece-1', 1, 'sticky');
    await markSentence(db, 'piece-1', 3, 'sticky');
    
    // Update the timestamps to be old
    await db.sentenceStatuses.update('piece-1:1', { lastSeenAt: oldDate });
    await db.sentenceStatuses.update('piece-1:3', { lastSeenAt: oldDate });

    // Add a word list with wrong words
    await upsertWordList(db, {
      id: 'list-1',
      name: 'Unit 2',
      words: ['apple', 'banana', 'cherry'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    // Mark some words as wrong
    await markWord(db, 'list-1', 'apple', 'wrong');
    await markWord(db, 'list-1', 'cherry', 'wrong');
    
    // Update the timestamps to be old
    await db.wordStatuses.update('list-1:apple', { lastSeenAt: oldDate });
    await db.wordStatuses.update('list-1:cherry', { lastSeenAt: oldDate });

    render(<DailyReport db={db} date={today} />);

    // Should show three sections
    await waitFor(() => {
      expect(screen.getByText(/已完成/i)).toBeInTheDocument();
      expect(screen.getByText(/未完成/i)).toBeInTheDocument();
      expect(screen.getByText(/不熟明细/i)).toBeInTheDocument();
    });

    // Should show completed tasks
    await waitFor(() => {
      expect(screen.getByText('静夜思')).toBeInTheDocument();
      expect(screen.getByText('Unit 1')).toBeInTheDocument();
    });

    // Should show pending tasks
    await waitFor(() => {
      expect(screen.getByText('春晓')).toBeInTheDocument();
    });

    // Should show sticky sentences with piece title
    await waitFor(() => {
      expect(screen.getAllByText(/登鹳雀楼/i).length).toBeGreaterThan(0);
      expect(screen.getByText(/黄河入海流/i)).toBeInTheDocument();
      expect(screen.getByText(/更上一层楼/i)).toBeInTheDocument();
    });

    // Should show wrong words
    await waitFor(() => {
      expect(screen.getByText(/apple/i)).toBeInTheDocument();
      expect(screen.getByText(/cherry/i)).toBeInTheDocument();
    });
  });

  it('shows_empty_state_when_no_data', async () => {
    const today = '2026-12-02';
    render(<DailyReport db={db} date={today} />);

    await waitFor(() => {
      expect(screen.getByTestId('empty-completed')).toBeInTheDocument();
      expect(screen.getByTestId('empty-pending')).toBeInTheDocument();
      expect(screen.getByTestId('empty-sticky')).toBeInTheDocument();
    });
  });

  it('displays_date_in_header', async () => {
    const today = '2026-12-02';
    render(<DailyReport db={db} date={today} />);

    await waitFor(() => {
      expect(screen.getByText(/2026-12-02 学习报告/i)).toBeInTheDocument();
    });
  });
});
