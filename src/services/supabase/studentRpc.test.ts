import { beforeEach, describe, expect, it, vi } from 'vitest';

const mockRpc = vi.fn();
const mockListPendingSyncs = vi.fn();
const mockGetProfile = vi.fn();
const mockMarkSyncSyncing = vi.fn();
const mockMarkSyncDone = vi.fn();
const mockMarkSyncFailed = vi.fn();
const mockEnqueueSync = vi.fn();

vi.mock('./client', () => ({
  isSupabaseConfigured: true,
  requireSupabase: () => ({
    rpc: mockRpc,
  }),
}));

vi.mock('../db/repository', () => ({
  enqueueSync: (...args: unknown[]) => mockEnqueueSync(...args),
  getProfile: (...args: unknown[]) => mockGetProfile(...args),
  listPendingSyncs: (...args: unknown[]) => mockListPendingSyncs(...args),
  markSyncSyncing: (...args: unknown[]) => mockMarkSyncSyncing(...args),
  markSyncDone: (...args: unknown[]) => mockMarkSyncDone(...args),
  markSyncFailed: (...args: unknown[]) => mockMarkSyncFailed(...args),
}));

import {
  isDuplicateClientSessionError,
  submitStudentSessionResult,
  syncPendingStudentSessions,
} from './studentRpc';

describe('studentRpc sync flow', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    Object.defineProperty(globalThis, 'navigator', {
      value: { onLine: true },
      configurable: true,
    });
  });

  it('menangani respons sukses RPC dan menandai antrean tersinkron', async () => {
    mockListPendingSyncs.mockResolvedValue([
      {
        id: 'sync_1',
        profileId: 'prof_1',
        sessionId: 'sess_1',
        payload: { client_session_id: 'sess_1', score: 80 },
        status: 'pending',
        retryCount: 0,
        createdAt: '2026-12-29T10:00:00.000Z',
      },
    ]);
    mockGetProfile.mockResolvedValue({
      id: 'prof_1',
      type: 'genqupa',
      username: 'aira_0001',
      pin: '001234',
    });
    mockRpc.mockResolvedValue({
      data: '00000000-0000-0000-0000-000000000111',
      error: null,
    });

    const result = await syncPendingStudentSessions({ profileId: 'prof_1' });

    expect(mockRpc).toHaveBeenCalledWith('submit_student_session_result', {
      p_username: 'aira_0001',
      p_pin: '001234',
      p_payload: { client_session_id: 'sess_1', score: 80 },
    });
    expect(mockMarkSyncSyncing).toHaveBeenCalledWith('sync_1');
    expect(mockMarkSyncDone).toHaveBeenCalledWith('sync_1');
    expect(mockMarkSyncFailed).not.toHaveBeenCalled();
    expect(result).toEqual({
      attempted: 1,
      syncedCount: 1,
      failedCount: 0,
      errors: [],
    });
  });

  it('menganggap konflik duplikat client_session_id (23505 / 409) sebagai tersinkron', async () => {
    mockListPendingSyncs.mockResolvedValue([
      {
        id: 'sync_dup',
        profileId: 'prof_1',
        sessionId: 'sess_dup',
        payload: { client_session_id: 'sess_dup', score: 90 },
        status: 'failed',
        retryCount: 1,
        createdAt: '2026-12-29T10:05:00.000Z',
      },
    ]);
    mockGetProfile.mockResolvedValue({
      id: 'prof_1',
      type: 'genqupa',
      username: 'aira_0001',
      pin: '001234',
    });
    mockRpc.mockResolvedValue({
      data: null,
      error: {
        code: '23505',
        message: 'duplicate key value violates unique constraint "uq_game_sessions_client_session_id"',
        details: 'Key (client_session_id)=(sess_dup) already exists.',
      },
    });

    const result = await syncPendingStudentSessions({ profileId: 'prof_1' });

    expect(mockMarkSyncDone).toHaveBeenCalledWith('sync_dup');
    expect(mockMarkSyncFailed).not.toHaveBeenCalled();
    expect(result).toEqual({
      attempted: 1,
      syncedCount: 1,
      failedCount: 0,
      errors: [],
    });

    mockRpc.mockResolvedValueOnce({
      data: null,
      error: {
        status: 409,
        message: 'Conflict on client_session_id',
      },
    });
    const directRes = await submitStudentSessionResult('aira_0001', '001234', {
      client_session_id: 'sess_dup',
    });
    expect(directRes.status).toBe('duplicate_synced');
    expect(isDuplicateClientSessionError({ message: 'duplicate key on game_sessions' })).toBe(true);
  });

  it('menyimpan kode dan pesan error saat RPC gagal agar tidak diam di Menunggu Online', async () => {
    mockListPendingSyncs.mockResolvedValue([
      {
        id: 'sync_err',
        profileId: 'prof_1',
        sessionId: 'sess_err',
        payload: { client_session_id: 'sess_err', score: 60 },
        status: 'pending',
        retryCount: 0,
        createdAt: '2026-12-29T10:10:00.000Z',
      },
    ]);
    mockGetProfile.mockResolvedValue({
      id: 'prof_1',
      type: 'genqupa',
      username: 'aira_0001',
      pin: '001234',
    });
    mockRpc.mockResolvedValue({
      data: null,
      error: {
        code: 'P0001',
        message: 'Santri tidak ditemukan atau PIN tidak cocok',
      },
    });

    const result = await syncPendingStudentSessions({ profileId: 'prof_1' });

    expect(mockMarkSyncDone).not.toHaveBeenCalled();
    expect(mockMarkSyncFailed).toHaveBeenCalledWith(
      'sync_err',
      'Santri tidak ditemukan atau PIN tidak cocok',
      'P0001',
    );
    expect(result).toEqual({
      attempted: 1,
      syncedCount: 0,
      failedCount: 1,
      errors: [
        {
          sessionId: 'sess_err',
          code: 'P0001',
          message: 'Santri tidak ditemukan atau PIN tidak cocok',
        },
      ],
    });
  });

  it('menandai gagal dengan kode MISSING_PIN jika profil genqupa tidak memiliki PIN lokal', async () => {
    mockListPendingSyncs.mockResolvedValue([
      {
        id: 'sync_nopin',
        profileId: 'prof_1',
        sessionId: 'sess_nopin',
        payload: { client_session_id: 'sess_nopin' },
        status: 'pending',
        retryCount: 0,
        createdAt: '2026-12-29T10:15:00.000Z',
      },
    ]);
    mockGetProfile.mockResolvedValue({
      id: 'prof_1',
      type: 'genqupa',
      username: 'aira_0001',
    });

    const result = await syncPendingStudentSessions({ profileId: 'prof_1' });

    expect(mockRpc).not.toHaveBeenCalled();
    expect(mockMarkSyncFailed).toHaveBeenCalledWith(
      'sync_nopin',
      'PIN santri tidak ditemukan di sesi lokal. Silakan login ulang.',
      'MISSING_PIN',
    );
    expect(result.failedCount).toBe(1);
    expect(result.errors[0]?.code).toBe('MISSING_PIN');
  });
});
