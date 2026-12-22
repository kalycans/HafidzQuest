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

Bentuk respons: `{ code, message, data: { nomor, namaLatin, jumlahAyat, audioFull, ayat: [ { nomorAyat, teksArab, teksLatin, teksIndonesia, audio: { "05": url } } ] } }`. Teks & terjemahan memakai EQuran.id; audio ayat aplikasi ini memakai **Khalifah Al Tunaiji** dari EveryAyah (`https://everyayah.com/data/khalefa_al_tunaiji_64kbps/{SSS}{AAA}.mp3`), bukan qari bawaan EQuran.id.

## Glyph dan font: Quran.com + Quran Foundation
- `GET https://api.quran.com/api/v4/verses/by_chapter/{nomor}?words=true&word_fields=code_v2&fields=text_qpc_hafs&per_page=300`
- Kode `code_v2` adalah glyph QPC V2 per kata (bukan Unicode tampilan) dengan `page_number` 1-604.
- Font QPC V2: `https://verses.quran.foundation/fonts/quran/hafs/v2/woff2/p{page}.woff2`, satu keluarga font per halaman (`"QPC V2 p{page}"`). Tampilkan lewat `AyahText` agar teks Arab asli tetap menjadi label pembaca layar.

## Cadangan dan metadata: Al Quran Cloud
`GET https://api.alquran.cloud/v1/juz/{n}/quran-uthmani`. Tiap ayat membawa `numberInSurah`, `surah.number`, `juz`, `hizbQuarter`. Periksa respons nyata sebelum menulis parser.

## Data acuan (dibuat oleh script saat build)
- Batas rub' dari `hizbQuarter`, tidak diketik manual (BR-13). Juz j mencakup rub' `(j-1)*8+1` s.d. `j*8`.
- Juz 30: full = surat 78-114; rentang surat (`surat:<awal>-<akhir>`) memakai surat utuh di antara 78-114.
- Juz 1-29: full = seluruh juz; rentang surat memakai surat utuh dari surat awal sampai akhir yang ada di juz itu.
- Porsi lama (`1/8`, `1/4`, `1/2_awal`, `1/2_akhir`) tetap dibaca untuk riwayat dan pilihan terakhir yang sudah tersimpan.
- Daftar ayat dengan teks yang persis sama di lebih dari satu tempat (BR-05), dihitung dari seluruh Al-Qur'an.

## Basmalah (BR-06)
Sebagian edisi menempelkan basmalah pada ayat pertama surat. Cek kedua penyedia dengan data nyata. Basmalah pembuka tidak boleh jadi soal atau pilihan; An-Naml ayat 30 tetap utuh. Tulis tes untuk ini.

## Konsistensi
Jangan mencampur teks dua penyedia dalam satu bank soal, karena ejaannya bisa berbeda. Simpan nama penyedia di cache.

## Tampilan
`dir="rtl"`, `lang="ar"`, minimal 28 px, jarak baris longgar. Teks ayat memakai glyph QPC V2 Font per halaman mushaf; data glyph berasal dari API, bukan diketik. Pastikan font cocok dengan kode glyph (periksa tanda waqaf dan harakat), lalu minta guru tahfidz memeriksa sebelum rilis.
