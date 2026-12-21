# Pengaturan Backend Supabase HafidzQuest

Panduan menyiapkan database, autentikasi, dan Edge Function di proyek Supabase Anda.

## 1. Jalankan migrasi SQL
Di **Supabase Dashboard → SQL Editor**, jalankan berurutan:
1. `supabase/migrations/20261221000001_initial_schema.sql` (tabel, indeks, trigger, fungsi keamanan, RLS)
2. `supabase/migrations/20261221000002_seed_surahs.sql` (data acuan 114 surat)

Opsional untuk memverifikasi keamanan RLS: jalankan `supabase/tests/rls_test.sql` di SQL Editor (otomatis `ROLLBACK`, tidak meninggalkan data uji).

## 2. Aktifkan Anonymous Sign-In
Di **Authentication → Providers → Anonymous Sign-Ins**, aktifkan toggle **Allow anonymous sign-ins**. Fitur ini dipakai di balik layar untuk Santri Umum setelah persetujuan orang tua.

## 3. Deploy Edge Functions
Deploy dua fungsi berikut dengan opsi `--no-verify-jwt` (verifikasi token dilakukan di dalam fungsi sehingga kompatibel dengan `anon` maupun `sb_publishable_...`):
- `supabase/functions/auth-login/index.ts`
- `supabase/functions/admin-santri/index.ts`

Contoh lewat Supabase CLI:
```bash
supabase functions deploy auth-login --no-verify-jwt
supabase functions deploy admin-santri --no-verify-jwt
```

Opsional: atur secret `GENQUPA_AUTH_PEPPER` di **Project Settings → Edge Functions → Secrets** jika ingin memisahkan pepper PIN dari `SUPABASE_SERVICE_ROLE_KEY`.

## 4. Buat Admin pertama
1. Di **Authentication → Users**, buat user admin (email + kata sandi, centang *Auto Confirm User*).
2. Salin UUID user tersebut, lalu jalankan di SQL Editor:
```sql
insert into public.admins (id, full_name)
values ('<UUID-USER-ADMIN>', 'Nama Admin');
```

## 5. Isi `.env` di lokal / Vercel
Salin `.env.example` menjadi `.env` lalu isi:
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

Jangan pernah menaruh `service_role` atau `GENQUPA_AUTH_PEPPER` di frontend.

## Catatan Keamanan NFR-09 (Batas 5 percobaan login / 5 menit)
- **Santri Genqupa**: kata sandi internal di `auth.users` diturunkan di server memakai HMAC-SHA256 (`GENQUPA_AUTH_PEPPER`), sehingga klien tidak bisa memanggil `/auth/v1/token?grant_type=password` secara langsung dengan PIN 6 digit. Pembatasan 5 kali gagal lalu jeda 5 menit di `auth-login` (`public.login_attempts`) tidak bisa dilewati dari klien.
- **Admin**: login lewat `auth-login` juga dibatasi 5 kali gagal / 5 menit di `public.login_attempts`. Namun pada paket Free/Pro Supabase, Auth Hook `Password Verification Attempt` hanya tersedia di paket Teams/Enterprise, sehingga panggilan langsung ke `/auth/v1/token` hanya dibatasi oleh rate limit IP bawaan Supabase Auth.
