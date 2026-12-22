# Technical & Product Blueprint — HafidzQuest GenQuPa (Latest)

Dokumen ini merangkum kondisi aktual kode, skema database, alur layar, mekanisme audio/kuis, Mode Expert, serta status verifikasi di repositori `kalycans/HafidzQuest` per **22 Desember 2026**.

---

## 1. Ringkasan Produk & Identitas Visual
- **Tujuan:** PWA kuis muraja'ah Al-Qur'an offline-first untuk anak usia 3–15 tahun dengan 3 mode utama (**Sambung Ayat**, **Sambung Surat**, **Tebak Nama Surat**), mendukung **Santri GenQuPa** (login NIS/Nama + PIN 6 digit, akses penuh Juz 1–30), **Santri Umum** (langsung main tanpa login, dibatasi Juz 30 porsi kecil, maks. 10 soal/sesi & 20 soal/hari dengan CTA ke `https://rufizh.genqupa.com`), **Guru**, dan **Superadmin** (sinkronisasi CSV QLMS v1).
- **Palet & Prinsip Visual (`src/styles/index.css`):**
  - Nuansa utama **tosca** (`--color-primary: #2da89f`, `--color-mint-surface: #e3f6f4`), **kuning hangat** (`--color-highlight: #ffd93d`), **cream** (`--color-surface: #fffdf9`, `--color-yellow-surface: #fff7dc`), dan **netral** (`--color-surface-subtle: #f5f3ee`); tanpa pink/ungu girly.
  - Ikon memakai SVG inline `lucide-react` melalui `src/components/AppIcon.tsx` (tanpa font eksternal 4 MB Material Symbols), tanpa karakter bermata, serta tanpa alat musik/musik latar.
- **Prioritas Display Name (`src/lib/quizLabels.ts` — `getStudentDisplayName`):**
  1. `nickname` / `nama_panggilan` (jika tidak kosong dan tidak berpola suffix angka `*_0001` via `isSuffixedUsername`).
  2. `full_name` / `fullName`.
  3. `username` teknis internal sebagai fallback terakhir (tidak ditampilkan ke UI santri jika nama asli tersedia; tetap disimpan untuk RPC `submit_student_session_result`).

---

## 2. Arsitektur & Tech Stack
- **Frontend & PWA:** React 19, Vite 8 (`vite-plugin-pwa` / Workbox), TypeScript, Tailwind CSS v4, `react-router-dom` v7, `lucide-react`. Precache build produksi: 35 entri (~1.18 MiB).
- **Penyimpanan Lokal (`src/services/db/db.ts` — `HafidzQuestDB` Dexie.js v3):**
  - `profiles` (`id, createdAt, type`)
  - `sessions` (`id, profileId, status, startedAt, finishedAt, [profileId+status]`)
  - `banks` (`key, profileId`)
  - `syncQueue` (`id, profileId, sessionId, status, createdAt`) — antrean offline hasil sesi GenQuPa
  - `voiceSubmissions` (`id, sessionId, questionKey, status, createdAt`) — antrean blob rekaman suara Mode Expert (dibersihkan otomatis di `repository.ts`: entri `checked` dihapus & dibatasi maks. 30 rekaman terbaru).
- **Backend & Deployment:**
  - **Supabase (`wowzgsummtgrpoklcfhn`):** Tabel `public.profiles`, `public.classes`, `public.students` (`nis TEXT`, `pin TEXT CHECK (pin IS NULL OR pin ~ '^[0-9]{6}$')`, `pin_hash TEXT`, partial unique index `idx_students_pin_unique`), dan `public.game_sessions`.
  - **RPC Utama:** `login_santri_hafidzquest(p_identifier, p_pin)` (`SECURITY DEFINER`) dan `submit_student_session_result(p_username, p_pin, p_payload)` (mendukung `mode: "expert_voice"` dan idempotency via `(student_id, client_session_id)`).
  - **Vercel:** Project `hafidz-quest` (`prj_SndWswWzEpkbdUyvx9n0DIWIVh7w`), domain produksi `https://hafidz-quest-six.vercel.app`.

---

## 3. Alur Layar & Rute Utama (`src/app/router.tsx`)
| Rute | Halaman / Komponen | Fungsi Utama |
| --- | --- | --- |
| `/` | `LandingPage.tsx` | Pilihan **Masuk Santri GenQuPa**, **Main sebagai Santri Umum** (langsung aktif tanpa login), dan **Login Admin & Pembimbing**. |
| `/genqupa` | `GenqupaLoginPage.tsx` | Login NIS/Nama + PIN 6 digit teks (toggle `Eye`/`EyeOff`, anti-autofill `autoComplete="off"` / `"one-time-code"` & `data-lpignore="true"`). |
| `/mulai` | `SantriUmumPage.tsx` | Rute opsional/legacy pemilihan profil lokal Santri Umum. |
| `/beranda` | `HomePage.tsx` | Sapaan personal (`getStudentDisplayName`), status **Lentera Harian** (menyala setelah `>= 1` sesi selesai hari ini), resume sesi `in_progress`, dan mulai cepat. |
| `/mode` | `ModePage.tsx` | Pilih mode (**Sambung Ayat**, **Sambung Surat**, **Tebak Nama Surat**). |
| `/mode/:mode/rentang` | `RangePage.tsx` | Opsi cepat (**Juz 30**, **Juz 1-29** + porsi) dan **Juz & Surat** (`Juz Awal` 1–30 + `Surat Awal` opsional, `Juz Akhir >= Juz Awal` + `Surat Akhir` opsional, fallback seluruh surat di juz via `surahsInJuz`), jumlah soal (10/20/30/50), serta toggle **Mode Jawaban** (`Pilihan ganda` vs `Mode Expert (Suara)`). |
| `/main/:sessionId` | `PlayPage.tsx` | Arena kuis, `QuizRulesModal.tsx` (buka ulang via tombol `?`), `QuizFeedbackOverlay.tsx`, `AnswerOptionRow.tsx`, dan `ExpertVoicePanel.tsx`. |
| `/hasil` & `/hasil/:sessionId` | `HistoryPage.tsx`, `ResultPage.tsx` | Skor (`+10`/benar), akurasi, lentera, daftar `wrong_items` + audio muraja'ah, serta badge status sinkronisasi online/offline. |
| `/profil` | `ProfilePage.tsx` | Info profil aktif, jumlah hari aktif, keluar profil, dan hapus profil lokal. |
| `/admin`, `/admin/guru`, `/admin/superadmin` | `AdminLoginPage.tsx`, `TeacherDashboardPage.tsx`, `SuperadminDashboardPage.tsx` | Login staff (`superadmin` / `guru`), dashboard kelas & riwayat santri (kolom PIN masked + toggle `Eye` + copy), serta modul Import/Export CSV 7-kolom QLMS v1 (`adminCsv.ts`). |

---

## 4. Mekanisme Kuis, Audio & Feedback
- **Potongan Ayat Sambung Surat (`src/features/quiz/logic/bank.ts` — `selectSambungSuratPromptAyahs`):**
  - Jika ayat terakhir panjang (`charCount >= 110` tanpa harakat/spasi atau `wordCount >= 18`), tampilkan **ayat terakhir saja**.
  - Jika ayat terakhir pendek, boleh digabung (`prevVerse + lastVerse`) hanya bila `prevVerse` juga pendek dan gabungan keduanya `<= 24` kata & `<= 150` karakter; jika `prevVerse` panjang, tetap tampilkan ayat terakhir saja.
- **Audio & Anti-CORS (`src/components/useAudioPlayer.ts`):**
  - `play()` memutar langsung melalui elemen `<audio preload="auto">` menggunakan *in-memory* `ObjectURL` (bila sudah ada di Cache API `hafidzquest-audio-v1`) atau URL langsung (tahan blokir CORS `fetch`), dengan fallback ke Cache API bila jaringan gagal.
  - `preload(urls)` menyiapkan audio soal `N+1` di latar belakang saat soal `N` aktif (timeout `fetch` 4 detik + fallback `<audio preload="auto">`).
  - Aturan MHQ di `PlayPage.tsx`: soal ke-2 dst. auto-play instan saat berpindah soal; diam 10 detik → baca ulang otomatis; diam 20 detik (di luar Mode Expert) → *tawaqquf* + **Bel 2x** + lanjut otomatis; mulai sesi → **Bel 4x**; selesai soal terakhir → **Bel 3x**.
- **Feedback Visual & SFX (`src/components/quiz/QuizFeedbackOverlay.tsx`, `src/utils/quizSfx.ts`):**
  - Overlay 2D/3D terpusat (`w-[min(50vw,220px)]`, `pointer-events-none`, auto fade-out `1.2s`): ceklist hijau `"MasyaAllah!"` atau silang merah `"Oh no..."`.
  - Web Audio API SFX tanpa BGM (menghormati toggle `SFX Aktif`, menghentikan murattal aktif via `audio.stop()` + `stopAllSfx()`): nada naik `"toeng-toeng"` (`playCorrectSfx`), nada turun 3-langkah ~900ms (`playWrongSfx`), dan bel meja/sepeda (`playBellSfx(2|3|4)`), plus dukungan drop-in opsional `/sfx/masyaallah.mp3` & `/sfx/wrong-bell.mp3`.
- **Pratinjau Aturan (`src/components/quiz/QuizRulesModal.tsx`):**
  - Muncul sebelum masuk `/main/baru` dari `RangePage.tsx` (dengan checkbox *"Jangan tampilkan lagi untuk sesi ini"* di `sessionStorage`) dan dapat dibuka ulang kapan saja via tombol `?` di `PlayPage.tsx`.

---

## 5. Mode Expert (Auto-Check Suara / Hybrid)
- **UI (`src/features/quiz/components/ExpertVoicePanel.tsx`):**
  - Tanpa pilihan ganda; menampilkan tombol rekam `MediaRecorder` (`audio/webm` / `audio/mp4`), timer durasi, dan tombol **"Kirim / Selesai Rekam"**.
- **Pipeline Pemeriksaan (`src/services/voiceRecitationChecker.ts`):**
  - `normalizeArabicForComparison` (hapus harakat, waqaf, tatweel; normalkan Alif, Ta Marbuta, Alif Maksura) & `computeArabicSimilarity`.
  - Saat online & `VITE_QURAN_VOICE_API_URL` terisi: kirim `FormData` (audio + `surah`, `ayah_start`, `ayah_end`, `expected_text`, `mode`) dengan timeout `10 detik`.
  - Ambang keputusan: `confidence >= 0.72` → `auto_correct`; `confidence < 0.45` → `auto_wrong`; `0.45–0.71` → `uncertain` (tampilkan opsi **"Ulangi Rekam"**, **"Tandai Benar"**, **"Tandai Salah"**).
  - Saat offline, endpoint kosong, API error/timeout, atau izin mikrofon ditolak: simpan rekaman ke Dexie `voiceSubmissions` (bila ada blob) dan langsung tampilkan verifikasi cepat **Tandai Benar / Tandai Salah** tanpa memblokir sesi.
  - Hasil sesi dikirim via `submit_student_session_result` dengan `mode: "expert_voice"` dan `wrong_items`.

---

## 6. Kontrak Data, Env Vars & Status Verifikasi
- **Environment Variables (`VITE_*`):**
  - `VITE_SUPABASE_URL` (wajib untuk login GenQuPa & Admin/Guru)
  - `VITE_SUPABASE_ANON_KEY` (wajib untuk Supabase client; mendukung `sb_publishable_...`)
  - `VITE_QURAN_VOICE_API_URL` (opsional; endpoint POST verifikasi suara Mode Expert)
- **Migrasi SQL Wajib (`supabase/migrations/20261222_qlms_pin_sync.sql`):**
  - Memastikan `nis` bertipe `TEXT`, menambahkan `nama_panggilan`, `nama_ortu`, `pin` (`CHECK (pin IS NULL OR pin ~ '^[0-9]{6}$')`), `pin_updated_at`, dan index `idx_students_pin_unique`.
  - Fungsi RPC `SECURITY DEFINER` wajib memakai `SET search_path = public, extensions` agar `digest(..., 'sha256')` dari `pgcrypto` berjalan di Supabase.
  - RLS aktif pada `students` (akses `SELECT` dicabut dari `anon`; login santri hanya lewat RPC).
- **Status Verifikasi Terakhir:**
  - `npx tsc --noEmit`: **Lulus** (0 error).
  - `npm test` (`vitest run`): **9 file tes, 118 tes lulus** (`lantern`, `range`, `session`, `bank`, `quran/index`, `quizLabels`, `adminCsv`, `progress`, `voiceRecitationChecker`).
  - `npm run build`: **Lulus** (`dist/sw.js` terbentuk).
- **Catatan Lanjutan / PR Terbuka:**
  - Hubungkan **Settings → Git** di project Vercel `hafidz-quest` ke repo `kalycans/HafidzQuest` agar setiap push ke `main` memicu deploy otomatis tanpa perlu trigger manual.
  - Jika Mode Expert ingin memakai penilaian otomatis server, siapkan dan isi `VITE_QURAN_VOICE_API_URL` di environment Vercel (saat ini berjalan dalam mode fallback hybrid lokal/manual).
  - Opsional: tambahkan file audio `/public/sfx/masyaallah.mp3` & `/public/sfx/wrong-bell.mp3` jika ingin mengganti/melengkapi SFX Web Audio API bawaan.
