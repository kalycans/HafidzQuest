# Database Design: HafidzQuest

Database: PostgreSQL (Supabase). Mengacu pada `03-prd.md` dan `06-system-architecture.md`.

## 1. Prinsip Rancangan

- Server menyimpan data santri umum dan Genqupa setelah ada persetujuan orang tua.
- Teks ayat **tidak** disimpan di database; diambil dari API dan disimpan di perangkat.
- Skor, akurasi, dan lentera **dihitung** dari data jawaban, tidak disimpan ganda.
- ID sesi dan jawaban dibuat di perangkat agar sinkronisasi ulang tidak menggandakan data.

## 2. Entity

| Entity | Fungsi |
| --- | --- |
| `auth_users` | Akun bawaan Supabase (admin, santri Genqupa, dan akun anonim perangkat) |
| `admins` | Profil admin |
| `santri` | Profil santri Genqupa dan umum |
| `surahs` | Data acuan 114 surat |
| `sessions` | Satu permainan yang selesai |
| `answers` | Jawaban per soal |

## 3. ERD

```mermaid
erDiagram
    auth_users ||--o| admins : "menjadi"
    auth_users ||--o{ santri : "memiliki"
    santri ||--o{ sessions : "memainkan"
    sessions ||--|{ answers : "berisi"
    surahs ||--o{ answers : "ditanyakan"

    auth_users {
        uuid id PK
    }
    admins {
        uuid id PK, FK
        varchar full_name
        timestamptz created_at
    }
    santri {
        uuid id PK
        uuid owner_id FK
        varchar username
        text type
        boolean is_active
        timestamptz consent_at
        timestamptz created_at
    }
    surahs {
        smallint number PK
        varchar name_latin
        smallint ayah_count
    }
    sessions {
        uuid id PK
        uuid santri_id FK
        text mode
        text category
        smallint juz_number
        text portion
        smallint option_count
        smallint question_count
        boolean is_challenge
        timestamptz finished_at
        date local_date
        timestamptz synced_at
    }
    answers {
        uuid id PK
        uuid session_id FK
        smallint question_no
        smallint surah_number FK
        smallint ayah_number
        smallint selected_surah
        smallint selected_ayah
        boolean is_correct
        timestamptz answered_at
    }
```

## 4. Relationship

| Relasi | Kardinalitas | Jika induk dihapus |
| --- | --- | --- |
| `auth_users` ke `admins` | 1 ke 0..1 | Profil admin ikut terhapus |
| `auth_users` ke `santri` | 1 ke banyak (guest: satu perangkat bisa beberapa; Genqupa: satu) | Profil santri ikut terhapus |
| `santri` ke `sessions` | 1 ke banyak | Ikut terhapus |
| `sessions` ke `answers` | 1 ke 1..banyak | Ikut terhapus |
| `surahs` ke `answers` | 1 ke banyak | Ditolak |

## 5. Data Dictionary

PK = Primary Key, FK = Foreign Key, UK = Unique.

### `admins`
| Kolom | Tipe | Null | Key | Keterangan |
| --- | --- | --- | --- | --- |
| id | uuid | Tidak | PK, FK `auth.users.id` | Sama dengan ID akun |
| full_name | varchar(80) | Tidak | | Nama admin |
| created_at | timestamptz | Tidak | | Default `now()` |

### `santri`
| Kolom | Tipe | Null | Key | Keterangan |
| --- | --- | --- | --- | --- |
| id | uuid | Tidak | PK | Guest: dibuat di perangkat |
| owner_id | uuid | Tidak | FK `auth.users.id` | Akun Genqupa atau akun anonim |
| username | varchar(30) | Tidak | UK khusus `genqupa` | 3-30 karakter |
| type | text | Tidak | | `genqupa` atau `umum` |
| is_active | boolean | Tidak | | Default `true` |
| consent_at | timestamptz | Tidak | | Waktu persetujuan orang tua |
| created_at | timestamptz | Tidak | | Default `now()` |

### `surahs`
| Kolom | Tipe | Null | Key | Keterangan |
| --- | --- | --- | --- | --- |
| number | smallint | Tidak | PK | 1-114 |
| name_latin | varchar(40) | Tidak | | Contoh: An-Naba' |
| ayah_count | smallint | Tidak | | Jumlah ayat |

### `sessions`
| Kolom | Tipe | Null | Key | Keterangan |
| --- | --- | --- | --- | --- |
| id | uuid | Tidak | PK | Dibuat di perangkat |
| santri_id | uuid | Tidak | FK `santri.id` | |
| mode | text | Tidak | | `sambung_ayat`, `sambung_surat`, `tebak_surat` |
| category | text | Tidak | | `juz30`, `juz_lain` |
| juz_number | smallint | Tidak | | 1-30; harus 30 jika `juz30` |
| portion | text | Tidak | | `full`, `surat:<awal>-<akhir>`; nilai lama `1/8`, `1/4`, `1/2_awal`, `1/2_akhir` tetap dibaca |
| option_count | smallint | Tidak | | 3 atau 4 |
| question_count | smallint | Tidak | | Jumlah soal sesi, 1-50 |
| is_challenge | boolean | Tidak | | Label disembunyikan |
| finished_at | timestamptz | Tidak | | Waktu selesai |
| local_date | date | Tidak | | Tanggal perangkat, untuk lentera (BR-10) |
| synced_at | timestamptz | Tidak | | Default `now()` |

Untuk Juz 1-29, `portion` baru memakai `full` atau `surat:<awal>-<akhir>`. Rentang surat memakai nomor surat utuh yang berada di juz terpilih; nilai porsi lama tetap diterima untuk data yang sudah tersimpan.

### `answers`
| Kolom | Tipe | Null | Key | Keterangan |
| --- | --- | --- | --- | --- |
| id | uuid | Tidak | PK | Dibuat di perangkat |
| session_id | uuid | Tidak | FK `sessions.id` | |
| question_no | smallint | Tidak | UK bersama `session_id` | 1 sampai `question_count` |
| surah_number | smallint | Tidak | FK `surahs.number` | Surat pada soal |
| ayah_number | smallint | Tidak | | Ayat pada soal |
| selected_surah | smallint | Tidak | | Surat dari pilihan anak |
| selected_ayah | smallint | Ya | | Kosong untuk Tebak Nama Surat |
| is_correct | boolean | Tidak | | |
| answered_at | timestamptz | Tidak | | |

## 6. Data Turunan

| Data | Cara hitung |
| --- | --- |
| Skor sesi | Jumlah jawaban benar × 10 |
| Akurasi per surat | Benar ÷ total jawaban, dikelompokkan per `surah_number` |
| Hari aktif | Jumlah `local_date` yang berbeda |
| 10 ayat tersulit | Jumlah jawaban salah per surat dan ayat, diambil 10 teratas |

## 7. Index

| Tabel | Index | Kegunaan |
| --- | --- | --- |
| `sessions` | (`santri_id`, `local_date`) | Filter dashboard |
| `santri` | unik `lower(username)` untuk `type = 'genqupa'` | Login dan cegah nama ganda |
| `santri` | (`type`, `username`) | Saring dan cari di dashboard |

## 8. Keamanan (Row Level Security)

| Tabel | Guest | Santri Genqupa | Admin |
| --- | --- | --- | --- |
| `santri` | Baca, buat, ubah, hapus miliknya (hanya `umum`) | Baca miliknya | Baca semua |
| `sessions`, `answers` | Tambah, baca, hapus miliknya | Tambah dan baca miliknya | Baca semua |
| `admins` | Tidak ada | Tidak ada | Baca dan ubah miliknya |
| `surahs` | Baca | Baca | Baca |

Ketentuan:
- Peran admin diperiksa dengan fungsi `is_admin()` (akun terdaftar di `admins`).
- Guest dikenali dari `is_anonymous = true` dan tidak boleh membuat atau mengubah profil menjadi `genqupa`.
- Jika `is_active = false`, data baru dari santri itu ditolak.
- Penambahan, perubahan, dan penghapusan akun santri Genqupa hanya lewat Edge Function khusus admin.

## 9. Penyimpanan di Perangkat (IndexedDB)

| Store | Isi |
| --- | --- |
| `profiles` | Profil santri, pilihan mode dan rentang terakhir |
| `surah_cache` | Teks ayat yang sudah diunduh |
| `question_banks` | Bank soal per profil, mode, dan rentang, serta soal yang sudah muncul |
| `local_sessions` | Riwayat dan sesi yang belum selesai |
| `outbox` | Data yang menunggu dikirim atau dihapus di server |
