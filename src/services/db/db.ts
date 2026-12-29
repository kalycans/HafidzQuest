import Dexie, { type Table } from 'dexie';
import type {
  MistakeHistoryEntry,
  Profile,
  QuizSession,
  StoredBank,
  SyncQueueItem,
  VoiceSubmissionItem,
} from '../../types/quiz';

// Basis data lokal perangkat (IndexedDB via Dexie). Hanya services/db yang menyuh ini.

export class HafidzQuestDB extends Dexie {
  profiles!: Table<Profile, string>;
  sessions!: Table<QuizSession, string>;
  banks!: Table<StoredBank, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  voiceSubmissions!: Table<VoiceSubmissionItem, string>;
  mistakeHistory!: Table<MistakeHistoryEntry, string>;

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
    this.version(3).stores({
      profiles: 'id, createdAt, type',
      sessions: 'id, profileId, status, startedAt, finishedAt, [profileId+status]',
      banks: 'key, profileId',
      syncQueue: 'id, profileId, sessionId, status, createdAt',
      voiceSubmissions: 'id, sessionId, questionKey, status, createdAt',
    });
    this.version(4).stores({
      profiles: 'id, createdAt, type',
      sessions: 'id, profileId, status, startedAt, finishedAt, [profileId+status]',
      banks: 'key, profileId',
      syncQueue: 'id, profileId, sessionId, status, createdAt',
      voiceSubmissions: 'id, sessionId, questionKey, status, createdAt',
      mistakeHistory: 'id, studentId, mode, wrongCount, lastWrongAt, [studentId+surahNumber+startAyah+mode]',
    });
  }
}

export const db = new HafidzQuestDB();
