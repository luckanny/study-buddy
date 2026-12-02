import type { StudyBuddyDB } from './db';
import type { Task } from './types';
import { addTask } from './repos';

export interface ReviewSuggestion {
  kind: 'recite' | 'dictation';
  refId: string;
  title: string;
  detail: {
    stickyIdxs?: number[];
    wrongWords?: string[];
  };
  lastSeenAt: string;
}

/**
 * Get review suggestions based on memory curve rules.
 * - Recitation: sentences marked 'sticky' (aggregated by piece)
 * - Dictation: words with wrongCount > 0 (aggregated by word list)
 * - Skip items practiced within last 48 hours
 */
export async function getReviewSuggestions(db: StudyBuddyDB): Promise<ReviewSuggestion[]> {
  const suggestions: ReviewSuggestion[] = [];
  const now = Date.now();
  const fortyEightHoursAgo = now - 48 * 60 * 60 * 1000;

  // 1. Get all sticky sentences (not deleted, not recently practiced)
  const allSentenceStatuses = await db.sentenceStatuses
    .filter(s => !s.deleted && s.level === 'sticky')
    .toArray();

  // Filter out recently practiced
  const oldStickySentences = allSentenceStatuses.filter(s => {
    const lastSeen = new Date(s.lastSeenAt).getTime();
    return lastSeen < fortyEightHoursAgo;
  });

  // Group by pieceId
  const stickyByPiece = new Map<string, number[]>();
  for (const status of oldStickySentences) {
    const existing = stickyByPiece.get(status.pieceId) || [];
    existing.push(status.idx);
    stickyByPiece.set(status.pieceId, existing);
  }

  // Get piece details and create suggestions
  for (const [pieceId, idxs] of stickyByPiece) {
    const piece = await db.pieces.get(pieceId);
    if (!piece || piece.deleted) continue;

    // Find the most recent lastSeenAt among all sticky sentences for this piece
    const pieceStatuses = oldStickySentences.filter(s => s.pieceId === pieceId);
    const lastSeenAt = pieceStatuses
      .map(s => new Date(s.lastSeenAt).getTime())
      .reduce((max, t) => Math.max(max, t), 0);

    suggestions.push({
      kind: 'recite',
      refId: pieceId,
      title: piece.title,
      detail: { stickyIdxs: idxs.sort((a, b) => a - b) },
      lastSeenAt: new Date(lastSeenAt).toISOString(),
    });
  }

  // 2. Get all words with wrongCount > 0 (not deleted, not recently practiced)
  const allWordStatuses = await db.wordStatuses
    .filter(w => !w.deleted && w.wrongCount > 0)
    .toArray();

  // Filter out recently practiced
  const oldWrongWords = allWordStatuses.filter(w => {
    const lastSeen = new Date(w.lastSeenAt).getTime();
    return lastSeen < fortyEightHoursAgo;
  });

  // Group by listId
  const wrongByList = new Map<string, string[]>();
  for (const status of oldWrongWords) {
    const existing = wrongByList.get(status.listId) || [];
    existing.push(status.word);
    wrongByList.set(status.listId, existing);
  }

  // Get word list details and create suggestions
  for (const [listId, words] of wrongByList) {
    const wordList = await db.wordLists.get(listId);
    if (!wordList || wordList.deleted) continue;

    // Find the most recent lastSeenAt among all wrong words for this list
    const listStatuses = oldWrongWords.filter(w => w.listId === listId);
    const lastSeenAt = listStatuses
      .map(w => new Date(w.lastSeenAt).getTime())
      .reduce((max, t) => Math.max(max, t), 0);

    suggestions.push({
      kind: 'dictation',
      refId: listId,
      title: wordList.name,
      detail: { wrongWords: words },
      lastSeenAt: new Date(lastSeenAt).toISOString(),
    });
  }

  return suggestions;
}

/**
 * Add a review suggestion to the plan as a task.
 */
export async function addSuggestionToPlan(
  db: StudyBuddyDB,
  suggestion: ReviewSuggestion,
  date: string
): Promise<Task> {
  // Get the next order number for this date
  const existingTasks = await db.tasks
    .where('date')
    .equals(date)
    .filter(t => !t.deleted)
    .toArray();
  
  const maxOrder = existingTasks.reduce((max, t) => Math.max(max, t.order), 0);

  return addTask(db, {
    date,
    type: suggestion.kind,
    refId: suggestion.refId,
    title: suggestion.title,
    order: maxOrder + 1,
    isReview: true,
  });
}
