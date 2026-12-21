import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export const GENQUPA_INTERNAL_DOMAIN = 'genqupa.hafidzquest.internal';
export const GENQUPA_USERNAME_RE = /^[a-z0-9._]{3,30}$/;
export const PIN_RE = /^\d{6}$/;

export const ACCOUNT_MAX_FAILURES = 5;
export const IP_MAX_FAILURES = 25;
export const LOCKOUT_MS = 5 * 60 * 1000;

export function getServiceEnv() {
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? Deno.env.get('SUPABASE_PUBLISHABLE_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !serviceRoleKey) {
    throw new Error('Variabel lingkungan Supabase Edge Function belum lengkap.');
  }
  return { url, anonKey: anonKey ?? serviceRoleKey, serviceRoleKey };
}

export function createAdminClient(): SupabaseClient {
  const { url, serviceRoleKey } = getServiceEnv();
  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function createAuthClient(): SupabaseClient {
  const { url, anonKey } = getServiceEnv();
  return createClient(url, anonKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
}

export function normalizeGenqupaUsername(raw: string): string {
  return raw.trim().toLowerCase();
}

export function internalEmailForGenqupa(username: string): string {
  return `${normalizeGenqupaUsername(username)}@${GENQUPA_INTERNAL_DOMAIN}`;
}

/**
 * Menurunkan kata sandi internal Auth untuk santri Genqupa menggunakan rahasia server.
 * Klien tidak pernah mengetahui pepper ini sehingga login Auth langsung dengan PIN 6 digit
 * tidak dapat melewati pembatasan percobaan di Edge Function.
 */
export async function deriveGenqupaPassword(santriId: string, pin: string): Promise<string> {
  const secret = Deno.env.get('GENQUPA_AUTH_PEPPER') || Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
  if (!secret) {
    throw new Error('Rahasia server untuk autentikasi santri belum tersedia.');
  }
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const signature = await crypto.subtle.sign(
    'HMAC',
    key,
    encoder.encode(`hafidzquest-genqupa-pin-v1:${santriId}:${pin}`),
  );
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function extractClientIp(req: Request): string {
  const forwarded = req.headers.get('x-forwarded-for');
  if (forwarded) {
    const first = forwarded.split(',')[0]?.trim();
    if (first) return first;
  }
  return req.headers.get('cf-connecting-ip')?.trim() || 'unknown';
}

interface LoginAttemptRow {
  attempt_key: string;
  failed_count: number;
  first_failed_at: string | null;
  locked_until: string | null;
}

export async function checkRateLimit(
  supabaseAdmin: SupabaseClient,
  keys: string[],
): Promise<{ locked: false } | { locked: true; retryAfterSeconds: number }> {
  const { data } = await supabaseAdmin
    .from('login_attempts')
    .select('attempt_key, failed_count, first_failed_at, locked_until')
    .in('attempt_key', keys);

  const now = Date.now();
  let maxLockedUntil = 0;
  for (const row of (data ?? []) as LoginAttemptRow[]) {
    if (!row.locked_until) continue;
    const until = Date.parse(row.locked_until);
    if (Number.isFinite(until) && until > now && until > maxLockedUntil) {
      maxLockedUntil = until;
    }
  }

  if (maxLockedUntil > now) {
    return {
      locked: true,
      retryAfterSeconds: Math.max(1, Math.ceil((maxLockedUntil - now) / 1000)),
    };
  }
  return { locked: false };
}

export async function recordFailedAttempt(
  supabaseAdmin: SupabaseClient,
  accountKey: string,
  ipKey: string,
): Promise<{ lockedNow: boolean; remainingAttempts: number }> {
  const nowMs = Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const { data } = await supabaseAdmin
    .from('login_attempts')
    .select('attempt_key, failed_count, first_failed_at, locked_until')
    .in('attempt_key', [accountKey, ipKey]);

  const byKey = new Map<string, LoginAttemptRow>();
  for (const row of (data ?? []) as LoginAttemptRow[]) {
    byKey.set(row.attempt_key, row);
  }

  const updateKey = async (key: string, limit: number) => {
    const prev = byKey.get(key);
    const firstMs = prev?.first_failed_at ? Date.parse(prev.first_failed_at) : 0;
    const windowExpired = !firstMs || nowMs - firstMs > LOCKOUT_MS;
    const nextCount = windowExpired ? 1 : (prev?.failed_count ?? 0) + 1;
    const lockedUntil = nextCount >= limit ? new Date(nowMs + LOCKOUT_MS).toISOString() : null;

    await supabaseAdmin.from('login_attempts').upsert(
      {
        attempt_key: key,
        failed_count: nextCount,
        first_failed_at: windowExpired ? nowIso : prev!.first_failed_at,
        locked_until: lockedUntil,
        updated_at: nowIso,
      },
      { onConflict: 'attempt_key' },
    );

    return {
      lockedNow: lockedUntil !== null,
      remainingAttempts: Math.max(0, limit - nextCount),
    };
  };

  const accountResult = await updateKey(accountKey, ACCOUNT_MAX_FAILURES);
  const ipResult = await updateKey(ipKey, IP_MAX_FAILURES);

  return {
    lockedNow: accountResult.lockedNow || ipResult.lockedNow,
    remainingAttempts: accountResult.remainingAttempts,
  };
}

export async function clearAccountRateLimit(
  supabaseAdmin: SupabaseClient,
  accountKey: string,
): Promise<void> {
  await supabaseAdmin.from('login_attempts').delete().eq('attempt_key', accountKey);
}
