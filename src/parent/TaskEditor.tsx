import { useState } from 'react';
import type { TaskType } from '../data/types';
import { splitSentences } from '../data/splitSentences';
import { useSpeak } from '../speech/useSpeak';

interface TaskEditorProps {
  onSave: (task: { date: string; type: TaskType; title: string; content: string }) => void;
  onCancel: () => void;
  today: string; // YYYY-MM-DD
}

export function TaskEditor({ onSave, onCancel, today }: TaskEditorProps) {
  const [title, setTitle] = useState('');
  const [type, setType] = useState<TaskType>('recite');
  const [content, setContent] = useState('');
  const { speak } = useSpeak();

  const handleSave = () => {
    if (!title.trim()) {
      speak('请输入标题');
      return;
    }

    speak('保存成功');
    onSave({
      date: today,
      type,
      title: title.trim(),
      content,
    });
  };

  const handleCancel = () => {
    speak('取消');
    onCancel();
  };

  const renderPreview = () => {
    if (!content.trim()) return null;

    if (type === 'recite') {
      const sentences = splitSentences(content);
      if (sentences.length === 0) return null;

      return (
        <div style={{ marginTop: '1rem' }}>
          <div style={{ fontSize: '0.9rem', color: '#666', marginBottom: '0.5rem' }}>
            分句预览 ({sentences.length} 句)
          </div>
          <div style={{ 
            padding: '1rem', 
            backgroundColor: '#f5f5f5', 
            borderRadius: '0.5rem',
            border: '1px solid #e0e0e0'
          }}>
            {sentences.map((sentence, idx) => (
              <div key={idx} style={{ marginBottom: '0.5rem' }}>
                {idx + 1}. {sentence}
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (type === 'dictation') {
      const words = content
        .split(/[,\n]/)
        .map(w => w.trim())
        .filter(w => w.length > 0);
      
      if (words.length === 0) return null;

      return (
        <div style={{ marginTop: '1rem' }}>
          <div style={{ fontSize: '0.9rem', color: '#666', marginBottom: '0.5rem' }}>
            词语预览 ({words.length} 个)
          </div>
          <div style={{ 
            display: 'flex',
            flexWrap: 'wrap',
            gap: '0.5rem',
            padding: '1rem',
            backgroundColor: '#f5f5f5',
            borderRadius: '0.5rem',
            border: '1px solid #e0e0e0'
          }}>
            {words.map((word, idx) => (
              <span
                key={idx}
                style={{
                  padding: '0.5rem 1rem',
                  backgroundColor: 'white',
                  borderRadius: '0.25rem',
                  border: '1px solid #ddd'
                }}
              >
                {word}
              </span>
            ))}
          </div>
        </div>
      );
    }

    return null;
  };

  return (
    <div style={{ padding: '2rem', maxWidth: '600px', margin: '0 auto' }}>
      <h1 style={{ marginBottom: '2rem' }}>添加任务</h1>

      <div style={{ marginBottom: '1.5rem' }}>
        <label 
          htmlFor="task-title"
          style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 'bold' }}
        >
          标题
        </label>
        <input
          id="task-title"
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="例如：静夜思"
          style={{
            width: '100%',
            padding: '0.75rem',
            fontSize: '1rem',
            border: '1px solid #ccc',
            borderRadius: '0.5rem'
          }}
        />
      </div>

      <div style={{ marginBottom: '1.5rem' }}>
        <label 
          htmlFor="task-type"
          style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 'bold' }}
        >
          类型
        </label>
        <select
          id="task-type"
          value={type}
          onChange={(e) => setType(e.target.value as TaskType)}
          style={{
            width: '100%',
            padding: '0.75rem',
            fontSize: '1rem',
            border: '1px solid #ccc',
            borderRadius: '0.5rem'
          }}
        >
          <option value="recite">背诵</option>
          <option value="dictation">听写</option>
          <option value="custom">自定义</option>
        </select>
      </div>

      <div style={{ marginBottom: '1.5rem' }}>
        <label 
          htmlFor="task-content"
          style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 'bold' }}
        >
          内容
        </label>
        <textarea
          id="task-content"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={
            type === 'recite' 
              ? '粘贴课文内容，用句号分隔...'
              : type === 'dictation'
              ? '输入词语，用逗号或换行分隔...'
              : '输入任务内容...'
          }
          style={{
            width: '100%',
            minHeight: '150px',
            padding: '0.75rem',
            fontSize: '1rem',
            border: '1px solid #ccc',
            borderRadius: '0.5rem',
            resize: 'vertical'
          }}
        />
        {renderPreview()}
      </div>

      <div style={{ display: 'flex', gap: '1rem' }}>
        <button
          onClick={handleSave}
          aria-label="保存"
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
          保存
        </button>
        <button
          onClick={handleCancel}
          aria-label="取消"
          style={{
            padding: '1rem 2rem',
            fontSize: '1.1rem',
            backgroundColor: '#f5f5f5',
            color: '#333',
            border: '1px solid #ddd',
            borderRadius: '0.5rem',
            cursor: 'pointer',
            fontWeight: 'bold'
          }}
        >
          取消
        </button>
      </div>
    </div>
  );
}
