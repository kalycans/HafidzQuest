# Project Brief: HafidzQuest

## 1. Nama Proyek

**HafidzQuest**, game web latihan hafalan Al-Qur'an untuk anak tahfidz.

## 2. Latar Belakang

Anak tahfidz perlu mengulang hafalan (muraja'ah) secara rutin agar tetap terjaga. Saat liburan, jadwal setoran dan bimbingan bersama guru biasanya berhenti, sehingga latihan bergantung pada pendampingan di rumah. HafidzQuest dirancang sebagai teman latihan yang seru, supaya liburan tetap produktif dan perkembangan anak tetap bisa dipantau admin.

## 3. Permasalahan

- Hafalan berisiko melemah ketika rutinitas muraja'ah terhenti.
- Mengulang hafalan tanpa variasi mudah membuat anak bosan.
- Orang tua belum tentu mampu menyimak dan mengoreksi hafalan.
- Pengelola sulit mengetahui siapa yang berlatih dan bagian mana yang masih lemah.
- Ayat yang mirip (mutasyabihat) sering tertukar.

> Catatan: daftar ini masih asumsi awal dan perlu divalidasi dengan guru tahfidz serta orang tua.

## 4. Solusi yang Ditawarkan

Game web berbasis PWA dengan sesi latihan singkat (10-15 menit) dan soal pilihan ganda.

| Mode | Cara main | Prioritas |
| --- | --- | --- |
| Sambung Ayat | Muncul satu ayat (awal atau tengah surat), pilih ayat selanjutnya | Wajib |
| Sambung Surat | Muncul ayat terakhir suatu surat, pilih ayat pertama surat berikutnya | Wajib |
| Tebak Nama Surat | Muncul potongan ayat, pilih nama suratnya | Wajib |
| Jebakan Mirip | Pilihan berisi ayat mutasyabihat | Tahap lanjut |

Fitur pendukung:

- Peta petualangan (juz sebagai pulau, surat sebagai pos).
- Lentera harian untuk menjaga kebiasaan berlatih.
- Pengulangan ayat yang salah setelah 1, 3, dan 7 hari.
- Pilihan rentang hafalan per surat (Full atau rentang surat) untuk Juz 30 dan Juz 1-29.
- Pilihan jumlah soal, diambil acak dari bank 50-70 soal.
- Dua jenis santri: Santri Genqupa (akun dari admin) dan Santri Umum/guest (cukup username).
- Dashboard admin untuk memantau progres dan mengelola santri.

## 5. Tujuan Proyek

1. Membiasakan anak muraja'ah setiap hari selama liburan.
2. Memperkuat kemampuan menyambung ayat dan mengenali surat asalnya.
3. Memberi admin data progres dan daftar ayat yang perlu dibimbing.
4. Memudahkan orang tua mendampingi tanpa harus hafal.

## 6. Target Pengguna

| Pengguna | Peran | Kebutuhan |
| --- | --- | --- |
| Santri Genqupa (TK-SMP, 3-15 tahun) | Pemain dengan akun | Latihan mudah, dibantu audio, progres tercatat |
| Santri Umum/guest | Pemain tanpa akun | Langsung bermain dengan username |
| Admin | Pengelola sistem dan pemantau | Mengelola santri dan melihat progres |
| Orang tua | Pendamping | Tahu apakah anak sudah berlatih |

## 7. Platform Aplikasi

- **Jenis:** Progressive Web App (PWA), dibuka lewat browser dan bisa dipasang di layar utama.
- **Perangkat:** ponsel, tablet, dan laptop.
- **Offline:** materi yang sudah diunduh bisa dimainkan tanpa internet, lalu progres disinkronkan saat online.
- **Rencana teknologi:** React + Vite, Supabase (login, database, fungsi server), [EQuran.id API](https://equran.id/apidev/v2) untuk teks dan audio, Al Quran Cloud sebagai cadangan.

## 8. Gambaran Umum Cara Kerja Sistem

1. Santri Genqupa masuk dengan username dan PIN; santri umum cukup membuat username setelah orang tua setuju.
2. Santri memilih mode, rentang hafalan, dan jumlah soal.
3. Sistem mengambil teks ayat dan audio dari API, lalu menyimpannya di perangkat.
4. Sistem memeriksa jawaban dan menampilkan jawaban yang benar.
5. Sistem menyimpan hasil per mode dan rentang, lalu mengirimnya ke server saat online.
6. Admin melihat progres semua santri.

```
API Al-Qur'an ──> Aplikasi PWA (santri) ──> Database ──> Dashboard admin
                        │
                  Simpanan offline
```

**Cakupan versi pertama:** Juz 30 dan Juz 1-29, tiga mode wajib, audio, skor, pilihan rentang hafalan, dua jenis santri, dan dashboard admin.
