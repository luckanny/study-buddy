import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ParentDashboard } from './ParentDashboard';
import { StudyBuddyDB } from '../data/db';
import { addTask } from '../data/repos';

// Mock speech synthesis
vi.mock('../speech/speak', () => ({
  speak: vi.fn().mockResolvedValue(undefined),
  stopSpeak: vi.fn(),
}));

// Mock react-router-dom
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

let db: StudyBuddyDB;

beforeEach(async () => {
  db = new StudyBuddyDB('test-dashboard-db-' + Math.random().toString(36).substring(7));
  await db.open();
  mockNavigate.mockClear();
});

describe('ParentDashboard', () => {
  it('displays_today_date', async () => {
    render(<ParentDashboard db={db} today="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText(/2026-12-02/i)).toBeInTheDocument();
    });
  });

  it('displays_task_completion_status', async () => {
    // Add some tasks: 2 done, 1 pending
    await addTask(db, {
      date: '2026-12-02',
      type: 'recite',
      title: '静夜思',
      order: 1,
      done: true,
    });
    await addTask(db, {
      date: '2026-12-02',
      type: 'dictation',
      title: 'Unit 1',
      order: 2,
      done: true,
    });
    await addTask(db, {
      date: '2026-12-02',
      type: 'custom',
      title: '复习',
      order: 3,
      done: false,
    });

    render(<ParentDashboard db={db} today="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText('已完成')).toBeInTheDocument();
      expect(screen.getByText('2')).toBeInTheDocument();
      expect(screen.getByText('待完成')).toBeInTheDocument();
      expect(screen.getByText('1')).toBeInTheDocument();
    });
  });

  it('displays_review_suggestions_count', async () => {
    // Add a sticky sentence to trigger review suggestion
    await db.pieces.add({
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

    render(<ParentDashboard db={db} today="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText(/回炉建议.*1/i)).toBeInTheDocument();
    });
  });

  it('has_button_to_add_new_task', async () => {
    render(<ParentDashboard db={db} today="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /添加任务/i })).toBeInTheDocument();
    });
  });

  it('has_button_to_view_review_suggestions', async () => {
    render(<ParentDashboard db={db} today="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /回炉建议/i })).toBeInTheDocument();
    });
  });

  it('navigates_to_review_on_button_click', async () => {
    render(<ParentDashboard db={db} today="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /回炉建议/i })).toBeInTheDocument();
    });

    const reviewButton = screen.getByRole('button', { name: /回炉建议/i });
    await userEvent.click(reviewButton);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/parent/review');
    });
  });

  it('shows_recent_sessions', async () => {
    // Add some sessions
    await db.sessions.add({
      id: 'session-1',
      date: '2026-12-02',
      kind: 'recite',
      detail: {},
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deleted: false,
    });
    await db.sessions.add({
      id: 'session-2',
      date: '2026-12-01',
      kind: 'dictation',
      detail: {},
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    render(<ParentDashboard db={db} today="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText(/最近学习/i)).toBeInTheDocument();
    });
  });
});
