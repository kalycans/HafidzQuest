# Development Roadmap: HafidzQuest

Mengacu pada `03-prd.md`, `10-tech-stack.md`, dan `11-project-structure.md`.

## 1. Urutan Implementasi

| Tahap | Pekerjaan | Selesai jika |
| --- | --- | --- |
| 0 | Validasi dan cek teknis | API bisa diakses; guru tahfidz memberi masukan |
| 1 | Project setup | Aplikasi kosong berjalan dan ter-deploy |
| 2 | Database setup | Tabel dan RLS lolos uji akses |
| 3 | Authentication | Admin, Genqupa, dan guest bisa masuk |
| 4 | API integration | Ayat dan audio tampil serta tersimpan |
| 5 | Fitur utama | Tiga mode bisa dimainkan sampai hasil |
| 6 | Offline dan sinkronisasi | Hasil offline terkirim tepat satu kali |
| 7 | Dashboard admin | Progres santri tampil dan akun bisa dikelola |
| 8 | Testing | Seluruh AC di PRD lulus |
| 9 | Deployment produksi | Dipakai uji coba oleh santri |

API integration didahulukan karena kuis membutuhkan teks ayat. Dashboard dibuat setelah ada data latihan yang bisa ditampilkan. Deploy percobaan dilakukan sejak Tahap 1.

## 2. Daftar Task

Status: **To Do** (belum dikerjakan), **In Progress** (sedang dikerjakan), **Review** (menunggu diperiksa), **Done** (lolos pemeriksaan). Ubah status seiring pekerjaan.

| ID | Tahap | Task | Status |
| --- | --- | --- | --- |
| T-01 | 0 | PRD | Review |
| T-02 | 0 | Desain UI/UX | Review |
| T-03 | 0 | Tech stack dan struktur proyek | Review |
| T-04 | 0 | Uji CORS dan baca syarat EQuran.id | To Do |
| T-05 | 0 | Wawancara guru tahfidz dan orang tua | To Do |
| T-06 | 1 | Buat repo, Vite, TypeScript, Tailwind | To Do |
| T-07 | 1 | Router, layout, komponen dasar | To Do |
| T-08 | 1 | Deploy awal ke Vercel | To Do |
| T-09 | 2 | Migrasi tabel dan data surat | To Do |
| T-10 | 2 | Row Level Security dan ujinya | To Do |
| T-11 | 3 | Login admin | To Do |
| T-12 | 3 | Persetujuan dan username guest | To Do |
| T-13 | 3 | Login Genqupa (username + PIN) dan batas percobaan | To Do |
| T-14 | 3 | Edge Function kelola santri | To Do |
| T-15 | 4 | Modul API Al-Qur'an dan cadangan | To Do |
| T-16 | 4 | Cache ayat, audio, data rub' dan ayat kembar | To Do |
| T-17 | 5 | Pilih mode, rentang, jumlah soal | To Do |
| T-18 | 5 | Bank soal, pengecoh, skor, dan unit test | To Do |
| T-19 | 5 | Layar Sambung Ayat, Sambung Surat, Tebak Surat | To Do |
| T-20 | 5 | Audio, hasil, lanjutkan sesi | To Do |
| T-21 | 6 | PWA dan unduh materi | To Do |
| T-22 | 6 | Outbox, sinkronisasi, hapus profil | To Do |
| T-23 | 6 | Lentera harian | To Do |
| T-24 | 7 | Daftar, detail, dan filter progres | To Do |
| T-25 | 7 | Halaman kelola akun | To Do |
| T-26 | 8 | Test end-to-end dan uji perangkat | To Do |
| T-27 | 8 | Guru memeriksa teks ayat; uji dengan anak | To Do |
| T-28 | 9 | Proyek Supabase produksi dan rilis | To Do |

## 3. Aturan Kerja

- Maksimal 2 task **In Progress** per orang.
- Task masuk **Review** setelah berjalan dan test terkait lulus.
- Task menjadi **Done** setelah diperiksa dan digabung ke `main`, atau disetujui untuk task dokumen.

## 4. Setelah MVP

Pengulangan ayat yang salah (F-11), peta petualangan (F-12), lalu Jebakan Mirip (F-13).
