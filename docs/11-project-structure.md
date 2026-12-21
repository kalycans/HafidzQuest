# Project Structure: HafidzQuest

Mengacu pada `06-system-architecture.md`, `07-database-design.md`, dan `10-tech-stack.md`. Folder disusun per fitur.

## 1. Struktur Folder

```
hafidzquest/                 # akar repo ini
├── .claude/skills/          # Aturan kerja agent (7 skill)
├── docs/                    # Dokumen 01-12, design.md, stitch/ (mockup referensi)
├── public/                  # Ikon PWA, font
├── scripts/                 # Membuat data acuan saat build
├── src/
│   ├── app/                 # App, router, layout, penjaga peran
│   ├── features/
│   │   ├── auth/            # Login admin dan Genqupa, username guest
│   │   ├── quiz/            # Mode, rentang, permainan, hasil
│   │   │   ├── components/
│   │   │   ├── hooks/
│   │   │   ├── logic/       # Bank soal, pengecoh, skor (fungsi murni)
│   │   │   └── pages/
│   │   ├── progress/        # Lentera, riwayat
│   │   ├── profile/         # Profil, keluar, hapus
│   │   └── admin/           # Dashboard, detail, kelola santri
│   ├── services/
│   │   ├── quran/           # EQuran.id dan cadangan
│   │   ├── supabase/        # Klien dan akses data
│   │   ├── db/              # IndexedDB (Dexie)
│   │   └── sync/            # Outbox dan sinkronisasi
│   ├── components/          # Button, Input, Card, Navigation
│   ├── data/                # Batas juz/rub', ayat kembar (JSON)
│   ├── lib/                 # Fungsi bantu umum
│   ├── styles/              # Tailwind dan token desain
│   ├── types/               # Tipe TypeScript bersama
│   └── main.tsx
├── supabase/
│   ├── migrations/          # Skema, RLS, fungsi database
│   ├── functions/           # manage-santri (khusus admin)
│   └── seed.sql             # Data 114 surat
├── tests/e2e/               # Playwright
├── CLAUDE.md                # Aturan singkat untuk agent
├── README.md
├── .env.example
├── package.json
├── tsconfig.json
└── vite.config.ts           # Termasuk konfigurasi PWA
```

Folder `public/`, `scripts/`, `src/`, `supabase/`, dan `tests/` baru dibuat pada Tahap 1 roadmap. Dokumen yang sudah ada tinggal di `docs/`.

## 2. Tanggung Jawab Modul

| Modul | Tanggung jawab | Kebutuhan PRD |
| --- | --- | --- |
| `features/auth` | Login, persetujuan orang tua, username | FR-01, 02, 04, 06 |
| `features/quiz` | Membuat soal, menilai, menampilkan hasil | FR-07 s.d. 16, 25-28, 30, 31 |
| `features/progress` | Lentera dan riwayat | FR-17, 18 |
| `features/profile` | Profil, keluar, hapus | FR-03, 06, 29 |
| `features/admin` | Dashboard dan kelola santri | FR-05, 19-21 |
| `services/quran` | Satu pintu ke API Al-Qur'an | NFR-14 |
| `services/sync` | Kirim data tertunda tanpa ganda | FR-24, NFR-12 |
| `supabase/` | Skema, keamanan, operasi admin | NFR-08 |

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

- `features` tidak saling mengimpor file internal; bagian yang dipakai bersama dipindahkan ke `components`, `lib`, atau `types`.
- Halaman tidak memanggil Supabase, IndexedDB, atau API Al-Qur'an secara langsung; semuanya lewat `services`.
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
