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
  const [description, setDescription] = useState('');
  const [sentences, setSentences] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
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
      setErrorMessage('请输入课文标题');
      speak('请输入课文标题');
      return;
    }

    // Check for duplicate title
    const duplicatePiece = pieces.find(p => p.title === title.trim());
    if (duplicatePiece) {
      setErrorMessage('课文标题已存在，请使用不同的标题');
      speak('课文标题已存在，请使用不同的标题');
      return;
    }

    if (!sentences.trim()) {
      setErrorMessage('请输入课文内容');
      speak('请输入课文内容');
      return;
    }

    const sentencesArray = sentences.split('\n').map(s => s.trim()).filter(s => s.length > 0);
    if (sentencesArray.length === 0) {
      setErrorMessage('请输入至少一句课文');
      speak('请输入至少一句课文');
      return;
    }

    setErrorMessage('');
    await addPiece(db, {
      kind: 'text',
      title: title.trim(),
      description: description.trim(),
      sentences: sentencesArray,
    });

    speak('课文已添加');
    setTitle('');
    setDescription('');
    setSentences('');
    setShowAddForm(false);
    await loadPieces();
  }

  async function handleUpdate() {
    if (!editingPiece) return;

    if (!title.trim()) {
      setErrorMessage('请输入课文标题');
      speak('请输入课文标题');
      return;
    }

    // Check for duplicate title (excluding current piece)
    const duplicatePiece = pieces.find(p => p.title === title.trim() && p.id !== editingPiece.id);
    if (duplicatePiece) {
      setErrorMessage('课文标题已存在，请使用不同的标题');
      speak('课文标题已存在，请使用不同的标题');
      return;
    }

    if (!sentences.trim()) {
      setErrorMessage('请输入课文内容');
      speak('请输入课文内容');
      return;
    }

    const sentencesArray = sentences.split('\n').map(s => s.trim()).filter(s => s.length > 0);
    if (sentencesArray.length === 0) {
      setErrorMessage('请输入至少一句课文');
      speak('请输入至少一句课文');
      return;
    }

    setErrorMessage('');
    await updatePiece(db, editingPiece.id, {
      kind: editingPiece.kind,
      title: title.trim(),
      description: description.trim(),
      sentences: sentencesArray,
    });

    speak('课文已更新');
    setTitle('');
    setDescription('');
    setSentences('');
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
    setDescription(piece.description);
    setSentences(piece.sentences.join('\n'));
    setShowAddForm(false);
    setErrorMessage('');
  }

  function cancelEdit() {
    setEditingPiece(null);
    setTitle('');
    setDescription('');
    setSentences('');
    setErrorMessage('');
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

          {errorMessage && (
            <div style={{
              padding: '10px',
              marginBottom: '15px',
              backgroundColor: '#ffebee',
              color: '#c62828',
              border: '1px solid #ef5350',
              borderRadius: '4px',
              fontSize: '14px',
            }}>
              {errorMessage}
            </div>
          )}

          <div style={{ marginBottom: '15px' }}>
            <label htmlFor="piece-title" style={{ display: 'block', marginBottom: '8px' }}>
              课文标题
            </label>
            <input
              id="piece-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                setErrorMessage('');
              }}
              placeholder="例如：静夜思"
              style={{
                width: '100%',
                padding: '8px',
                fontSize: '16px',
                border: errorMessage ? '1px solid #ef5350' : '1px solid #ccc',
                borderRadius: '4px',
              }}
            />
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label htmlFor="piece-description" style={{ display: 'block', marginBottom: '8px' }}>
              描述（可选）
            </label>
            <input
              id="piece-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="例如：李白古诗，一年级上册"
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
            <label htmlFor="piece-sentences" style={{ display: 'block', marginBottom: '8px' }}>
              课文句子（每行一句）
            </label>
            <textarea
              id="piece-sentences"
              value={sentences}
              onChange={(e) => setSentences(e.target.value)}
              placeholder={"床前明月光，疑是地上霜。\n举头望明月，低头思故乡。"}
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
                    {piece.description && (
                      <div style={{ fontSize: '14px', color: '#888', marginBottom: '5px' }}>
                        {piece.description}
                      </div>
                    )}
                    <div style={{ fontSize: '14px', color: '#666', whiteSpace: 'pre-wrap' }}>
                      {piece.sentences.join('').length > 100 
                        ? piece.sentences.join('').substring(0, 100) + '...'
                        : piece.sentences.join('')}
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
