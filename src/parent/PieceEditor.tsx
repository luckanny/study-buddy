import { useState } from 'react';
import type { Piece } from '../data/types';
import { splitSentences } from '../data/splitSentences';

interface PieceEditorProps {
  onSave: (piece: Omit<Piece, 'id' | 'updatedAt' | 'deleted'>) => void;
  initialPiece?: Piece;
  existingTitles?: string[];
}

export function PieceEditor({ onSave, initialPiece, existingTitles = [] }: PieceEditorProps) {
  const [title, setTitle] = useState(initialPiece?.title ?? '');
  const [description, setDescription] = useState(initialPiece?.description ?? '');
  const [rawText, setRawText] = useState('');
  const [sentences, setSentences] = useState<string[]>(
    initialPiece?.sentences ?? []
  );
  const [editingIdx, setEditingIdx] = useState<number | null>(null);
  const [editValue, setEditValue] = useState('');
  const [duplicateError, setDuplicateError] = useState('');

  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const text = e.target.value;
    setRawText(text);
    
    // Auto-split on text change
    if (text.trim()) {
      const split = splitSentences(text);
      setSentences(split);
    } else {
      setSentences([]);
    }
  };

  const handleEditSentence = (idx: number, e?: React.MouseEvent) => {
    // Only edit on double-click
    if (e && e.detail !== 2) return;
    
    setEditingIdx(idx);
    setEditValue(sentences[idx]);
  };

  const handleSaveEdit = () => {
    if (editingIdx !== null && editValue.trim()) {
      const newSentences = [...sentences];
      newSentences[editingIdx] = editValue.trim();
      setSentences(newSentences);
      setEditingIdx(null);
      setEditValue('');
    }
  };

  const handleDeleteSentence = (idx: number) => {
    const newSentences = sentences.filter((_, i) => i !== idx);
    setSentences(newSentences);
  };

  const handleAddSentence = () => {
    // Show a placeholder input for the new sentence
    setEditingIdx(sentences.length);
    setEditValue('');
  };

  const handleSaveNewSentence = () => {
    if (editingIdx === sentences.length && editValue.trim()) {
      const newSentences = [...sentences, editValue.trim()];
      setSentences(newSentences);
      setEditingIdx(null);
      setEditValue('');
    }
  };

  const handleSave = () => {
    if (sentences.length === 0) {
      return;
    }

    // Check for duplicate title
    const trimmedTitle = title.trim() || '未命名片段';
    if (existingTitles.includes(trimmedTitle)) {
      setDuplicateError('已存在相同标题的课文');
      return;
    }

    onSave({
      kind: 'text',
      title: trimmedTitle,
      description: description.trim(),
      sentences,
    });
  };

  return (
    <div style={{ padding: '2rem' }}>
      <h1>课文录入</h1>
      
      <div style={{ marginBottom: '1.5rem' }}>
        <label htmlFor="piece-title" style={{ display: 'block', marginBottom: '0.5rem' }}>
          课文标题：
        </label>
        <input
          id="piece-title"
          type="text"
          value={title}
          onChange={(e) => {
            setTitle(e.target.value);
            setDuplicateError('');
          }}
          placeholder="例如：静夜思"
          style={{
            width: '100%',
            padding: '0.75rem',
            fontSize: '1rem',
            border: duplicateError ? '1px solid #f44336' : '1px solid #ccc',
            borderRadius: '0.5rem',
          }}
        />
        {duplicateError && (
          <div style={{ color: '#f44336', marginTop: '0.5rem', fontSize: '0.9rem' }}>
            {duplicateError}
          </div>
        )}
      </div>

      <div style={{ marginBottom: '1.5rem' }}>
        <label htmlFor="piece-description" style={{ display: 'block', marginBottom: '0.5rem' }}>
          描述（可选）：
        </label>
        <input
          id="piece-description"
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
        <label htmlFor="raw-text" style={{ display: 'block', marginBottom: '0.5rem' }}>
          粘贴课文内容：
        </label>
        <textarea
          id="raw-text"
          value={rawText}
          onChange={handleTextChange}
          placeholder="在此粘贴课文或古诗..."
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

      {sentences.length > 0 && (
        <div style={{ marginBottom: '2rem' }}>
          <h2>分句预览</h2>
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {sentences.map((sentence, idx) => (
              <li
                key={idx}
                style={{
                  padding: '0.5rem',
                  marginBottom: '0.5rem',
                  backgroundColor: '#f9f9f9',
                  borderRadius: '0.25rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                {editingIdx === idx ? (
                  <input
                    type="text"
                    value={editValue}
                    onChange={(e) => setEditValue(e.target.value)}
                    onBlur={handleSaveEdit}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        handleSaveEdit();
                      }
                    }}
                    autoFocus
                    style={{
                      flex: 1,
                      padding: '0.5rem',
                      fontSize: '1rem',
                      border: '1px solid #ccc',
                      borderRadius: '0.25rem',
                    }}
                  />
                ) : (
                  <span
                    onDoubleClick={(e) => handleEditSentence(idx, e)}
                    style={{ flex: 1, cursor: 'pointer' }}
                  >
                    {sentence}
                  </span>
                )}
                <button
                  onClick={() => handleDeleteSentence(idx)}
                  aria-label="删除"
                  style={{
                    marginLeft: '0.5rem',
                    padding: '0.25rem 0.5rem',
                    backgroundColor: '#f44336',
                    color: 'white',
                    border: 'none',
                    borderRadius: '0.25rem',
                    cursor: 'pointer',
                  }}
                >
                  删除
                </button>
              </li>
            ))}
          </ul>
          <button
            onClick={handleAddSentence}
            aria-label="添加"
            style={{
              padding: '0.5rem 1rem',
              backgroundColor: '#2196F3',
              color: 'white',
              border: 'none',
              borderRadius: '0.25rem',
              cursor: 'pointer',
            }}
          >
            添加句子
          </button>
          
          {/* Placeholder input for new sentence */}
          {editingIdx === sentences.length && (
            <div style={{ marginTop: '1rem' }}>
              <input
                type="text"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onBlur={handleSaveNewSentence}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    handleSaveNewSentence();
                  }
                }}
                placeholder="新句子"
                autoFocus
                style={{
                  width: '100%',
                  padding: '0.5rem',
                  fontSize: '1rem',
                  border: '1px solid #ccc',
                  borderRadius: '0.25rem',
                }}
              />
            </div>
          )}
        </div>
      )}

      <button
        onClick={handleSave}
        disabled={sentences.length === 0}
        aria-label="保存"
        style={{
          padding: '1rem 2rem',
          fontSize: '1.2rem',
          backgroundColor: sentences.length > 0 ? '#4CAF50' : '#ccc',
          color: 'white',
          border: 'none',
          borderRadius: '0.5rem',
          cursor: sentences.length > 0 ? 'pointer' : 'not-allowed',
        }}
      >
        保存
      </button>
    </div>
  );
}
