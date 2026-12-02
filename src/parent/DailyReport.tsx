import { useEffect, useState } from 'react';
import { listTasksByDate } from '../data/repos';
import { getReviewSuggestions } from '../data/review';
import type { StudyBuddyDB } from '../data/db';
import type { Task } from '../data/types';
import type { ReviewSuggestion } from '../data/review';

interface DailyReportProps {
  db: StudyBuddyDB;
  date: string;
}

interface StickyItem {
  pieceTitle: string;
  sentence: string;
}

interface WrongItem {
  listName: string;
  word: string;
}

export function DailyReport({ db, date }: DailyReportProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reviewSuggestions, setReviewSuggestions] = useState<ReviewSuggestion[]>([]);
  const [stickyItems, setStickyItems] = useState<StickyItem[]>([]);
  const [wrongItems, setWrongItems] = useState<WrongItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [date]);

  async function loadData() {
    setLoading(true);
    const tasks = await listTasksByDate(db, date);
    setTasks(tasks);

    const suggestions = await getReviewSuggestions(db);
    setReviewSuggestions(suggestions);

    // Extract sticky sentences and wrong words from review suggestions
    const sticky: StickyItem[] = [];
    const wrong: WrongItem[] = [];

    for (const suggestion of suggestions) {
      if (suggestion.kind === 'recite' && suggestion.detail.stickyIdxs) {
        const piece = await db.pieces.get(suggestion.refId);
        if (piece && suggestion.detail.stickyIdxs) {
          for (const idx of suggestion.detail.stickyIdxs) {
            const sentence = piece.sentences[idx];
            if (sentence) {
              sticky.push({
                pieceTitle: piece.title,
                sentence,
              });
            }
          }
        }
      } else if (suggestion.kind === 'dictation' && suggestion.detail.wrongWords) {
        for (const word of suggestion.detail.wrongWords) {
          wrong.push({
            listName: suggestion.title,
            word,
          });
        }
      }
    }

    setStickyItems(sticky);
    setWrongItems(wrong);
    setLoading(false);
  }

  const completedTasks = tasks.filter(t => t.done);
  const pendingTasks = tasks.filter(t => !t.done);

  return (
    <div style={{ padding: '20px' }}>
      <h1 style={{ marginBottom: '20px' }}>{date} 学习报告</h1>

      <section style={{ marginBottom: '30px' }}>
        <h2 style={{ color: '#2e7d32', marginBottom: '10px' }}>已完成</h2>
        {completedTasks.length === 0 ? (
          <p data-testid="empty-completed" style={{ color: '#666' }}>暂无已完成任务</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {completedTasks.map(task => (
              <li
                key={task.id}
                style={{
                  padding: '10px',
                  marginBottom: '8px',
                  backgroundColor: '#e8f5e9',
                  borderRadius: '4px',
                }}
              >
                {task.title}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section style={{ marginBottom: '30px' }}>
        <h2 style={{ color: '#f57c00', marginBottom: '10px' }}>未完成</h2>
        {pendingTasks.length === 0 ? (
          <p data-testid="empty-pending" style={{ color: '#666' }}>暂无未完成任务</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {pendingTasks.map(task => (
              <li
                key={task.id}
                style={{
                  padding: '10px',
                  marginBottom: '8px',
                  backgroundColor: '#fff3e0',
                  borderRadius: '4px',
                }}
              >
                {task.title}
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 style={{ color: '#d32f2f', marginBottom: '10px' }}>不熟明细</h2>
        {stickyItems.length === 0 && wrongItems.length === 0 ? (
          <p data-testid="empty-sticky" style={{ color: '#666' }}>暂无不熟内容</p>
        ) : (
          <>
            {stickyItems.length > 0 && (
              <div style={{ marginBottom: '15px' }}>
                <h3 style={{ fontSize: '16px', marginBottom: '8px' }}>不熟句子</h3>
                <ul style={{ listStyle: 'none', padding: 0 }}>
                  {stickyItems.map((item, idx) => (
                    <li
                      key={`sticky-${idx}`}
                      style={{
                        padding: '10px',
                        marginBottom: '8px',
                        backgroundColor: '#ffebee',
                        borderRadius: '4px',
                      }}
                    >
                      <strong>{item.pieceTitle}:</strong> {item.sentence}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {wrongItems.length > 0 && (
              <div>
                <h3 style={{ fontSize: '16px', marginBottom: '8px' }}>错误单词</h3>
                <ul style={{ listStyle: 'none', padding: 0 }}>
                  {wrongItems.map((item, idx) => (
                    <li
                      key={`wrong-${idx}`}
                      style={{
                        padding: '10px',
                        marginBottom: '8px',
                        backgroundColor: '#ffebee',
                        borderRadius: '4px',
                      }}
                    >
                      <strong>{item.listName}:</strong> {item.word}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}
