-- Skema awal HafidzQuest (docs/07-database-design.md & skill backend-supabase).
-- Semua tabel mengaktifkan Row Level Security sejak migrasi pertama.

create extension if not exists pgcrypto with schema extensions;

-- 1. Tabel profil admin (dibuat manual di dashboard Supabase + baris di tabel ini).
create table if not exists public.admins (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name varchar(80) not null check (char_length(btrim(full_name)) >= 1),
  created_at timestamptz not null default now()
);

-- 2. Tabel profil santri (Genqupa dan umum/guest).
create table if not exists public.santri (
  id uuid primary key,
  owner_id uuid not null references auth.users (id) on delete cascade,
  username varchar(30) not null check (char_length(btrim(username)) between 3 and 30),
  type text not null check (type in ('genqupa', 'umum')),
  is_active boolean not null default true,
  consent_at timestamptz not null,
  created_at timestamptz not null default now(),
  constraint santri_genqupa_username_format check (
    type <> 'genqupa' or username ~ '^[a-z0-9._]{3,30}$'
  )
);

create unique index if not exists santri_genqupa_username_uidx
  on public.santri (lower(username))
  where type = 'genqupa';

create index if not exists santri_type_username_idx
  on public.santri (type, username);

create index if not exists santri_owner_id_idx
  on public.santri (owner_id);

-- 3. Tabel acuan 114 surat (tanpa teks ayat).
create table if not exists public.surahs (
  number smallint primary key check (number between 1 and 114),
  name_latin varchar(40) not null,
  ayah_count smallint not null check (ayah_count > 0)
);

-- 4. Tabel sesi permainan yang selesai (ID dibuat di perangkat).
create table if not exists public.sessions (
  id uuid primary key,
  santri_id uuid not null references public.santri (id) on delete cascade,
  mode text not null check (mode in ('sambung_ayat', 'sambung_surat', 'tebak_surat')),
  category text not null check (category in ('juz30', 'juz_lain')),
  juz_number smallint not null check (
    juz_number between 1 and 30 and (category <> 'juz30' or juz_number = 30)
  ),
  portion text not null check (
    portion in ('1/8', '1/4', '1/2_awal', '1/2_akhir', 'full')
    and (category = 'juz30' or portion <> '1/2_akhir')
  ),
  option_count smallint not null check (option_count in (3, 4)),
  question_count smallint not null check (question_count between 1 and 50),
  is_challenge boolean not null default false,
  finished_at timestamptz not null,
  local_date date not null,
  synced_at timestamptz not null default now()
);

create index if not exists sessions_santri_local_date_idx
  on public.sessions (santri_id, local_date);

-- 5. Tabel jawaban per soal (ID dibuat di perangkat).
create table if not exists public.answers (
  id uuid primary key,
  session_id uuid not null references public.sessions (id) on delete cascade,
  question_no smallint not null check (question_no between 1 and 50),
  surah_number smallint not null references public.surahs (number),
  ayah_number smallint not null check (ayah_number > 0),
  selected_surah smallint not null references public.surahs (number),
  selected_ayah smallint check (selected_ayah is null or selected_ayah > 0),
  is_correct boolean not null,
  answered_at timestamptz not null,
  unique (session_id, question_no)
);

create index if not exists answers_surah_ayah_idx
  on public.answers (surah_number, ayah_number);

-- 6. Tabel pencatat percobaan login gagal di server (NFR-09: 5 kali salah -> jeda 5 menit).
-- Hanya diakses Edge Function via service_role; tidak memiliki policy untuk klien.
create table if not exists public.login_attempts (
  attempt_key text primary key,
  failed_count integer not null default 0 check (failed_count >= 0),
  first_failed_at timestamptz,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);

-- Fungsi bantu keamanan untuk RLS.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
    and exists (
      select 1
      from public.admins a
      where a.id = auth.uid()
    );
$$;

create or replace function public.is_anonymous_user()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false);
$$;

-- Cegah klien guest/santri mengubah type, owner_id, atau status aktifnya sendiri.
create or replace function public.protect_santri_immutable_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if coalesce(auth.role(), '') = 'service_role' or public.is_admin() then
    return new;
  end if;

  if new.type is distinct from old.type
     or new.owner_id is distinct from old.owner_id
     or new.is_active is distinct from old.is_active then
    raise exception 'Tidak diizinkan mengubah tipe, pemilik, atau status aktif santri.'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists trg_protect_santri_immutable_columns on public.santri;
create trigger trg_protect_santri_immutable_columns
  before update on public.santri
  for each row
  execute function public.protect_santri_immutable_columns();

-- Aktifkan RLS di semua tabel.
alter table public.admins enable row level security;
alter table public.santri enable row level security;
alter table public.surahs enable row level security;
alter table public.sessions enable row level security;
alter table public.answers enable row level security;
alter table public.login_attempts enable row level security;

-- Policy: admins (hanya admin membaca & mengubah miliknya).
drop policy if exists admins_select_own on public.admins;
create policy admins_select_own on public.admins
  for select
  to authenticated
  using (id = auth.uid() and public.is_admin());

drop policy if exists admins_update_own on public.admins;
create policy admins_update_own on public.admins
  for update
  to authenticated
  using (id = auth.uid() and public.is_admin())
  with check (id = auth.uid() and public.is_admin());

-- Policy: surahs (baca untuk semua pengguna terautentikasi maupun anonim).
drop policy if exists surahs_select_all on public.surahs;
create policy surahs_select_all on public.surahs
  for select
  to anon, authenticated
  using (true);

-- Policy: santri
-- Guest (is_anonymous = true): baca, buat, ubah, hapus baris miliknya bertipe 'umum'.
drop policy if exists santri_guest_select_own on public.santri;
create policy santri_guest_select_own on public.santri
  for select
  to authenticated
  using (
    owner_id = auth.uid()
    and public.is_anonymous_user()
    and type = 'umum'
  );

drop policy if exists santri_guest_insert_own on public.santri;
create policy santri_guest_insert_own on public.santri
  for insert
  to authenticated
  with check (
    owner_id = auth.uid()
    and public.is_anonymous_user()
    and type = 'umum'
    and is_active = true
  );

drop policy if exists santri_guest_update_own on public.santri;
create policy santri_guest_update_own on public.santri
  for update
  to authenticated
  using (
    owner_id = auth.uid()
    and public.is_anonymous_user()
    and type = 'umum'
  )
  with check (
    owner_id = auth.uid()
    and public.is_anonymous_user()
    and type = 'umum'
  );

drop policy if exists santri_guest_delete_own on public.santri;
create policy santri_guest_delete_own on public.santri
  for delete
  to authenticated
  using (
    owner_id = auth.uid()
    and public.is_anonymous_user()
    and type = 'umum'
  );

-- Santri Genqupa: hanya baca miliknya; buat/ubah/hapus melalui Edge Function admin.
drop policy if exists santri_genqupa_select_own on public.santri;
create policy santri_genqupa_select_own on public.santri
  for select
  to authenticated
  using (
    owner_id = auth.uid()
    and not public.is_anonymous_user()
    and type = 'genqupa'
  );

-- Admin: baca semua santri (mutasi akun santri lewat Edge Function admin-santri).
drop policy if exists santri_admin_select_all on public.santri;
create policy santri_admin_select_all on public.santri
  for select
  to authenticated
  using (public.is_admin());

-- Policy: sessions
drop policy if exists sessions_owner_select on public.sessions;
create policy sessions_owner_select on public.sessions
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.santri s
      where s.id = santri_id
        and s.owner_id = auth.uid()
        and (
          (public.is_anonymous_user() and s.type = 'umum')
          or (not public.is_anonymous_user() and s.type = 'genqupa')
        )
    )
  );

drop policy if exists sessions_owner_insert on public.sessions;
create policy sessions_owner_insert on public.sessions
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.santri s
      where s.id = santri_id
        and s.owner_id = auth.uid()
        and s.is_active = true
        and (
          (public.is_anonymous_user() and s.type = 'umum')
          or (not public.is_anonymous_user() and s.type = 'genqupa')
        )
    )
  );

drop policy if exists sessions_guest_delete_own on public.sessions;
create policy sessions_guest_delete_own on public.sessions
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.santri s
      where s.id = santri_id
        and s.owner_id = auth.uid()
        and public.is_anonymous_user()
        and s.type = 'umum'
    )
  );

drop policy if exists sessions_admin_select_all on public.sessions;
create policy sessions_admin_select_all on public.sessions
  for select
  to authenticated
  using (public.is_admin());

-- Policy: answers (admin hanya bisa membaca, tidak bisa menambah/mengubah/menghapus).
drop policy if exists answers_owner_select on public.answers;
create policy answers_owner_select on public.answers
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.sessions sess
      join public.santri s on s.id = sess.santri_id
      where sess.id = session_id
        and s.owner_id = auth.uid()
        and (
          (public.is_anonymous_user() and s.type = 'umum')
          or (not public.is_anonymous_user() and s.type = 'genqupa')
        )
    )
  );

drop policy if exists answers_owner_insert on public.answers;
create policy answers_owner_insert on public.answers
  for insert
  to authenticated
  with check (
    exists (
      select 1
      from public.sessions sess
      join public.santri s on s.id = sess.santri_id
      where sess.id = session_id
        and s.owner_id = auth.uid()
        and s.is_active = true
        and (
          (public.is_anonymous_user() and s.type = 'umum')
          or (not public.is_anonymous_user() and s.type = 'genqupa')
        )
    )
  );

drop policy if exists answers_guest_delete_own on public.answers;
create policy answers_guest_delete_own on public.answers
  for delete
  to authenticated
  using (
    exists (
      select 1
      from public.sessions sess
      join public.santri s on s.id = sess.santri_id
      where sess.id = session_id
        and s.owner_id = auth.uid()
        and public.is_anonymous_user()
        and s.type = 'umum'
    )
  );

drop policy if exists answers_admin_select_all on public.answers;
create policy answers_admin_select_all on public.answers
  for select
  to authenticated
  using (public.is_admin());
