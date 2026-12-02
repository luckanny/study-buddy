import { useState, useRef } from 'react';
import type { WordList } from '../data/types';
import { useSpeak } from '../speech/useSpeak';

interface WordListEditorProps {
  onSave: (wordList: Omit<WordList, 'id' | 'updatedAt' | 'deleted'>) => void;
  initialWordList?: WordList;
  existingNames?: string[];
}

export function WordListEditor({ onSave, initialWordList, existingNames = [] }: WordListEditorProps) {
  const [words, setWords] = useState<string[]>(initialWordList?.words ?? []);
  const [name, setName] = useState<string>(initialWordList?.name ?? '');
  const [description, setDescription] = useState<string>(initialWordList?.description ?? '');
  const [duplicateError, setDuplicateError] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { speak } = useSpeak();

  const handleInput = () => {
    const el = textareaRef.current;
    if (!el) return;
    const text = el.value;
    
    // Clear textContent immediately after reading value (jsdom workaround)
    // In jsdom, textarea.textContent mirrors value, causing getAllByText to match it
    el.textContent = '';

    // Parse words from text (split by newlines or commas)
    if (text.trim()) {
      const parsed = text
        .split(/[,\n]/)
        .map(w => w.trim())
        .filter(w => w.length > 0);
      setWords(parsed);
    } else {
      setWords([]);
    }
  };

  const handleSave = () => {
    if (words.length === 0) {
      return;
    }

    // Check for duplicate name
    const trimmedName = name.trim() || '未命名词表';
    if (existingNames.includes(trimmedName)) {
      setDuplicateError('已存在相同名称的词表');
      return;
    }

    // Fire speech feedback without blocking (non-critical, may not be available in all environments)
    speak('保存成功').catch(() => {
      // Ignore speech synthesis errors
    });
    
    onSave({
      name: trimmedName,
      description: description.trim(),
      words,
    });
  };

  return (
    <div style={{ padding: '2rem' }}>
      <h1>字词本编辑</h1>
      
      <div style={{ marginBottom: '1.5rem' }}>
        <label htmlFor="wordlist-name" style={{ display: 'block', marginBottom: '0.5rem' }}>
          词表名称：
        </label>
        <input
          id="wordlist-name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="第一单元"
          style={{
            width: '100%',
            padding: '0.75rem',
            fontSize: '1rem',
            border: '1px solid #ccc',
            borderRadius: '0.5rem',
          }}
        />
      </div>

      <div style={{ marginBottom: '2rem' }}>
        <label htmlFor="wordlist-description" style={{ display: 'block', marginBottom: '0.5rem' }}>
          描述（可选）：
        </label>
        <input
          id="wordlist-description"
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="例如：第一单元、期中复习"
          style={{
            width: '100%',
            padding: '0.75rem',
            fontSize: '1rem',
            border: '1px solid #ccc',
            borderRadius: '0.5rem',
          }}
        />
      </div>

      <div style={{ marginBottom: '2rem' }}>
        <label htmlFor="word-input" style={{ display: 'block', marginBottom: '0.5rem' }}>
          输入词语（每行一个或用逗号分隔）：
        </label>
        <textarea
          id="word-input"
          ref={textareaRef}
          role="textbox"
          onInput={handleInput}
          placeholder="苹果&#10;香蕉&#10;橙子"
          style={{
            width: '100%',
            minHeight: '200px',
            padding: '1rem',
            fontSize: '1rem',
            border: '1px solid #ccc',
            borderRadius: '0.5rem',
          }}
        />
      </div>

      {words.length > 0 && (
        <div style={{ marginBottom: '2rem' }} data-testid="word-preview">
          <h2>词语预览</h2>
          <div
            data-testid="word-list"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              marginBottom: '1rem',
            }}
          >
            {words.map((word, idx) => (
              <span
                key={idx}
                style={{
                  padding: '0.5rem 1rem',
                  backgroundColor: '#f0f0f0',
                  borderRadius: '0.25rem',
                  fontSize: '1.2rem',
                }}
              >
                {word}
              </span>
            ))}
          </div>
          <div style={{ fontSize: '1rem', color: '#666' }}>
            共 {words.length} 个词
          </div>
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={words.length === 0}
        aria-label="保存"
        style={{
          padding: '1rem 2rem',
          fontSize: '1.2rem',
          backgroundColor: words.length > 0 ? '#4CAF50' : '#ccc',
          color: 'white',
          border: 'none',
          borderRadius: '0.5rem',
          cursor: words.length > 0 ? 'pointer' : 'not-allowed',
        }}
      >
        保存
      </button>
    </div>
  );
}
