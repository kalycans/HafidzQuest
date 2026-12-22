---
name: data-quran
description: >-
  Aturan mengambil, menyimpan, dan menampilkan teks serta audio Al-Qur'an. Gunakan setiap kali menyentuh API Al-Qur'an, batas juz atau rub', font Arab, basmalah, atau audio.
---
# Data Al-Qur'an

## Aturan mutlak
Teks ayat harus identik dengan sumber (NFR-13). Jangan mengetik, melengkapi, atau membuat ayat dari ingatan model, termasuk untuk data contoh dan tes. Ambil dari API, simpan sebagai fixture. Jangan memotong harakat atau menormalisasi teks yang ditampilkan.

## Sumber utama: EQuran.id v2 (tanpa API key)
- `GET https://equran.id/api/v2/surat`
- `GET https://equran.id/api/v2/surat/{nomor}`

Bentuk respons: `{ code, message, data: { nomor, namaLatin, jumlahAyat, audioFull, ayat: [ { nomorAyat, teksArab, teksLatin, teksIndonesia, audio: { "05": url } } ] } }`. Qari default `05`.

## Cadangan dan metadata: Al Quran Cloud
`GET https://api.alquran.cloud/v1/juz/{n}/quran-uthmani`. Tiap ayat membawa `numberInSurah`, `surah.number`, `juz`, `hizbQuarter`. Periksa respons nyata sebelum menulis parser.

## Data acuan (dibuat oleh script saat build)
- Batas rub' dari `hizbQuarter`, tidak diketik manual (BR-13). Juz j mencakup rub' `(j-1)*8+1` s.d. `j*8`.
- Juz 30: 1/8 = rub' 240; 1/4 = rub' 239-240; 1/2 awal = surat 78-84; 1/2 akhir = surat 85-114; full = 78-114.
- Juz 1-29: 1/8 = rub' pertama; 1/4 = dua pertama; 1/2 = empat pertama; full = seluruh juz.
- Daftar ayat dengan teks yang persis sama di lebih dari satu tempat (BR-05), dihitung dari seluruh Al-Qur'an.

## Basmalah (BR-06)
Sebagian edisi menempelkan basmalah pada ayat pertama surat. Cek kedua penyedia dengan data nyata. Basmalah pembuka tidak boleh jadi soal atau pilihan; An-Naml ayat 30 tetap utuh. Tulis tes untuk ini.

## Konsistensi
Jangan mencampur teks dua penyedia dalam satu bank soal, karena ejaannya bisa berbeda. Simpan nama penyedia di cache.

## Tampilan
`dir="rtl"`, `lang="ar"`, minimal 28 px, jarak baris longgar. Pastikan font cocok dengan teks penyedia (periksa tanda waqaf dan harakat), lalu minta guru tahfidz memeriksa sebelum rilis.
