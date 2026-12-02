import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { StudyBuddyDB } from '../data/db';
import { addTask, listTasksByDate } from '../data/repos';
import { carryOverUndoneTasks } from './todayPlan';

let db: StudyBuddyDB;

beforeEach(async () => {
  db = new StudyBuddyDB('test-todayplan-' + Math.random().toString(36).substring(7));
  await db.open();
});

describe('carryOverUndoneTasks', () => {
  it('carryover_yesterday_unfinished_into_today', async () => {
    const yesterday = '2026-12-01';
    const today = '2026-12-02';

    // Add 3 tasks for yesterday: 2 undone, 1 done
    const task1 = await addTask(db, {
      date: yesterday,
      type: 'recite',
      title: '背诵古诗',
      order: 1,
    });

    const task2 = await addTask(db, {
      date: yesterday,
      type: 'dictation',
      title: '听写单词',
      order: 2,
    });

    const task3 = await addTask(db, {
      date: yesterday,
      type: 'custom',
      title: '阅读',
      order: 3,
    });

    // Mark task3 as done
    await db.tasks.update(task3.id, { done: true, doneAt: new Date().toISOString() });

    // Carry over undone tasks to today
    const carried = await carryOverUndoneTasks(db, today);

    // Should carry over task1 and task2 (not task3 which is done)
    expect(carried).toHaveLength(2);
    expect(carried.map(t => t.title).sort()).toEqual(['听写单词', '背诵古诗']);

    // Verify the carried tasks are now in today's date
    const todayTasks = await listTasksByDate(db, today);
    expect(todayTasks).toHaveLength(2);
    expect(todayTasks.map(t => t.title).sort()).toEqual(['听写单词', '背诵古诗']);

    // Verify carried tasks have carriedFrom set to yesterday
    for (const task of todayTasks) {
      expect(task.carriedFrom).toBe(yesterday);
    }

    // Original tasks should still exist in yesterday
    const yesterdayTasks = await listTasksByDate(db, yesterday);
    expect(yesterdayTasks).toHaveLength(3);
  });

  it('does_not_duplicate_already_carried_tasks', async () => {
    const yesterday = '2026-12-01';
    const today = '2026-12-02';

    // Add a task for yesterday
    await addTask(db, {
      date: yesterday,
      type: 'recite',
      title: '背诵古诗',
      order: 1,
    });

    // Carry over once
    const firstCarry = await carryOverUndoneTasks(db, today);
    expect(firstCarry).toHaveLength(1);
    expect(firstCarry[0].carriedFrom).toBe(yesterday);

    // Carry over again (simulating page refresh or re-navigation)
    const secondCarry = await carryOverUndoneTasks(db, today);

    // Should NOT create duplicates - the already-carried task should be skipped
    expect(secondCarry).toHaveLength(0);

    // Verify only one copy exists in today
    const todayTasks = await listTasksByDate(db, today);
    expect(todayTasks).toHaveLength(1);
    expect(todayTasks[0].title).toBe('背诵古诗');
    expect(todayTasks[0].carriedFrom).toBe(yesterday);
  });

  it('handles_no_yesterday_tasks', async () => {
    const today = '2026-12-02';

    // No tasks for yesterday
    const carried = await carryOverUndoneTasks(db, today);
    expect(carried).toHaveLength(0);

    const todayTasks = await listTasksByDate(db, today);
    expect(todayTasks).toHaveLength(0);
  });

  it('all_yesterday_tasks_done_no_carryover', async () => {
    const yesterday = '2026-12-01';
    const today = '2026-12-02';

    // Add tasks for yesterday, all done
    const task1 = await addTask(db, {
      date: yesterday,
      type: 'recite',
      title: '背诵古诗',
      order: 1,
    });
    await db.tasks.update(task1.id, { done: true, doneAt: new Date().toISOString() });

    const task2 = await addTask(db, {
      date: yesterday,
      type: 'dictation',
      title: '听写单词',
      order: 2,
    });
    await db.tasks.update(task2.id, { done: true, doneAt: new Date().toISOString() });

    // Carry over
    const carried = await carryOverUndoneTasks(db, today);
    expect(carried).toHaveLength(0);

    const todayTasks = await listTasksByDate(db, today);
    expect(todayTasks).toHaveLength(0);
  });
});
