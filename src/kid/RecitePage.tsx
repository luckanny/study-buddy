import { useState, useEffect, useCallback } from 'react';
import type { StudyBuddyDB } from '../data/db';
import type { Piece, Task } from '../data/types';
import { markSentence, recordSession } from '../data/repos';
import { useSpeak } from '../speech/useSpeak';
import { useSpeechRecognition } from '../speech/useSpeechRecognition';
import { createReciteFlow } from './reciteFlow';

interface RecitePageProps {
  db: StudyBuddyDB;
  task: Task;
  piece: Piece;
  onComplete?: () => void;
}

export default function RecitePage({ db, task, piece, onComplete }: RecitePageProps) {
  const [started, setStarted] = useState(false);
  const [flow, setFlow] = useState(() => createReciteFlow(piece));
  const [activeIndices, setActiveIndices] = useState<number[]>(
    piece.sentences.map((_, i) => i)
  );
  const [positionInRound, setPositionInRound] = useState(0);
  const [round, setRound] = useState(1);
  const { speak } = useSpeak();

  // Voice command handlers
  const handleStartVoice = useCallback(async () => {
    await speak('');
    setStarted(true);
  }, [speak]);

  const handleKnowVoice = useCallback(async () => {
    if (!started || positionInRound >= activeIndices.length) return;
    
    const sentenceIdx = activeIndices[positionInRound];
    await speak('太棒了！');
    flow.know(sentenceIdx);
    await markSentence(db, piece.id, sentenceIdx, 'known');

    const newActive = activeIndices.filter(i => i !== sentenceIdx);
    setActiveIndices(newActive);

    if (newActive.length === 0) {
      if (round >= 3) {
        await speak('全部记住啦！');
        const session = {
          id: crypto.randomUUID(),
          date: new Date().toLocaleDateString('sv'),
          kind: 'recite' as const,
          taskId: task.id,
          refId: piece.id,
          detail: { rounds: round },
          startedAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          deleted: false,
        };
        await recordSession(db, session);
        if (onComplete) onComplete();
      } else {
        await speak('下一轮！');
        setActiveIndices(piece.sentences.map((_, i) => i));
        setPositionInRound(0);
        setRound(round + 1);
      }
    } else {
      setPositionInRound(0);
    }
  }, [started, positionInRound, activeIndices, flow, db, piece.id, piece.sentences, round, task.id, speak, onComplete]);

  const handleDontKnowVoice = useCallback(async () => {
    if (!started || positionInRound >= activeIndices.length) return;
    
    await speak('没关系，再试试');
    setPositionInRound(positionInRound + 1);
  }, [started, positionInRound, activeIndices.length, speak]);

  const handleCompleteVoice = useCallback(async () => {
    await speak('完成');
    if (onComplete) onComplete();
  }, [speak, onComplete]);

  // Speech recognition setup
  const { isListening, startListening, supported } = useSpeechRecognition({
    commands: {
      '开始': handleStartVoice,
      '会了': handleKnowVoice,
      '知道': handleKnowVoice,
      '记住': handleKnowVoice,
      '不会': handleDontKnowVoice,
      '不知道': handleDontKnowVoice,
      '下一个': handleDontKnowVoice,
      '完成': handleCompleteVoice,
    },
    language: 'zh-CN',
  });

  // Auto-start listening when component mounts
  useEffect(() => {
    if (supported) {
      startListening();
    }
  }, [supported, startListening]);

  // Speak the current sentence when it changes (only after started)
  useEffect(() => {
    if (started && positionInRound < activeIndices.length) {
      const sentenceIdx = activeIndices[positionInRound];
      speak(piece.sentences[sentenceIdx]);
    }
  }, [started, positionInRound, activeIndices, piece.sentences, speak]);

  const handleStart = async () => {
    // Prime speech synthesis in click handler (iOS requirement)
    await speak('');
    setStarted(true);
    // useEffect will handle speaking the first sentence
  };

  const handleKnow = async () => {
    const sentenceIdx = activeIndices[positionInRound];
    
    // Speak encouragement
    await speak('太棒了！');

    // Mark as known
    flow.know(sentenceIdx);
    await markSentence(db, piece.id, sentenceIdx, 'known');

    // Move to next sentence
    moveToNext();
  };

  const handleStuck = async () => {
    const sentenceIdx = activeIndices[positionInRound];
    
    // Get hint (first character)
    const hint = flow.hint(sentenceIdx);
    
    // Speak the hint
    await speak(hint);
    
    // Speak the full sentence again
    await speak(piece.sentences[sentenceIdx]);

    // Mark as sticky
    flow.stick(sentenceIdx);
    await markSentence(db, piece.id, sentenceIdx, 'sticky');

    // Move to next sentence
    moveToNext();
  };

  const moveToNext = () => {
    if (positionInRound < activeIndices.length - 1) {
      setPositionInRound(positionInRound + 1);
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
      date: new Date().toLocaleDateString('sv'),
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
      const nextRound = round + 1;
      setRound(nextRound);
      await speak(`第${nextRound}轮，我们再来一次！`);
      
      // Create new flow for next round with only sticky indices
      const nextActiveIndices = result.stickyIdxs;
      setActiveIndices(nextActiveIndices);
      setFlow(createReciteFlow(piece, nextActiveIndices));
      setPositionInRound(0);
    }
  };

  // Show start button if not started
  if (!started) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h1>{piece.title}</h1>
        <p style={{ fontSize: '1.2rem', margin: '2rem 0' }}>
          准备好背诵了吗？
        </p>
        <button
          onClick={handleStart}
          aria-label="开始背诵"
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
          开始背诵
        </button>
      </div>
    );
  }

  // Check if round is complete
  if (positionInRound >= activeIndices.length) {
    return (
      <div style={{ padding: '2rem', textAlign: 'center' }}>
        <h1>背诵完成！</h1>
      </div>
    );
  }

  const currentSentenceIdx = activeIndices[positionInRound];
  const currentSentence = piece.sentences[currentSentenceIdx];

  return (
    <div style={{ padding: '2rem', textAlign: 'center' }}>
      <h1>{piece.title}</h1>
      <div style={{ fontSize: '1.2rem', marginBottom: '1rem' }}>
        第 {round} 轮 - 第 {positionInRound + 1}/{activeIndices.length} 句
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
