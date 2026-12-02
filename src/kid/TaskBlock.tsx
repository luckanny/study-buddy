import type { Task, TaskType } from '../data/types';

interface TaskBlockProps {
  task: Task;
  onDone: (id: string) => void;
  onClick: (task: Task) => void;
}

function getIcon(type: TaskType): string {
  switch (type) {
    case 'recite':
      return '📖';
    case 'dictation':
      return '✏️';
    case 'custom':
      return '⭐';
  }
}

export default function TaskBlock({ task, onDone, onClick }: TaskBlockProps) {
  const icon = getIcon(task.type);

  const handleBlockClick = () => {
    onClick(task);
  };

  const handleDoneClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onDone(task.id);
  };

  return (
    <div
      className="task-block"
      onClick={handleBlockClick}
      role="button"
      tabIndex={0}
      aria-label={task.title}
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '2rem',
        margin: '1rem',
        fontSize: '1.5rem',
        border: '2px solid #333',
        borderRadius: '1rem',
        backgroundColor: task.done ? '#d4edda' : '#fff',
        cursor: 'pointer',
        minWidth: '200px',
        minHeight: '150px',
      }}
    >
      <div style={{ fontSize: '3rem', marginBottom: '0.5rem' }}>{icon}</div>
      <div>{task.title}</div>
      {!task.done && (
        <button
          onClick={handleDoneClick}
          style={{
            marginTop: '1rem',
            padding: '0.5rem 1rem',
            fontSize: '1rem',
            backgroundColor: '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '0.5rem',
            cursor: 'pointer',
          }}
        >
          完成
        </button>
      )}
    </div>
  );
}
