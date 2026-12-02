import type { StudyBuddyDB } from '../data/db';
import type { Task } from '../data/types';
import { listTasksByDate, addTask } from '../data/repos';

/**
 * Get yesterday's date in YYYY-MM-DD format.
 * Works purely with string manipulation to avoid timezone issues.
 */
function getYesterday(today: string): string {
  const [yearStr, monthStr, dayStr] = today.split('-');
  const year = parseInt(yearStr!, 10);
  const month = parseInt(monthStr!, 10);
  const day = parseInt(dayStr!, 10);

  if (day > 1) {
    return `${year}-${monthStr}-${String(day - 1).padStart(2, '0')}`;
  }

  // Day is 1, go to last day of previous month
  if (month > 1) {
    const prevMonth = month - 1;
    const lastDay = new Date(year, prevMonth, 0).getDate();
    return `${year}-${String(prevMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`;
  }

  // Month is 1 (January), go to Dec 31 of previous year
  return `${year - 1}-12-31`;
}

/**
 * Carry over yesterday's undone tasks to today.
 * Prevents duplicates by checking Task.carriedFrom field.
 * Returns the list of newly carried-over tasks.
 */
export async function carryOverUndoneTasks(db: StudyBuddyDB, today: string): Promise<Task[]> {
  const yesterday = getYesterday(today);

  // Get yesterday's tasks
  const yesterdayTasks = await listTasksByDate(db, yesterday);

  // Filter to undone tasks that haven't been carried over yet
  const undoneTasks = yesterdayTasks.filter(task => !task.done);

  // Get today's tasks to check for duplicates
  const todayTasks = await listTasksByDate(db, today);

  // Check which tasks have already been carried over
  const alreadyCarriedIds = new Set(
    todayTasks
      .filter(t => t.carriedFrom === yesterday)
      .map(t => t.title) // Use title as identifier since IDs change
  );

  // Carry over tasks that haven't been carried yet
  const carriedTasks: Task[] = [];
  for (const task of undoneTasks) {
    // Skip if already carried over (by title match)
    if (alreadyCarriedIds.has(task.title)) {
      continue;
    }

    // Create a new task for today with carriedFrom set
    const newTask = await addTask(db, {
      date: today,
      type: task.type,
      refId: task.refId,
      title: task.title,
      order: task.order,
      isReview: task.isReview,
      carriedFrom: yesterday,
    });

    carriedTasks.push(newTask);
  }

  return carriedTasks;
}
