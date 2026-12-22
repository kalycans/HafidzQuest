# User Flow: HafidzQuest

Alur perpindahan halaman, mengikuti `03-prd.md`. Santri umum tidak perlu akun; login hanya untuk santri Genqupa dan admin.

## Daftar Halaman

| Kode | Halaman | Pengguna |
| --- | --- | --- |
| H-01 | Landing Page | Semua |
| H-02 | Pilih Jenis Santri dan Profil | Santri |
| H-03 | Beranda | Santri |
| H-04 | Pilih Mode | Santri |
| H-05 | Pilih Rentang Hafalan | Santri |
| H-06 | Permainan | Santri |
| H-07 | Hasil | Santri |
| H-08 | Profil | Santri, orang tua |
| H-09 | Login Admin | Admin |
| H-10 | Dashboard Admin | Admin |
| H-11 | Detail Santri | Admin |
| H-12 | Kelola Santri Genqupa | Admin |

## 1. Alur Umum

```mermaid
flowchart TD
    A["Landing Page"] --> B{"Masuk sebagai?"}
    B -->|Santri Genqupa| C["Login username + PIN"]
    B -->|Santri Umum| D["Persetujuan orang tua<br/>lalu buat atau pilih username"]
    B -->|Admin| F["Login Admin"]
    C --> E["Beranda"]
    D --> E
    F --> G["Dashboard Admin"]
```

## 2. Alur Santri: Bermain

```mermaid
flowchart TD
    E["Beranda"]
    E --> F["Pilih Mode<br/>Sambung Ayat / Sambung Surat / Tebak Nama Surat"]
    F --> G{"Kategori?"}
    G -->|Juz 30| H["Pilih porsi<br/>1/8, 1/4, 1/2 awal, 1/2 akhir, full"]
    G -->|Juz 1-29| I["Pilih nomor juz lalu porsi<br/>1/8, 1/4, 1/2, full"]
    H --> Q["Pilih jumlah soal<br/>10, 20, 30, atau 50"]
    I --> Q
    Q --> R["Ambil soal acak<br/>dari bank soal"]
    R --> J["Permainan"]
    J --> K["Pilih jawaban"]
    K --> L["Tampil benar atau salah<br/>+ audio ayat"]
    L --> M{"Soal habis?"}
    M -->|Belum| J
    M -->|Sudah| N["Hasil<br/>skor, ayat yang salah, lentera menyala"]
    N -->|Main lagi, soal diacak ulang| R
    N -->|Ganti mode| F
    N -->|Selesai| E
```

Catatan:
- Bank soal berisi 50-70 soal per mode dan rentang. Jika soal yang tersedia lebih sedikit, pilihan jumlah yang tidak cukup dinonaktifkan.
- Audio soal dan pilihan bisa diputar sebelum menjawab.
- Rentang yang tidak cocok dengan mode terpilih dinonaktifkan dan diberi penjelasan.
- Sesi yang terputus bisa dilanjutkan dari Beranda.

## 3. Alur Profil

```mermaid
flowchart TD
    A["Beranda"] --> B["Profil"]
    B --> C{"Jenis santri?"}
    C -->|Genqupa| D["Keluar akun"]
    C -->|Umum| E{"Hapus profil?"}
    E -->|Batal| B
    E -->|Ya| F["Data dihapus"]
    D --> G["Landing Page"]
    F --> G
```

## 4. Alur Admin

```mermaid
flowchart TD
    A["Landing Page"] --> B["Login Admin"]
    B --> C{"Berhasil?"}
    C -->|Tidak| D["Pesan kesalahan / reset kata sandi"]
    D --> B
    C -->|Ya| E["Dashboard Admin<br/>semua santri"]
    E -->|Cari atau saring| E
    E -->|Pilih santri| F["Detail Santri<br/>hasil per mode dan rentang"]
    F --> E
    E -->|Kelola| G["Tambah, nonaktifkan, hapus,<br/>atau reset PIN"]
    G --> E
    E -->|Keluar| A
```

## 5. Kondisi Offline

```mermaid
flowchart TD
    A["Buka aplikasi"] --> B{"Online?"}
    B -->|Ya| C["Kirim hasil yang tertunda"]
    B -->|Tidak| D{"Sudah punya profil dan materi?"}
    D -->|Ya| E["Bermain offline<br/>hasil disimpan di perangkat"]
    D -->|Tidak| F["Pesan: sambungkan internet"]
    C --> G["Beranda"]
    E --> G
```
