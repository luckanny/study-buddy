import { useState, useEffect } from 'react';
import type { StudyBuddyDB } from '../data/db';
import type { WordList } from '../data/types';
import { listWordLists, addWordList, updateWordList, deleteWordList } from '../data/repos';
import { useSpeak } from '../speech/useSpeak';

interface WordListManagerProps {
  db: StudyBuddyDB;
}

export function WordListManager({ db }: WordListManagerProps) {
  const [wordLists, setWordLists] = useState<WordList[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [editingList, setEditingList] = useState<WordList | null>(null);
  const [name, setName] = useState('');
  const [words, setWords] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const { speak } = useSpeak();

  useEffect(() => {
    loadWordLists();
  }, []);

  async function loadWordLists() {
    const lists = await listWordLists(db);
    setWordLists(lists);
  }

  async function handleAdd() {
    if (!name.trim()) {
      setErrorMessage('请输入词表名称');
      speak('请输入词表名称');
      return;
    }

    // Check for duplicate name
    const duplicateList = wordLists.find(w => w.name === name.trim());
    if (duplicateList) {
      setErrorMessage('词表名称已存在，请使用不同的名称');
      speak('词表名称已存在，请使用不同的名称');
      return;
    }

    const wordsArray = words.split('\n').map(w => w.trim()).filter(w => w.length > 0);
    if (wordsArray.length === 0) {
      setErrorMessage('请输入至少一个词语');
      speak('请输入至少一个词语');
      return;
    }

    setErrorMessage('');
    await addWordList(db, {
      name: name.trim(),
      words: wordsArray,
    });

    speak('词表已添加');
    setName('');
    setWords('');
    setShowAddForm(false);
    await loadWordLists();
  }

  async function handleUpdate() {
    if (!editingList) return;

    if (!name.trim()) {
      setErrorMessage('请输入词表名称');
      speak('请输入词表名称');
      return;
    }

    // Check for duplicate name (excluding current list)
    const duplicateList = wordLists.find(w => w.name === name.trim() && w.id !== editingList.id);
    if (duplicateList) {
      setErrorMessage('词表名称已存在，请使用不同的名称');
      speak('词表名称已存在，请使用不同的名称');
      return;
    }

    const wordsArray = words.split('\n').map(w => w.trim()).filter(w => w.length > 0);
    if (wordsArray.length === 0) {
      setErrorMessage('请输入至少一个词语');
      speak('请输入至少一个词语');
      return;
    }

    setErrorMessage('');
    await updateWordList(db, editingList.id, {
      name: name.trim(),
      words: wordsArray,
    });

    speak('词表已更新');
    setName('');
    setWords('');
    setEditingList(null);
    await loadWordLists();
  }

  async function handleDelete(id: string) {
    await deleteWordList(db, id);
    speak('词表已删除');
    await loadWordLists();
  }

  function startEdit(list: WordList) {
    setEditingList(list);
    setName(list.name);
    setWords(list.words.join('\n'));
    setShowAddForm(false);
    setErrorMessage('');
  }

  function cancelEdit() {
    setEditingList(null);
    setName('');
    setWords('');
    setErrorMessage('');
  }

  return (
    <div style={{ padding: '20px' }}>
      <h1 style={{ marginBottom: '20px' }}>词语表管理</h1>

      <div style={{ marginBottom: '20px' }}>
        <button
          onClick={() => {
            speak('添加词表');
            setShowAddForm(!showAddForm);
            setEditingList(null);
            setErrorMessage('');
          }}
          aria-label="添加词表"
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
          {showAddForm ? '取消' : '添加词表'}
        </button>
      </div>

      {(showAddForm || editingList) && (
        <div style={{
          padding: '20px',
          marginBottom: '20px',
          backgroundColor: '#f5f5f5',
          borderRadius: '4px',
        }}>
          <h3 style={{ marginBottom: '15px' }}>
            {editingList ? '编辑词表' : '添加词表'}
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
            <label htmlFor="list-name" style={{ display: 'block', marginBottom: '8px' }}>
              词表名称
            </label>
            <input
              id="list-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setErrorMessage('');
              }}
              placeholder="例如：第一单元"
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
            <label htmlFor="list-words" style={{ display: 'block', marginBottom: '8px' }}>
              词语列表（每行一个）
            </label>
            <textarea
              id="list-words"
              value={words}
              onChange={(e) => setWords(e.target.value)}
              placeholder="苹果&#10;香蕉&#10;橙子"
              style={{
                width: '100%',
                minHeight: '150px',
                padding: '8px',
                fontSize: '16px',
                border: '1px solid #ccc',
                borderRadius: '4px',
                resize: 'vertical',
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            {editingList ? (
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
        <h2 style={{ marginBottom: '15px' }}>词表列表</h2>
        {wordLists.length === 0 ? (
          <p style={{ color: '#666' }}>暂无词表</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {wordLists.map((list) => (
              <li
                key={list.id}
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
                      {list.name}
                    </div>
                    <div style={{ fontSize: '14px', color: '#666' }}>
                      {list.words.length} 个词语
                    </div>
                    <div style={{ fontSize: '14px', color: '#999', marginTop: '5px' }}>
                      {list.words.slice(0, 5).join('、')}
                      {list.words.length > 5 && '...'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      onClick={() => startEdit(list)}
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
                      onClick={() => handleDelete(list.id)}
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
