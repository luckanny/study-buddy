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
 */
export function createReciteFlow(piece: Piece): ReciteFlow {
  const statusMap = new Map<number, SentenceLevel>();

  // Initialize all sentences as 'new'
  piece.sentences.forEach((_, idx) => {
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

    // Collect all sticky indices
    statusMap.forEach((level, idx) => {
      if (level === 'sticky') {
        stickyIdxs.push(idx);
      }
    });

    // Passed only when all sentences are known (none are sticky or new)
    const allKnown = piece.sentences.every((_, idx) => {
      const status = statusMap.get(idx);
      return status === 'known';
    });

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
