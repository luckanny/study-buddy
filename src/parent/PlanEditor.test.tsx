import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { PlanEditor } from './PlanEditor';
import { StudyBuddyDB } from '../data/db';
import { upsertPiece, upsertWordList, softDeleteTask } from '../data/repos';

// Mock speech synthesis
vi.mock('../speech/speak', () => ({
  speak: vi.fn().mockResolvedValue(undefined),
  stopSpeak: vi.fn(),
}));

let db: StudyBuddyDB;

describe('PlanEditor', () => {
  beforeEach(async () => {
    db = new StudyBuddyDB('test-planeditor-db-' + Math.random().toString(36).substring(7));
    await db.open();
  });

  it('deleting_task_soft_deletes_with_updatedAt', async () => {
    // Add a task
    await db.tasks.add({
      id: 'task-1',
      date: '2026-12-02',
      type: 'recite',
      title: '静夜思',
      order: 1,
      done: false,
      updatedAt: '2026-12-01T00:00:00.000Z',
      deleted: false,
    });

    // Soft delete it
    await softDeleteTask(db, 'task-1');

    // Verify it's marked as deleted with updated timestamp
    const task = await db.tasks.get('task-1');
    expect(task?.deleted).toBe(true);
    expect(task?.updatedAt).not.toBe('2026-12-01T00:00:00.000Z');
    expect(new Date(task?.updatedAt || '').getTime()).toBeGreaterThan(
      new Date('2026-12-01T00:00:00.000Z').getTime()
    );
  });

  it('shows_date_picker', async () => {
    render(<PlanEditor db={db} />);

    await waitFor(() => {
      expect(screen.getByLabelText(/日期/i)).toBeInTheDocument();
    });
  });

  it('shows_content_library_options', async () => {
    // Add some pieces and word lists
    await upsertPiece(db, {
      id: 'piece-1',
      kind: 'poem',
      title: '静夜思',
      sentences: ['床前明月光'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    await upsertWordList(db, {
      id: 'list-1',
      name: 'Unit 1',
      words: ['apple'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    render(<PlanEditor db={db} />);

    // Click "添加任务" to show the form
    const addButton = screen.getByRole('button', { name: /添加任务/i });
    await userEvent.click(addButton);

    await waitFor(() => {
      expect(screen.getByText(/静夜思/i)).toBeInTheDocument();
      expect(screen.getByText(/Unit 1/i)).toBeInTheDocument();
    });
  });

  it('shows_task_list_with_reorder_buttons', async () => {
    // Add some tasks
    await db.tasks.add({
      id: 'task-1',
      date: '2026-12-02',
      type: 'recite',
      title: '静夜思',
      order: 1,
      done: false,
      updatedAt: new Date().toISOString(),
      deleted: false,
    });
    await db.tasks.add({
      id: 'task-2',
      date: '2026-12-02',
      type: 'dictation',
      title: 'Unit 1',
      order: 2,
      done: false,
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    render(<PlanEditor db={db} initialDate="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText('静夜思')).toBeInTheDocument();
      expect(screen.getByText('Unit 1')).toBeInTheDocument();
    });

    // Should have reorder buttons
    await waitFor(() => {
      const upButtons = screen.getAllByRole('button', { name: /上移/i });
      const downButtons = screen.getAllByRole('button', { name: /下移/i });
      expect(upButtons.length).toBeGreaterThan(0);
      expect(downButtons.length).toBeGreaterThan(0);
    });
  });

  it('can_mark_task_as_done', async () => {
    await db.tasks.add({
      id: 'task-1',
      date: '2026-12-02',
      type: 'recite',
      title: '静夜思',
      order: 1,
      done: false,
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    render(<PlanEditor db={db} initialDate="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText('静夜思')).toBeInTheDocument();
    });

    // Click done button
    const doneButton = screen.getByRole('button', { name: /完成/i });
    await userEvent.click(doneButton);

    // Task should be marked as done
    await waitFor(() => {
      const task = db.tasks.get('task-1');
      return expect(task).resolves.toMatchObject({ done: true });
    });
  });

  it('can_soft_delete_task', async () => {
    await db.tasks.add({
      id: 'task-1',
      date: '2026-12-02',
      type: 'recite',
      title: '静夜思',
      order: 1,
      done: false,
      updatedAt: new Date().toISOString(),
      deleted: false,
    });

    render(<PlanEditor db={db} initialDate="2026-12-02" />);

    await waitFor(() => {
      expect(screen.getByText('静夜思')).toBeInTheDocument();
    });

    // Click delete button
    const deleteButton = screen.getByRole('button', { name: /删除/i });
    await userEvent.click(deleteButton);

    // Task should be soft deleted
    await waitFor(() => {
      const task = db.tasks.get('task-1');
      return expect(task).resolves.toMatchObject({ deleted: true });
    });
  });
});
