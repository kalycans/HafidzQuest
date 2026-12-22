# HafidzQuest

PWA kuis muraja'ah Al-Qur'an untuk anak tahfidz usia 3-15 tahun. Anak menjawab soal pilihan ganda Arab lewat tiga mode: **Sambung Ayat**, **Sambung Surat**, dan **Tebak Nama Surat**. Ada dua jenis santri (Genqupa dengan akun, dan Umum dengan username saja) serta dashboard admin untuk memantau progres.

## Status

Versi lokal sudah bisa dimainkan sebagai Santri Umum: buat atau pilih profil, mainkan tiga mode kuis dengan teks dan audio dari data EQuran.id, lihat hasil serta ayat untuk diulang, lalu kelola profil di perangkat (IndexedDB). Kerangka PWA sudah di-precache sehingga Beranda dan sesi yang sedang berjalan tetap terbuka saat offline.

Yang belum tersambung: login Santri Genqupa, login dan dashboard admin (menunggu proyek Supabase), serta alur unduh materi offline dan sinkronisasi. Halaman terkait menampilkan keadaan "belum tersambung" apa adanya. Rincian ada di `docs/11-project-structure.md`.

## Peta folder

```
.
├── .claude/skills/     aturan kerja untuk agent (7 skill)
├── docs/               dokumen produk dan teknis
│   ├── 01-project-brief.md
│   ├── 02-research.md
│   ├── 03-prd.md
│   ├── 04-user-flow.md
│   ├── 05-use-case.md
│   ├── 06-system-architecture.md
│   ├── 07-database-design.md
│   ├── 10-tech-stack.md
│   ├── 11-project-structure.md
│   ├── 12-development-roadmap.md
│   ├── design.md       kontrak tampilan (warna, font, komponen)
│   └── stitch/         mockup HTML referensi dari Stitch
├── public/             ikon PWA, font Uthmanic Hafs, data 114 surah + bundel Juz 30
├── scripts/            pembuat data EQuran.id dan ikon PWA
├── src/                aplikasi React (app, features, services, components, dll.)
├── supabase/           belum dibuat (menunggu backend Supabase)
├── tests/              belum dibuat (pengujian end-to-end)
├── CLAUDE.md           aturan singkat untuk agent
└── README.md
```

## Stack

React + Vite + TypeScript, Tailwind CSS, React Router, vite-plugin-pwa, IndexedDB (Dexie), Supabase, Vitest, Playwright, Vercel.

## Alur git

`main` selalu stabil. Setiap update dikerjakan di branch sendiri:

```bash
git switch main && git pull
git switch -c update/YYYYMMDD-topik
# kerjakan, uji, commit
git push -u origin update/YYYYMMDD-topik
```

Lalu buka pull request di GitHub. Jangan commit langsung ke `main`. Jangan pernah commit `.env` atau kunci Supabase.

## Sumber Al-Qur'an

Teks dan audio dari EQuran.id API v2 (qari default ID 05), cadangan Al Quran Cloud. Teks ayat tidak boleh diketik ulang atau dibuat model.
