export type TaskType = 'recite' | 'dictation' | 'custom';
export type TaskPriority = 'high' | 'normal' | 'low';

export interface Task {
  id: string;                 // crypto.randomUUID()
  date: string;               // 'YYYY-MM-DD' 本地日
  type: TaskType;
  refId?: string;             // recite→piece.id, dictation→wordList.id
  title: string;              // 家长可读标题；娃端主要靠语音+图标
  description: string;        // 任务描述，例如"第一单元"
  order: number;              // 当日展示序
  priority: TaskPriority;     // 优先级
  done: boolean;
  isReview?: boolean;         // 来自"回炉建议"（决策 8）
  doneAt?: string;            // ISO
  updatedAt: string;          // ISO，LWW 依据
  deleted: boolean;           // tombstone
  carriedFrom?: string;       // date string of the original task date if carried over
}

export interface Piece {      // 背诵一篇：课文/古诗
  id: string;
  kind: 'text' | 'poem';
  title: string;
  description: string;
  sentences: string[];        // 录入时分句，家长可编辑
  updatedAt: string;
  deleted: boolean;
}

export type SentenceLevel = 'new' | 'sticky' | 'known';

export interface SentenceStatus {
  id: string;                 // `${pieceId}:${idx}`
  pieceId: string;
  idx: number;
  level: SentenceLevel;       // sticky=背不熟需回炉
  lastSeenAt: string;
  updatedAt: string;
  deleted: boolean;
}

export interface WordList {
  id: string;
  name: string;
  description: string;
  words: string[];
  updatedAt: string;
  deleted: boolean;
}

export interface WordStatus { // 词级对错
  id: string;                 // `${listId}:${word}`
  listId: string;
  word: string;
  lastResult: 'right' | 'wrong';
  wrongCount: number;
  lastSeenAt: string;
  updatedAt: string;
  deleted: boolean;
}

export interface Session {    // 家长报表与回炉的原始记录
  id: string;
  date: string;
  kind: 'focus' | 'recite' | 'dictation';
  taskId?: string;
  refId?: string;
  detail: {
    sentencesSticky?: number[];
    wordsWrong?: string[];
    focusMinutes?: number;
  };
  startedAt: string;
  updatedAt: string;
  deleted: boolean;
}

export interface Meta {
  key: string;
  value: string;
}
