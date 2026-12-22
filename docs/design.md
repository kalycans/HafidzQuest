# UI/UX Design: HafidzQuest

Gaya: latar putih, garis tepi tipis gelap, kartu bertumpuk yang sedikit miring, pengait antarkartu, dan aksen teal, kuning, koral. Gambar dan foto dari referensi tidak dipakai.

## 1. Sitemap

```mermaid
flowchart TD
    L["H-01 Landing"] --> P["H-02 Login santri / username"]
    L --> A["H-09 Login Admin"]
    P --> B["H-03 Beranda"]
    B --> M["H-04 Mode"] --> R["H-05 Rentang dan jumlah soal"] --> Q["H-06 Permainan"] --> H["H-07 Hasil"]
    B --> PR["H-08 Profil"]
    A --> D["H-10 Dashboard"]
    D --> DT["H-11 Detail Santri"]
    D --> K["H-12 Kelola Santri"]
```

## 2. Wireframe

Baris atas `09-ui-ux-design.svg`: H-01, H-03, H-06, H-07, H-10. Halaman lain memakai pola yang sama.

## 3. Design System

### Warna

| Token | Hex | Penggunaan |
| --- | --- | --- |
| `ink` | #1F1F29 | Teks dan garis |
| `white` | #FFFFFF | Latar dan kartu |
| `teal` | #4DB3AC | Aksi utama, navigasi, kartu soal |
| `yellow` | #FFD93D | Menu aktif, progres, sorotan |
| `coral` | #F4918F | Tombol kembali, penanda huruf |
| `mint` | #E3F4F2 | Kartu dan jawaban benar |
| `pink` | #FDE7E7 | Kartu pendukung, jawaban salah |

Teks selalu `ink`, termasuk di atas teal, supaya kontras cukup. Benar dan salah ditandai ✓ atau ✕, tidak hanya warna.

### Typography

Antarmuka: **Nunito Sans**. Ayat: **QPC V2 Font (KFGQPC)** per halaman mushaf, arah kanan ke kiri.

| Gaya | Ukuran / tinggi baris | Bobot |
| --- | --- | --- |
| Skor | 72 / 80 | 800 |
| Display | 28 / 36 | 800 |
| Judul | 23 / 30 | 800 |
| Isi | 15 / 22 | 400 |
| Keterangan | 13 / 18 | 400 |
| Ayat | minimal 28 / 56 | 400 |

Ayat diambil dari API, tidak diketik ulang.

### Spacing

Skala 4, 8, 12, 16, 24, 32. Margin layar 24. Radius: input 14, kartu 18, tombol pil 26. Garis 1,5 px.

### Button

| Jenis | Tampilan |
| --- | --- |
| Primary | Pil teal |
| Secondary | Pil kuning |
| Tertiary | Pil putih, garis putus-putus |
| Kembali | Lingkaran koral 44 px (area sentuh 48 px) |

Tinggi 52 px. Ditekan: turun 2 px. Fokus: garis luar 3 px `ink`. Nonaktif: opasitas 40% disertai alasan.

### Input

Tinggi 48 px, radius 14, label di atas kolom. Valid: ikon ✓. Error: latar `pink`, ikon ✕, dan pesan, misalnya "PIN salah. Coba lagi."

### Card

- Kartu bertumpuk: lapisan belakang bergeser 7 px.
- Kartu mode: miring 1 derajat, label "Latihan", dihubungkan pengait.
- Kartu soal: ayat di bidang teal dengan tombol audio.
- Pilihan jawaban: penanda huruf di kanan mengikuti arah baca Arab.

Kemiringan hanya untuk hiasan kartu mode. Tabel, input, dan pilihan jawaban tetap tegak.

### Navigation

- Santri: bar bawah teal berbentuk pil; menu aktif berlatar kuning. Disembunyikan saat bermain.
- Admin: sidebar teal.

### Responsive layout

| Lebar | Santri | Admin |
| --- | --- | --- |
| 360-599 px | 1 kolom, margin 24 (16 di 360) | Menu lipat, tabel menjadi kartu |
| 600-1023 px | Kolom maksimal 560, di tengah | Menu lipat, statistik 3 kolom |
| 1024 px ke atas | Kolom maksimal 560 | Sidebar 200, konten fleksibel |

Layar pendek digulir; tombol tidak dikecilkan.

## 4. High-Fidelity Design

Baris bawah berkas SVG. Ponsel 390 × 844, admin 1100 × 844. Angka dan nama hanya contoh.

## 5. Prototype

| Dari | Ketuk | Ke |
| --- | --- | --- |
| H-01 | Santri Genqupa / Umum | H-03 |
| H-03 | Kartu Sambung Ayat | H-06 |
| H-06 | Lanjut (contoh soal terakhir) | H-07 |
| H-07 | Main lagi | H-06 |
| H-07 | Selesai | H-03 |
| H-01 | Login admin | H-10 |
| H-10 | Keluar | H-01 |

Contoh ini melewati H-02, H-04, H-05, dan H-09.

## Membuat `09-ui-ux-design.fig`

1. Seret `09-ui-ux-design.svg` ke file desain Figma yang baru.
2. Pasang font Nunito Sans jika diminta.
3. Ubah tiap grup layar menjadi Frame, lalu sambungkan di tab Prototype sesuai tabel.
4. Pilih **File → Save local copy**.
