import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createFocusFlow } from './focusFlow';
import type { Task } from '../data/types';

// Helper to create a mock task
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

describe('focusFlow', () => {
  let speakMock: ReturnType<typeof vi.fn>;
  let tasks: Task[];

  beforeEach(() => {
    vi.useFakeTimers();
    speakMock = vi.fn().mockResolvedValue(undefined);
    tasks = [makeTask({ id: 'task-1', title: '背诵古诗' })];
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('focus_twenty_minutes_transitions_to_rest', () => {
    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks,
      speak: speakMock,
    });

    flow.start();
    expect(flow.state).toBe('focus');
    expect(flow.currentTask()?.id).toBe('task-1');

    // Tick for 19 minutes 59 seconds - still in focus
    const focusDurationMs = 20 * 60 * 1000;
    for (let i = 0; i < (focusDurationMs / 1000) - 1; i++) {
      flow.tick();
    }
    expect(flow.state).toBe('focus');

    // Tick one more second to reach exactly 20 minutes
    flow.tick();
    expect(flow.state).toBe('rest');
  });

  it('rest_ignores_all_user_events_until_done', () => {
    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks,
      speak: speakMock,
    });

    flow.start();

    // Fast forward through focus phase
    const focusTicks = (20 * 60 * 1000) / 1000;
    for (let i = 0; i < focusTicks; i++) {
      flow.tick();
    }
    expect(flow.state).toBe('rest');

    // Try to dispatch various user events during rest
    flow.dispatch({ type: 'tap' });
    flow.dispatch({ type: 'skip' });
    flow.dispatch({ type: 'complete' });
    flow.dispatch({ type: 'any_other_event' });

    // State should still be rest - no events can exit rest
    expect(flow.state).toBe('rest');

    // Tick through rest phase
    const restTicks = (3 * 60 * 1000) / 1000;
    for (let i = 0; i < restTicks; i++) {
      flow.tick();
    }

    // Now state should transition to focus (for same task)
    expect(flow.state).toBe('focus');
  });

  it('rest_done_resumes_same_task_focus', () => {
    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks,
      speak: speakMock,
    });

    flow.start();
    expect(flow.currentTask()?.id).toBe('task-1');

    // Fast forward through focus phase
    const focusTicks = (20 * 60 * 1000) / 1000;
    for (let i = 0; i < focusTicks; i++) {
      flow.tick();
    }
    expect(flow.state).toBe('rest');

    // Fast forward through rest phase
    const restTicks = (3 * 60 * 1000) / 1000;
    for (let i = 0; i < restTicks; i++) {
      flow.tick();
    }

    // Should be back in focus state, same task
    expect(flow.state).toBe('focus');
    expect(flow.currentTask()?.id).toBe('task-1');
  });

  it('speaks_at_both_transitions', async () => {
    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks,
      speak: speakMock,
    });

    flow.start();

    // Fast forward through focus phase
    const focusTicks = (20 * 60 * 1000) / 1000;
    for (let i = 0; i < focusTicks; i++) {
      flow.tick();
    }

    // Should have spoken the rest message
    expect(speakMock).toHaveBeenCalledWith('休息时间到！小鱼要喝水啦');

    // Fast forward through rest phase
    const restTicks = (3 * 60 * 1000) / 1000;
    for (let i = 0; i < restTicks; i++) {
      flow.tick();
    }

    // Should have spoken the resume message
    expect(speakMock).toHaveBeenCalledWith('休息好啦，回去继续！');
  });

  it('remainingMs_decrements_with_each_tick', () => {
    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks,
      speak: speakMock,
    });

    flow.start();
    const initialRemaining = flow.remainingMs();
    expect(initialRemaining).toBe(20 * 60 * 1000);

    flow.tick();
    expect(flow.remainingMs()).toBe(20 * 60 * 1000 - 1000);

    flow.tick();
    expect(flow.remainingMs()).toBe(20 * 60 * 1000 - 2000);
  });

  it('transitions_to_done_when_all_tasks_complete', () => {
    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks,
      speak: speakMock,
    });

    flow.start();
    expect(flow.state).toBe('focus');

    // Mark task as done externally
    flow.markTaskDone('task-1');

    // After current cycle completes, should transition to done
    // Fast forward through focus phase
    const focusTicks = (20 * 60 * 1000) / 1000;
    for (let i = 0; i < focusTicks; i++) {
      flow.tick();
    }
    expect(flow.state).toBe('rest');

    // Fast forward through rest phase
    const restTicks = (3 * 60 * 1000) / 1000;
    for (let i = 0; i < restTicks; i++) {
      flow.tick();
    }

    // Should be done since all tasks are complete
    expect(flow.state).toBe('done');
  });

  it('cycles_through_multiple_tasks', () => {
    const multipleTasks = [
      makeTask({ id: 'task-1', title: '任务1', order: 1 }),
      makeTask({ id: 'task-2', title: '任务2', order: 2 }),
    ];

    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks: multipleTasks,
      speak: speakMock,
    });

    flow.start();
    expect(flow.currentTask()?.id).toBe('task-1');

    // Mark first task as done
    flow.markTaskDone('task-1');

    // Fast forward through focus + rest
    const focusTicks = (20 * 60 * 1000) / 1000;
    const restTicks = (3 * 60 * 1000) / 1000;

    for (let i = 0; i < focusTicks; i++) {
      flow.tick();
    }
    for (let i = 0; i < restTicks; i++) {
      flow.tick();
    }

    // Should now be on task-2
    expect(flow.state).toBe('focus');
    expect(flow.currentTask()?.id).toBe('task-2');
  });

  it('markTaskDone_returns_immutable_update', () => {
    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks,
      speak: speakMock,
    });

    flow.start();
    
    // Get original task reference
    const originalTask = flow.currentTask();
    expect(originalTask?.done).toBe(false);

    // Mark task as done
    const updatedTasks = flow.markTaskDone('task-1');

    // Should return a new array (immutable update)
    expect(Array.isArray(updatedTasks)).toBe(true);
    expect(updatedTasks).not.toBe(tasks); // Different array reference
    
    // The returned task should have done: true
    const updatedTask = updatedTasks.find(t => t.id === 'task-1');
    expect(updatedTask?.done).toBe(true);
    
    // The current task in flow should also reflect the change
    expect(flow.currentTask()?.done).toBe(true);
  });

  it('markTaskDone_calls_onTaskDone_callback', () => {
    const onTaskDoneMock = vi.fn();
    
    const flow = createFocusFlow({
      focusMin: 20,
      restMin: 3,
      tasks,
      speak: speakMock,
      onTaskDone: onTaskDoneMock,
    });

    flow.start();
    flow.markTaskDone('task-1');

    // Should have called the callback with the task ID
    expect(onTaskDoneMock).toHaveBeenCalledWith('task-1');
  });
});
