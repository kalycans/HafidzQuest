import Dexie, { type Table } from 'dexie';
import type { Profile, QuizSession, StoredBank, SyncQueueItem } from '../../types/quiz';

// Basis data lokal perangkat (IndexedDB via Dexie). Hanya services/db yang menyentuh ini.

export class HafidzQuestDB extends Dexie {
  profiles!: Table<Profile, string>;
  sessions!: Table<QuizSession, string>;
  banks!: Table<StoredBank, string>;
  syncQueue!: Table<SyncQueueItem, string>;

  constructor() {
    super('hafidzquest');
    this.version(1).stores({
      profiles: 'id, createdAt',
      sessions: 'id, profileId, status, startedAt, finishedAt, [profileId+status]',
      banks: 'key, profileId',
    });
    this.version(2).stores({
      profiles: 'id, createdAt, type',
      sessions: 'id, profileId, status, startedAt, finishedAt, [profileId+status]',
      banks: 'key, profileId',
      syncQueue: 'id, profileId, sessionId, status, createdAt',
    });
  }
}

export const db = new HafidzQuestDB();
