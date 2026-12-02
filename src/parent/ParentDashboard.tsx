import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import type { StudyBuddyDB } from '../data/db';
import type { Task, Session } from '../data/types';
import { listTasksByDate } from '../data/repos';
import { getReviewSuggestions } from '../data/review';
import { useSpeak } from '../speech/useSpeak';
import { TaskEditor } from './TaskEditor';

interface ParentDashboardProps {
  db: StudyBuddyDB;
  today: string; // YYYY-MM-DD
}

export function ParentDashboard({ db, today }: ParentDashboardProps) {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [reviewCount, setReviewCount] = useState(0);
  const [recentSessions, setRecentSessions] = useState<Session[]>([]);
  const [showTaskEditor, setShowTaskEditor] = useState(false);
  const { speak } = useSpeak();
  const navigate = useNavigate();

  useEffect(() => {
    loadData();
  }, [db, today]);

  const loadData = async () => {
    // Load today's tasks
    const todayTasks = await listTasksByDate(db, today);
    setTasks(todayTasks);

    // Load review suggestions count
    const suggestions = await getReviewSuggestions(db);
    setReviewCount(suggestions.length);

    // Load recent sessions (last 5)
    const allSessions = await db.sessions.toArray();
    const activeSessions = allSessions
      .filter(s => !s.deleted)
      .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
      .slice(0, 5);
    setRecentSessions(activeSessions);
  };

  const completedTasks = tasks.filter(t => t.done);
  const pendingTasks = tasks.filter(t => !t.done);

  const handleAddTask = () => {
    speak('添加任务');
    setShowTaskEditor(true);
  };

  const handleViewReview = () => {
    speak('查看回炉建议');
    navigate('/parent/review');
  };

  const handleTaskSaved = async () => {
    setShowTaskEditor(false);
    await loadData();
  };

  const handleCancelTask = () => {
    speak('取消');
    setShowTaskEditor(false);
  };

  if (showTaskEditor) {
    return (
      <TaskEditor
        onSave={handleTaskSaved}
        onCancel={handleCancelTask}
        today={today}
      />
    );
  }

  return (
    <div style={{ padding: '2rem', maxWidth: '800px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '1rem' }}>家长面板</h1>
      
      <div style={{ 
        fontSize: '1.2rem', 
        marginBottom: '2rem',
        color: '#666'
      }}>
        {today}
      </div>

      <div style={{ 
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
        gap: '1rem',
        marginBottom: '2rem'
      }}>
        <div style={{ 
          padding: '1.5rem', 
          backgroundColor: '#e8f5e9', 
          borderRadius: '0.5rem',
          border: '1px solid #4caf50'
        }}>
          <div style={{ fontSize: '0.9rem', color: '#2e7d32', marginBottom: '0.5rem' }}>
            已完成
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#1b5e20' }}>
            {completedTasks.length}
          </div>
        </div>

        <div style={{ 
          padding: '1.5rem', 
          backgroundColor: '#fff3e0', 
          borderRadius: '0.5rem',
          border: '1px solid #ff9800'
        }}>
          <div style={{ fontSize: '0.9rem', color: '#e65100', marginBottom: '0.5rem' }}>
            待完成
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#bf360c' }}>
            {pendingTasks.length}
          </div>
        </div>

        <div style={{ 
          padding: '1.5rem', 
          backgroundColor: '#e3f2fd', 
          borderRadius: '0.5rem',
          border: '1px solid #2196f3'
        }}>
          <div style={{ fontSize: '0.9rem', color: '#1565c0', marginBottom: '0.5rem' }}>
            回炉建议
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 'bold', color: '#0d47a1' }}>
            {reviewCount}
          </div>
        </div>
      </div>

      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem' }}>
        <button
          onClick={handleAddTask}
          aria-label="添加任务"
          style={{
            padding: '1rem 2rem',
            fontSize: '1.1rem',
            backgroundColor: '#4caf50',
            color: 'white',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          添加任务
        </button>

        <button
          onClick={handleViewReview}
          aria-label="回炉建议"
          style={{
            padding: '1rem 2rem',
            fontSize: '1.1rem',
            backgroundColor: '#2196f3',
            color: 'white',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          回炉建议 ({reviewCount})
        </button>
      </div>

      {recentSessions.length > 0 && (
        <div>
          <h2 style={{ marginBottom: '1rem' }}>最近学习</h2>
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {recentSessions.map(session => (
              <div
                key={session.id}
                style={{
                  padding: '1rem',
                  backgroundColor: '#f5f5f5',
                  borderRadius: '0.5rem',
                  border: '1px solid #e0e0e0'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <span style={{ 
                      padding: '0.25rem 0.5rem',
                      backgroundColor: session.kind === 'recite' ? '#e3f2fd' : '#f3e5f5',
                      borderRadius: '0.25rem',
                      fontSize: '0.85rem',
                      marginRight: '0.5rem'
                    }}>
                      {session.kind === 'recite' ? '背诵' : session.kind === 'dictation' ? '听写' : '专注'}
                    </span>
                    <span style={{ color: '#666' }}>
                      {new Date(session.startedAt).toLocaleString('zh-CN')}
                    </span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
