import { useState, useEffect } from 'react';
import type { StudyBuddyDB } from '../data/db';
import type { ReviewSuggestion } from '../data/review';
import { getReviewSuggestions, addSuggestionToPlan } from '../data/review';
import { useSpeak } from '../speech/useSpeak';

interface ReviewSuggestionsProps {
  db: StudyBuddyDB;
  currentDate: string; // YYYY-MM-DD
}

export function ReviewSuggestions({ db, currentDate }: ReviewSuggestionsProps) {
  const [suggestions, setSuggestions] = useState<ReviewSuggestion[]>([]);
  const [loading, setLoading] = useState(true);
  const { speak } = useSpeak();

  useEffect(() => {
    loadSuggestions();
  }, [db, currentDate]);

  const loadSuggestions = async () => {
    setLoading(true);
    const suggestions = await getReviewSuggestions(db);
    setSuggestions(suggestions);
    setLoading(false);
  };

  const handleAddToPlan = async (suggestion: ReviewSuggestion) => {
    try {
      // Speak feedback (non-blocking, may fail in test environments)
      speak('加入计划').catch(() => {
        // Ignore speech synthesis errors
      });
      
      await addSuggestionToPlan(db, suggestion, currentDate);
      
      // Remove from the list after adding
      setSuggestions(prev => prev.filter(s => s !== suggestion));
      
      // Speak success (non-blocking)
      speak('已加入计划').catch(() => {
        // Ignore speech synthesis errors
      });
    } catch (error) {
      // Speak error feedback (non-blocking)
      speak('添加失败，请重试').catch(() => {
        // Ignore speech synthesis errors
      });
      console.error('Failed to add suggestion:', error);
    }
  };

  const formatSentenceIndices = (idxs: number[]): string => {
    // Convert 0-based indices to 1-based and format
    const oneBased = idxs.map(i => i + 1);
    return `第${oneBased.join('、')}句`;
  };

  const formatWords = (words: string[]): string => {
    return words.join(', ');
  };

  if (loading) {
    return (
      <div style={{ padding: '2rem' }}>
        <h1>回炉建议</h1>
        <p>加载中...</p>
      </div>
    );
  }

  if (suggestions.length === 0) {
    return (
      <div style={{ padding: '2rem' }}>
        <h1>回炉建议</h1>
        <p style={{ color: '#666', fontSize: '1.1rem' }}>暂无回炉建议</p>
      </div>
    );
  }

  return (
    <div style={{ padding: '2rem' }}>
      <h1>回炉建议</h1>
      <p style={{ color: '#666', marginBottom: '1.5rem' }}>
        以下内容由记忆曲线分析得出，建议加入今日计划
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
        {suggestions.map((suggestion, idx) => (
          <div
            key={`${suggestion.kind}-${suggestion.refId}-${idx}`}
            style={{
              padding: '1.5rem',
              backgroundColor: '#f9f9f9',
              borderRadius: '0.5rem',
              border: '1px solid #e0e0e0',
            }}
          >
            <div style={{ marginBottom: '0.5rem' }}>
              <strong style={{ fontSize: '1.2rem' }}>{suggestion.title}</strong>
              <span
                style={{
                  marginLeft: '0.5rem',
                  padding: '0.25rem 0.5rem',
                  backgroundColor: suggestion.kind === 'recite' ? '#e3f2fd' : '#f3e5f5',
                  borderRadius: '0.25rem',
                  fontSize: '0.85rem',
                }}
              >
                {suggestion.kind === 'recite' ? '背诵' : '听写'}
              </span>
            </div>

            <div style={{ marginBottom: '1rem', color: '#555' }}>
              {suggestion.kind === 'recite' && suggestion.detail.stickyIdxs && (
                <span>{formatSentenceIndices(suggestion.detail.stickyIdxs)}</span>
              )}
              {suggestion.kind === 'dictation' && suggestion.detail.wrongWords && (
                <span>需要复习: {formatWords(suggestion.detail.wrongWords)}</span>
              )}
            </div>

            <button
              onClick={() => handleAddToPlan(suggestion)}
              aria-label={`加入计划: ${suggestion.title}`}
              style={{
                padding: '0.5rem 1rem',
                backgroundColor: '#4CAF50',
                color: 'white',
                border: 'none',
                borderRadius: '0.25rem',
                cursor: 'pointer',
                fontSize: '1rem',
              }}
            >
              加入计划
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
