---
name: logika-kuis
description: >-
  Aturan permainan Sambung Ayat, Sambung Surat, Tebak Nama Surat, bank soal, pengecoh, skor, dan lentera. Gunakan saat membuat atau memperbaiki apa pun di src/features/quiz/logic atau saat ada bug soal dan nilai.
---
# Logika Kuis

Tulis sebagai fungsi murni. Sumber acak dan tanggal dikirim sebagai parameter agar bisa dites.

## Mode
| Kode | Soal | Jawaban benar | Syarat aktif |
| --- | --- | --- | --- |
| `sambung_ayat` | satu ayat, bukan ayat terakhir surat (BR-02) | ayat berikutnya | ada kandidat |
| `sambung_surat` | 1-2 ayat terakhir surat, bukan An-Nas (BR-14) | ayat 1 surat berikutnya, boleh di luar rentang | rentang memuat akhir surat |
| `tebak_surat` | potongan ayat | nama surat | rentang memuat minimal 2 surat |

## Pilihan jawaban
- 3 atau 4 pilihan (default 4), tepat satu benar, posisi diacak.
- Pengecoh dari rentang terpilih, utamakan surat yang sama, lalu rentang terdekat (BR-03).
- Teks pengecoh tidak boleh sama dengan jawaban benar atau pengecoh lain (BR-04).
- Ayat kembar tidak dipakai di `tebak_surat`, juga di `sambung_ayat` mode tantangan (BR-05).

## Bank dan sesi
- Bank 50-70 soal per profil, mode, dan rentang; kalau kandidat kurang dari 50, pakai semua.
- Sesi: 10 (default), 20, 30, 50 soal tanpa pengulangan. Nonaktifkan jumlah yang melebihi bank; jika bank kurang dari 10, pakai semua.
- Setelah semua pernah muncul, perbarui bank dan utamakan ayat yang belum keluar.
- Sesi terputus bisa dilanjutkan.

## Nilai
Benar +10, salah tidak mengurangi, tanpa batas waktu. Akurasi = benar pada percobaan pertama ÷ soal dijawab. Lentera menyala setelah satu sesi selesai, memakai tanggal perangkat, dengan 1 hari jeda per minggu tanpa memutus rangkaian. Tidak ada papan peringkat.

## Tes wajib
Satu tes untuk tiap BR di atas, ditambah: rentang satu surat, bank di bawah 10, batas akhir surat, dan pergantian minggu pada lentera. Fixture teks berasal dari API (skill `data-quran`).
