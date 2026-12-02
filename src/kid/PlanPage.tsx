import { useState, useEffect } from 'react';
import type { StudyBuddyDB } from '../data/db';
import type { Task, Piece, WordList } from '../data/types';
import { listTasksByDate, completeTask, setMeta, getMeta, listPieces, listWordLists } from '../data/repos';
import { useSpeak } from '../speech/useSpeak';
import { carryOverUndoneTasks } from './todayPlan';
import TaskBlock from './TaskBlock';
import { FocusTimer } from './FocusTimer';
import RecitePage from './RecitePage';
import DictationPage from './DictationPage';

interface PlanPageProps {
  db: StudyBuddyDB;
  today: string;
}

export default function PlanPage({ db, today }: PlanPageProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [stars, setStars] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [focusTasks, setFocusTasks] = useState<Task[]>([]);
  const [focusMin, setFocusMin] = useState(20);
  const [restMin, setRestMin] = useState(3);
  const [activeTask, setActiveTask] = useState<Task | null>(null);
  const [activePiece, setActivePiece] = useState<Piece | null>(null);
  const [activeWordList, setActiveWordList] = useState<WordList | null>(null);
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

      // Load focus/rest settings
      const focusValue = await getMeta(db, 'focusMin');
      const restValue = await getMeta(db, 'restMin');
      if (focusValue) setFocusMin(parseInt(focusValue, 10));
      if (restValue) setRestMin(parseInt(restValue, 10));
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
    
    // Navigate to the appropriate page based on task type
    if (task.type === 'recite' && task.refId) {
      // Load the piece
      const pieces = await listPieces(db);
      const piece = pieces.find(p => p.id === task.refId);
      if (piece) {
        setActiveTask(task);
        setActivePiece(piece);
        return;
      }
    } else if (task.type === 'dictation' && task.refId) {
      // Load the word list
      const wordLists = await listWordLists(db);
      const wordList = wordLists.find(w => w.id === task.refId);
      if (wordList) {
        setActiveTask(task);
        setActiveWordList(wordList);
        return;
      }
    }
    
    // For custom tasks or tasks without refId, use focus timer
    // Get all undone tasks starting from this one, sorted by priority
    const priorityOrder = { high: 0, normal: 1, low: 2 };
    const undoneTasks = tasks
      .filter(t => !t.done)
      .sort((a, b) => {
        const aPriority = priorityOrder[a.priority || 'normal'];
        const bPriority = priorityOrder[b.priority || 'normal'];
        if (aPriority !== bPriority) {
          return aPriority - bPriority;
        }
        return a.order - b.order;
      });
    
    // Find the clicked task in the sorted list and get all tasks from that point
    const clickedIndex = undoneTasks.findIndex(t => t.id === task.id);
    const tasksToFocus = clickedIndex >= 0 ? undoneTasks.slice(clickedIndex) : [task];
    
    setFocusTasks(tasksToFocus);
    setFocusMode(true);
  };

  const handleFocusComplete = async () => {
    // Reload tasks to reflect any completions
    const todayTasks = await listTasksByDate(db, today);
    setTasks(todayTasks);
    setFocusMode(false);
    setFocusTasks([]);
  };

  const handleTaskDone = async (taskId: string) => {
    // Mark task as done
    await completeTask(db, taskId);
    
    // Increment stars
    const newStars = stars + 1;
    setStars(newStars);
    await setMeta(db, 'stars', newStars.toString());
  };

  const handleReciteComplete = async () => {
    if (activeTask) {
      await handleTaskDone(activeTask.id);
    }
    setActiveTask(null);
    setActivePiece(null);
    // Reload tasks
    const todayTasks = await listTasksByDate(db, today);
    setTasks(todayTasks);
  };

  const handleDictationComplete = async () => {
    if (activeTask) {
      await handleTaskDone(activeTask.id);
    }
    setActiveTask(null);
    setActiveWordList(null);
    // Reload tasks
    const todayTasks = await listTasksByDate(db, today);
    setTasks(todayTasks);
  };

  // Show RecitePage if active
  if (activeTask && activePiece) {
    return (
      <RecitePage
        db={db}
        task={activeTask}
        piece={activePiece}
        onComplete={handleReciteComplete}
      />
    );
  }

  // Show DictationPage if active
  if (activeTask && activeWordList) {
    return (
      <DictationPage
        db={db}
        task={activeTask}
        wordList={activeWordList}
        onComplete={handleDictationComplete}
      />
    );
  }

  // Show FocusTimer if in focus mode
  if (focusMode && focusTasks.length > 0) {
    return (
      <FocusTimer
        tasks={focusTasks}
        focusMin={focusMin}
        restMin={restMin}
        onComplete={handleFocusComplete}
        onTaskDone={handleTaskDone}
      />
    );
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
