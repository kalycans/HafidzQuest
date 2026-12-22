# Project Structure: HafidzQuest

Mengacu pada `06-system-architecture.md`, `07-database-design.md`, dan `10-tech-stack.md`. Folder disusun per fitur.

## 1. Struktur Folder

```
hafidzquest/                 # akar repo ini
├── .claude/skills/          # Aturan kerja agent (7 skill)
├── docs/                    # Dokumen 01-12, design.md, stitch/ (mockup referensi)
├── public/                  # favicon, icons/ (PNG PWA), data/surah/ (114 JSON berisi teks, audio, glyph QPC V2), data/juz30.json (bundel surat 76-114)
├── scripts/
│   ├── fetch-quran.mjs      # Mengambil teks EQuran.id, audio EveryAyah, glyph QPC V2, metadata juz/rub', dan membuat src/styles/qpc-v2.css
│   └── generate-icons.mjs   # Membuat ikon PWA dari SVG
├── src/
│   ├── app/                 # router.tsx (rute + penjaga profil), PageShell.tsx
│   ├── features/
│   │   ├── auth/pages/      # LandingPage (H-01), SantriUmumPage (H-02), GenqupaLoginPage (pending)
│   │   ├── home/pages/      # HomePage (H-03)
│   │   ├── quiz/            # Mode, rentang, permainan, hasil (H-04 s.d. H-07)
│   │   │   ├── components/  # AnswerOptionRow, ProgressHeader
│   │   │   ├── hooks/       # usePlaySession, sessionActions
│   │   │   ├── logic/       # Bank soal, pengecoh, skor (fungsi murni + tes)
│   │   │   └── pages/       # ModePage, RangePage, PlayPage, ResultPage
│   │   ├── progress/pages/  # HistoryPage (riwayat sesi)
│   │   ├── profile/pages/   # ProfilePage (H-08)
│   │   └── admin/pages/     # AdminLoginPage (H-09), AdminPendingPage (H-10 s.d. H-12, pending)
│   ├── services/
│   │   ├── quran/           # Satu pintu data Al-Qur'an + bundel Juz 30 + prefetch (index.ts)
│   │   ├── db/              # IndexedDB Dexie: skema (db.ts) dan repository.ts
│   │   └── supabase/        # config.ts (env); klien/akses data menyusul
│   ├── components/          # Button, BackHeader, BottomNav, StackedCard, Lantern, States, ConfirmDialog, dsb.
│   ├── data/                # quran-index.json (batas juz/rub', ayat kembar, basmalah)
│   ├── lib/                 # id.ts, quizLabels.ts (label tampilan)
│   ├── styles/              # index.css (Tailwind + token desain)
│   ├── types/               # quran.ts, quiz.ts
│   └── main.tsx
├── supabase/                # Belum dibuat; migrations, functions, seed
├── tests/e2e/               # Belum dibuat; pengujian end-to-end
├── CLAUDE.md                # Aturan singkat untuk agent
├── README.md
├── .env.example
├── package.json
├── tsconfig.json
├── vite.config.ts           # Termasuk konfigurasi PWA
└── vercel.json              # Rewrite SPA
```

Struktur di atas adalah target akhir. Saat ini `supabase/`, `services/sync/`, dan `tests/e2e/` belum ada.
Halaman login Genqupa dan seluruh halaman admin masih berupa keadaan jujur "belum tersambung" sampai proyek
Supabase dikonfigurasi. Fitur unduh materi offline dan sinkronisasi juga belum dibuat; PWA saat ini baru
melakukan precache kerangka aplikasi dan runtime cache untuk data surah, bundel Juz 30, font QPC V2 per halaman, serta audio. Saat memilih rentang,
materi yang dibutuhkan mulai diunduh lebih awal, dan bank soal yang masih tersedia dipakai ulang tanpa memuat ulang data.

## 2. Tanggung Jawab Modul

| Modul | Tanggung jawab | Kebutuhan PRD |
| --- | --- | --- |
| `features/auth` | Landing, persetujuan orang tua, username Santri Umum, layar login Genqupa (pending) | FR-01, 02, 04, 06 |
| `features/home` | Beranda: sapaan, status lentera, lanjutkan sesi, mulai cepat | FR-08, 14, 17 |
| `features/quiz` | Membuat soal, menilai, menampilkan hasil | FR-07 s.d. 16, 25-28, 30, 31 |
| `features/progress` | Riwayat sesi selesai | FR-17, 18 |
| `features/profile` | Profil, keluar, hapus | FR-03, 06, 29 |
| `features/admin` | Layar login admin dan halaman pending; dashboard dan kelola santri menyusul setelah backend tersedia | FR-05, 19-21 |
| `services/quran` | Satu pintu ke API Al-Qur'an | NFR-14 |
| `services/db` | Penyimpanan lokal IndexedDB (profil, bank, sesi) | FR-03, 30, 31 |
| `services/sync` | Kirim data tertunda tanpa ganda (belum dibuat) | FR-24, NFR-12 |
| `supabase/` | Skema, keamanan, operasi admin (belum dibuat) | NFR-08 |

## 3. Aturan Ketergantungan

```mermaid
flowchart LR
    app --> features
    features --> components
    features --> services
    features --> data
    features --> lib
    services --> lib
```

- `features` tidak saling mengimpor komponen, hook, atau halaman internal fitur lain; bagian yang dipakai bersama dipindahkan ke `components`, `lib`, atau `types`.
- Pengecualian yang disengaja: `features/quiz/logic` adalah modul murni tanpa React/jaringan, sehingga fitur lain (mis. `home`, `progress`) boleh mengimpor fungsi murninya seperti `computeLantern`, `summarizeSession`, dan `isValidSelection`.
- Halaman tidak memanggil Supabase, IndexedDB, atau API Al-Qur'an secara langsung untuk logika data; akses data lewat `services` (halaman boleh memakai hook/aksi milik fiturnya sendiri yang memanggil `services`).
- `quiz/logic` tidak bergantung pada React atau jaringan, sehingga mudah diuji.
- `components` tidak berisi aturan permainan.
- Kunci `service_role` hanya dipakai di `supabase/functions`.

## 4. Penamaan

| Jenis | Format | Contoh |
| --- | --- | --- |
| Folder | kebab-case | `manage-santri` |
| Komponen | PascalCase | `AnswerOption.tsx` |
| Hook | awalan `use` | `useQuizSession.ts` |
| Fungsi dan util | camelCase | `buildQuestionBank.ts` |
| Test unit | di samping file | `buildQuestionBank.test.ts` |
| Migrasi | waktu + nama | `20261221_create_santri.sql` |
