import { useState, useEffect } from 'react';
import type { StudyBuddyDB } from '../data/db';
import type { Task } from '../data/types';
import { listTasksByDate, completeTask, setMeta, getMeta } from '../data/repos';
import { useSpeak } from '../speech/useSpeak';
import { carryOverUndoneTasks } from './todayPlan';
import TaskBlock from './TaskBlock';
import { FocusTimer } from './FocusTimer';

interface PlanPageProps {
  db: StudyBuddyDB;
  today: string;
}

export default function PlanPage({ db, today }: PlanPageProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stars, setStars] = useState(0);
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const { speak } = useSpeak();

  useEffect(() => {
    async function init() {
      // Carry over yesterday's undone tasks
      await carryOverUndoneTasks(db, today);

      // Load today's tasks
      const todayTasks = await listTasksByDate(db, today);
      setTasks(todayTasks);

      // Load stars count from meta
      const starsValue = await getMeta(db, 'stars');
      if (starsValue) {
        setStars(parseInt(starsValue, 10));
      }
    }
    init();
  }, [db, today]);

  const handleDone = async (taskId: string) => {
    // Find the task to check if already done
    const task = tasks.find(t => t.id === taskId);
    if (!task || task.done) return;

    // Speak encouragement synchronously to preserve iOS user gesture
    // This must happen before any await to maintain the gesture chain
    speak('太棒了！');

    // Complete the task
    await completeTask(db, taskId);

    // Increment stars
    const newStars = stars + 1;
    setStars(newStars);
    await setMeta(db, 'stars', newStars.toString());

    // Update local state
    setTasks(prev => prev.map(t => t.id === taskId ? { ...t, done: true } : t));
  };

  const handleTaskClick = async (task: Task) => {
    // Speak the task title when tapped
    await speak(task.title);
    // Select task to show FocusTimer
    setSelectedTask(task);
  };

  const handleFocusComplete = () => {
    setSelectedTask(null);
  };

  // Show FocusTimer if a task is selected
  if (selectedTask) {
    return <FocusTimer tasks={[selectedTask]} onComplete={handleFocusComplete} />;
  }

  return (
    <div style={{ padding: '2rem' }}>
      <h1>今天的计划</h1>
      <div style={{ fontSize: '1.5rem', marginBottom: '1rem' }}>
        ⭐ {stars}
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
        {tasks.map(task => (
          <TaskBlock
            key={task.id}
            task={task}
            onDone={handleDone}
            onClick={handleTaskClick}
          />
        ))}
      </div>
    </div>
  );
}
