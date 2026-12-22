---
name: vibe-coding-desain
description: >-
  Alur kerja vibe coding dan aturan desain antislop untuk HafidzQuest. Gunakan setiap sesi yang membangun atau mengubah tampilan (halaman, komponen, warna, font, layout, animasi, teks antarmuka), saat hasil terasa generik atau "seperti buatan AI", dan sebelum pekerjaan dinyatakan selesai.
---

# Vibe Coding & Desain

Vibe coding yang berhasil bukan prompt sekali jadi. Alurnya pendek, tetapi tiga hal selalu ada: rencana sebelum kode, arah visual yang sudah ditetapkan, dan pemeriksaan sebelum selesai. Tanpa arah visual, model mengulang tampilan yang sama di setiap halaman: gradien ungu, kartu seragam, font Inter, dan tiga kartu fitur.

Aturan proyek tetap berlaku: antarmuka Bahasa Indonesia, satu tahap per sesi (skill `hafidzquest-proyek`), teks ayat tidak pernah dikarang (NFR-13), dan fitur di luar MVP tidak ditambahkan.

## 1. Sebelum menulis kode

1. Baca bagian dokumen yang relevan dan sebut ID-nya: `docs/03-prd.md` (FR, BR, AC) dan `docs/04-user-flow.md` (H-01 sampai H-12).
2. Baca `docs/design.md` (kontrak visual proyek) dan `references/arah-visual.md` (anatomi komponen dan arah cadangan). Pakai token yang ada. Jangan membuat palet, font, atau radius baru untuk satu halaman.
3. Tulis rencana lima baris:

```
Halaman  : H-06 Permainan
Tindakan : memilih ayat berikutnya
Komponen : PanelAyat, TombolJawaban, LenteraProgres
Keadaan  : memuat bank, bank kosong, offline, audio gagal
Uji      : 4 pilihan unik, posisi benar acak, 360 px, keyboard, reduced motion
```

4. Kalau dokumen belum menjawab atau saling bertentangan, tanya. Jangan mengarang aturan permainan.

## 2. Urutan membangun

| Langkah | Kerja | Selesai jika |
| --- | --- | --- |
| 1 | Token dan primitif (`button`, `input`, `panel`) | tidak ada hex atau `font-family` di komponen |
| 2 | Satu layar utuh, semua keadaan | memuat, kosong, gagal, offline tampil |
| 3 | Kritik sendiri | lolos `references/antislop.md` dan squint test |
| 4 | Verifikasi | `npm test`, `npm run build`, screenshot 360/768/1280 |
| 5 | Catat | keputusan rasa baru masuk `references/arah-visual.md` |

Bangun satu layar sampai utuh, jangan menyebar ke lima halaman setengah jadi. Halaman permainan (H-06) dikerjakan lebih dulu dan lebih lama daripada halaman lain, karena di situ anak menghabiskan waktunya.

## 3. Arah visual

Kontrak visual proyek ada di `docs/design.md` dan itu yang menang: latar putih, garis tepi tinta tipis, kartu bertumpuk yang sedikit miring, aksen teal, kuning, dan koral, huruf Nunito Sans untuk antarmuka dan KFGQPC Uthmanic Hafs untuk ayat. Jangan membuat arah tandingan.

- Warna, radius, garis, dan tipografi diambil dari tabel `docs/design.md`. Kalau sebuah nilai belum ada di sana, tambahkan ke `docs/design.md` dulu, baru dipakai.
- Yang membuat tampilan ini khas: kartu bertumpuk, pengait antarkartu, kemiringan 1 derajat pada kartu mode, dan penanda huruf di kanan pada pilihan jawaban. Jangan menghaluskan semuanya menjadi kartu datar yang seragam.

Kalau `docs/design.md` belum ada, pakai arah cadangan "Halaman & Lentera" di `references/arah-visual.md`. Anatomi komponen dan aturan keadaan (fokus, benar, salah, nonaktif) di berkas itu tetap berlaku untuk arah mana pun.

## 4. Lantai antislop

Ini tidak bisa ditawar. Daftar lengkap beserta cara memindainya ada di `references/antislop.md`. Kalau `docs/design.md` memakai sesuatu yang ada di daftar ini, `docs/design.md` menang; tulis alasannya di sana.

**Warna dan permukaan**
- Tanpa gradien dekoratif, gradien teks, glassmorphism, orb blur, atau aurora.
- Tanpa `#000` dan `#fff` di luar blok token. Hitam dan putih selalu diberi sedikit warna.
- Tanpa palet default framework (indigo-500, violet-600, slate-900) sebagai warna merek.
- Aksen maksimal sekitar 5% layar. Kalau semua berwarna, tidak ada yang penting.

**Tipografi**
- Inter, Roboto, Poppins, Lato, Open Sans, dan font sistem bukan huruf display.
- Maksimal dua keluarga Latin ditambah satu keluarga Arab.
- Tanpa label KAPITAL berspasi, tanpa eyebrow di atas judul, tanpa satu kata miring di dalam judul.
- Tanpa monospace sebagai hiasan untuk label kecil.

**Struktur**
- Bukan pola hero, tiga kartu fitur, ajakan, footer. Bukan tiga kolom ikon di atas judul.
- Tanpa kartu di dalam kartu, tanpa satu radius untuk semua elemen, tanpa satu bayangan untuk semua kartu.
- Tanpa ikon emoji. Satu pustaka ikon saja, ditambah SVG khusus untuk lentera dan tanda rub'.
- Tanpa angka 01/02/03 kalau isinya bukan urutan.

**Gerak**
- Tanpa `transition: all`. Jangan menganimasikan `width`, `height`, `top`, `left`.
- Satu momen per layar. Bukan animasi masuk di setiap bagian, bukan hover lift di setiap kartu.
- `prefers-reduced-motion` wajib, dan konten tetap terlihat tanpa JavaScript.

**Teks**
- Tombol memakai kata kerja dan namanya tetap sepanjang alur: "Mulai" menghasilkan "Dimulai".
- Tanpa bahasa promosi, tanpa "Selamat datang di", tanpa em dash, tanpa tanda seru beruntun.
- Pesan gagal menyebut apa yang terjadi dan langkah berikutnya.

**Data**
- Tanpa angka, kutipan, logo, atau testimoni karangan.
- Tanpa ayat karangan, termasuk untuk contoh dan tes (NFR-13).

**Arab**
- Tanpa `letter-spacing` dan `text-transform` pada teks Arab, karena merusak sambung huruf.
- `dir="rtl"`, `lang="ar"`, minimal 28 px, line-height 2 atau lebih, harakat utuh.

## 5. Tiga kegagalan yang paling sering

| Gejala | Sebab | Perbaikan |
| --- | --- | --- |
| Semua bagian terasa sama penting | Semua kartu, radius, dan bayangan sama | Bedakan dengan ukuran, garis, dan ruang, bukan dengan menambah dekorasi |
| Halaman terasa kosong lalu dipenuhi hiasan | Tidak ada isi nyata | Isi dengan ayat, data, dan label sebenarnya; biarkan ruang kosong |
| Terasa "rame" tetapi melelahkan | Terlalu banyak animasi dan warna | Pilih satu momen dan satu aksen, hapus sisanya |

Uji squint: blur layar 8 px. Kalau judul, panel ayat, dan tombol jawaban tidak lagi terbaca sebagai tiga hal berbeda, hierarkinya belum jadi.

## 6. Sebelum menyatakan selesai

- [ ] Tidak ada warna atau `font-family` di luar blok token.
- [ ] Lolos daftar terlarang dan `node .../scripts/antislop.mjs src` tanpa FAIL.
- [ ] 360, 768, dan 1280 px tanpa scroll horizontal.
- [ ] Area sentuh minimal 48 px, teks Arab minimal 28 px dan RTL.
- [ ] Kontras minimal 4,5:1; benar dan salah dibedakan ikon dan teks, bukan warna saja.
- [ ] `:focus-visible` terlihat; navigasi keyboard masuk akal; tombol memakai `<button>`.
- [ ] `prefers-reduced-motion` mematikan gerak, bukan menyembunyikan konten.
- [ ] Empat keadaan ada: memuat, kosong, gagal, offline.
- [ ] Tombol dengar terpisah dari tombol pilih; audio tidak bertumpuk.
- [ ] Teks antarmuka Bahasa Indonesia, istilah konsisten, tanpa data karangan.
- [ ] `npm test` dan `npm run build` lulus, hasil dilaporkan apa adanya.
- [ ] Screenshot 360 dan 1280 sudah dilihat sendiri, bukan dibayangkan.

## 7. Saat pengguna mengoreksi rasa

Koreksi yang tidak dicatat akan terulang di sesi berikutnya. Setelah pengguna mengoreksi warna, jarak, font, atau animasi:

1. Ubah kode.
2. Tambahkan satu baris di `references/arah-visual.md`: aturan, alasan, tanggal, dan kalimat pengguna.
3. Tulis tegas: "selalu" atau "jangan", dengan nilai atau token yang pasti.

Jangan menambah aturan yang tidak diminta pengguna. Rasa pribadi model bukan aturan proyek.

## 8. Git: satu update, satu branch

`main` selalu berisi versi yang sudah stabil. Jangan commit atau push langsung ke `main`.

```bash
git switch main && git pull
git switch -c update/YYYYMMDD-topik
# kerjakan, uji, commit
git push -u origin update/YYYYMMDD-topik
```

- Nama branch: `update/YYYYMMDD-topik`, misalnya `update/20261221-vibe-coding-desain`.
- Satu branch untuk satu update. Jangan menumpuk dua fitur berbeda di satu branch.
- Setelah tes dan build lulus, gabungkan lewat pull request di GitHub. Jangan force-push branch yang sudah di-push.
- Jangan pernah commit `.env`, kunci Supabase, atau berkas `.history/`.

## Rujukan

| Berkas | Isi |
| --- | --- |
| `references/arah-visual.md` | Token, tipografi, anatomi komponen, tata letak H-01 sampai H-12, contoh teks |
| `references/antislop.md` | Daftar lengkap pola terlarang, perintah pemindaian, format laporan |
| `references/sumber.md` | Sumber skill open source yang diadaptasi dan lisensinya |
