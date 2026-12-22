---
name: hafidzquest-proyek
description: >-
  Konteks, struktur, dan urutan pengerjaan HafidzQuest. Gunakan di awal setiap sesi, saat menambah fitur atau halaman, atau saat bingung harus mengerjakan apa dulu.
---
# Proyek HafidzQuest

## Ringkas
Kuis pilihan ganda hafalan Al-Qur'an dengan tiga mode. Pengguna: **Santri Genqupa** (username + PIN dari admin), **Santri Umum** (username saja, setelah persetujuan orang tua), dan **Admin** (kelola dan pantau). Tidak ada peran guru dan tidak ada kode pantau.

## Stack
React + Vite + TypeScript, vite-plugin-pwa, IndexedDB, Supabase, Vercel, Vitest.

## Struktur
Struktur lengkap dan aturan ketergantungannya ada di `docs/11-project-structure.md`. Ringkasnya:
```
src/
  app/            App, router, layout, penjaga peran
  features/       auth, quiz, progress, profile, admin
    quiz/logic/   bank soal, pengecoh, skor (fungsi murni, tanpa React)
  services/       quran (satu pintu ke API, NFR-14), supabase, db, sync
  components/     Button, Input, Card, Navigation
  data/           batas juz/rub', ayat kembar (JSON)
  styles/         Tailwind dan token desain
docs/             dokumen 01-12, design.md, stitch/
scripts/          pembuat data acuan saat build
supabase/         migrations/, functions/, seed.sql
tests/e2e/        Playwright
```

## Urutan pengerjaan
| Tahap | Hasil | Selesai jika |
| --- | --- | --- |
| 1 | Kerangka aplikasi dan routing | build sukses |
| 2 | Data Al-Qur'an dan data acuan | teks Juz 30 tampil benar |
| 3 | Logika kuis | tes aturan BR lulus |
| 4 | Halaman santri (lokal) | bisa bermain dari awal sampai hasil |
| 5 | Supabase, login, sinkronisasi | RLS teruji, data tidak ganda |
| 6 | Dashboard admin | AC-11 dan AC-12 lulus |
| 7 | PWA dan offline | AC-13 dan AC-14 lulus |

## Cara kerja
- Sebelum menulis kode, baca bagian dokumen yang relevan dan sebut ID-nya (FR, BR, AC).
- Jangan menambah fitur di luar MVP (pengulangan berjarak, peta, Jebakan Mirip adalah tahap lanjut).
- Sebelum menyatakan selesai, jalankan `npm test` dan `npm run build`, lalu laporkan hasil apa adanya.
- Jangan menaruh rahasia di repo. Frontend hanya memakai `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
