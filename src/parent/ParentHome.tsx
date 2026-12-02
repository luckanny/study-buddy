import { useState } from 'react';
import type { StudyBuddyDB } from '../data/db';
import { PlanEditor } from './PlanEditor';
import { DailyReport } from './DailyReport';
import { ReviewSuggestions } from './ReviewSuggestions';
import { Settings } from './Settings';
import { WordListManager } from './WordListManager';
import { PieceManager } from './PieceManager';
import { useSpeak } from '../speech/useSpeak';

interface ParentHomeProps {
  db: StudyBuddyDB;
}

export function ParentHome({ db }: ParentHomeProps) {
  const [currentView, setCurrentView] = useState<'plan' | 'report' | 'review' | 'settings' | 'wordlists' | 'pieces'>('plan');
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
        <button
          onClick={() => {
            speak('专注设置');
            setCurrentView('settings');
          }}
          aria-label="专注设置"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: currentView === 'settings' ? '#2196f3' : '#e0e0e0',
            color: currentView === 'settings' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          专注设置
        </button>
        <button
          onClick={() => {
            speak('词语表');
            setCurrentView('wordlists');
          }}
          aria-label="词语表"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: currentView === 'wordlists' ? '#2196f3' : '#e0e0e0',
            color: currentView === 'wordlists' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          词语表
        </button>
        <button
          onClick={() => {
            speak('课文表');
            setCurrentView('pieces');
          }}
          aria-label="课文表"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: currentView === 'pieces' ? '#2196f3' : '#e0e0e0',
            color: currentView === 'pieces' ? 'white' : 'black',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          课文表
        </button>
      </div>

      {currentView === 'plan' ? (
        <PlanEditor db={db} />
      ) : currentView === 'report' ? (
        <DailyReport db={db} date={today} />
      ) : currentView === 'review' ? (
        <ReviewSuggestions db={db} currentDate={today} />
      ) : currentView === 'settings' ? (
        <Settings db={db} />
      ) : currentView === 'wordlists' ? (
        <WordListManager db={db} />
      ) : (
        <PieceManager db={db} />
      )}
    </div>
  );
}
