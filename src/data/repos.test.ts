import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { StudyBuddyDB } from './db';
import {
  listTasksByDate,
  addTask,
  completeTask,
  upsertPiece,
  upsertWordList,
  markSentence,
  markWord,
  recordSession,
  setMeta,
  getMeta,
} from './repos';
import type { Task, Piece, WordList, Session } from './types';

let db: StudyBuddyDB;

beforeEach(async () => {
  // Create a fresh database instance for each test
  db = new StudyBuddyDB('test-db-' + Math.random().toString(36).substring(7));
  await db.open();
});

describe('Task CRUD', () => {
  it('task_crud_roundtrip', async () => {
    const taskInput = {
      date: '2026-12-02',
      type: 'recite' as const,
      refId: 'piece-1',
      title: '背诵古诗',
      order: 1,
    };

    // Add task
    const task = await addTask(db, taskInput);
    
    expect(task.id).toBeDefined();
    expect(task.date).toBe('2026-12-02');
    expect(task.type).toBe('recite');
    expect(task.refId).toBe('piece-1');
    expect(task.title).toBe('背诵古诗');
    expect(task.order).toBe(1);
    expect(task.done).toBe(false);
    expect(task.deleted).toBe(false);
    expect(task.updatedAt).toBeDefined();

    // List tasks by date
    const tasks = await listTasksByDate(db, '2026-12-02');
    expect(tasks).toHaveLength(1);
    expect(tasks[0].id).toBe(task.id);
  });

  it('completeTask_is_idempotent', async () => {
    const task = await addTask(db, {
      date: '2026-12-02',
      type: 'dictation',
      title: '听写单词',
      order: 1,
    });

    // Complete task first time
    await completeTask(db, task.id);
    const afterFirst = await db.tasks.get(task.id);
    expect(afterFirst?.done).toBe(true);
    expect(afterFirst?.doneAt).toBeDefined();
    const firstDoneAt = afterFirst?.doneAt;
    const firstUpdatedAt = afterFirst?.updatedAt;

    // Wait a bit to ensure timestamps would differ
    await new Promise(resolve => setTimeout(resolve, 10));

    // Complete task second time (should be idempotent)
    await completeTask(db, task.id);
    const afterSecond = await db.tasks.get(task.id);
    expect(afterSecond?.done).toBe(true);
    // doneAt should NOT change on second call (idempotent)
    expect(afterSecond?.doneAt).toBe(firstDoneAt);
    // updatedAt should NOT change on second call
    expect(afterSecond?.updatedAt).toBe(firstUpdatedAt);
  });

  it('listTasksByDate_excludes_deleted_and_sorts', async () => {
    // Add multiple tasks with different orders
    const task1 = await addTask(db, {
      date: '2026-12-02',
      type: 'recite',
      title: 'Task 1',
      order: 3,
    });

    const task2 = await addTask(db, {
      date: '2026-12-02',
      type: 'dictation',
      title: 'Task 2',
      order: 1,
    });

    const task3 = await addTask(db, {
      date: '2026-12-02',
      type: 'custom',
      title: 'Task 3',
      order: 2,
    });

    const task4 = await addTask(db, {
      date: '2026-12-02',
      type: 'recite',
      title: 'Task 4',
      order: 4,
    });

    // Delete one task
    await db.tasks.update(task3.id, { deleted: true, updatedAt: new Date().toISOString() });

    // List tasks - should exclude deleted and sort by order
    const tasks = await listTasksByDate(db, '2026-12-02');
    expect(tasks).toHaveLength(3);
    expect(tasks[0].order).toBe(1); // Task 2
    expect(tasks[1].order).toBe(3); // Task 1
    expect(tasks[2].order).toBe(4); // Task 4
    expect(tasks.map(t => t.title)).toEqual(['Task 2', 'Task 1', 'Task 4']);
  });
});

describe('Piece operations', () => {
  it('upsertPiece creates and updates', async () => {
    const piece: Piece = {
      id: 'piece-1',
      kind: 'poem',
      title: '静夜思',
      sentences: ['床前明月光', '疑是地上霜', '举头望明月', '低头思故乡'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    };

    await upsertPiece(db, piece);
    const retrieved = await db.pieces.get('piece-1');
    expect(retrieved).toEqual(piece);

    // Update piece
    const updatedPiece = { ...piece, title: '静夜思（修改）' };
    await upsertPiece(db, updatedPiece);
    const retrievedUpdated = await db.pieces.get('piece-1');
    expect(retrievedUpdated?.title).toBe('静夜思（修改）');
  });
});

describe('SentenceStatus operations', () => {
  it('markSentence creates and updates status', async () => {
    await markSentence(db, 'piece-1', 0, 'new');
    
    const status = await db.sentenceStatuses.get('piece-1:0');
    expect(status).toBeDefined();
    expect(status?.pieceId).toBe('piece-1');
    expect(status?.idx).toBe(0);
    expect(status?.level).toBe('new');
    expect(status?.lastSeenAt).toBeDefined();
    expect(status?.updatedAt).toBeDefined();

    // Update to sticky
    await markSentence(db, 'piece-1', 0, 'sticky');
    const updated = await db.sentenceStatuses.get('piece-1:0');
    expect(updated?.level).toBe('sticky');
  });
});

describe('WordList and WordStatus operations', () => {
  it('upsertWordList creates and updates', async () => {
    const wordList: WordList = {
      id: 'list-1',
      name: 'Unit 1',
      words: ['apple', 'banana', 'cherry'],
      updatedAt: new Date().toISOString(),
      deleted: false,
    };

    await upsertWordList(db, wordList);
    const retrieved = await db.wordLists.get('list-1');
    expect(retrieved).toEqual(wordList);
  });

  it('markWord_wrong_increments_count', async () => {
    // Mark word wrong first time
    await markWord(db, 'list-1', 'apple', 'wrong');
    
    let status = await db.wordStatuses.get('list-1:apple');
    expect(status).toBeDefined();
    expect(status?.lastResult).toBe('wrong');
    expect(status?.wrongCount).toBe(1);
    expect(status?.lastSeenAt).toBeDefined();

    // Mark word wrong second time
    await markWord(db, 'list-1', 'apple', 'wrong');
    status = await db.wordStatuses.get('list-1:apple');
    expect(status?.wrongCount).toBe(2);

    // Mark word right
    await markWord(db, 'list-1', 'apple', 'right');
    status = await db.wordStatuses.get('list-1:apple');
    expect(status?.lastResult).toBe('right');
    expect(status?.wrongCount).toBe(2); // wrongCount should NOT decrement
  });
});

describe('Session operations', () => {
  it('recordSession stores session', async () => {
    const session: Session = {
      id: 'session-1',
      date: '2026-12-02',
      kind: 'recite',
      taskId: 'task-1',
      refId: 'piece-1',
      detail: {
        sentencesSticky: [0, 2],
        focusMinutes: 15,
      },
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deleted: false,
    };

    await recordSession(db, session);
    const retrieved = await db.sessions.get('session-1');
    expect(retrieved).toEqual(session);
  });
});

describe('Meta operations', () => {
  it('setMeta and getMeta roundtrip', async () => {
    await setMeta(db, 'currentDate', '2026-12-02');
    const value = await getMeta(db, 'currentDate');
    expect(value).toBe('2026-12-02');

    // Update meta
    await setMeta(db, 'currentDate', '2026-12-03');
    const updated = await getMeta(db, 'currentDate');
    expect(updated).toBe('2026-12-03');
  });

  it('getMeta returns undefined for non-existent key', async () => {
    const value = await getMeta(db, 'nonexistent');
    expect(value).toBeUndefined();
  });
});
