import type { StudyBuddyDB } from './db';
import type { Task, Piece, WordList, Session, SentenceLevel } from './types';

/**
 * List tasks for a given date, excluding deleted tasks, sorted by order.
 */
export async function listTasksByDate(db: StudyBuddyDB, date: string): Promise<Task[]> {
  const tasks = await db.tasks
    .where('date')
    .equals(date)
    .filter(t => !t.deleted)
    .sortBy('order');
  return tasks;
}

/**
 * Add a new task. Generates id, sets updatedAt, deleted=false, done defaults to false.
 */
export async function addTask(
  db: StudyBuddyDB,
  input: Omit<Task, 'id' | 'updatedAt' | 'deleted' | 'done'> & { done?: boolean }
): Promise<Task> {
  const now = new Date().toISOString();
  const task: Task = {
    id: crypto.randomUUID(),
    date: input.date,
    type: input.type,
    refId: input.refId,
    title: input.title,
    description: input.description ?? '',
    order: input.order,
    priority: input.priority ?? 'normal',
    done: input.done ?? false,
    isReview: input.isReview,
    doneAt: input.done ? now : undefined,
    updatedAt: now,
    deleted: false,
    carriedFrom: input.carriedFrom,
  };
  await db.tasks.add(task);
  return task;
}

/**
 * Complete a task. Idempotent: if already done, does nothing.
 */
export async function completeTask(db: StudyBuddyDB, id: string): Promise<void> {
  const task = await db.tasks.get(id);
  if (!task) return;
  if (task.done) return; // idempotent: already done, no-op

  const now = new Date().toISOString();
  await db.tasks.update(id, {
    done: true,
    doneAt: now,
    updatedAt: now,
  });
}

/**
 * Upsert a piece (create or update).
 */
export async function upsertPiece(db: StudyBuddyDB, piece: Piece): Promise<void> {
  await db.pieces.put(piece);
}

/**
 * Upsert a word list (create or update).
 */
export async function upsertWordList(db: StudyBuddyDB, wordList: WordList): Promise<void> {
  await db.wordLists.put(wordList);
}

/**
 * Generate a unique ID (works in non-secure contexts).
 */
function generateId(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  // Fallback for non-secure contexts
  return Date.now().toString(36) + Math.random().toString(36).substr(2);
}

/**
 * Add a new piece.
 */
export async function addPiece(db: StudyBuddyDB, piece: Omit<Piece, 'id' | 'updatedAt' | 'deleted'>): Promise<void> {
  const now = new Date().toISOString();
  const fullPiece: Piece = {
    id: generateId(),
    ...piece,
    updatedAt: now,
    deleted: false,
  };
  await db.pieces.add(fullPiece);
}

/**
 * Update an existing piece.
 */
export async function updatePiece(db: StudyBuddyDB, id: string, updates: Partial<Omit<Piece, 'id' | 'updatedAt' | 'deleted'>>): Promise<void> {
  const now = new Date().toISOString();
  await db.pieces.update(id, {
    ...updates,
    updatedAt: now,
  });
}

/**
 * Soft delete a piece.
 */
export async function deletePiece(db: StudyBuddyDB, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.pieces.update(id, {
    deleted: true,
    updatedAt: now,
  });
}

/**
 * Add a new word list.
 */
export async function addWordList(db: StudyBuddyDB, wordList: Omit<WordList, 'id' | 'updatedAt' | 'deleted'>): Promise<void> {
  const now = new Date().toISOString();
  const fullWordList: WordList = {
    id: generateId(),
    ...wordList,
    updatedAt: now,
    deleted: false,
  };
  await db.wordLists.add(fullWordList);
}

/**
 * Update an existing word list.
 */
export async function updateWordList(db: StudyBuddyDB, id: string, updates: Partial<Omit<WordList, 'id' | 'updatedAt' | 'deleted'>>): Promise<void> {
  const now = new Date().toISOString();
  await db.wordLists.update(id, {
    ...updates,
    updatedAt: now,
  });
}

/**
 * Soft delete a word list.
 */
export async function deleteWordList(db: StudyBuddyDB, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.wordLists.update(id, {
    deleted: true,
    updatedAt: now,
  });
}

/**
 * Mark a sentence's mastery level. Creates or updates the SentenceStatus.
 */
export async function markSentence(
  db: StudyBuddyDB,
  pieceId: string,
  idx: number,
  level: SentenceLevel
): Promise<void> {
  const id = `${pieceId}:${idx}`;
  const now = new Date().toISOString();
  const existing = await db.sentenceStatuses.get(id);

  if (existing) {
    await db.sentenceStatuses.update(id, {
      level,
      lastSeenAt: now,
      updatedAt: now,
    });
  } else {
    await db.sentenceStatuses.add({
      id,
      pieceId,
      idx,
      level,
      lastSeenAt: now,
      updatedAt: now,
      deleted: false,
    });
  }
}

/**
 * Mark a word's result. Increments wrongCount when result is 'wrong'.
 */
export async function markWord(
  db: StudyBuddyDB,
  listId: string,
  word: string,
  result: 'right' | 'wrong'
): Promise<void> {
  const id = `${listId}:${word}`;
  const now = new Date().toISOString();
  const existing = await db.wordStatuses.get(id);

  if (existing) {
    const updates: Record<string, unknown> = {
      lastResult: result,
      lastSeenAt: now,
      updatedAt: now,
    };
    if (result === 'wrong') {
      updates.wrongCount = existing.wrongCount + 1;
    }
    await db.wordStatuses.update(id, updates);
  } else {
    await db.wordStatuses.add({
      id,
      listId,
      word,
      lastResult: result,
      wrongCount: result === 'wrong' ? 1 : 0,
      lastSeenAt: now,
      updatedAt: now,
      deleted: false,
    });
  }
}

/**
 * Record a session.
 */
export async function recordSession(db: StudyBuddyDB, session: Session): Promise<void> {
  await db.sessions.put(session);
}

/**
 * Set a meta key-value pair.
 */
export async function setMeta(db: StudyBuddyDB, key: string, value: string): Promise<void> {
  await db.meta.put({ key, value });
}

/**
 * Get a meta value by key. Returns undefined if not found.
 */
export async function getMeta(db: StudyBuddyDB, key: string): Promise<string | undefined> {
  const entry = await db.meta.get(key);
  return entry?.value;
}

/**
 * Soft-delete a task. Sets deleted=true and updates updatedAt timestamp.
 */
export async function softDeleteTask(db: StudyBuddyDB, id: string): Promise<void> {
  const now = new Date().toISOString();
  await db.tasks.update(id, {
    deleted: true,
    updatedAt: now,
  });
}

/**
 * Uncomplete a task (toggle done back to false).
 */
export async function uncompleteTask(db: StudyBuddyDB, id: string): Promise<void> {
  const task = await db.tasks.get(id);
  if (!task) return;
  if (!task.done) return;

  const now = new Date().toISOString();
  await db.tasks.update(id, {
    done: false,
    doneAt: undefined,
    updatedAt: now,
  });
}

/**
 * Update the order of a task.
 */
export async function updateTaskOrder(
  db: StudyBuddyDB,
  id: string,
  order: number
): Promise<void> {
  const now = new Date().toISOString();
  await db.tasks.update(id, {
    order,
    updatedAt: now,
  });
}

/**
 * Update a task's fields.
 */
export async function updateTask(
  db: StudyBuddyDB,
  id: string,
  updates: Partial<Pick<Task, 'title' | 'description' | 'priority' | 'order'>>
): Promise<void> {
  const now = new Date().toISOString();
  await db.tasks.update(id, {
    ...updates,
    updatedAt: now,
  });
}

/**
 * List all non-deleted pieces.
 */
export async function listPieces(db: StudyBuddyDB): Promise<Piece[]> {
  return db.pieces.filter(p => !p.deleted).toArray();
}

/**
 * List all non-deleted word lists.
 */
export async function listWordLists(db: StudyBuddyDB): Promise<WordList[]> {
  return db.wordLists.filter(w => !w.deleted).toArray();
}

/**
 * Check if a piece with the same title already exists.
 */
export async function pieceExists(db: StudyBuddyDB, title: string): Promise<boolean> {
  const existing = await db.pieces
    .where('title')
    .equals(title)
    .filter(p => !p.deleted)
    .first();
  return !!existing;
}

/**
 * Check if a word list with the same name already exists.
 */
export async function wordListExists(db: StudyBuddyDB, name: string): Promise<boolean> {
  const existing = await db.wordLists
    .where('name')
    .equals(name)
    .filter(w => !w.deleted)
    .first();
  return !!existing;
}
