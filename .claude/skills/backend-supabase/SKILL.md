---
name: backend-supabase
description: >-
  Skema, RLS, login, Edge Function, dan sinkronisasi Supabase. Gunakan setiap kali menyentuh database, autentikasi, akun santri, dashboard admin, atau pengiriman data ke server.
---
# Backend Supabase

Skema lengkap: `docs/07-database-design.md`. Tabel: `admins`, `santri`, `surahs`, `sessions`, `answers`. Semua perubahan lewat file di `supabase/migrations/`.

## Login
| Peran | Cara |
| --- | --- |
| Guest | anonymous sign-in (aktifkan di proyek), hanya setelah orang tua setuju |
| Genqupa | username + PIN 6 digit; username `a-z 0-9 . _`, dipetakan ke email internal |
| Admin | email + sandi; dibuat manual, tanpa pendaftaran |

## Keamanan
- RLS aktif di semua tabel sejak migration pertama.
- Cek admin lewat fungsi `is_admin()`, bukan data yang bisa diubah pengguna.
- Akun anonim juga berperan `authenticated`; periksa klaim `is_anonymous`.
- Guest hanya boleh membuat baris bertipe `umum` milik `auth.uid()`; tipe tidak bisa diubah.
- Santri nonaktif tidak bisa mengirim data.
- Buat, reset PIN, nonaktifkan, dan hapus akun hanya lewat Edge Function yang memverifikasi admin. `service_role` tidak pernah ada di frontend.
- Batas login 5 kali lalu jeda 5 menit (NFR-09) harus ditegakkan di server. Periksa dokumentasi Supabase terbaru; pembatas yang bisa dilewati dengan memanggil Auth langsung belum memenuhi syarat. Laporkan jika tidak bisa dipenuhi.

## Sinkronisasi
ID sesi dan jawaban dibuat di perangkat; kirim dengan upsert yang mengabaikan duplikat (NFR-12). Kirim `sessions` sebelum `answers`. Hapus dari outbox hanya setelah server mengonfirmasi.

## Uji RLS
Dengan dua guest, satu santri Genqupa, dan satu admin: santri tidak bisa membaca atau menulis data santri lain, admin bisa membaca semua, admin tidak bisa mengubah jawaban.
