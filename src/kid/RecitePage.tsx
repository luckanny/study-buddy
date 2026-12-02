import { useState, useEffect } from 'react';
import type { StudyBuddyDB } from '../data/db';
import type { Piece, Task } from '../data/types';
import { markSentence, recordSession } from '../data/repos';
import { useSpeak } from '../speech/useSpeak';
import { createReciteFlow } from './reciteFlow';

interface RecitePageProps {
  db: StudyBuddyDB;
  task: Task;
  piece: Piece;
  onComplete?: () => void;
}

export default function RecitePage({ db, task, piece, onComplete }: RecitePageProps) {
  const [flow, setFlow] = useState(() => createReciteFlow(piece));
  const [currentIdx, setCurrentIdx] = useState(0);
  const [round, setRound] = useState(1);
  const { speak } = useSpeak();

  // Speak the current sentence when it changes
  useEffect(() => {
    if (currentIdx < piece.sentences.length) {
      speak(piece.sentences[currentIdx]);
    }
  }, [currentIdx, piece.sentences, speak]);

  const handleKnow = async () => {
    // Speak encouragement
    await speak('太棒了！');

    // Mark as known
    flow.know(currentIdx);
    await markSentence(db, piece.id, currentIdx, 'known');

    // Move to next sentence
    moveToNext();
  };

  const handleStuck = async () => {
    // Get hint (first character)
    const hint = flow.hint(currentIdx);
    
    // Speak the hint
    await speak(hint);
    
    // Speak the full sentence again
    await speak(piece.sentences[currentIdx]);

    // Mark as sticky
    flow.stick(currentIdx);
    await markSentence(db, piece.id, currentIdx, 'sticky');

    // Move to next sentence
    moveToNext();
  };

  const moveToNext = () => {
    if (currentIdx < piece.sentences.length - 1) {
      setCurrentIdx(currentIdx + 1);
    } else {
      // Round complete
      finishRound();
    }
  };

  const finishRound = async () => {
    const result = flow.finishRound();

    // Record session
    const session = {
      id: crypto.randomUUID(),
      date: new Date().toISOString().split('T')[0],
      kind: 'recite' as const,
      taskId: task.id,
      refId: piece.id,
      detail: {
        sentencesSticky: result.stickyIdxs,
      },
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      deleted: false,
    };

    await recordSession(db, session);

    if (result.passed) {
      // All sentences known - task complete
      await speak('全部会背了！太厉害了！');
      if (onComplete) {
        onComplete();
      }
    } else {
      // Start next round with only sticky sentences
      setRound(round + 1);
      await speak(`第${round + 1}轮，我们再来一次！`);
      
      // Create new flow for next round
      setFlow(createReciteFlow(piece));
      setCurrentIdx(0);
    }
  };

  if (currentIdx >= piece.sentences.length) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h1>背诵完成！</h1>
      </div>
    );
  }

  const currentSentence = piece.sentences[currentIdx];

  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>{piece.title}</h1>
      <div style={{ fontSize: '1.2rem', marginBottom: '1rem' }}>
        第 {round} 轮 - 第 {currentIdx + 1}/{piece.sentences.length} 句
      </div>
      
      <div style={{ 
        fontSize: '2rem', 
        margin: '2rem 0', 
        padding: '2rem',
        backgroundColor: '#f0f0f0',
        borderRadius: '1rem'
      }}>
        {currentSentence}
      </div>

      <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center' }}>
        <button
          onClick={handleKnow}
          aria-label="我会了"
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
          我会了
        </button>
        <button
          onClick={handleStuck}
          aria-label="卡住了"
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
          卡住了
        </button>
      </div>
    </div>
  );
}
