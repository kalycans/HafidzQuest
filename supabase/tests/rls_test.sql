-- Pengujian RLS HafidzQuest (jalankan di SQL Editor atau psql; dibungkus BEGIN ... ROLLBACK agar data bersih).
-- Menguji: 2 guest, 1 santri Genqupa, 1 santri nonaktif, dan 1 admin.

begin;

do $$
declare
  v_guest1_auth uuid := '11111111-1111-4111-8111-111111111111';
  v_guest2_auth uuid := '22222222-2222-4222-8222-222222222222';
  v_genqupa_auth uuid := '33333333-3333-4333-8333-333333333333';
  v_admin_auth uuid := '44444444-4444-4444-8444-444444444444';

  v_guest1_santri uuid := 'aaaa1111-1111-4111-8111-111111111111';
  v_guest2_santri uuid := 'aaaa2222-2222-4222-8222-222222222222';
  v_genqupa_santri uuid := 'aaaa3333-3333-4333-8333-333333333333';

  v_guest1_sess uuid := 'bbbb1111-1111-4111-8111-111111111111';
  v_genqupa_sess uuid := 'bbbb3333-3333-4333-8333-333333333333';

  v_count integer;
begin
  -- Siapkan akun auth tiruan di transaksi uji.
  insert into auth.users (id, instance_id, aud, role, email, is_anonymous, created_at, updated_at)
  values
    (v_guest1_auth, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true, now(), now()),
    (v_guest2_auth, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', null, true, now(), now()),
    (v_genqupa_auth, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'uji_genqupa@genqupa.hafidzquest.internal', false, now(), now()),
    (v_admin_auth, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', 'uji_admin@example.com', false, now(), now());

  insert into public.admins (id, full_name)
  values (v_admin_auth, 'Admin Uji');

  insert into public.santri (id, owner_id, username, type, is_active, consent_at)
  values
    (v_guest1_santri, v_guest1_auth, 'GuestSatu', 'umum', true, now()),
    (v_guest2_santri, v_guest2_auth, 'GuestDua', 'umum', true, now()),
    (v_genqupa_santri, v_genqupa_auth, 'uji_genqupa', 'genqupa', true, now());

  insert into public.sessions (id, santri_id, mode, category, juz_number, portion, option_count, question_count, is_challenge, finished_at, local_date)
  values
    (v_guest1_sess, v_guest1_santri, 'sambung_ayat', 'juz30', 30, '1/2_akhir', 4, 1, false, now(), current_date),
    (v_genqupa_sess, v_genqupa_santri, 'tebak_surat', 'juz30', 30, 'full', 4, 1, false, now(), current_date);

  insert into public.answers (id, session_id, question_no, surah_number, ayah_number, selected_surah, selected_ayah, is_correct, answered_at)
  values
    ('cccc1111-1111-4111-8111-111111111111', v_guest1_sess, 1, 114, 1, 114, 2, true, now()),
    ('cccc3333-3333-4333-8333-333333333333', v_genqupa_sess, 1, 112, 1, 112, null, true, now());

  -- 1. Uji Guest 1: hanya bisa membaca miliknya, tidak bisa membaca Guest 2 / Genqupa.
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_guest1_auth, 'role', 'authenticated', 'is_anonymous', true)::text, true);

  select count(*) into v_count from public.santri;
  if v_count <> 1 then
    raise exception 'FAIL: Guest 1 melihat % baris santri (seharusnya 1)', v_count;
  end if;

  -- Guest tidak boleh membuat profil bertipe genqupa.
  begin
    insert into public.santri (id, owner_id, username, type, is_active, consent_at)
    values ('aaaa9999-9999-4999-8999-999999999999', v_guest1_auth, 'palsu', 'genqupa', true, now());
    raise exception 'FAIL: Guest berhasil membuat baris genqupa';
  exception when insufficient_privilege then
    null;
  end;

  -- 2. Uji Guest 2: tidak boleh membaca sesi/jawaban Guest 1.
  perform set_config('request.jwt.claims', json_build_object('sub', v_guest2_auth, 'role', 'authenticated', 'is_anonymous', true)::text, true);
  select count(*) into v_count from public.sessions;
  if v_count <> 0 then
    raise exception 'FAIL: Guest 2 melihat % sesi milik orang lain', v_count;
  end if;

  -- 3. Uji Santri Genqupa: hanya baca miliknya, lalu gagal kirim jika is_active = false.
  perform set_config('request.jwt.claims', json_build_object('sub', v_genqupa_auth, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  select count(*) into v_count from public.sessions;
  if v_count <> 1 then
    raise exception 'FAIL: Santri Genqupa melihat % sesi (seharusnya 1)', v_count;
  end if;

  reset role;
  update public.santri set is_active = false where id = v_genqupa_santri;
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', json_build_object('sub', v_genqupa_auth, 'role', 'authenticated', 'is_anonymous', false)::text, true);

  begin
    insert into public.sessions (id, santri_id, mode, category, juz_number, portion, option_count, question_count, is_challenge, finished_at, local_date)
    values ('bbbb9999-9999-4999-8999-999999999999', v_genqupa_santri, 'sambung_ayat', 'juz30', 30, '1/2_akhir', 4, 1, false, now(), current_date);
    raise exception 'FAIL: Santri nonaktif berhasil mengirim sesi';
  exception when insufficient_privilege then
    null;
  end;

  -- 4. Uji Admin: bisa membaca semua, tidak bisa mengubah jawaban.
  perform set_config('request.jwt.claims', json_build_object('sub', v_admin_auth, 'role', 'authenticated', 'is_anonymous', false)::text, true);
  select count(*) into v_count from public.santri;
  if v_count <> 3 then
    raise exception 'FAIL: Admin hanya melihat % santri (seharusnya 3)', v_count;
  end if;

  update public.answers set is_correct = false where id = 'cccc1111-1111-4111-8111-111111111111';
  get diagnostics v_count = row_count;
  if v_count <> 0 then
    raise exception 'FAIL: Admin berhasil mengubah % jawaban', v_count;
  end if;

  raise notice 'SEMUA UJI RLS LULUS.';
end;
$$;

rollback;
