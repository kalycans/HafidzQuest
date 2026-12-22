# Arah Visual: Halaman & Lentera

> **Status 21 Desember 2026:** kontrak visual yang berlaku ada di `docs/design.md`. Berkas ini adalah arah cadangan dan rujukan anatomi komponen. Kalau `docs/design.md` ada, `docs/design.md` menang; jangan memakai token di bawah untuk menimpanya.

Kontrak desain cadangan HafidzQuest. Dibaca sebelum menyentuh tampilan. Kalau pengguna menentukan arah lain, arah pengguna menang; perbarui berkas ini, jangan membuat berkas baru.

## 1. Konsep

Dua benda nyata menjadi sumber bentuk:

- **Halaman mushaf**: kertas gading, tinta biru malam, garis bingkai tipis, tanda rub' (۞), nomor ayat di dalam lingkaran bergaris ganda.
- **Lentera**: satu titik cahaya kunyit untuk progres dan perayaan. Dipakai hemat, supaya saat menyala benar-benar terasa.

Kalimat posisi: *latihan mengaji yang terasa seperti membuka halaman, bukan seperti mengerjakan formulir.*

Yang diingat orang setelah menutup aplikasi: panel ayat dengan bingkai ganda, dan lentera yang menyala di akhir sesi.

## 2. Tiga arah yang ditolak

Jangan kembali ke salah satunya, meskipun terlihat aman.

| Arah | Kenapa ditolak |
| --- | --- |
| Hijau emas, siluet masjid, pola arabesque di latar | Klise "aplikasi Islami". Tidak membedakan HafidzQuest dari aplikasi lain, dan terasa dewasa untuk anak TK |
| Krem, serif kontras tinggi, aksen terakota | Default paling umum hasil model. Terlihat seperti portofolio desainer, bukan game anak |
| Ungu-biru, kartu kaca, gradien menyala, maskot 3D | Bahasa SaaS dan aplikasi gamifikasi generik. Cepat basi dan berat di ponsel kelas bawah |

## 3. Token

Semua warna dan font lewat token. Tidak ada nilai literal di komponen.

```css
:root {
  /* kertas dan tinta */
  --kertas: #f4efe2;
  --kertas-naik: #fcf9f1;
  --tinta: #1a2338;
  --tinta-lembut: #5b6478;
  --garis: #d9d2be;

  /* aksen */
  --lentera: #e9a81c;
  --lentera-tinta: #3b2a06;
  --biru: #2b5aa0;
  --biru-tinta: #f7faff;

  /* status */
  --benar: #2c7a5b;
  --benar-lembut: #e2f0e8;
  --salah: #a8402f;
  --salah-lembut: #f7e4df;

  /* tipografi */
  --font-arab: "KFGQPC Uthmanic Hafs", "Amiri Quran", "Scheherazade New", serif;
  --font-display: "Gabarito", "Plus Jakarta Sans", sans-serif;
  --font-ui: "Plus Jakarta Sans", system-ui, sans-serif;
  --teks-xs: 0.75rem;
  --teks-sm: 0.875rem;
  --teks-md: 1rem;
  --teks-lg: 1.125rem;
  --teks-xl: 1.375rem;
  --teks-2xl: 1.75rem;
  --teks-3xl: 2.25rem;
  --teks-4xl: 3rem;
  --arab-md: 1.75rem;
  --arab-lg: 2.125rem;

  /* ruang */
  --sp-1: 4px;
  --sp-2: 8px;
  --sp-3: 12px;
  --sp-4: 16px;
  --sp-5: 24px;
  --sp-6: 32px;
  --sp-7: 48px;
  --sp-8: 64px;
  --sp-9: 96px;

  /* bentuk */
  --radius-chip: 4px;
  --radius-kontrol: 10px;
  --radius-panel: 14px;
  --radius-pil: 999px;
  --garis-rambut: 1px solid var(--garis);
  --bayangan-naik: 0 12px 32px -12px rgb(26 35 56 / 0.28);

  /* gerak */
  --cepat: 120ms;
  --sedang: 180ms;
  --lambat: 240ms;
  --ease-keluar: cubic-bezier(0.23, 1, 0.32, 1);
  --ease-masuk-keluar: cubic-bezier(0.77, 0, 0.175, 1);
}
```

Catatan warna:

- Krem dipakai karena kertas memang bahan mushaf, bukan karena itu default model. Pasangannya sans dan biru, bukan serif dan terakota.
- `--lentera` hanya untuk lentera, sorotan progres, dan satu aksen per layar. Jangan untuk tombol utama.
- Tombol utama memakai `--biru`. Teks di atasnya `--biru-tinta`.
- Benar dan salah tidak pernah hanya warna. Selalu ikon + kata + warna.
- Jangan menambah warna kelima. Kalau butuh nuansa, ubah kecerahan token yang ada.

## 4. Tipografi

| Peran | Font | Ukuran | Catatan |
| --- | --- | --- | --- |
| Ayat soal | `--font-arab` | `--arab-md`, naik ke `--arab-lg` di 768 px | line-height 2.1, `letter-spacing: 0` |
| Pilihan jawaban | `--font-arab` | `--arab-md` (NFR-04) | maksimal 2 baris, lalu elipsis; audio memutar lengkap |
| Judul halaman | `--font-display` 700 | `--teks-2xl` / `--teks-3xl` | `text-wrap: balance` |
| Angka skor | `--font-display` 700 | `--teks-4xl` | `font-variant-numeric: tabular-nums` |
| Instruksi | `--font-ui` 500 | `--teks-md` | satu baris, tanpa titik dua di akhir |
| Label dan meta | `--font-ui` 500 | `--teks-sm` | sentence case, tanpa spasi huruf |
| Isi tabel | `--font-ui` 400 | `--teks-sm` | angka rata kanan, tabular |

Aturan:

- Maksimal dua keluarga Latin. Font Arab tidak dihitung.
- Tanpa huruf kapital semua untuk label, navigasi, atau tombol.
- Tanpa satu kata miring di dalam judul.
- Panjang baris teks Latin maksimal 70 karakter.
- Huruf Arab tidak boleh diberi `letter-spacing`, `text-transform`, atau `font-feature-settings` yang memotong harakat.
- `font-display: swap`, dan preload hanya untuk font Arab.

## 5. Ruang, bentuk, bayangan

- Skala ruang hanya dari `--sp-*`. Jarak antar tombol jawaban `--sp-3`, padding panel `--sp-5`, jarak antar bagian `--sp-7`.
- Radius berbeda menurut peran: chip 4, kontrol 10, panel 14, pil 999. Jangan satu radius untuk semua.
- Bayangan hanya untuk dialog dan bloom lentera. Panel memakai garis rambut.
- Lebar isi: 640 px untuk permainan, 1120 px untuk admin. Di atas 1440 px, gutter yang melebar, bukan kolom yang bertambah.
- Tanpa `100vw`. `overflow-x: clip` pada `html` dan `body`.
- `minmax(0, 1fr)` untuk kolom bergambar, `overflow-wrap: break-word` untuk judul.

## 6. Gerak

| Kejadian | Durasi | Easing |
| --- | --- | --- |
| Tekan tombol | 120 ms | `--ease-keluar` |
| Umpan balik jawaban | 180 ms | `--ease-keluar` |
| Ganti soal | 240 ms | `--ease-masuk-keluar` |
| Lentera menyala | 400 ms, sekali | `--ease-keluar` |

- Hanya `transform` dan `opacity` yang dianimasikan.
- Umpan balik benar: garis dan isi berubah, ikon centang muncul, skala 1.01 saat dilepas.
- Umpan balik salah: geser 2 px ke kiri lalu kembali, 160 ms, sekali. Bukan getar terus-menerus.
- Satu momen perayaan per sesi: lentera menyala di layar hasil.
- `@media (prefers-reduced-motion: reduce)` mematikan bloom dan geser; keadaan akhir langsung terlihat.
- Jangan menganimasikan aksi yang dipicu keyboard dan terjadi ratusan kali.

## 7. Komponen inti

### PanelAyat

Satu-satunya tempat bingkai ganda.

```
┌─ 1px --garis, radius 14 ──────────────┐
│  ┌─ 1px --garis, inset 6px ─────────┐ │
│  │ (12)  وَٱلنَّجْمِ إِذَا هَوَىٰ        │ │
│  │                        [ dengar ] │ │
│  └───────────────────────────────────┘ │
└────────────────────────────────────────┘
```

- Latar `--kertas-naik`, padding `--sp-5`.
- Nomor ayat dalam lingkaran 28 px bergaris ganda, hanya kalau label boleh tampil (FR-27).
- Mode tantangan: nomor dan nama surat disembunyikan, bingkai tetap.
- Jangan dipakai untuk kartu mode, statistik, atau ringkasan.

### TombolJawaban

Grid `28px 1fr 48px`, min-height 56 px, padding `--sp-2 --sp-3`, radius `--radius-kontrol`.

| Keadaan | Garis | Isi | Tanda |
| --- | --- | --- | --- |
| Diam | `--garis` | `--kertas-naik` | tidak ada |
| Hover | `--tinta` | `--kertas-naik` | tidak ada |
| Aktif | `--tinta` | `--kertas` | turun 1 px |
| Fokus | `--biru`, 2 px, offset 2 | tidak berubah | terlihat langsung |
| Terpilih | `--biru` | campuran `--biru` 6% | tidak ada |
| Benar | `--benar` | `--benar-lembut` | centang + "Benar" |
| Salah | `--salah` | `--salah-lembut` | silang + "Belum tepat" |
| Nonaktif | `--garis` | `--kertas` | opacity 0,6 + `disabled` + `not-allowed` |

- Lebar garis tidak berubah antar keadaan.
- Keycap A/B/C/D: 28 × 28, radius 4, `--font-display` 14, satu huruf.
- Tombol dengar 48 × 48 di kolom ketiga, `aria-label="Dengar pilihan A"`. Klik dengar tidak memilih jawaban.
- Teks Arab rata kanan, `dir="rtl"`, minimal 28 px. Kalau tidak muat, potong dua baris dan andalkan audio, jangan kecilkan font.

### LenteraProgres

- 10 soal: sepuluh lentera 20 px. 20, 30, 50 soal: segmen garis 4 px ditambah satu lentera di ujung.
- Nyala: isi `--lentera`, garis `--lentera-tinta`, bloom halus.
- Selalu disertai teks "3 dari 10" untuk pembaca layar (`role="progressbar"`).

### BarisHasil

Nomor, label `QS. An-Naba': 12`, teks Arab dua baris, tombol dengar. Dipisah garis rambut, tanpa kartu.

### TabelAdmin

- Header lengket, garis rambut, tanpa zebra.
- Angka rata kanan dan tabular.
- Filter berupa chip sentence case, bukan tombol kapital.
- Hapus dan reset PIN lewat dialog yang menyebut nama santri.

## 8. Tata letak per halaman

| Kode | Satu hal yang diingat | Jangan |
| --- | --- | --- |
| H-01 Landing | Satu panel ayat nyata dan tombol "Mulai latihan" | Hero tiga fitur, angka palsu, testimoni, mockup ponsel |
| H-02 Jenis santri | Dua pilihan besar: punya akun, main tanpa akun | Form panjang, centang tersembunyi, teks hukum kecil |
| H-03 Beranda | Lentera hari ini dan "Lanjutkan sesi" | Enam menu, grafik, sapaan bertele-tele |
| H-04 Mode | Tiga mode dengan contoh soal asli satu baris | Ikon generik tanpa contoh, kartu seragam |
| H-05 Rentang | Daftar porsi dengan cakupan surat dan ayat nyata | Slider tanpa label, angka tanpa arti |
| H-06 Permainan | Panel ayat dan empat tombol | Timer, konfeti, iklan, tombol penting di tepi bawah |
| H-07 Hasil | Skor besar, ayat yang salah, lentera menyala | Papan peringkat, lencana palsu |
| H-08 Profil | Identitas, jenis, hapus atau keluar dengan konfirmasi | Pengaturan yang tidak ada |
| H-09 Login admin | Satu kolom, galat di bawah kolom | Ilustrasi besar, teks promosi |
| H-10 Dashboard | Tabel dan sepuluh ayat tersering salah | Kartu statistik besar, pustaka grafik |
| H-11 Detail santri | Ringkasan dan akurasi per surat sebagai bar sederhana | Radar chart, donat, gauge |
| H-12 Kelola santri | Tabel dan dialog | Form inline berderet |

Wireframe H-06:

```
┌──────────────────────────────────┐
│ ←   Sambung Ayat          3/10   │
├──────────────────────────────────┤
│ ● ● ● ○ ○ ○ ○ ○ ○ ○              │
│                                  │
│ ┌──────────────────────────────┐ │
│ │ (12)                         │ │
│ │      وَٱلنَّجْمِ إِذَا هَوَىٰ      │ │
│ │                     [ dengar ]│ │
│ └──────────────────────────────┘ │
│                                  │
│ Pilih ayat berikutnya            │
│ ┌──────────────────────────────┐ │
│ │ A  وَٱلضُّحَىٰ …          [ ♪ ]│ │
│ └──────────────────────────────┘ │
│ ┌──────────────────────────────┐ │
│ │ B  …                      [ ♪ ]│ │
│ └──────────────────────────────┘ │
└──────────────────────────────────┘
```

## 9. Contoh teks

| Jangan | Pakai |
| --- | --- |
| Selamat datang di HafidzQuest, teman setia muraja'ahmu! | Mau latihan apa hari ini? |
| Silakan pilih jawaban yang menurut Anda paling tepat | Pilih ayat berikutnya |
| Jawaban Anda salah | Belum tepat. Jawaban benar ditandai. |
| Terjadi kesalahan yang tidak terduga | Hasil belum tersimpan. Coba lagi saat online. |
| Benar! 🎉 Hebat sekali! | Benar |
| Apakah Anda yakin ingin menghapus? | Hapus profil Rizky? Data latihannya ikut terhapus. |
| Loading... | Menyiapkan soal… |
| Submit | Simpan |

Aturan tambahan: satu tombol satu kata kerja, istilah sama sepanjang alur, tanpa tanda seru beruntun, tanpa campuran bahasa Inggris.

## 10. Menambah aturan

Format satu baris, tegas, dengan alasan:

```md
- **Tombol jawaban tidak pernah memakai bayangan.** Alasan: jawaban harus terbaca sebagai satu daftar, bukan empat kartu bersaing.
  <!-- 2026-12-21: "kartunya kebanyakan, jadikan satu daftar saja" -->
```

Hanya aturan yang diminta atau disetujui pengguna. Perbarui bagian yang sesuai, jangan menumpuk aturan baru di akhir berkas.
