import type { MistakeHistoryEntry, MistakeMode, Question } from '../../types/quiz';
import { db } from './db';

export interface MistakeHistoryStore {
  get(id: string): Promise<MistakeHistoryEntry | undefined>;
  put(entry: MistakeHistoryEntry): Promise<void>;
  listByStudent(studentId: string): Promise<MistakeHistoryEntry[]>;
  clearByStudent(studentId: string): Promise<void>;
}

export interface RecordMistakeInput {
  studentId: string;
  surahNumber: number;
  startAyah: number;
  endAyah?: number;
  juz: number;
  mode: MistakeMode;
  wrongAt?: string;
}

export interface TopMistakesOptions {
  limit?: number;
  mode?: MistakeMode;
}

export function makeMistakeKey(
  studentId: string,
  surahNumber: number,
  startAyah: number,
  mode: MistakeMode,
): string {
  return `${studentId}:${mode}:${surahNumber}:${startAyah}`;
}

export function createMemoryMistakeStore(): MistakeHistoryStore {
  const map = new Map<string, MistakeHistoryEntry>();
  return {
    async get(id) {
      return map.get(id);
    },
    async put(entry) {
      map.set(entry.id, entry);
    },
    async listByStudent(studentId) {
      return Array.from(map.values()).filter((item) => item.studentId === studentId);
    },
    async clearByStudent(studentId) {
      for (const [key, item] of map.entries()) {
        if (item.studentId === studentId) {
          map.delete(key);
        }
      }
    },
  };
}

export const dexieMistakeStore: MistakeHistoryStore = {
  async get(id) {
    return db.mistakeHistory.get(id);
  },
  async put(entry) {
    await db.mistakeHistory.put(entry);
  },
  async listByStudent(studentId) {
    return db.mistakeHistory.where('studentId').equals(studentId).toArray();
  },
  async clearByStudent(studentId) {
    await db.mistakeHistory.where('studentId').equals(studentId).delete();
  },
};

/**
 * Mencatat kesalahan jawaban ke riwayat lokal santri.
 * Jika kombinasi `studentId + surahNumber + startAyah + mode` sudah ada,
 * `wrongCount` bertambah 1 dan `lastWrongAt` diperbarui.
 */
export async function recordMistake(
  input: RecordMistakeInput,
  store: MistakeHistoryStore = dexieMistakeStore,
): Promise<MistakeHistoryEntry> {
  const studentId = input.studentId.trim();
  const id = makeMistakeKey(studentId, input.surahNumber, input.startAyah, input.mode);
  const wrongAt = input.wrongAt ?? new Date().toISOString();
  const existing = await store.get(id);

  const entry: MistakeHistoryEntry = existing
    ? {
        ...existing,
        endAyah: input.endAyah ?? existing.endAyah,
        juz: input.juz,
        wrongCount: existing.wrongCount + 1,
        lastWrongAt: wrongAt,
      }
    : {
        id,
        studentId,
        surahNumber: input.surahNumber,
        startAyah: input.startAyah,
        ...(input.endAyah !== undefined ? { endAyah: input.endAyah } : {}),
        juz: input.juz,
        mode: input.mode,
        wrongCount: 1,
        lastWrongAt: wrongAt,
      };

  await store.put(entry);
  return entry;
}

/**
 * Mengekstrak info surat/ayat dari `Question` dan mencatatnya sebagai kesalahan santri.
 */
export async function recordQuestionMistake(
  params: {
    studentId: string;
    question: Question;
    mode: MistakeMode;
    juz: number;
    wrongAt?: string;
  },
  store: MistakeHistoryStore = dexieMistakeStore,
): Promise<MistakeHistoryEntry> {
  const { question } = params;
  const surahNumber = question.candidate.s;
  const firstAyah = question.prompt[0]?.a ?? question.candidate.a;
  const lastAyah = question.prompt[question.prompt.length - 1]?.a;
  const endAyah = lastAyah !== undefined && lastAyah > firstAyah ? lastAyah : undefined;

  return recordMistake(
    {
      studentId: params.studentId,
      surahNumber,
      startAyah: firstAyah,
      endAyah,
      juz: params.juz,
      mode: params.mode,
      wrongAt: params.wrongAt,
    },
    store,
  );
}

/**
 * Mengambil daftar surah/ayat yang paling sering salah milik santri tertentu,
 * diurutkan dari `wrongCount` tertinggi (lalu `lastWrongAt` terbaru).
 */
export async function getTopMistakes(
  studentId: string,
  options: TopMistakesOptions = {},
  store: MistakeHistoryStore = dexieMistakeStore,
): Promise<MistakeHistoryEntry[]> {
  const items = await store.listByStudent(studentId.trim());
  const filtered = options.mode ? items.filter((item) => item.mode === options.mode) : items;

  const sorted = [...filtered].sort((a, b) => {
    if (b.wrongCount !== a.wrongCount) {
      return b.wrongCount - a.wrongCount;
    }
    return b.lastWrongAt.localeCompare(a.lastWrongAt);
  });

  if (options.limit !== undefined && options.limit >= 0) {
    return sorted.slice(0, options.limit);
  }
  return sorted;
}

export async function clearStudentMistakes(
  studentId: string,
  store: MistakeHistoryStore = dexieMistakeStore,
): Promise<void> {
  await store.clearByStudent(studentId.trim());
}
