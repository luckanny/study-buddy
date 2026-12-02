import { useEffect, useRef, useState } from 'react';
import type { Task } from '../data/types';
import { createFocusFlow } from './focusFlow';
import { useSpeak } from '../speech/useSpeak';

interface FocusTimerProps {
  tasks: Task[];
  focusMin?: number;
  restMin?: number;
  onComplete: () => void;
  onTaskDone?: (taskId: string) => void;
}

/**
 * Focus timer component with circular progress and fish placeholder.
 * 
 * Displays a 20-minute focus session followed by 3-minute rest.
 * Uses setInterval to drive the state machine.
 * 
 * iOS Safari requires speech synthesis to be initiated from a user gesture.
 * The component shows a start button that, when clicked, primes the speech
 * synthesis before starting the timer.
 */
export function FocusTimer({ tasks, focusMin = 20, restMin = 3, onComplete, onTaskDone }: FocusTimerProps) {
  const { speak } = useSpeak();
  const [state, setState] = useState<'focus' | 'rest' | 'done' | 'idle'>('idle');
  const [remainingMs, setRemainingMs] = useState(focusMin * 60 * 1000);
  const [totalFocusMs, setTotalFocusMs] = useState(0);
  const [currentTask, setCurrentTask] = useState<Task | null>(null);
  const flowRef = useRef<ReturnType<typeof createFocusFlow> | null>(null);
  const intervalRef = useRef<number | null>(null);
  const onCompleteRef = useRef(onComplete);
  const onTaskDoneRef = useRef(onTaskDone);

  // Keep refs current
  useEffect(() => {
    onCompleteRef.current = onComplete;
    onTaskDoneRef.current = onTaskDone;
  }, [onComplete, onTaskDone]);

  // Handle start button click - primes speech synthesis (iOS requirement)
  const handleStart = async () => {
    // Speak feedback
    await speak('开始专注');
    
    // Create flow
    const flow = createFocusFlow({
      focusMin,
      restMin,
      tasks,
      speak,
      onTaskDone: (taskId) => {
        if (onTaskDoneRef.current) {
          onTaskDoneRef.current(taskId);
        }
      },
    });
    flowRef.current = flow;

    // Prime speech synthesis from user gesture (iOS requirement)
    // This must happen in a click handler
    await flow.primeSpeech();

    // Start the timer
    flow.start();
    setState('focus');
    setRemainingMs(flow.remainingMs());
    setTotalFocusMs(flow.totalFocusMs());
    setCurrentTask(flow.currentTask());

    // Start interval to drive tick
    intervalRef.current = window.setInterval(() => {
      flow.tick();
      setState(flow.state);
      setRemainingMs(flow.remainingMs());
      setTotalFocusMs(flow.totalFocusMs());
      setCurrentTask(flow.currentTask());

      if (flow.state === 'done') {
        if (intervalRef.current) {
          window.clearInterval(intervalRef.current);
          intervalRef.current = null;
        }
        // Don't auto-navigate, let user see the completion screen
      }
    }, 1000);
  };

  // Cleanup interval on unmount
  useEffect(() => {
    return () => {
      if (intervalRef.current) {
        window.clearInterval(intervalRef.current);
        intervalRef.current = null;
      }
    };
  }, []);

  // Format time as MM:SS
  const formatTime = (ms: number): string => {
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  };

  // Handle mark task done
  const handleMarkDone = () => {
    const currentTask = flowRef.current?.currentTask();
    if (currentTask && flowRef.current) {
      flowRef.current.markTaskDone(currentTask.id);
      speak('太棒了！任务完成！');
    }
  };

  // Calculate progress percentage
  const totalMs = state === 'focus' ? focusMin * 60 * 1000 : restMin * 60 * 1000;
  const progress = ((totalMs - remainingMs) / totalMs) * 100;

  // Circular progress styles
  const circleSize = 200;
  const strokeWidth = 10;
  const radius = (circleSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  // Show start button in idle state
  if (state === 'idle') {
    return (
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '2rem',
          minHeight: '400px',
        }}
      >
        <div style={{ fontSize: '4rem', marginBottom: '2rem' }}>🐟</div>
        <button
          onClick={handleStart}
          aria-label="开始专注"
          style={{
            fontSize: '1.5rem',
            padding: '1rem 2rem',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
          }}
        >
          开始专注
        </button>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        minHeight: '400px',
      }}
    >
      {/* Circular progress */}
      <svg
        width={circleSize}
        height={circleSize}
        style={{
          transform: 'rotate(-90deg)',
          marginBottom: '1rem',
        }}
      >
        {/* Background circle */}
        <circle
          cx={circleSize / 2}
          cy={circleSize / 2}
          r={radius}
          stroke="#e0e0e0"
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Progress circle */}
        <circle
          cx={circleSize / 2}
          cy={circleSize / 2}
          r={radius}
          stroke={state === 'focus' ? '#4CAF50' : '#2196F3'}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </svg>

      {/* Fish placeholder during focus */}
      {state === 'focus' && (
        <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🐟</div>
      )}

      {/* State label */}
      <div
        style={{
          fontSize: '1.5rem',
          fontWeight: 'bold',
          marginBottom: '0.5rem',
          color: state === 'focus' ? '#4CAF50' : '#2196F3',
        }}
      >
        {state === 'focus' && '专注'}
        {state === 'rest' && '休息'}
        {state === 'done' && '完成'}
      </div>

      {/* Time remaining */}
      {state !== 'done' && (
        <div style={{ fontSize: '2rem', fontFamily: 'monospace' }}>
          {formatTime(remainingMs)}
        </div>
      )}

      {/* Current task title */}
      {currentTask && state !== 'done' && (
        <div style={{ fontSize: '1.2rem', marginTop: '1rem', color: '#666' }}>
          {currentTask.title}
        </div>
      )}

      {/* Mark task done button */}
      {currentTask && state === 'focus' && (
        <button
          onClick={handleMarkDone}
          aria-label="完成此任务"
          style={{
            fontSize: '1.2rem',
            padding: '0.75rem 1.5rem',
            marginTop: '1rem',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
          }}
        >
          完成此任务
        </button>
      )}

      {/* Total focus time */}
      {state !== 'done' && (
        <div style={{ fontSize: '1rem', marginTop: '1rem', color: '#666' }}>
          累计专注：{formatTime(totalFocusMs)}
        </div>
      )}

      {/* Completion screen */}
      {state === 'done' && (
        <>
          <div style={{ fontSize: '4rem', marginBottom: '1rem' }}>🎉</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1rem', color: '#4CAF50' }}>
            全部完成！
          </div>
          <div style={{ fontSize: '1.2rem', marginTop: '1rem', color: '#666' }}>
            累计专注：{formatTime(totalFocusMs)}
          </div>
          <button
            onClick={onCompleteRef.current}
            aria-label="返回"
            style={{
              fontSize: '1.2rem',
              padding: '0.75rem 1.5rem',
              marginTop: '2rem',
              backgroundColor: '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '0.5rem',
              cursor: 'pointer',
            }}
          >
            返回
          </button>
        </>
      )}
    </div>
  );
}
