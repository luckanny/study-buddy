import { useState, useEffect } from 'react';
import type { StudyBuddyDB } from '../data/db';
import { getMeta, setMeta } from '../data/repos';
import { useSpeak } from '../speech/useSpeak';

interface SettingsProps {
  db: StudyBuddyDB;
}

export function Settings({ db }: SettingsProps) {
  const [focusMin, setFocusMin] = useState(20);
  const [restMin, setRestMin] = useState(3);
  const { speak } = useSpeak();

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    const focusValue = await getMeta(db, 'focusMin');
    const restValue = await getMeta(db, 'restMin');
    if (focusValue) setFocusMin(parseInt(focusValue, 10));
    if (restValue) setRestMin(parseInt(restValue, 10));
  }

  async function handleSave() {
    await setMeta(db, 'focusMin', focusMin.toString());
    await setMeta(db, 'restMin', restMin.toString());
    speak('设置已保存');
  }

  return (
    <div style={{ padding: '20px' }}>
      <h1 style={{ marginBottom: '20px' }}>专注设置</h1>

      <div style={{ marginBottom: '20px' }}>
        <label htmlFor="focus-min" style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
          专注时间（分钟）
        </label>
        <input
          id="focus-min"
          type="number"
          min="1"
          max="60"
          value={focusMin}
          onChange={(e) => setFocusMin(parseInt(e.target.value, 10) || 20)}
          style={{
            padding: '8px',
            fontSize: '16px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            width: '100px',
          }}
        />
      </div>

      <div style={{ marginBottom: '20px' }}>
        <label htmlFor="rest-min" style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
          休息时间（分钟）
        </label>
        <input
          id="rest-min"
          type="number"
          min="1"
          max="30"
          value={restMin}
          onChange={(e) => setRestMin(parseInt(e.target.value, 10) || 3)}
          style={{
            padding: '8px',
            fontSize: '16px',
            border: '1px solid #ccc',
            borderRadius: '4px',
            width: '100px',
          }}
        />
      </div>

      <button
        onClick={handleSave}
        aria-label="保存设置"
        style={{
          padding: '10px 20px',
          fontSize: '16px',
          backgroundColor: '#4caf50',
          color: 'white',
          border: 'none',
          borderRadius: '4px',
          cursor: 'pointer',
        }}
      >
        保存
      </button>
    </div>
  );
}
