import { handleCors, jsonResponse } from '../_shared/cors.ts';
import {
  GENQUPA_USERNAME_RE,
  PIN_RE,
  checkRateLimit,
  clearAccountRateLimit,
  createAdminClient,
  createAuthClient,
  deriveGenqupaPassword,
  extractClientIp,
  internalEmailForGenqupa,
  normalizeGenqupaUsername,
  recordFailedAttempt,
} from '../_shared/auth.ts';

interface GenqupaLoginBody {
  role: 'genqupa';
  username?: string;
  pin?: string;
}

interface AdminLoginBody {
  role: 'admin';
  email?: string;
  password?: string;
}

type LoginBody = GenqupaLoginBody | AdminLoginBody;

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed', message: 'Metode tidak didukung.' }, 405);
  }

  let body: LoginBody;
  try {
    body = (await req.json()) as LoginBody;
  } catch {
    return jsonResponse({ error: 'invalid_json', message: 'Permintaan tidak valid.' }, 400);
  }

  const supabaseAdmin = createAdminClient();
  const supabaseAuth = createAuthClient();
  const clientIp = extractClientIp(req);
  const ipKey = `ip:${clientIp}`;

  if (body.role === 'genqupa') {
    const username = normalizeGenqupaUsername(body.username ?? '');
    const pin = (body.pin ?? '').trim();

    if (!GENQUPA_USERNAME_RE.test(username) || !PIN_RE.test(pin)) {
      return jsonResponse(
        {
          error: 'validation_error',
          message: 'Nama pengguna memakai huruf kecil, angka, titik, atau garis bawah (3-30 karakter) dan PIN 6 digit angka.',
        },
        400,
      );
    }

    const accountKey = `genqupa:${username}`;
    const rate = await checkRateLimit(supabaseAdmin, [accountKey, ipKey]);
    if (rate.locked) {
      return jsonResponse(
        {
          error: 'rate_limited',
          message: 'Terlalu banyak percobaan gagal. Tunggu 5 menit sebelum mencoba lagi.',
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        429,
      );
    }

    const { data: santriRow, error: santriError } = await supabaseAdmin
      .from('santri')
      .select('id, owner_id, username, type, is_active, consent_at, created_at')
      .eq('type', 'genqupa')
      .ilike('username', username)
      .maybeSingle();

    if (santriError) {
      return jsonResponse(
        { error: 'server_error', message: 'Gagal memeriksa akun santri. Coba lagi.' },
        500,
      );
    }

    if (!santriRow) {
      const fail = await recordFailedAttempt(supabaseAdmin, accountKey, ipKey);
      if (fail.lockedNow) {
        return jsonResponse(
          {
            error: 'rate_limited',
            message: 'Terlalu banyak percobaan gagal. Tunggu 5 menit sebelum mencoba lagi.',
            retryAfterSeconds: 300,
          },
          429,
        );
      }
      return jsonResponse(
        {
          error: 'invalid_credentials',
          message: 'Nama pengguna atau PIN salah. Coba lagi.',
          remainingAttempts: fail.remainingAttempts,
        },
        401,
      );
    }

    if (!santriRow.is_active) {
      return jsonResponse(
        {
          error: 'account_inactive',
          message: 'Akun ini sedang dinonaktifkan oleh admin. Hubungi pembimbing.',
        },
        403,
      );
    }

    const derivedPassword = await deriveGenqupaPassword(santriRow.id, pin);
    const { data: authData, error: authError } = await supabaseAuth.auth.signInWithPassword({
      email: internalEmailForGenqupa(santriRow.username),
      password: derivedPassword,
    });

    if (authError || !authData.session) {
      const fail = await recordFailedAttempt(supabaseAdmin, accountKey, ipKey);
      if (fail.lockedNow) {
        return jsonResponse(
          {
            error: 'rate_limited',
            message: 'Terlalu banyak percobaan gagal. Tunggu 5 menit sebelum mencoba lagi.',
            retryAfterSeconds: 300,
          },
          429,
        );
      }
      return jsonResponse(
        {
          error: 'invalid_credentials',
          message: 'Nama pengguna atau PIN salah. Coba lagi.',
          remainingAttempts: fail.remainingAttempts,
        },
        401,
      );
    }

    await clearAccountRateLimit(supabaseAdmin, accountKey);

    return jsonResponse({
      session: {
        access_token: authData.session.access_token,
        refresh_token: authData.session.refresh_token,
      },
      santri: {
        id: santriRow.id,
        username: santriRow.username,
        type: santriRow.type,
        isActive: santriRow.is_active,
        consentAt: santriRow.consent_at,
        createdAt: santriRow.created_at,
      },
    });
  }

  if (body.role === 'admin') {
    const email = (body.email ?? '').trim().toLowerCase();
    const password = body.password ?? '';

    if (!email || !password) {
      return jsonResponse(
        { error: 'validation_error', message: 'Email dan kata sandi wajib diisi.' },
        400,
      );
    }

    const accountKey = `admin:${email}`;
    const rate = await checkRateLimit(supabaseAdmin, [accountKey, ipKey]);
    if (rate.locked) {
      return jsonResponse(
        {
          error: 'rate_limited',
          message: 'Terlalu banyak percobaan gagal. Tunggu 5 menit sebelum mencoba lagi.',
          retryAfterSeconds: rate.retryAfterSeconds,
        },
        429,
      );
    }

    const { data: authData, error: authError } = await supabaseAuth.auth.signInWithPassword({
      email,
      password,
    });

    if (authError || !authData.session || !authData.user) {
      const fail = await recordFailedAttempt(supabaseAdmin, accountKey, ipKey);
      if (fail.lockedNow) {
        return jsonResponse(
          {
            error: 'rate_limited',
            message: 'Terlalu banyak percobaan gagal. Tunggu 5 menit sebelum mencoba lagi.',
            retryAfterSeconds: 300,
          },
          429,
        );
      }
      return jsonResponse(
        {
          error: 'invalid_credentials',
          message: 'Email atau kata sandi salah. Periksa lagi.',
          remainingAttempts: fail.remainingAttempts,
        },
        401,
      );
    }

    const { data: adminRow, error: adminError } = await supabaseAdmin
      .from('admins')
      .select('id, full_name, created_at')
      .eq('id', authData.user.id)
      .maybeSingle();

    if (adminError || !adminRow) {
      const fail = await recordFailedAttempt(supabaseAdmin, accountKey, ipKey);
      return jsonResponse(
        {
          error: 'not_admin',
          message: 'Akun ini belum terdaftar sebagai admin.',
          remainingAttempts: fail.remainingAttempts,
        },
        403,
      );
    }

    await clearAccountRateLimit(supabaseAdmin, accountKey);

    return jsonResponse({
      session: {
        access_token: authData.session.access_token,
        refresh_token: authData.session.refresh_token,
      },
      admin: {
        id: adminRow.id,
        fullName: adminRow.full_name,
        createdAt: adminRow.created_at,
      },
    });
  }

  return jsonResponse({ error: 'invalid_role', message: 'Jenis masuk tidak dikenal.' }, 400);
});
