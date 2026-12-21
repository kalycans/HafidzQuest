import { getSupabaseConfig } from './config';
import { getSupabaseClient } from './client';

export const GENQUPA_USERNAME_RE = /^[a-z0-9._]{3,30}$/;
export const PIN_RE = /^\d{6}$/;

export type AuthErrorCode =
  | 'unconfigured'
  | 'offline'
  | 'validation'
  | 'invalid_credentials'
  | 'rate_limited'
  | 'account_inactive'
  | 'not_admin'
  | 'server';

export class AuthServiceError extends Error {
  code: AuthErrorCode;
  retryAfterSeconds?: number;
  remainingAttempts?: number;

  constructor(
    code: AuthErrorCode,
    message: string,
    extra?: { retryAfterSeconds?: number; remainingAttempts?: number },
  ) {
    super(message);
    this.name = 'AuthServiceError';
    this.code = code;
    this.retryAfterSeconds = extra?.retryAfterSeconds;
    this.remainingAttempts = extra?.remainingAttempts;
  }
}

export function normalizeGenqupaUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export type GenqupaUsernameCheck =
  | { ok: true; value: string }
  | { ok: false; message: string };

export function validateGenqupaUsername(raw: string): GenqupaUsernameCheck {
  const value = normalizeGenqupaUsername(raw);
  if (!value) return { ok: false, message: 'Nama pengguna belum diisi.' };
  if (value.length < 3) return { ok: false, message: 'Nama pengguna minimal 3 karakter.' };
  if (value.length > 30) return { ok: false, message: 'Nama pengguna maksimal 30 karakter.' };
  if (!GENQUPA_USERNAME_RE.test(value)) {
    return {
      ok: false,
      message: 'Gunakan huruf kecil, angka, titik, atau garis bawah tanpa spasi.',
    };
  }
  return { ok: true, value };
}

export interface GenqupaLoginResult {
  santri: {
    id: string;
    username: string;
    type: 'genqupa';
    isActive: boolean;
    consentAt: string;
    createdAt: string;
  };
  remoteActiveDates: string[];
}

export interface AdminLoginResult {
  admin: {
    id: string;
    fullName: string;
    createdAt: string;
  };
}

interface EdgeLoginErrorBody {
  error?: string;
  message?: string;
  retryAfterSeconds?: number;
  remainingAttempts?: number;
}

function mapEdgeErrorCode(raw?: string): AuthErrorCode {
  if (raw === 'rate_limited') return 'rate_limited';
  if (raw === 'account_inactive') return 'account_inactive';
  if (raw === 'not_admin') return 'not_admin';
  if (raw === 'validation_error') return 'validation';
  if (raw === 'invalid_credentials') return 'invalid_credentials';
  return 'server';
}

async function callAuthLoginEdge<T>(payload: Record<string, unknown>): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    throw new AuthServiceError(
      'unconfigured',
      'Layanan masuk belum tersambung karena konfigurasi Supabase belum diisi.',
    );
  }
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new AuthServiceError(
      'offline',
      'Tidak ada koneksi internet. Sambungkan perangkat untuk masuk.',
    );
  }

  let res: Response;
  try {
    res = await fetch(`${cfg.url}/functions/v1/auth-login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: cfg.anonKey,
        Authorization: `Bearer ${cfg.anonKey}`,
      },
      body: JSON.stringify(payload),
    });
  } catch {
    throw new AuthServiceError(
      'offline',
      'Gagal menghubungi server. Periksa koneksi internet lalu coba lagi.',
    );
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = (await res.json()) as Record<string, unknown>;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const errBody = (data ?? {}) as EdgeLoginErrorBody;
    throw new AuthServiceError(
      mapEdgeErrorCode(errBody.error),
      errBody.message ?? 'Gagal masuk. Coba beberapa saat lagi.',
      {
        retryAfterSeconds: errBody.retryAfterSeconds,
        remainingAttempts: errBody.remainingAttempts,
      },
    );
  }

  return data as T;
}

/** Masuk sebagai Santri Genqupa melalui Edge Function auth-login (dibatasi 5x/5 menit di server). */
export async function loginGenqupa(rawUsername: string, rawPin: string): Promise<GenqupaLoginResult> {
  const check = validateGenqupaUsername(rawUsername);
  if (!check.ok) {
    throw new AuthServiceError('validation', check.message);
  }
  const pin = rawPin.trim();
  if (!PIN_RE.test(pin)) {
    throw new AuthServiceError('validation', 'PIN harus terdiri dari 6 angka.');
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new AuthServiceError(
      'unconfigured',
      'Layanan masuk belum tersambung karena konfigurasi Supabase belum diisi.',
    );
  }

  const response = await callAuthLoginEdge<{
    session: { access_token: string; refresh_token: string };
    santri: GenqupaLoginResult['santri'];
  }>({
    role: 'genqupa',
    username: check.value,
    pin,
  });

  const { error: sessionErr } = await client.auth.setSession({
    access_token: response.session.access_token,
    refresh_token: response.session.refresh_token,
  });
  if (sessionErr) {
    throw new AuthServiceError('server', 'Gagal menyimpan sesi login di perangkat.');
  }

  // Ambil daftar local_date sesi di server agar Lentera Harian akurat antarperangkat.
  const remoteActiveDates: string[] = [];
  const { data: sessionRows } = await client
    .from('sessions')
    .select('local_date')
    .eq('santri_id', response.santri.id);

  if (Array.isArray(sessionRows)) {
    for (const row of sessionRows) {
      if (typeof row.local_date === 'string' && row.local_date) {
        remoteActiveDates.push(row.local_date);
      }
    }
  }

  return {
    santri: response.santri,
    remoteActiveDates,
  };
}

/** Masuk sebagai Admin melalui Edge Function auth-login. */
export async function loginAdmin(rawEmail: string, password: string): Promise<AdminLoginResult> {
  const email = rawEmail.trim().toLowerCase();
  if (!email || !email.includes('@')) {
    throw new AuthServiceError('validation', 'Masukkan alamat email yang benar.');
  }
  if (!password) {
    throw new AuthServiceError('validation', 'Kata sandi belum diisi.');
  }

  const client = getSupabaseClient();
  if (!client) {
    throw new AuthServiceError(
      'unconfigured',
      'Layanan masuk belum tersambung karena konfigurasi Supabase belum diisi.',
    );
  }

  const response = await callAuthLoginEdge<{
    session: { access_token: string; refresh_token: string };
    admin: AdminLoginResult['admin'];
  }>({
    role: 'admin',
    email,
    password,
  });

  const { error: sessionErr } = await client.auth.setSession({
    access_token: response.session.access_token,
    refresh_token: response.session.refresh_token,
  });
  if (sessionErr) {
    throw new AuthServiceError('server', 'Gagal menyimpan sesi admin di perangkat.');
  }

  return { admin: response.admin };
}

/** Memeriksa apakah pengguna saat ini masuk sebagai Admin di Supabase. */
export async function getCurrentAdmin(): Promise<AdminLoginResult['admin'] | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data: sessionData } = await client.auth.getSession();
  const user = sessionData.session?.user;
  if (!user || user.is_anonymous === true) return null;

  const { data: adminRow, error } = await client
    .from('admins')
    .select('id, full_name, created_at')
    .eq('id', user.id)
    .maybeSingle();

  if (error || !adminRow) return null;
  return {
    id: adminRow.id,
    fullName: adminRow.full_name,
    createdAt: adminRow.created_at,
  };
}

/** Memastikan sesi anonymous sign-in tersedia untuk Santri Umum (guest). */
export async function ensureAnonymousAuthSession(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;

  const { data: sessionData } = await client.auth.getSession();
  const currentUser = sessionData.session?.user;
  if (currentUser) {
    return currentUser.is_anonymous === true ? currentUser.id : null;
  }

  const { data: anonData, error } = await client.auth.signInAnonymously();
  if (error || !anonData.user) return null;
  return anonData.user.id;
}

/** Menghapus sesi Genqupa/Admin yang tersisa jika pengguna beralih ke Santri Umum. */
export async function clearNonAnonymousSession(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  const { data } = await client.auth.getSession();
  const user = data.session?.user;
  if (user && user.is_anonymous !== true) {
    await client.auth.signOut({ scope: 'local' });
  }
}

export async function signOutSupabase(): Promise<void> {
  const client = getSupabaseClient();
  if (!client) return;
  await client.auth.signOut({ scope: 'local' });
}
