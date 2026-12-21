import Dexie, { type Table } from 'dexie';
import type { OutboxItem, Profile, QuizSession, StoredBank } from '../../types/quiz';

// Basis data lokal perangkat (IndexedDB via Dexie). Hanya services/db yang menyentuh ini.

export class HafidzQuestDB extends Dexie {
  profiles!: Table<Profile, string>;
  sessions!: Table<QuizSession, string>;
  banks!: Table<StoredBank, string>;
  outbox!: Table<OutboxItem, string>;

  constructor() {
    super('hafidzquest');
    this.version(1).stores({
      profiles: 'id, createdAt',
      sessions: 'id, profileId, status, startedAt, finishedAt, [profileId+status]',
      banks: 'key, profileId',
    });
    this.version(2).stores({
      profiles: 'id, createdAt',
      sessions: 'id, profileId, status, startedAt, finishedAt, [profileId+status]',
      banks: 'key, profileId',
      outbox: 'id, kind, profileId, createdAt',
    });
  }
}

export const db = new HafidzQuestDB();
