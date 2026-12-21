import Dexie, { type Table } from 'dexie';
import type { Profile, QuizSession, StoredBank } from '../../types/quiz';

// Basis data lokal perangkat (IndexedDB via Dexie). Hanya services/db yang menyentuh ini.

export class HafidzQuestDB extends Dexie {
  profiles!: Table<Profile, string>;
  sessions!: Table<QuizSession, string>;
  banks!: Table<StoredBank, string>;

  constructor() {
    super('hafidzquest');
    this.version(1).stores({
      profiles: 'id, createdAt',
      sessions: 'id, profileId, status, startedAt, finishedAt, [profileId+status]',
      banks: 'key, profileId',
    });
  }
}

export const db = new HafidzQuestDB();
