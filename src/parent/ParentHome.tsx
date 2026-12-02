import { useState } from 'react';
import type { StudyBuddyDB } from '../data/db';
import { PlanEditor } from './PlanEditor';
import { DailyReport } from './DailyReport';
import { ReviewSuggestions } from './ReviewSuggestions';
import { useSpeak } from '../speech/useSpeak';

interface ParentHomeProps {
  db: StudyBuddyDB;
}

export function ParentHome({ db }: ParentHomeProps) {
  const [currentView, setCurrentView] = useState<'plan' | 'report' | 'review'>('plan');
  const today = new Date().toLocaleDateString('sv');
  const { speak } = useSpeak();

  return (
    <div style={{ padding: '20px' }}>
      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px' }}>
        <button
          onClick={() => {
            speak('计划编辑');
            setCurrentView('plan');
          }}
          aria-label="计划编辑"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: currentView === 'plan' ? '#2196f3' : '#e0e0e0',
            color: currentView === 'plan' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          计划编辑
        </button>
        <button
          onClick={() => {
            speak('学习报告');
            setCurrentView('report');
          }}
          aria-label="学习报告"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: currentView === 'report' ? '#2196f3' : '#e0e0e0',
            color: currentView === 'report' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          学习报告
        </button>
        <button
          onClick={() => {
            speak('回炉建议');
            setCurrentView('review');
          }}
          aria-label="回炉建议"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: currentView === 'review' ? '#2196f3' : '#e0e0e0',
            color: currentView === 'review' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          回炉建议
        </button>
      </div>

      {currentView === 'plan' ? (
        <PlanEditor db={db} />
      ) : currentView === 'report' ? (
        <DailyReport db={db} date={today} />
      ) : (
        <ReviewSuggestions db={db} currentDate={today} />
      )}
    </div>
  );
}
