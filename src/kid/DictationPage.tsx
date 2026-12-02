import { useState } from 'react';
import type { StudyBuddyDB } from '../data/db';
import type { Task, WordList } from '../data/types';
import { markWord, recordSession } from '../data/repos';
import { useSpeak } from '../speech/useSpeak';
import { createDictationFlow } from './dictationFlow';

interface DictationPageProps {
  db: StudyBuddyDB;
  task: Task;
  wordList: WordList;
  onComplete?: () => void;
}

export default function DictationPage({ db, task, wordList, onComplete }: DictationPageProps) {
  const [started, setStarted] = useState(false);
  const [flow, setFlow] = useState(() => createDictationFlow(wordList));
  const [isGrading, setIsGrading] = useState(false);
  const [hasGraded, setHasGraded] = useState(false);
  const [showSummary, setShowSummary] = useState(false);
  const [summary, setSummary] = useState<{ wrong: string[] }>({ wrong: [] });
  const { speak } = useSpeak();

  const handleStart = async () => {
    // Prime speech synthesis in click handler (iOS requirement)
    // Use a short word instead of empty string to ensure proper initialization
    if (wordList.words.length > 0) {
      await speak(wordList.words[0]);
    }
    setStarted(true);
    flow.begin();
    // Speak the first word again (it will be queued after the first one)
    if (flow.currentWord) {
      await speak(flow.currentWord);
    }
  };

  const handleRepeat = async () => {
    if (flow.currentWord) {
      await speak(flow.currentWord);
    }
  };

  const handleWroteIt = async () => {
    flow.wroteIt();
    setIsGrading(true);
    // Show the word for checking
    if (flow.currentWord) {
      await speak(flow.currentWord);
    }
  };

  const handleGrade = async (result: 'right' | 'wrong') => {
    if (flow.currentWord) {
      flow.grade(flow.currentWord, result);
      // Record to database
      await markWord(db, wordList.id, flow.currentWord, result);
      // Add speech feedback
      await speak(result === 'right' ? '对' : '错');
      setHasGraded(true);
    }
  };

  const handleNext = async () => {
    const currentIdx = flow.currentIndex;
    const totalWords = flow.totalWords;

    // Check if this is the last word
    if (currentIdx >= totalWords - 1) {
      // Finish the dictation
      const result = flow.finish();
      setSummary(result);
      setShowSummary(true);
      setHasGraded(false);
      
      // Speak summary
      if (result.wrong.length > 0) {
        await speak(`错 ${result.wrong.length} 个，下次还要练`);
      } else {
        await speak('全部正确！太棒了！');
      }

      // Record session
      const session = {
        id: crypto.randomUUID(),
        date: new Date().toLocaleDateString('sv'),
        kind: 'dictation' as const,
        taskId: task.id,
        refId: wordList.id,
        detail: {
          wordsWrong: result.wrong,
        },
        startedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        deleted: false,
      };
      await recordSession(db, session);
    } else {
      // Move to next word
      flow.next();
      setIsGrading(false);
      setHasGraded(false);
      // Speak the next word
      if (flow.currentWord) {
        await speak(flow.currentWord);
      }
    }
  };

  const handleComplete = async () => {
    await speak('完成');
    if (onComplete) {
      onComplete();
    }
  };

  // Show start button if not started
  if (!started) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h1>{wordList.name}</h1>
        <p style={{ fontSize: '1.2rem', margin: '2rem 0' }}>
          准备好默写了吗？
        </p>
        <button
          onClick={handleStart}
          aria-label="开始默写"
          style={{
            fontSize: '1.5rem',
            padding: '1rem 2rem',
            backgroundColor: '#2196F3',
            color: 'white',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
          }}
        >
          开始默写
        </button>
      </div>
    );
  }

  // Show summary
  if (showSummary) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h1>默写完成！</h1>
        <div style={{ fontSize: '2rem', margin: '2rem 0' }}>
          错 {summary.wrong.length} 个
        </div>
        {summary.wrong.length > 0 && (
          <div style={{ marginBottom: '2rem' }}>
            <h3>需要练习的词：</h3>
            <div style={{ fontSize: '1.5rem', color: '#f44336' }}>
              {summary.wrong.join('、')}
            </div>
          </div>
        )}
        <button
          onClick={handleComplete}
          aria-label="完成"
          style={{
            fontSize: '1.5rem',
            padding: '1rem 2rem',
            backgroundColor: '#4CAF50',
            color: 'white',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
          }}
        >
          完成
        </button>
      </div>
    );
  }

  // Show current word
  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>{wordList.name}</h1>
      <div style={{ fontSize: '1.2rem', marginBottom: '1rem' }}>
        第 {flow.currentIndex + 1}/{flow.totalWords} 个
      </div>

      {/* Show word only in grading state */}
      {isGrading && flow.currentWord && (
        <div style={{
          fontSize: '3rem',
          margin: '2rem 0',
          padding: '2rem',
          backgroundColor: '#f0f0f0',
          borderRadius: '1rem',
        }}>
          {flow.currentWord}
        </div>
      )}

      {/* Action buttons */}
      <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
        {!isGrading ? (
          <>
            <button
              onClick={handleRepeat}
              aria-label="再读一遍"
              style={{
                fontSize: '1.5rem',
                padding: '1rem 2rem',
                backgroundColor: '#FF9800',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
              }}
            >
              再读一遍
            </button>
            <button
              onClick={handleWroteIt}
              aria-label="写好了"
              style={{
                fontSize: '1.5rem',
                padding: '1rem 2rem',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
              }}
            >
              写好了
            </button>
            <button
              aria-label="下一个"
              disabled
              style={{
                fontSize: '1.5rem',
                padding: '1rem 2rem',
                backgroundColor: '#ccc',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'not-allowed',
              }}
            >
              下一个
            </button>
          </>
        ) : (
          <>
            <button
              onClick={async () => {
                await handleGrade('right');
              }}
              aria-label="对"
              style={{
                fontSize: '1.5rem',
                padding: '1rem 2rem',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
              }}
            >
              对
            </button>
            <button
              onClick={async () => {
                await handleGrade('wrong');
              }}
              aria-label="错"
              style={{
                fontSize: '1.5rem',
                padding: '1rem 2rem',
                backgroundColor: '#f44336',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: 'pointer',
              }}
            >
              错
            </button>
            <button
              onClick={handleNext}
              aria-label="下一个"
              disabled={!hasGraded}
              style={{
                fontSize: '1.5rem',
                padding: '1rem 2rem',
                backgroundColor: hasGraded ? '#2196F3' : '#ccc',
                color: 'white',
                border: 'none',
                borderRadius: '0.5rem',
                cursor: hasGraded ? 'pointer' : 'not-allowed',
              }}
            >
              下一个
            </button>
          </>
        )}
      </div>
    </div>
  );
}
