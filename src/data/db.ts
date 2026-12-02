import Dexie from 'dexie';
import type { Task, Piece, SentenceStatus, WordList, WordStatus, Session, Meta } from './types';

export class StudyBuddyDB extends Dexie {
  tasks!: Dexie.Table<Task, string>;
  pieces!: Dexie.Table<Piece, string>;
  sentenceStatuses!: Dexie.Table<SentenceStatus, string>;
  wordLists!: Dexie.Table<WordList, string>;
  wordStatuses!: Dexie.Table<WordStatus, string>;
  sessions!: Dexie.Table<Session, string>;
  meta!: Dexie.Table<Meta, string>;

  constructor(dbName: string = 'studybuddy-db') {
    super(dbName);

    this.version(1).stores({
      tasks: 'id, date, deleted, order, [date+deleted]',
      pieces: 'id, deleted',
      sentenceStatuses: 'id, pieceId, [pieceId+idx]',
      wordLists: 'id, deleted',
      wordStatuses: 'id, listId, [listId+word]',
      sessions: 'id, date, taskId, refId',
      meta: 'key',
    });
  }
}

// Default database instance for production use
export const db = new StudyBuddyDB();
