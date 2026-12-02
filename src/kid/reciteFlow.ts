import type { Piece, SentenceLevel } from '../data/types';

export interface RoundResult {
  stickyIdxs: number[];
  passed: boolean;
}

export interface ReciteFlow {
  know(idx: number): void;
  stick(idx: number): void;
  hint(idx: number): string;
  finishRound(): RoundResult;
  getStatus(idx: number): SentenceLevel;
}

/**
 * Creates a recitation practice state machine.
 * Tracks which sentences are known/sticky.
 * Provides hints (first character) when stuck.
 *
 * @param piece - The piece to practice
 * @param activeIndices - Optional subset of sentence indices to practice.
 *   When provided, only these indices are iterated and checked for `passed`.
 *   Used for round 2+ to focus only on sticky sentences from the previous round.
 */
export function createReciteFlow(piece: Piece, activeIndices?: number[]): ReciteFlow {
  const statusMap = new Map<number, SentenceLevel>();
  const active = activeIndices ?? piece.sentences.map((_, i) => i);

  // Initialize active sentences as 'new'
  active.forEach(idx => {
    statusMap.set(idx, 'new');
  });

  function know(idx: number): void {
    statusMap.set(idx, 'known');
  }

  function stick(idx: number): void {
    statusMap.set(idx, 'sticky');
  }

  function hint(idx: number): string {
    const sentence = piece.sentences[idx];
    if (!sentence || sentence.length === 0) {
      return '';
    }
    return sentence[0];
  }

  function getStatus(idx: number): SentenceLevel {
    return statusMap.get(idx) ?? 'new';
  }

  function finishRound(): RoundResult {
    const stickyIdxs: number[] = [];

    // Collect sticky indices within the active set
    active.forEach(idx => {
      if (statusMap.get(idx) === 'sticky') {
        stickyIdxs.push(idx);
      }
    });

    // Passed only when all active sentences are known
    const allKnown = active.every(idx => statusMap.get(idx) === 'known');

    return {
      stickyIdxs: stickyIdxs.sort((a, b) => a - b),
      passed: allKnown,
    };
  }

  return {
    know,
    stick,
    hint,
    getStatus,
    finishRound,
  };
}
