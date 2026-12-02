import { useState, useEffect } from 'react';
import type { StudyBuddyDB } from '../data/db';
import type { Piece } from '../data/types';
import { listPieces, addPiece, updatePiece, deletePiece } from '../data/repos';
import { useSpeak } from '../speech/useSpeak';

interface PieceManagerProps {
  db: StudyBuddyDB;
}

export function PieceManager({ db }: PieceManagerProps) {
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingPiece, setEditingPiece] = useState<Piece | null>(null);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const { speak } = useSpeak();

  useEffect(() => {
    loadPieces();
  }, []);

  async function loadPieces() {
    const list = await listPieces(db);
    setPieces(list);
  }

  async function handleAdd() {
    if (!title.trim()) {
      speak('请输入课文标题');
      return;
    }

    if (!content.trim()) {
      speak('请输入课文内容');
      return;
    }

    await addPiece(db, {
      title: title.trim(),
      content: content.trim(),
    });

    speak('课文已添加');
    setTitle('');
    setContent('');
    setShowAddForm(false);
    await loadPieces();
  }

  async function handleUpdate() {
    if (!editingPiece) return;

    if (!title.trim()) {
      speak('请输入课文标题');
      return;
    }

    if (!content.trim()) {
      speak('请输入课文内容');
      return;
    }

    await updatePiece(db, editingPiece.id, {
      title: title.trim(),
      content: content.trim(),
    });

    speak('课文已更新');
    setTitle('');
    setContent('');
    setEditingPiece(null);
    await loadPieces();
  }

  async function handleDelete(id: string) {
    await deletePiece(db, id);
    speak('课文已删除');
    await loadPieces();
  }

  function startEdit(piece: Piece) {
    setEditingPiece(piece);
    setTitle(piece.title);
    setContent(piece.content);
    setShowAddForm(false);
  }

  function cancelEdit() {
    setEditingPiece(null);
    setTitle('');
    setContent('');
  }

  return (
    <div style={{ padding: '20px' }}>
      <h1 style={{ marginBottom: '20px' }}>课文表管理</h1>

      <div style={{ marginBottom: '20px' }}>
        <button
          onClick={() => {
            speak('添加课文');
            setShowAddForm(!showAddForm);
            setEditingPiece(null);
          }}
          aria-label="添加课文"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#2196f3',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          {showAddForm ? '取消' : '添加课文'}
        </button>
      </div>

      {(showAddForm || editingPiece) && (
        <div style={{
          padding: '20px',
          marginBottom: '20px',
          backgroundColor: '#f5f5f5',
          borderRadius: '4px',
        }}>
          <h3 style={{ marginBottom: '15px' }}>
            {editingPiece ? '编辑课文' : '添加课文'}
          </h3>

          <div style={{ marginBottom: '15px' }}>
            <label htmlFor="piece-title" style={{ display: 'block', marginBottom: '8px' }}>
              课文标题
            </label>
            <input
              id="piece-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="例如：静夜思"
              style={{
                width: '100%',
                padding: '8px',
                fontSize: '16px',
                border: '1px solid #ccc',
                borderRadius: '4px',
              }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label htmlFor="piece-content" style={{ display: 'block', marginBottom: '8px' }}>
              课文内容
            </label>
            <textarea
              id="piece-content"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              placeholder="床前明月光，疑是地上霜。&#10;举头望明月，低头思故乡。"
              style={{
                width: '100%',
                minHeight: '200px',
                padding: '8px',
                fontSize: '16px',
                border: '1px solid #ccc',
                borderRadius: '4px',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            {editingPiece ? (
              <>
                <button
                  onClick={handleUpdate}
                  aria-label="保存修改"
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
                  保存修改
                </button>
                <button
                  onClick={cancelEdit}
                  aria-label="取消"
                  style={{
                    padding: '10px 20px',
                    fontSize: '16px',
                    backgroundColor: '#9e9e9e',
                    color: 'white',
                    border: 'none',
                    borderRadius: '4px',
                    cursor: 'pointer',
                  }}
                >
                  取消
                </button>
              </>
            ) : (
              <button
                onClick={handleAdd}
                aria-label="确认添加"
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
                确认添加
              </button>
            )}
          </div>
        </div>
      )}

      <div>
        <h2 style={{ marginBottom: '15px' }}>课文列表</h2>
        {pieces.length === 0 ? (
          <p style={{ color: '#666' }}>暂无课文</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {pieces.map((piece) => (
              <li
                key={piece.id}
                style={{
                  padding: '15px',
                  marginBottom: '10px',
                  backgroundColor: '#fff',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>
                      {piece.title}
                    </div>
                    <div style={{ fontSize: '14px', color: '#666', whiteSpace: 'pre-wrap' }}>
                      {piece.content.length > 100 
                        ? piece.content.substring(0, 100) + '...'
                        : piece.content}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => startEdit(piece)}
                      aria-label="编辑"
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#ff9800',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                      }}
                    >
                      编辑
                    </button>
                    <button
                      onClick={() => handleDelete(piece.id)}
                      aria-label="删除"
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#f44336',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                      }}
                    >
                      删除
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
