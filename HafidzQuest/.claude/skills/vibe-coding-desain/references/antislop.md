# Antislop: Daftar Periksa

Pola di bawah ini adalah tanda paling sering bahwa sebuah antarmuka dibuat model, bukan diputuskan desainer. Sebagian dilarang total, sebagian hanya perlu alasan yang jelas. Kalau pola dipakai, tulis alasannya di `docs/design.md` (atau `arah-visual.md` bila memakai arah cadangan).

Sumber aturan: lihat `sumber.md`. Daftar ini sudah disaring untuk HafidzQuest, bukan salinan mentah.

## 1. Warna dan permukaan

| Pola | Ganti dengan |
| --- | --- |
| Gradien ungu ke biru, ungu ke pink, atau sian di atas gelap | Satu warna dasar solid dari token |
| Gradien pada teks (`background-clip: text`) | Tinta solid, bedakan dengan berat atau ukuran |
| Aurora, mesh, orb blur, halo radial di belakang teks | Permukaan solid atau grain halus |
| Glassmorphism (`backdrop-filter: blur`) | Permukaan `--kertas-naik` dengan garis rambut |
| `#000`, `#fff`, `#0b0b0b`, `#111` sebagai warna | Tinta yang diberi sedikit warna (`--tinta`, `--kertas`) |
| Palet default framework sebagai merek (indigo-500, violet-600, slate-900) | Warna campuran sendiri di blok token |
| Aksen di lebih dari sekitar 5% layar | Satu aksen per layar, sisanya netral |
| Hijau dan emas sebagai pasangan "Islami" | Kertas gading, tinta biru, kunyit |
| Bayangan hitam pekat di setiap kartu | Garis rambut, atau satu bayangan untuk dialog |
| Warna status tanpa ikon atau teks | Ikon + kata + warna (NFR-06) |

## 2. Tipografi

| Pola | Ganti dengan |
| --- | --- |
| Inter, Roboto, Poppins, Lato, Open Sans, atau font sistem sebagai display | Gabarito, atau huruf display lain yang dipilih sadar |
| Lebih dari dua keluarga Latin | Satu display, satu antarmuka, satu Arab |
| Label, navigasi, tabel, atau chip dalam KAPITAL berspasi | Sentence case, satu tingkat lebih kecil, tanpa spasi huruf |
| Eyebrow kecil di atas judul ("LATIHAN · HARIAN") | Buka bagian dengan judulnya sendiri |
| Satu kata miring atau berwarna di dalam judul | Seluruh judul satu perlakuan, atau pindah baris |
| Monospace untuk label dan meta | Huruf antarmuka, satu tingkat lebih kecil |
| `letter-spacing` atau `text-transform` pada teks Arab | Biarkan huruf tersambung apa adanya |
| Teks fungsional di bawah 12 px | Minimal 12 px, isi 16 px |
| Baris teks lebih dari 75 karakter | `max-width: 65ch` |
| Angka tidak rata di kolom | `font-variant-numeric: tabular-nums` |

## 3. Struktur dan layout

| Pola | Ganti dengan |
| --- | --- |
| Hero, tiga kartu fitur, ajakan, footer | Susun dari isi: satu tindakan utama, bukti nyata, lalu sisanya |
| Tiga kolom kartu dengan ikon di dalam kotak di atas judul | Daftar, tabel, atau komposisi dengan lebar berbeda |
| Kartu di dalam kartu | Satu lapis wadah |
| Satu radius dan satu bayangan untuk semua elemen | Radius dan bayangan menurut peran |
| Semua bagian rata tengah | Pilih satu poros, geser yang lain |
| Angka 01 / 02 / 03 pada isi yang bukan urutan | Hapus nomornya |
| Ikon emoji sebagai pengganti ikon | Satu pustaka ikon, atau SVG sendiri |
| Dua pustaka ikon di satu halaman | Satu pustaka |
| Gambar tanpa `width` dan `height` | Ukuran eksplisit untuk mencegah pergeseran |
| `100vw` atau scroll horizontal | `width: 100%`, `overflow-x: clip` |
| Grid gambar dengan `1fr` polos | `minmax(0, 1fr)` |
| Semua bagian dipisah jarak yang sama | Jarak berbeda menurut kepentingan |

## 4. Gerak dan interaksi

| Pola | Ganti dengan |
| --- | --- |
| `transition: all` | Sebut properti: `transform`, `opacity`, `background-color` |
| Menganimasikan `width`, `height`, `top`, `left` | `transform` |
| Animasi masuk di setiap bagian halaman | Satu momen, biasanya saat pengguna bertindak |
| Hover lift atau scale di setiap kartu | Satu sinyal hover, hanya pada elemen yang bisa diklik |
| Bounce atau overshoot pada kontrol | Ease-out eksponensial |
| Animasi tanpa `prefers-reduced-motion` | Sediakan versi diam |
| Fokus yang muncul perlahan | Fokus langsung terlihat |
| Konten dengan `opacity: 0` menunggu JavaScript | Terlihat sejak awal, animasikan dari keadaan terlihat |
| Animasi pada aksi keyboard yang sering dipakai | Tanpa animasi |

## 5. Teks dan isi

| Pola | Ganti dengan |
| --- | --- |
| "Selamat datang di…", "Di era digital…", "Mari kita…" | Langsung ke tindakan atau pertanyaan |
| Kata promosi: seamless, revolusioner, solusi terbaik, tingkatkan, empower | Kata benda dan kata kerja biasa |
| Em dash berantai, elipsis `...`, tanda seru beruntun | Koma, titik, atau satu tanda seru |
| Tombol "Lanjut", "Submit", "OK" | Kata kerja yang menyebut akibatnya: "Simpan", "Mulai", "Main lagi" |
| Nama tombol berubah di tengah alur | Satu nama dari awal sampai akhir |
| Galat "Terjadi kesalahan" | Apa yang gagal dan langkah berikutnya |
| Angka, kutipan, logo, atau testimoni karangan | Data nyata, atau tidak ditampilkan |
| Teks contoh `lorem ipsum` atau "Jane Doe" | Isi nyata dari dokumen, atau kosongkan dengan jujur |
| Campuran bahasa Inggris dan Indonesia | Satu bahasa: Indonesia |
| Panggilan "Yuk, semangat!" berulang | Satu kalimat, sekali |

## 6. Khusus aplikasi anak dan Al-Qur'an

| Pola | Ganti dengan |
| --- | --- |
| Ayat dikarang atau dilengkapi dari ingatan model | Ambil dari API, simpan sebagai fixture (NFR-13) |
| Kaligrafi sebagai hiasan latar | Ayat hanya sebagai isi, bukan ornamen |
| Maskot atau ilustrasi SVG buatan sendiri | Ikon sederhana, atau tanpa ilustrasi |
| Konfeti, bintang, dan emoji di setiap jawaban benar | Satu umpan balik yang konsisten |
| Bahasa bayi ("Adik hebat sekali ya!") | Bahasa ramah tetapi dewasa: "Benar" |
| Huruf kecil dan tombol rapat | 48 px area sentuh, 28 px teks Arab, jarak lega |
| Warna saja untuk benar dan salah | Ikon, kata, dan warna |
| Hitung mundur dan papan peringkat | Tanpa keduanya (BR-09, BR-12) |
| Tombol penting di tepi bawah layar | Beri jarak dari tepi dan safe area |
| Efek suara menimpa bacaan ayat | Suara hanya saat pengguna meminta |

## 7. Khusus dashboard admin

| Pola | Ganti dengan |
| --- | --- |
| Kartu statistik besar tanpa tindakan | Tabel yang bisa disaring |
| Grafik donat, radar, atau gauge | Angka dan bar sederhana |
| Warna status tanpa label | Label teks di samping warna |
| Hapus langsung tanpa konfirmasi | Dialog yang menyebut nama dan akibatnya |
| Angka tanpa satuan atau periode | "Akurasi 72%, 14 hari terakhir" |
| Filter berupa ikon tanpa teks | Chip dengan label |

## 8. Pemindaian

Pemindai bawaan (keluar dengan kode 1 kalau ada FAIL):

```bash
node .claude/skills/vibe-coding-desain/scripts/antislop.mjs src
```

Pemeriksaan manual tambahan:

```bash
rg -n -P "transition:\s*all|linear-gradient|radial-gradient|backdrop-filter" src
rg -n -P "#(?:000|000000|fff|ffffff)\b" src
rg -n -P "font-family:[^;]*(Inter|Roboto|Poppins|Lato|Open Sans)" src
rg -n -P "text-transform:\s*uppercase" src
rg -n -P "[\x{1F300}-\x{1FAFF}\x{2600}-\x{27BF}]" src
rg -n -P "letter-spacing" src
```

Pengecualian yang sah ditandai di baris yang sama:

```css
background: #000; /* antislop-ok: panel pratinjau audio, bukan permukaan halaman */
```

Gunakan pengecualian sesedikit mungkin, dan hanya dengan alasan yang bisa dibaca orang lain.

## 9. Format laporan review

Satu tabel, satu baris per temuan. Tanpa pembukaan.

| Sebelum | Sesudah | Alasan |
| --- | --- | --- |
| `transition: all 300ms` | `transition: transform 180ms var(--ease-keluar)` | Sebut properti; `all` memicu animasi tak perlu |
| `box-shadow` di setiap kartu | `border: var(--garis-rambut)` | Empat kartu berbayang saling bersaing |
| `#fff` di atas biru | `var(--biru-tinta)` | Putih murni menyilaukan di layar HP |
| `text-transform: uppercase` pada label | `font-size: var(--teks-sm)` | Kapital berspasi adalah tanda template |
| `duration: 400` pada dropdown | `180ms` | Terasa lambat untuk kontrol yang sering dipakai |
| `<div onClick>` | `<button>` | Navigasi keyboard dan pembaca layar |

## 10. Tujuh pertanyaan sebelum menyerahkan

1. Kalau judul dan logo diganti, apakah halaman ini masih bisa menjadi milik produk lain?
2. Apa satu hal yang akan diingat orang setelah menutup halaman?
3. Berapa warna aksen yang terlihat di layar ini?
4. Apakah setiap animasi punya alasan selain "supaya hidup"?
5. Apakah teksnya bisa dipahami anak berusia 8 tahun?
6. Apakah semua angka, ayat, dan nama berasal dari sumber nyata?
7. Apa yang bisa dihapus tanpa kehilangan makna?

Kalau jawaban nomor 1 adalah "ya", desainnya belum jadi.
