import type { Task } from '../data/types';

export type FocusState = 'focus' | 'rest' | 'done';

export interface FocusFlowOptions {
  focusMin?: number;
  restMin?: number;
  tasks: Task[];
  speak: (text: string) => Promise<void>;
}

export interface FocusFlowEvent {
  type: string;
}

export interface FocusFlow {
  state: FocusState;
  remainingMs(): number;
  tick(): void;
  start(): void;
  currentTask(): Task | null;
  dispatch(event: FocusFlowEvent): void;
  markTaskDone(taskId: string): void;
}

/**
 * Creates a focus/rest timer state machine.
 * 
 * State transitions:
 * - focus → rest: after 20 minutes, speak rest message
 * - rest → focus: after 3 minutes, speak resume message (non-skippable)
 * - rest → done: if all tasks complete
 * 
 * During rest, no user events can exit the state (Review Focus #4).
 */
export function createFocusFlow(options: FocusFlowOptions): FocusFlow {
  const {
    focusMin = 20,
    restMin = 3,
    tasks,
    speak,
  } = options;

  let state: FocusState = 'focus';
  let currentTaskIndex = 0;
  let remainingMs = focusMin * 60 * 1000;
  let started = false;

  function getCurrentTask(): Task | null {
    if (currentTaskIndex >= tasks.length) return null;
    return tasks[currentTaskIndex] ?? null;
  }

  function start(): void {
    if (started) return;
    started = true;
    state = 'focus';
    remainingMs = focusMin * 60 * 1000;
  }

  function tick(): void {
    if (!started || state === 'done') return;

    remainingMs -= 1000;

    if (remainingMs <= 0) {
      if (state === 'focus') {
        // Focus complete, transition to rest
        speak('休息时间到！小鱼要喝水啦');
        state = 'rest';
        remainingMs = restMin * 60 * 1000;
      } else if (state === 'rest') {
        // Rest complete
        const task = getCurrentTask();
        if (task && task.done) {
          // Task is done, move to next task
          currentTaskIndex++;
          const nextTask = getCurrentTask();
          if (nextTask) {
            // More tasks, go back to focus
            speak('休息好啦，回去继续！');
            state = 'focus';
            remainingMs = focusMin * 60 * 1000;
          } else {
            // All tasks done
            state = 'done';
            remainingMs = 0;
          }
        } else {
          // Task not done, resume same task
          speak('休息好啦，回去继续！');
          state = 'focus';
          remainingMs = focusMin * 60 * 1000;
        }
      }
    }
  }

  function dispatch(event: FocusFlowEvent): void {
    // During rest, ignore all user events (Review Focus #4)
    if (state === 'rest') {
      return;
    }
    // No other events handled in focus or done states
  }

  function markTaskDone(taskId: string): void {
    const task = tasks.find(t => t.id === taskId);
    if (task) {
      task.done = true;
    }
  }

  return {
    get state() {
      return state;
    },
    remainingMs: () => remainingMs,
    tick,
    start,
    currentTask: getCurrentTask,
    dispatch,
    markTaskDone,
  };
}
