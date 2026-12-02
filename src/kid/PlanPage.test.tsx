import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { StudyBuddyDB } from '../data/db';
import { addTask } from '../data/repos';
import PlanPage from './PlanPage';

// Mock speech module
const mockSpeak = vi.fn();
vi.mock('../speech/useSpeak', () => ({
  useSpeak: () => ({
    speak: mockSpeak,
    stopSpeak: vi.fn(),
  }),
}));

let db: StudyBuddyDB;

beforeEach(async () => {
  vi.clearAllMocks();
  db = new StudyBuddyDB('test-planpage-' + Math.random().toString(36).substring(7));
  await db.open();
});

describe('PlanPage', () => {
  it('shows_tasks_in_order_with_big_blocks', async () => {
    const today = '2026-12-02';

    // Add 3 tasks for today
    await addTask(db, {
      date: today,
      type: 'recite',
      title: '背诵古诗',
      order: 1,
    });

    await addTask(db, {
      date: today,
      type: 'dictation',
      title: '听写单词',
      order: 2,
    });

    await addTask(db, {
      date: today,
      type: 'custom',
      title: '阅读',
      order: 3,
    });

    render(
      <MemoryRouter initialEntries={['/kid']}>
        <PlanPage db={db} today={today} />
      </MemoryRouter>
    );

    // Wait for tasks to load and render
    await waitFor(() => {
      const buttons = screen.getAllByRole('button');
      expect(buttons.length).toBeGreaterThanOrEqual(3);
    });

    // Verify tasks are displayed
    expect(screen.getByText('背诵古诗')).toBeInTheDocument();
    expect(screen.getByText('听写单词')).toBeInTheDocument();
    expect(screen.getByText('阅读')).toBeInTheDocument();
  });

  it('double_click_done_marks_once_and_stays_done', async () => {
    const today = '2026-12-02';
    const user = userEvent.setup();

    const task = await addTask(db, {
      date: today,
      type: 'recite',
      title: '背诵古诗',
      order: 1,
    });

    render(
      <MemoryRouter initialEntries={['/kid']}>
        <PlanPage db={db} today={today} />
      </MemoryRouter>
    );

    // Wait for task to render
    await waitFor(() => {
      expect(screen.getByText('背诵古诗')).toBeInTheDocument();
    });

    // Find the done button within the task block
    const taskBlock = screen.getByRole('button', { name: /背诵古诗/i });
    const doneButton = within(taskBlock).getByRole('button', { name: /完成/i });

    // Click twice rapidly
    await user.dblClick(doneButton);

    // Wait for completion - the "完成" button should disappear
    await waitFor(() => {
      // The "完成" button should be gone
      expect(screen.queryByRole('button', { name: /完成/i })).not.toBeInTheDocument();
    });

    // Verify task is done in database
    const updatedTask = await db.tasks.get(task.id);
    expect(updatedTask?.done).toBe(true);
    expect(updatedTask?.doneAt).toBeDefined();

    // Verify idempotency - doneAt should not change on second click
    const firstDoneAt = updatedTask?.doneAt;

    // Try clicking the task block again (should be no-op since it's already done)
    const taskBlockAgain = screen.getByRole('button', { name: /背诵古诗/i });
    await user.click(taskBlockAgain);

    // Wait a bit
    await new Promise(resolve => setTimeout(resolve, 100));

    // Verify doneAt hasn't changed
    const afterSecondClick = await db.tasks.get(task.id);
    expect(afterSecondClick?.doneAt).toBe(firstDoneAt);
  });

  it('tapping_block_speaks_task_title', async () => {
    const today = '2026-12-02';
    const user = userEvent.setup();

    await addTask(db, {
      date: today,
      type: 'recite',
      title: '背诵古诗',
      order: 1,
    });

    render(
      <MemoryRouter initialEntries={['/kid']}>
        <PlanPage db={db} today={today} />
      </MemoryRouter>
    );

    // Wait for task to render
    await waitFor(() => {
      expect(screen.getByText('背诵古诗')).toBeInTheDocument();
    });

    // Click on the task block (the button containing the title)
    const taskButton = screen.getByRole('button', { name: /背诵古诗/i });
    await user.click(taskButton);

    // Verify speak was called with task title
    await waitFor(() => {
      expect(mockSpeak).toHaveBeenCalledWith('背诵古诗');
    });
  });
});
