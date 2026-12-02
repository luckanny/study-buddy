import { describe, it, expect, vi } from 'vitest';
import { createReciteFlow } from './reciteFlow';
import type { Piece } from '../data/types';

function makePiece(overrides: Partial<Piece> = {}): Piece {
  return {
    id: 'piece-1',
    kind: 'poem',
    title: '静夜思',
    sentences: ['床前明月光', '疑是地上霜', '举头望明月', '低头思故乡'],
    updatedAt: new Date().toISOString(),
    deleted: false,
    ...overrides,
  };
}

describe('reciteFlow', () => {
  it('first_stuck_round_marks_sentence_sticky', () => {
    const piece = makePiece();
    const flow = createReciteFlow(piece);

    // Mark first sentence as known
    flow.know(0);

    // Mark second sentence as sticky (stuck)
    flow.stick(1);

    // Finish the round
    const result = flow.finishRound();

    // Should have sticky indices
    expect(result.stickyIdxs).toContain(1);
    expect(result.stickyIdxs).not.toContain(0);
  });

  it('hint_returns_first_character', () => {
    const piece = makePiece();
    const flow = createReciteFlow(piece);

    const hint = flow.hint(0);

    // Should return first character of the sentence
    expect(hint).toBe('床');
  });

  it('passed_only_when_all_known', () => {
    const piece = makePiece();
    const flow = createReciteFlow(piece);

    // Mark only some sentences as known
    flow.know(0);
    flow.know(1);

    let result = flow.finishRound();
    expect(result.passed).toBe(false); // Not all known

    // Create new flow and mark all as known
    const flow2 = createReciteFlow(piece);
    flow2.know(0);
    flow2.know(1);
    flow2.know(2);
    flow2.know(3);

    result = flow2.finishRound();
    expect(result.passed).toBe(true); // All known
  });

  it('next_round_reads_only_sticky_sentences', () => {
    const piece = makePiece();
    const flow = createReciteFlow(piece);

    // First round: mark some as known, some as sticky
    flow.know(0);
    flow.stick(1);
    flow.know(2);
    flow.stick(3);

    const result = flow.finishRound();

    // Next round should only include sticky sentences
    expect(result.stickyIdxs).toEqual([1, 3]);

    // Create round 2 flow with only sticky indices
    const round2Flow = createReciteFlow(piece, result.stickyIdxs);

    // Round 2 should only track indices 1 and 3
    expect(round2Flow.getStatus(0)).toBe('new'); // Not in active set
    expect(round2Flow.getStatus(1)).toBe('new'); // In active set, starts as new
    expect(round2Flow.getStatus(2)).toBe('new'); // Not in active set
    expect(round2Flow.getStatus(3)).toBe('new'); // In active set, starts as new

    // Mark both as known in round 2
    round2Flow.know(1);
    round2Flow.know(3);

    const round2Result = round2Flow.finishRound();

    // Round 2 should pass (all active sentences are known)
    expect(round2Result.passed).toBe(true);
    expect(round2Result.stickyIdxs).toEqual([]);
  });

  it('tracks_sentence_status_correctly', () => {
    const piece = makePiece();
    const flow = createReciteFlow(piece);

    // Initially all sentences should be 'new'
    expect(flow.getStatus(0)).toBe('new');
    expect(flow.getStatus(1)).toBe('new');

    // Mark one as known
    flow.know(0);
    expect(flow.getStatus(0)).toBe('known');
    expect(flow.getStatus(1)).toBe('new');

    // Mark one as sticky
    flow.stick(1);
    expect(flow.getStatus(1)).toBe('sticky');
  });

  it('handles_empty_piece', () => {
    const piece = makePiece({ sentences: [] });
    const flow = createReciteFlow(piece);

    const result = flow.finishRound();
    expect(result.passed).toBe(true); // Empty piece is considered passed
    expect(result.stickyIdxs).toEqual([]);
  });

  it('hint_handles_out_of_bounds', () => {
    const piece = makePiece();
    const flow = createReciteFlow(piece);

    const hint = flow.hint(999);
    expect(hint).toBe('');
  });

  it('can_change_status_from_sticky_to_known', () => {
    const piece = makePiece();
    const flow = createReciteFlow(piece);

    // Mark as sticky first
    flow.stick(0);
    expect(flow.getStatus(0)).toBe('sticky');

    // Then mark as known
    flow.know(0);
    expect(flow.getStatus(0)).toBe('known');
  });
});
