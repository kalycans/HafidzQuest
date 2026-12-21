import { handleCors, jsonResponse } from '../_shared/cors.ts';
import {
  GENQUPA_USERNAME_RE,
  PIN_RE,
  clearAccountRateLimit,
  createAdminClient,
  deriveGenqupaPassword,
  internalEmailForGenqupa,
  normalizeGenqupaUsername,
} from '../_shared/auth.ts';

type AdminAction =
  | { action: 'list_santri' }
  | { action: 'create_genqupa'; username?: string; pin?: string; consentAt?: string }
  | { action: 'reset_pin'; santriId?: string; pin?: string }
  | { action: 'set_active'; santriId?: string; isActive?: boolean }
  | { action: 'delete_santri'; santriId?: string };

Deno.serve(async (req) => {
  const cors = handleCors(req);
  if (cors) return cors;

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'method_not_allowed', message: 'Metode tidak didukung.' }, 405);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return jsonResponse({ error: 'unauthorized', message: 'Sesi admin diperlukan.' }, 401);
  }

  const supabaseAdmin = createAdminClient();
  const { data: userData, error: userError } = await supabaseAdmin.auth.getUser(token);
  if (userError || !userData.user) {
    return jsonResponse({ error: 'unauthorized', message: 'Token admin tidak valid.' }, 401);
  }

  const { data: adminRow } = await supabaseAdmin
    .from('admins')
    .select('id, full_name')
    .eq('id', userData.user.id)
    .maybeSingle();

  if (!adminRow) {
    return jsonResponse({ error: 'forbidden', message: 'Hanya admin yang dapat mengelola akun santri.' }, 403);
  }

  let body: AdminAction;
  try {
    body = (await req.json()) as AdminAction;
  } catch {
    return jsonResponse({ error: 'invalid_json', message: 'Permintaan tidak valid.' }, 400);
  }

  if (body.action === 'list_santri') {
    const { data, error } = await supabaseAdmin
      .from('santri')
      .select('id, username, type, is_active, consent_at, created_at')
      .order('created_at', { ascending: false });

    if (error) {
      return jsonResponse({ error: 'db_error', message: 'Gagal memuat daftar santri.' }, 500);
    }
    return jsonResponse({ santri: data ?? [] });
  }

  if (body.action === 'create_genqupa') {
    const username = normalizeGenqupaUsername(body.username ?? '');
    const pin = (body.pin ?? '').trim();

    if (!GENQUPA_USERNAME_RE.test(username)) {
      return jsonResponse(
        {
          error: 'validation_error',
          message: 'Username Genqupa harus 3–30 karakter (huruf kecil, angka, titik, atau garis bawah).',
        },
        400,
      );
    }
    if (!PIN_RE.test(pin)) {
      return jsonResponse(
        { error: 'validation_error', message: 'PIN harus terdiri dari 6 angka.' },
        400,
      );
    }

    const { data: existing } = await supabaseAdmin
      .from('santri')
      .select('id')
      .eq('type', 'genqupa')
      .ilike('username', username)
      .maybeSingle();

    if (existing) {
      return jsonResponse(
        { error: 'duplicate_username', message: 'Username Genqupa tersebut sudah dipakai.' },
        409,
      );
    }

    const santriId = crypto.randomUUID();
    const email = internalEmailForGenqupa(username);
    const derivedPassword = await deriveGenqupaPassword(santriId, pin);

    const { data: createdAuth, error: authErr } = await supabaseAdmin.auth.admin.createUser({
      email,
      password: derivedPassword,
      email_confirm: true,
      user_metadata: { role: 'genqupa', username },
    });

    if (authErr || !createdAuth.user) {
      return jsonResponse(
        { error: 'auth_create_failed', message: authErr?.message ?? 'Gagal membuat akun autentikasi.' },
        500,
      );
    }

    const nowIso = new Date().toISOString();
    const consentAt = body.consentAt ?? nowIso;
    const { data: inserted, error: insertErr } = await supabaseAdmin
      .from('santri')
      .insert({
        id: santriId,
        owner_id: createdAuth.user.id,
        username,
        type: 'genqupa',
        is_active: true,
        consent_at: consentAt,
        created_at: nowIso,
      })
      .select('id, username, type, is_active, consent_at, created_at')
      .single();

    if (insertErr || !inserted) {
      await supabaseAdmin.auth.admin.deleteUser(createdAuth.user.id);
      return jsonResponse(
        { error: 'santri_insert_failed', message: insertErr?.message ?? 'Gagal menyimpan profil santri.' },
        500,
      );
    }

    return jsonResponse({ santri: inserted }, 201);
  }

  if (body.action === 'reset_pin') {
    const santriId = (body.santriId ?? '').trim();
    const pin = (body.pin ?? '').trim();
    if (!santriId || !PIN_RE.test(pin)) {
      return jsonResponse(
        { error: 'validation_error', message: 'ID santri dan PIN 6 angka wajib diisi.' },
        400,
      );
    }

    const { data: santriRow, error: fetchErr } = await supabaseAdmin
      .from('santri')
      .select('id, owner_id, username, type')
      .eq('id', santriId)
      .maybeSingle();

    if (fetchErr || !santriRow || santriRow.type !== 'genqupa') {
      return jsonResponse({ error: 'not_found', message: 'Akun santri Genqupa tidak ditemukan.' }, 404);
    }

    const derivedPassword = await deriveGenqupaPassword(santriRow.id, pin);
    const { error: updateErr } = await supabaseAdmin.auth.admin.updateUserById(santriRow.owner_id, {
      password: derivedPassword,
    });

    if (updateErr) {
      return jsonResponse({ error: 'pin_reset_failed', message: 'Gagal memperbarui PIN santri.' }, 500);
    }

    await clearAccountRateLimit(supabaseAdmin, `genqupa:${normalizeGenqupaUsername(santriRow.username)}`);
    return jsonResponse({ ok: true });
  }

  if (body.action === 'set_active') {
    const santriId = (body.santriId ?? '').trim();
    if (!santriId || typeof body.isActive !== 'boolean') {
      return jsonResponse(
        { error: 'validation_error', message: 'ID santri dan status aktif wajib diisi.' },
        400,
      );
    }

    const { data: updated, error: updateErr } = await supabaseAdmin
      .from('santri')
      .update({ is_active: body.isActive })
      .eq('id', santriId)
      .select('id, username, type, is_active, consent_at, created_at')
      .maybeSingle();

    if (updateErr || !updated) {
      return jsonResponse({ error: 'not_found', message: 'Santri tidak ditemukan.' }, 404);
    }

    return jsonResponse({ santri: updated });
  }

  if (body.action === 'delete_santri') {
    const santriId = (body.santriId ?? '').trim();
    if (!santriId) {
      return jsonResponse({ error: 'validation_error', message: 'ID santri wajib diisi.' }, 400);
    }

    const { data: santriRow, error: fetchErr } = await supabaseAdmin
      .from('santri')
      .select('id, owner_id, username, type')
      .eq('id', santriId)
      .maybeSingle();

    if (fetchErr || !santriRow) {
      return jsonResponse({ error: 'not_found', message: 'Santri tidak ditemukan.' }, 404);
    }

    const { error: delErr } = await supabaseAdmin.from('santri').delete().eq('id', santriId);
    if (delErr) {
      return jsonResponse({ error: 'delete_failed', message: 'Gagal menghapus data santri.' }, 500);
    }

    if (santriRow.type === 'genqupa') {
      await supabaseAdmin.auth.admin.deleteUser(santriRow.owner_id);
      await clearAccountRateLimit(supabaseAdmin, `genqupa:${normalizeGenqupaUsername(santriRow.username)}`);
    }

    return jsonResponse({ ok: true });
  }

  return jsonResponse({ error: 'unknown_action', message: 'Aksi tidak dikenal.' }, 400);
});
