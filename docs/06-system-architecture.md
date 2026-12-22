# System Architecture: HafidzQuest

## 1. Gambaran

HafidzQuest memakai arsitektur **PWA + Backend-as-a-Service**. Logika kuis berjalan di perangkat agar bisa offline; server dipakai untuk login, pengelolaan santri, dan pemantauan.

```mermaid
flowchart TD
    subgraph Client["Perangkat pengguna (PWA)"]
        UI["Frontend React"]
        SW["Service Worker<br/>cache aplikasi dan audio"]
        IDB[("IndexedDB<br/>profil, ayat, bank soal, antrean hasil")]
        UI --- SW
        UI --- IDB
    end

    subgraph Supabase["Backend (Supabase)"]
        AUTH["Auth"]
        API["REST API dan fungsi database"]
        DB[("PostgreSQL + RLS")]
        FN["Edge Function<br/>kelola akun santri"]
        FN --- AUTH
        AUTH --- DB
        API --- DB
    end

    HOST["Hosting statis (Vercel)"]
    QURAN["EQuran.id API (teks)<br/>EveryAyah (audio Khalifah Al Tunaiji)<br/>Quran.com + Quran Foundation (glyph & font QPC V2)<br/>Al Quran Cloud (metadata juz/rub')"]

    HOST -->|HTTPS| UI
    UI -->|login| AUTH
    UI -->|admin| FN
    UI -->|sinkron dan dashboard| API
    UI -->|teks ayat| QURAN
    SW -->|audio| QURAN
```

## 2. Keputusan Teknologi

| Komponen | Pilihan | Alasan |
| --- | --- | --- |
| Frontend | React + Vite + vite-plugin-pwa | Ringan, dukungan PWA siap pakai |
| Backend | Supabase (REST API dan fungsi database) | Tidak perlu mengelola server sendiri |
| Database | PostgreSQL (Supabase) | Relasional, mendukung Row Level Security |
| Penyimpanan lokal | IndexedDB | Menampung teks ayat dan hasil offline |
| Authentication | Supabase Auth | Lihat bagian 3 |
| External API | EQuran.id v2, EveryAyah, Quran.com, Quran Foundation, Al Quran Cloud | Sesuai BR-01 |
| Hosting | Vercel (frontend), Supabase Cloud (backend) | Deploy mudah dan mendukung HTTPS |

## 3. Authentication dan Otorisasi

| Pengguna | Cara | Akses |
| --- | --- | --- |
| Santri umum (guest) | Anonymous sign-in Supabase di balik layar, setelah orang tua setuju | Menulis, membaca, dan menghapus datanya sendiri |
| Santri Genqupa | Username + PIN (username dipetakan ke email internal) | Menulis dan membaca datanya sendiri |
| Admin | Email dan kata sandi; dibuat manual di dashboard Supabase | Membaca semua data, mengelola santri |

Aturan keamanan:
- Row Level Security aktif di semua tabel.
- Pembuatan akun, reset PIN, dan penghapusan akun lewat Edge Function yang memeriksa peran admin.
- Kunci `service_role` hanya ada di Edge Function, tidak pernah di frontend.
- Batas percobaan login diatur dan diuji di server (NFR-09).

## 4. Data Utama (ringkas)

| Tabel | Isi |
| --- | --- |
| `admins` | ID admin, nama |
| `santri` | ID, username, jenis (`genqupa` atau `umum`), akun pemilik |
| `sessions` | Santri, mode, rentang, skor, waktu |
| `answers` | Sesi, ayat, pilihan, benar/salah |

Data acuan (batas juz dan rub', daftar ayat kembar) disiapkan sekali saat build menjadi file JSON di aplikasi.

## 5. Alur Komunikasi

### Bermain dan sinkronisasi

```mermaid
sequenceDiagram
    participant A as Santri
    participant P as PWA
    participant L as IndexedDB
    participant Q as API Al-Qur'an
    participant S as Supabase

    A->>P: Pilih mode, rentang, dan jumlah soal
    P->>L: Cek materi
    alt Belum ada dan online
        P->>Q: Minta teks ayat
        Q-->>P: Data surat
        P->>L: Simpan
    end
    P->>L: Ambil soal acak dari bank
    P-->>A: Tampilkan soal
    A->>P: Jawab
    P-->>A: Benar atau salah
    P->>L: Simpan hasil ke antrean
    opt Online
        P->>S: Kirim hasil dengan ID unik
        S-->>P: Konfirmasi
        P->>L: Tandai terkirim
    end
```

ID unik dibuat di perangkat, sehingga pengiriman ulang tidak menggandakan data (NFR-12).

### Admin memantau

```mermaid
sequenceDiagram
    participant G as Admin
    participant P as PWA
    participant S as Supabase

    G->>P: Login
    P->>S: Autentikasi
    S-->>P: Token
    G->>P: Buka dashboard
    P->>S: Minta data santri
    S-->>P: Data sesuai RLS
    P-->>G: Tampilkan progres
```

## 6. Deployment

1. Simpan kode di GitHub.
2. Hubungkan repo ke Vercel; setiap push ke `main` otomatis di-deploy.
3. Buat proyek Supabase untuk pengujian dan produksi secara terpisah.
4. Simpan perubahan skema sebagai file migrasi, lalu deploy Edge Function.
5. Atur `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` di Vercel.
6. Uji instalasi PWA dan mode offline setelah deploy.

## 7. Risiko Teknis

| Risiko | Penanganan |
| --- | --- |
| API Al-Qur'an mati atau berubah | Cache lokal, modul penyedia yang bisa diganti |
| API menolak akses dari browser (CORS) | Uji di awal; jika perlu, ambil data saat build |
| Unduhan audio Full Juz besar | Unduh per surat, tampilkan ukuran |
| Browser menghapus cache | Minta penyimpanan persisten, sediakan unduh ulang |
| Hasil bisa dimanipulasi di perangkat | Diterima untuk latihan; bukan untuk ujian resmi |
