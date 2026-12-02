import type { Task } from '../data/types';

export type FocusState = 'focus' | 'rest' | 'done';

export interface FocusFlowOptions {
  focusMin?: number;
  restMin?: number;
  tasks: Task[];
  speak: (text: string) => Promise<void>;
  onTaskDone?: (taskId: string) => void;
}

export interface FocusFlowEvent {
  type: string;
}

export interface FocusFlow {
  state: FocusState;
  remainingMs(): number;
  totalFocusMs(): number;
  tick(): void;
  start(): void;
  currentTask(): Task | null;
  dispatch(event: FocusFlowEvent): void;
  markTaskDone(taskId: string): Task[];
  primeSpeech(): Promise<void>;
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
    tasks: initialTasks,
    speak,
    onTaskDone,
  } = options;

  let state: FocusState = 'focus';
  let currentTaskIndex = 0;
  let remainingMs = focusMin * 60 * 1000;
  let totalFocusMs = 0;
  let started = false;
  let tasks = [...initialTasks];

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
    
    // Track total focus time
    if (state === 'focus') {
      totalFocusMs += 1000;
    }

    if (remainingMs <= 0) {
      if (state === 'focus') {
        // Focus complete, transition to rest
        // Note: speak() called from setInterval may not work on iOS Safari
        // This is a known limitation - mid-session speech may be silenced
        speak('休息时间到！小鱼要喝水啦').catch(() => {
          // Silently fail on iOS gesture restriction
        });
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
            speak('休息好啦，回去继续！').catch(() => {
              // Silently fail on iOS gesture restriction
            });
            state = 'focus';
            remainingMs = focusMin * 60 * 1000;
          } else {
            // All tasks done
            state = 'done';
            remainingMs = 0;
          }
        } else {
          // Task not done, resume same task
          speak('休息好啦，回去继续！').catch(() => {
            // Silently fail on iOS gesture restriction
          });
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

  function markTaskDone(taskId: string): Task[] {
    const taskIndex = tasks.findIndex(t => t.id === taskId);
    if (taskIndex === -1) return tasks;
    
    // Immutable update: create new tasks array with updated task
    const updatedTasks = tasks.map((t, i) => 
      i === taskIndex ? { ...t, done: true } : t
    );
    tasks = updatedTasks;
    
    // If the current task is marked done during focus, move to next task immediately
    if (taskIndex === currentTaskIndex && state === 'focus') {
      currentTaskIndex++;
      const nextTask = getCurrentTask();
      
      if (nextTask) {
        // More tasks, start next focus session immediately
        speak('太棒了！下一个任务').catch(() => {});
        remainingMs = focusMin * 60 * 1000;
      } else {
        // All tasks done
        speak('全部完成啦！').catch(() => {});
        state = 'done';
        remainingMs = 0;
      }
    }
    
    // Notify parent via callback
    if (onTaskDone) {
      onTaskDone(taskId);
    }
    
    return tasks;
  }

  // Prime speech synthesis from a user gesture (iOS requirement)
  // Call this from a click handler before starting the timer
  async function primeSpeech(): Promise<void> {
    // Speak a silent or very short phrase to unlock speech synthesis
    // This must be called from a user gesture handler
    await speak('');
  }

  return {
    get state() {
      return state;
    },
    remainingMs: () => remainingMs,
    totalFocusMs: () => totalFocusMs,
    tick,
    start,
    currentTask: getCurrentTask,
    dispatch,
    markTaskDone,
    primeSpeech,
  };
}
