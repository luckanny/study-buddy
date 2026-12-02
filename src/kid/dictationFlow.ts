import type { WordList } from '../data/types';

export interface DictationResult {
  wrong: string[];
}

export interface DictationFlow {
  currentIndex: number;
  currentWord: string | undefined;
  totalWords: number;
  begin(): void;
  repeat(): void;
  wroteIt(): void;
  grade(word: string, result: 'right' | 'wrong'): void;
  next(): void;
  finish(): DictationResult;
}

/**
 * Creates a dictation practice state machine.
 * Tracks current word index and records right/wrong results.
 * Provides summary at end.
 *
 * Flow:
 * 1. begin() - speaks first word
 * 2. repeat() - repeats current word (optional)
 * 3. wroteIt() - enters grading state (shows word for checking)
 * 4. grade(word, result) - records the result
 * 5. next() - moves to next word
 * 6. finish() - returns summary with wrong words
 *
 * @param list - The word list to practice
 */
export function createDictationFlow(list: WordList): DictationFlow {
  let currentIndex = -1;
  let isGrading = false;
  let hasGraded = false;
  const results = new Map<string, 'right' | 'wrong'>();

  function getCurrentWord(): string | undefined {
    if (currentIndex >= 0 && currentIndex < list.words.length) {
      return list.words[currentIndex];
    }
    return undefined;
  }

  function begin(): void {
    if (list.words.length === 0) {
      currentIndex = 0;
      return;
    }
    currentIndex = 0;
    isGrading = false;
    hasGraded = false;
  }

  function repeat(): void {
    // Stay on current word, just repeat it
    // No state change needed
  }

  function wroteIt(): void {
    if (currentIndex < 0 || currentIndex >= list.words.length) {
      return;
    }
    isGrading = true;
  }

  function grade(word: string, result: 'right' | 'wrong'): void {
    if (!isGrading) {
      return; // Cannot grade before wroteIt()
    }
    // Record the result (idempotent - last grade wins)
    results.set(word, result);
    hasGraded = true;
  }

  function next(): void {
    if (!hasGraded) {
      return; // Cannot move to next before grading
    }

    if (currentIndex < list.words.length - 1) {
      currentIndex++;
      isGrading = false;
      hasGraded = false;
    }
  }

  function finish(): DictationResult {
    const wrong: string[] = [];
    results.forEach((result, word) => {
      if (result === 'wrong') {
        wrong.push(word);
      }
    });
    return { wrong };
  }

  return {
    get currentIndex() {
      return currentIndex;
    },
    get currentWord() {
      return getCurrentWord();
    },
    get totalWords() {
      return list.words.length;
    },
    begin,
    repeat,
    wroteIt,
    grade,
    next,
    finish,
  };
}
