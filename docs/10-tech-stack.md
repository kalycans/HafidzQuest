# Tech Stack: HafidzQuest

Mengacu pada `03-prd.md`, `06-system-architecture.md`, dan `07-database-design.md`.

## 1. Ringkasan

| Kategori | Pilihan | Alasan |
| --- | --- | --- |
| Language | TypeScript | Kesalahan tipe data soal dan jawaban ketahuan lebih awal |
| Frontend | React + Vite | Ringan; aplikasi berjalan di perangkat |
| Routing | React Router | Perpindahan halaman santri dan admin |
| Styling | Tailwind CSS | Token warna dan spacing mudah diterapkan |
| PWA / offline | vite-plugin-pwa (Workbox) | Bisa dipasang dan menyimpan aset serta audio |
| Penyimpanan lokal | IndexedDB + Dexie | Menyimpan ayat, bank soal, dan antrean hasil |
| Backend | Supabase (REST API, fungsi database, Edge Functions) | Tidak perlu mengelola server |
| Database | PostgreSQL (Supabase) | Relasional, dengan Row Level Security |
| Authentication | Supabase Auth | Mendukung email dan anonymous sign-in |
| API Al-Qur'an | EQuran.id v2 (teks), EveryAyah (audio Khalifah Al Tunaiji), Quran.com (glyph QPC V2), Al Quran Cloud (metadata juz/rub') | Sesuai BR-01 |
| Font | Nunito Sans dan QPC V2 Font (KFGQPC, 604 halaman) | Antarmuka dan teks ayat |
| Testing | Vitest (logika), Playwright (alur) | Menguji aturan soal dan alur utama |
| Package manager | npm | Bawaan Node.js |
| Version control | Git + GitHub | Riwayat perubahan dan kolaborasi |
| Deployment | Vercel (frontend), Supabase Cloud (backend) | HTTPS dan deploy otomatis |

## 2. Mengapa React + Vite, bukan Next.js

Next.js juga bisa dipakai, tetapi HafidzQuest harus bisa dimainkan offline, logika kuisnya berjalan di perangkat, dan tidak membutuhkan SEO di dalam aplikasi. Server rendering dan API Routes belum diperlukan karena Supabase sudah menangani backend. Pertimbangkan Next.js jika nanti ada situs publik yang perlu muncul di mesin pencari.

## 3. Authentication

| Pengguna | Cara |
| --- | --- |
| Admin | Email dan kata sandi |
| Santri Genqupa | Username + PIN 6 digit, dipetakan ke email internal |
| Santri Umum | Anonymous sign-in setelah orang tua setuju |

Pembuatan akun santri dan reset PIN dilakukan lewat Edge Function khusus admin. Kunci `service_role` tidak boleh ada di frontend.

## 4. Environment

| Variabel | Lokasi |
| --- | --- |
| `VITE_SUPABASE_URL` | Frontend |
| `VITE_SUPABASE_ANON_KEY` | Frontend |
| `SUPABASE_SERVICE_ROLE_KEY` | Hanya Edge Function (disediakan Supabase) |

Sediakan proyek Supabase terpisah untuk pengujian dan produksi. File `.env` tidak dimasukkan ke Git.

## 5. Aturan Versi

- Gunakan Node.js versi LTS.
- Pakai versi stabil saat proyek dibuat, lalu simpan `package-lock.json` di Git.
- Simpan perubahan skema database sebagai file migrasi.

## 6. Yang Perlu Dicek Sebelum Coding

- [ ] Akses EQuran.id dari browser (CORS) dan syarat penggunaannya.
- [ ] Batas paket gratis Supabase dan Vercel, serta syarat pemakaiannya.
- [ ] Lisensi font QPC V2 dan ketentuan penggunaan audio EveryAyah.
- [ ] Instalasi PWA dan audio offline di Android dan iOS.
