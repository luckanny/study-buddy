import { useState, useEffect } from 'react';
import { listTasksByDate, addTask, softDeleteTask, completeTask, uncompleteTask, updateTaskOrder, updateTask, listPieces, listWordLists, upsertPiece, upsertWordList } from '../data/repos';
import type { StudyBuddyDB } from '../data/db';
import type { Task, TaskType, TaskPriority, Piece, WordList } from '../data/types';
import { useSpeak } from '../speech/useSpeak';
import { PieceEditor } from './PieceEditor';
import { WordListEditor } from './WordListEditor';

interface PlanEditorProps {
  db: StudyBuddyDB;
  initialDate?: string;
}

export function PlanEditor({ db, initialDate }: PlanEditorProps) {
  const today = new Date().toLocaleDateString('sv');
  const [selectedDate, setSelectedDate] = useState(initialDate || today);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [pieces, setPieces] = useState<Piece[]>([]);
  const [wordLists, setWordLists] = useState<WordList[]>([]);
  const [showAddForm, setShowAddForm] = useState(false);
  const [showPieceEditor, setShowPieceEditor] = useState(false);
  const [showWordListEditor, setShowWordListEditor] = useState(false);
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null);
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskType, setNewTaskType] = useState<TaskType>('recite');
  const [newTaskRefId, setNewTaskRefId] = useState<string>('');
  const [newTaskPriority, setNewTaskPriority] = useState<TaskPriority>('normal');
  const [errorMessage, setErrorMessage] = useState('');
  const { speak } = useSpeak();

  useEffect(() => {
    loadTasks();
    loadContentLibrary();
  }, [selectedDate]);

  async function loadTasks() {
    const tasks = await listTasksByDate(db, selectedDate);
    setTasks(tasks);
  }

  async function loadContentLibrary() {
    const pieces = await listPieces(db);
    const wordLists = await listWordLists(db);
    setPieces(pieces);
    setWordLists(wordLists);
  }

  async function handleAddTask() {
    if (!newTaskTitle.trim()) {
      setErrorMessage('请输入任务标题');
      speak('请输入任务标题');
      return;
    }

    // Check for duplicate title
    const duplicateTask = tasks.find(t => t.title === newTaskTitle.trim());
    if (duplicateTask) {
      setErrorMessage('任务标题已存在，请使用不同的标题');
      speak('任务标题已存在，请使用不同的标题');
      return;
    }

    setErrorMessage('');

    const maxOrder = tasks.reduce((max, t) => Math.max(max, t.order), 0);
    
    await addTask(db, {
      date: selectedDate,
      type: newTaskType,
      title: newTaskTitle.trim(),
      description: newTaskDescription.trim(),
      refId: newTaskRefId || undefined,
      order: maxOrder + 1,
      priority: newTaskPriority,
    });

    speak('任务已添加');
    setNewTaskTitle('');
    setNewTaskDescription('');
    setNewTaskType('recite');
    setNewTaskRefId('');
    setNewTaskPriority('normal');
    setShowAddForm(false);
    await loadTasks();
  }

  async function handleUpdateTask(taskId: string) {
    if (!newTaskTitle.trim()) {
      setErrorMessage('请输入任务标题');
      speak('请输入任务标题');
      return;
    }

    // Check for duplicate title (excluding current task)
    const duplicateTask = tasks.find(t => t.title === newTaskTitle.trim() && t.id !== taskId);
    if (duplicateTask) {
      setErrorMessage('任务标题已存在，请使用不同的标题');
      speak('任务标题已存在，请使用不同的标题');
      return;
    }

    setErrorMessage('');

    await updateTask(db, taskId, {
      title: newTaskTitle.trim(),
      description: newTaskDescription.trim(),
      priority: newTaskPriority,
    });

    speak('任务已更新');
    setEditingTaskId(null);
    setNewTaskTitle('');
    setNewTaskDescription('');
    setNewTaskPriority('normal');
    await loadTasks();
  }

  function startEditTask(task: Task) {
    setEditingTaskId(task.id);
    setNewTaskTitle(task.title);
    setNewTaskDescription(task.description || '');
    setNewTaskPriority(task.priority || 'normal');
    setShowAddForm(false);
  }

  function cancelEdit() {
    setEditingTaskId(null);
    setNewTaskTitle('');
    setNewTaskDescription('');
    setNewTaskPriority('normal');
    setErrorMessage('');
  }

  async function handleCompleteTask(taskId: string) {
    await completeTask(db, taskId);
    speak('已完成');
    await loadTasks();
  }

  async function handleUncompleteTask(taskId: string) {
    await uncompleteTask(db, taskId);
    speak('已标记为未完成');
    await loadTasks();
  }

  async function handleDeleteTask(taskId: string) {
    await softDeleteTask(db, taskId);
    speak('已删除');
    await loadTasks();
  }

  async function handleMoveUp(taskId: string, currentOrder: number) {
    const currentIndex = tasks.findIndex(t => t.id === taskId);
    if (currentIndex <= 0) return;

    const prevTask = tasks[currentIndex - 1];
    await updateTaskOrder(db, taskId, prevTask.order);
    await updateTaskOrder(db, prevTask.id, currentOrder);
    speak('上移');
    await loadTasks();
  }

  async function handleMoveDown(taskId: string, currentOrder: number) {
    const currentIndex = tasks.findIndex(t => t.id === taskId);
    if (currentIndex >= tasks.length - 1) return;

    const nextTask = tasks[currentIndex + 1];
    await updateTaskOrder(db, taskId, nextTask.order);
    await updateTaskOrder(db, nextTask.id, currentOrder);
    speak('下移');
    await loadTasks();
  }

  function handleSelectContent(refId: string) {
    setNewTaskRefId(refId);
    
    // Auto-fill title based on selected content
    const piece = pieces.find(p => p.id === refId);
    const wordList = wordLists.find(w => w.id === refId);
    
    if (piece) {
      setNewTaskTitle(piece.title);
      setNewTaskType('recite');
    } else if (wordList) {
      setNewTaskTitle(wordList.name);
      setNewTaskType('dictation');
    }
  }

  async function handleSavePiece(pieceData: Omit<Piece, 'id' | 'updatedAt' | 'deleted'>) {
    const now = new Date().toISOString();
    const piece: Piece = {
      id: generateId(),
      ...pieceData,
      updatedAt: now,
      deleted: false,
    };
    await upsertPiece(db, piece);
    speak('课文已保存');
    setShowPieceEditor(false);
    await loadContentLibrary();
  }

  async function handleSaveWordList(wordListData: Omit<WordList, 'id' | 'updatedAt' | 'deleted'>) {
    const now = new Date().toISOString();
    const wordList: WordList = {
      id: generateId(),
      ...wordListData,
      updatedAt: now,
      deleted: false,
    };
    await upsertWordList(db, wordList);
    speak('词表已保存');
    setShowWordListEditor(false);
    await loadContentLibrary();
  }

  return (
    <div style={{ padding: '20px' }}>
      <h1 style={{ marginBottom: '20px' }}>计划编辑</h1>

      {showPieceEditor && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          zIndex: 1000,
          overflow: 'auto',
        }}>
          <button
            onClick={() => setShowPieceEditor(false)}
            aria-label="关闭"
            style={{
              position: 'fixed',
              top: '10px',
              right: '10px',
              padding: '10px 20px',
              backgroundColor: '#f44336',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              zIndex: 1001,
            }}
          >
            关闭
          </button>
          <PieceEditor onSave={handleSavePiece} existingTitles={pieces.map(p => p.title)} />
        </div>
      )}

      {showWordListEditor && (
        <div style={{
          position: 'fixed',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(0,0,0,0.5)',
          zIndex: 1000,
          overflow: 'auto',
        }}>
          <button
            onClick={() => setShowWordListEditor(false)}
            aria-label="关闭"
            style={{
              position: 'fixed',
              top: '10px',
              right: '10px',
              padding: '10px 20px',
              backgroundColor: '#f44336',
              color: 'white',
              border: 'none',
              borderRadius: '4px',
              cursor: 'pointer',
              zIndex: 1001,
            }}
          >
            关闭
          </button>
          <WordListEditor onSave={handleSaveWordList} existingNames={wordLists.map(w => w.name)} />
        </div>
      )}

      <div style={{ marginBottom: '20px' }}>
        <label htmlFor="date-picker" style={{ display: 'block', marginBottom: '8px', fontWeight: 'bold' }}>
          日期
        </label>
        <input
          id="date-picker"
          type="date"
          value={selectedDate}
          onChange={(e) => setSelectedDate(e.target.value)}
          style={{
            padding: '8px',
            fontSize: '16px',
            border: '1px solid #ccc',
            borderRadius: '4px',
          }}
        />
      </div>

      <div style={{ marginBottom: '20px', display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
        <button
          onClick={() => {
            speak('添加任务');
            setShowAddForm(!showAddForm);
          }}
          aria-label="添加任务"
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
          {showAddForm ? '取消' : '添加任务'}
        </button>
        <button
          onClick={() => {
            speak('添加课文');
            setShowPieceEditor(true);
          }}
          aria-label="添加课文"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#9c27b0',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          添加课文
        </button>
        <button
          onClick={() => {
            speak('添加词表');
            setShowWordListEditor(true);
          }}
          aria-label="添加词表"
          style={{
            padding: '10px 20px',
            fontSize: '16px',
            backgroundColor: '#ff5722',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
          }}
        >
          添加词表
        </button>
      </div>

      {(showAddForm || editingTaskId) && (
        <div style={{
          padding: '20px',
          marginBottom: '20px',
          backgroundColor: '#f5f5f5',
          borderRadius: '4px',
        }}>
          <h3 style={{ marginBottom: '15px' }}>
            {editingTaskId ? '编辑任务' : '添加任务'}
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
            <label htmlFor="task-title" style={{ display: 'block', marginBottom: '8px' }}>
              任务标题
            </label>
            <input
              id="task-title"
              type="text"
              value={newTaskTitle}
              onChange={(e) => {
                setNewTaskTitle(e.target.value);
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
            <label htmlFor="task-description" style={{ display: 'block', marginBottom: '8px' }}>
              描述（可选）
            </label>
            <input
              id="task-description"
              type="text"
              value={newTaskDescription}
              onChange={(e) => setNewTaskDescription(e.target.value)}
              placeholder="例如：第一单元、期中复习"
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
            <label htmlFor="task-priority" style={{ display: 'block', marginBottom: '8px' }}>
              优先级
            </label>
            <select
              id="task-priority"
              value={newTaskPriority}
              onChange={(e) => setNewTaskPriority(e.target.value as TaskPriority)}
              style={{
                width: '100%',
                padding: '8px',
                fontSize: '16px',
                border: '1px solid #ccc',
                borderRadius: '4px',
              }}
            >
              <option value="high">高</option>
              <option value="normal">普通</option>
              <option value="low">低</option>
            </select>
          </div>

          <div style={{ marginBottom: '15px' }}>
            <label htmlFor="task-type" style={{ display: 'block', marginBottom: '8px' }}>
              任务类型
            </label>
            <select
              id="task-type"
              value={newTaskType}
              onChange={(e) => setNewTaskType(e.target.value as TaskType)}
              style={{
                width: '100%',
                padding: '8px',
                fontSize: '16px',
                border: '1px solid #ccc',
                borderRadius: '4px',
              }}
            >
              <option value="recite">背诵</option>
              <option value="dictation">听写</option>
              <option value="custom">自定义</option>
            </select>
          </div>

          {pieces.length > 0 && (
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '8px' }}>
                从课文库选择
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {pieces.map(piece => (
                  <button
                    key={piece.id}
                    onClick={() => handleSelectContent(piece.id)}
                    aria-label={`选择${piece.title}`}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: newTaskRefId === piece.id ? '#2196f3' : '#e0e0e0',
                      color: newTaskRefId === piece.id ? 'white' : 'black',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    {piece.title}
                  </button>
                ))}
              </div>
            </div>
          )}

          {wordLists.length > 0 && (
            <div style={{ marginBottom: '15px' }}>
              <label style={{ display: 'block', marginBottom: '8px' }}>
                从词库选择
              </label>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
                {wordLists.map(wordList => (
                  <button
                    key={wordList.id}
                    onClick={() => handleSelectContent(wordList.id)}
                    aria-label={`选择${wordList.name}`}
                    style={{
                      padding: '8px 16px',
                      backgroundColor: newTaskRefId === wordList.id ? '#2196f3' : '#e0e0e0',
                      color: newTaskRefId === wordList.id ? 'white' : 'black',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: 'pointer',
                    }}
                  >
                    {wordList.name}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div style={{ display: 'flex', gap: '10px' }}>
            {editingTaskId ? (
              <>
                <button
                  onClick={() => handleUpdateTask(editingTaskId)}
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
                onClick={handleAddTask}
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
        <h2 style={{ marginBottom: '15px' }}>任务列表</h2>
        {tasks.length === 0 ? (
          <p style={{ color: '#666' }}>暂无任务</p>
        ) : (
          <ul style={{ listStyle: 'none', padding: 0 }}>
            {tasks.map((task, index) => (
              <li
                key={task.id}
                style={{
                  padding: '15px',
                  marginBottom: '10px',
                  backgroundColor: task.done ? '#e8f5e9' : '#fff',
                  border: '1px solid #ddd',
                  borderRadius: '4px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 'bold', marginBottom: '5px' }}>
                    {task.title}
                  </div>
                  
                  <div style={{ display: 'flex', gap: '8px', marginBottom: '5px', flexWrap: 'wrap' }}>
                    {/* Priority badge */}
                    <span
                      style={{
                        padding: '2px 8px',
                        fontSize: '12px',
                        backgroundColor: task.priority === 'high' ? '#ff5252' : task.priority === 'low' ? '#4caf50' : '#9e9e9e',
                        color: 'white',
                        borderRadius: '4px',
                      }}
                    >
                      {task.priority === 'high' ? '高优先级' : task.priority === 'low' ? '低优先级' : '普通优先级'}
                    </span>
                    
                    {/* Content source badge */}
                    {task.refId && (() => {
                      const piece = pieces.find(p => p.id === task.refId);
                      const wordList = wordLists.find(w => w.id === task.refId);
                      if (piece) {
                        return (
                          <span
                            style={{
                              padding: '2px 8px',
                              fontSize: '12px',
                              backgroundColor: '#9c27b0',
                              color: 'white',
                              borderRadius: '4px',
                            }}
                          >
                            📖 课文：{piece.title}
                          </span>
                        );
                      } else if (wordList) {
                        return (
                          <span
                            style={{
                              padding: '2px 8px',
                              fontSize: '12px',
                              backgroundColor: '#ff5722',
                              color: 'white',
                              borderRadius: '4px',
                            }}
                          >
                            ✏️ 词表：{wordList.name}
                          </span>
                        );
                      }
                      return null;
                    })()}
                  </div>
                  
                  {task.description && (
                    <div style={{ fontSize: '14px', color: '#666', marginBottom: '5px' }}>
                      {task.description}
                    </div>
                  )}
                  <div style={{ fontSize: '14px', color: '#666' }}>
                    {task.type === 'recite' ? '背诵' : task.type === 'dictation' ? '听写' : '自定义'}
                    {task.done && ' · 已完成'}
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px' }}>
                  <button
                    onClick={() => startEditTask(task)}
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
                    onClick={() => handleMoveUp(task.id, task.order)}
                    disabled={index === 0}
                    aria-label="上移"
                    style={{
                      padding: '6px 12px',
                      backgroundColor: index === 0 ? '#e0e0e0' : '#2196f3',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: index === 0 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => handleMoveDown(task.id, task.order)}
                    disabled={index === tasks.length - 1}
                    aria-label="下移"
                    style={{
                      padding: '6px 12px',
                      backgroundColor: index === tasks.length - 1 ? '#e0e0e0' : '#2196f3',
                      color: 'white',
                      border: 'none',
                      borderRadius: '4px',
                      cursor: index === tasks.length - 1 ? 'not-allowed' : 'pointer',
                    }}
                  >
                    ↓
                  </button>
                  {task.done ? (
                    <button
                      onClick={() => handleUncompleteTask(task.id)}
                      aria-label="标记未完成"
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#ff9800',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                      }}
                    >
                      未完成
                    </button>
                  ) : (
                    <button
                      onClick={() => handleCompleteTask(task.id)}
                      aria-label="完成"
                      style={{
                        padding: '6px 12px',
                        backgroundColor: '#4caf50',
                        color: 'white',
                        border: 'none',
                        borderRadius: '4px',
                        cursor: 'pointer',
                      }}
                    >
                      完成
                    </button>
                  )}
                  <button
                    onClick={() => handleDeleteTask(task.id)}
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
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
