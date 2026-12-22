# PRD: HafidzQuest

| Atribut | Isi |
| --- | --- |
| Versi | 0.6 (draf): peran Admin, santri umum dan santri Genqupa |
| Tanggal | 21 Desember 2026 |
| Status | Menunggu validasi guru tahfidz |
| Dokumen terkait | `01-project-brief.md`, `02-research.md` |

**Daftar isi:** 1. Product Overview · 2. Problem Statement · 3. Goals · 4. Target Users · 5. User Roles · 6. Features · 7. Functional Requirements · 8. Non-Functional Requirements · 9. Business Rules · 10. Limitations · 11. Acceptance Criteria · 12. Pertanyaan Terbuka

---

## 1. Product Overview

HafidzQuest adalah game web berbasis PWA untuk muraja'ah hafalan Al-Qur'an. Anak menjawab soal pilihan ganda bertuliskan Arab lewat tiga mode wajib: **Sambung Ayat**, **Sambung Surat**, dan **Tebak Nama Surat**. Ada dua jenis santri: **Santri Genqupa** (masuk dengan akun dari admin) dan **Santri Umum/guest** (tanpa akun, cukup membuat username). Tiap anak memilih mode dan rentang hafalan (level) sesuai progresnya. **Admin** mengelola sistem dan memantau progres semua santri.

**Nilai utama:** latihan singkat yang menyenangkan bagi anak, dan data yang bisa ditindaklanjuti oleh admin.

## 2. Problem Statement

| ID | Masalah | Dampak |
| --- | --- | --- |
| P-01 | Muraja'ah rutin terhenti saat liburan | Hafalan berisiko melemah |
| P-02 | Pengulangan tanpa variasi membosankan | Anak enggan berlatih |
| P-03 | Orang tua belum tentu bisa mengoreksi | Kesalahan tidak ketahuan |
| P-04 | Latihan di rumah tidak terpantau | Bimbingan setelah libur tidak terarah |

> Masalah di atas masih asumsi dan perlu divalidasi lewat wawancara.

## 3. Goals

| ID | Tujuan | Indikator (usulan) | Masalah |
| --- | --- | --- | --- |
| G-01 | Anak berlatih rutin | 70% peserta berlatih minimal 4 hari per minggu | P-01, P-02 |
| G-02 | Hafalan menguat | Akurasi naik 15 poin persentase dari tes awal ke tes akhir | P-01, P-03 |
| G-03 | Admin mendapat gambaran progres | Admin membuka dashboard minimal 1 kali per minggu | P-04 |

**Bukan tujuan:** menggantikan setoran langsung, menilai tajwid, atau mengajarkan hafalan baru dari nol.

## 4. Target Users

| Segmen | Karakteristik | Kebutuhan |
| --- | --- | --- |
| Anak tahfidz (TK-SMP, sekitar 3-15 tahun) | Kemampuan baca Arab beragam; anak TK bisa jadi belum lancar membaca | Audio, tombol besar, instruksi singkat, rasa berprestasi |
| Admin (pengelola, menggantikan peran guru) | Mengelola sistem dan memantau santri | Rekap cepat, tahu ayat yang lemah |
| Orang tua | Menyediakan perangkat dan mendampingi | Kepastian anak berlatih, data anak aman |

## 5. User Roles

| Hak akses | Santri Genqupa | Santri Umum (guest) | Admin |
| --- | --- | --- | --- |
| Cara masuk | Username + PIN dari admin | Buat username, tanpa akun | Email + kata sandi |
| Bermain dan memilih rentang | Ya | Ya | Tidak |
| Melihat hasil | Miliknya sendiri | Miliknya sendiri | Semua santri |
| Mengubah hasil | Tidak | Tidak | Tidak |
| Membuat akun santri dan reset PIN | Tidak | Tidak | Ya |
| Menghapus data di server | Lewat permintaan ke admin | Profilnya sendiri | Ya |

Orang tua tidak punya role terpisah. Mereka memberi persetujuan di perangkat (santri umum) atau kepada pengelola saat pendaftaran (santri Genqupa).

## 6. Features

| ID | Fitur | Prioritas | Rilis |
| --- | --- | --- | --- |
| F-01 | Login admin | Must | MVP |
| F-02 | Santri umum: username di perangkat, tanpa akun | Must | MVP |
| F-03 | Santri Genqupa: akun dibuat admin | Must | MVP |
| F-04 | Pemilih rentang hafalan: Juz 30 dan Juz 1-29 | Must | MVP |
| F-05 | Mode Sambung Ayat | Must | MVP |
| F-06 | Mode Sambung Surat | Must | MVP |
| F-15 | Mode Tebak Nama Surat | Must | MVP |
| F-07 | Audio ayat | Must | MVP |
| F-08 | Skor dan lentera harian | Should | MVP |
| F-09 | Dashboard admin: progres dan kelola santri | Must | MVP |
| F-10 | Offline dan sinkronisasi | Should | MVP |
| F-11 | Pengulangan ayat salah | Should | Tahap 2 |
| F-12 | Peta petualangan | Could | Tahap 2 |
| F-13 | Jebakan Mirip | Could | Tahap 3 |

### Tiga mode permainan

| Mode | Soal | Jawaban | Catatan tampilan |
| --- | --- | --- | --- |
| Sambung Ayat | Satu ayat acak dari awal atau tengah surat | Ayat selanjutnya, 3-4 pilihan | Label seperti `QS. An-Naba': 12`; disembunyikan di mode tantangan |
| Sambung Surat | Ayat terakhir, atau 2 ayat terakhir, suatu surat | Ayat pertama surat berikutnya, 3-4 pilihan | Melatih urutan surat |
| Tebak Nama Surat | Potongan ayat acak | Nama surat, 3-4 pilihan | Setelah benar, tampil jumlah ayat surat itu |

### Level: rentang hafalan

Semua rentang bisa langsung dipilih, tanpa syarat buka.

**Kategori A: Juz 30**

| Pilihan | Cakupan |
| --- | --- |
| 1/8 Juz 30 | 1 rub' terakhir, dihitung dari An-Nas ke belakang |
| 1/4 Juz 30 | 2 rub' terakhir |
| 1/2 Awal | An-Naba' s.d. Al-Insyiqaq (78-84) |
| 1/2 Akhir | Al-Buruj s.d. An-Nas (85-114), pilihan utama pemula |
| Full | An-Naba' s.d. An-Nas (78-114) |

Pilihan 1/2 dibagi menurut surat. Pembagian hizb mushaf berbeda: [hizb 59 berakhir di At-Tariq dan hizb 60 mulai dari Al-A'la](https://wikiwand.com/en/Hizb).

**Kategori B: Juz 1-29** (anak memilih nomor juz, lalu porsinya)

| Pilihan | Cakupan |
| --- | --- |
| 1/8 Juz Awal | Rub' 1 |
| 1/4 Juz Awal | Rub' 1-2 |
| 1/2 Juz Awal | Hizb pertama (rub' 1-4) |
| Full Juz | Seluruh ayat dalam juz |

### User stories utama

- Sebagai **santri umum**, aku ingin bermain hanya dengan membuat username supaya tidak ribet.
- Sebagai **santri Genqupa**, aku ingin masuk dengan akunku supaya progresku tersimpan atas namaku.
- Sebagai **anak**, aku ingin memilih mode dan rentang hafalan supaya latihannya sesuai progresku.
- Sebagai **admin**, aku ingin melihat progres santri supaya bimbingan lebih terarah.

### Alur utama

```
Santri Umum    : Persetujuan orang tua → Buat username → Pilih mode → Pilih rentang → Pilih jumlah soal → Soal acak → Hasil
Santri Genqupa : Login username + PIN → Pilih mode → Pilih rentang → Pilih jumlah soal → Soal acak → Hasil
Admin          : Login → Kelola santri → Lihat progres
```

## 7. Functional Requirements

### Profil dan akun
| ID | Persyaratan |
| --- | --- |
| FR-01 | Admin dapat masuk dengan email dan kata sandi serta mengatur ulang kata sandi. Tidak ada pendaftaran admin mandiri. |
| FR-02 | Santri umum membuat username (3-30 karakter) lalu langsung bermain tanpa akun. Username boleh sama; sistem membedakannya dengan ID. |
| FR-03 | Satu perangkat dapat menyimpan beberapa profil santri. |
| FR-04 | Sebelum username santri umum dibuat, sistem menjelaskan bahwa data latihan dapat dilihat admin dan meminta persetujuan orang tua. |
| FR-05 | Admin dapat membuat, menonaktifkan, dan menghapus akun santri Genqupa serta mengatur ulang PIN. |
| FR-06 | Santri Genqupa masuk dengan username unik dan PIN 6 digit, dan dapat keluar dari perangkat. |

### Rentang hafalan
| ID | Persyaratan |
| --- | --- |
| FR-07 | Anak memilih Juz 30 atau Juz 1-29, lalu porsi rentangnya. |
| FR-08 | Sistem mengingat mode dan rentang terakhir tiap anak; mode yang tidak bisa dimainkan pada suatu rentang dinonaktifkan dengan penjelasan. |

### Permainan
| ID | Persyaratan |
| --- | --- |
| FR-09 | Sebelum bermain, anak memilih jumlah soal: 10 (default), 20, 30, atau 50. |
| FR-30 | Sistem membuat bank soal 50-70 soal untuk tiap mode dan rentang. |
| FR-31 | Tiap sesi mengambil soal dan urutan secara acak dari bank, tanpa soal berulang dalam satu sesi. |
| FR-10 | Sambung Ayat menampilkan satu ayat dan pilihan lanjutannya. |
| FR-11 | Sambung Surat menampilkan 1-2 ayat terakhir suatu surat dan pilihan ayat pertama surat berikutnya. |
| FR-25 | Tebak Nama Surat menampilkan potongan ayat dan pilihan nama surat; setelah benar, tampil jumlah ayatnya. |
| FR-26 | Jumlah pilihan bisa diatur 3 atau 4 (default 4). |
| FR-27 | Mode tantangan menyembunyikan label surat dan nomor ayat sampai soal dijawab. |
| FR-12 | Posisi jawaban benar diacak pada setiap soal. |
| FR-13 | Sistem menandai jawaban benar atau salah segera setelah dipilih dan menunjukkan jawaban yang benar. |
| FR-14 | Anak dapat memutar audio ayat jawaban setelah menjawab. |
| FR-28 | Anak dapat memutar audio soal dan tiap pilihan ayat sebelum menjawab. |
| FR-29 | Santri umum dapat menghapus profilnya; data di perangkat dan server ikut terhapus. Admin dapat menghapus data santri mana pun. |
| FR-15 | Layar hasil menampilkan skor, daftar ayat yang salah, dan tombol main lagi. |
| FR-16 | Sesi yang terputus dapat dilanjutkan pada perangkat yang sama. |

### Progres dan dashboard
| ID | Persyaratan |
| --- | --- |
| FR-17 | Sistem menyimpan tiap jawaban: murid, mode, ayat, pilihan, benar/salah, dan waktu. |
| FR-18 | Lentera harian menyala setelah anak menyelesaikan minimal satu sesi. |
| FR-19 | Dashboard admin menampilkan per santri: jenis santri, hasil per mode dan rentang, hari aktif, jumlah sesi, akurasi per surat, dan terakhir bermain. |
| FR-20 | Dashboard menampilkan 10 ayat yang paling sering salah, per santri atau per jenis santri. |
| FR-21 | Admin dapat mencari username dan menyaring data menurut jenis santri, rentang tanggal, dan mode. |

### Offline
| ID | Persyaratan |
| --- | --- |
| FR-22 | Teks dan audio untuk rentang yang dipilih dapat diunduh ke perangkat. |
| FR-23 | Anak dapat bermain tanpa internet setelah materi terunduh. |
| FR-24 | Hasil yang dibuat offline terkirim otomatis saat aplikasi dibuka dalam keadaan online. |

## 8. Non-Functional Requirements

| ID | Kategori | Standar |
| --- | --- | --- |
| NFR-01 | Performa | Halaman awal tampil dalam 3 detik pada jaringan 4G dan ponsel kelas menengah bawah. |
| NFR-02 | Performa | Umpan balik jawaban muncul dalam 200 ms. |
| NFR-03 | Kompatibilitas | Chrome, Edge, dan Safari dua versi terbaru; lebar layar mulai 360 px. |
| NFR-04 | Usability | Area sentuh minimal 48 × 48 px; teks Arab minimal 28 px. |
| NFR-05 | Usability | Anak dapat memulai sesi dalam maksimal 3 ketukan dari halaman utama. |
| NFR-06 | Aksesibilitas | Kontras teks minimal 4,5:1; status benar/salah tidak hanya dibedakan warna. |
| NFR-07 | Keamanan | Seluruh akses lewat HTTPS. |
| NFR-08 | Keamanan | Row Level Security: santri hanya mengakses datanya sendiri; admin membaca semua. |
| NFR-09 | Keamanan | Percobaan login admin dan santri Genqupa dibatasi (5 kali, jeda 5 menit). |
| NFR-10 | Privasi | Data dikirim ke server hanya setelah ada persetujuan orang tua; hanya username dan data latihan, tanpa iklan atau pelacak. |
| NFR-11 | Privasi | Pemrosesan data anak mengikuti UU No. 27 Tahun 2022 tentang PDP, termasuk persetujuan orang tua/wali. |
| NFR-12 | Keandalan | Sinkronisasi ulang tidak boleh menghasilkan data ganda. |
| NFR-13 | Integritas konten | Teks ayat identik dengan sumber; tidak diketik ulang atau dibuat AI. |
| NFR-14 | Maintainability | Akses API Al-Qur'an dibungkus satu modul agar penyedia mudah diganti. |

## 9. Business Rules

| ID | Aturan |
| --- | --- |
| BR-01 | Teks dan terjemahan bersumber dari EQuran.id API v2; audio per ayat dari EveryAyah dengan qari Khalifah Al Tunaiji; glyph dan font ayat memakai QPC V2 Font; metadata juz/rub' dari Al Quran Cloud. |
| BR-17 | Data latihan disimpan di server sampai pengguna menghapus profil atau akunnya. |
| BR-18 | Jika kandidat soal kurang dari 50, bank memakai semua yang ada, dan pilihan jumlah yang melebihinya dinonaktifkan. Jika kurang dari 10, sesi memakai semuanya. |
| BR-19 | Setelah semua soal di bank pernah muncul, bank diperbarui dengan mengutamakan ayat yang belum pernah keluar. |
| BR-02 | Sambung Ayat tidak memakai ayat terakhir surat; itu wilayah Sambung Surat. |
| BR-03 | Pengecoh diambil dari rentang yang dipilih, diutamakan surat yang sama; jika kurang, dari rentang terdekat. |
| BR-04 | Pengecoh tidak boleh memiliki teks yang sama dengan jawaban benar. |
| BR-05 | Ayat yang muncul persis di lebih dari satu tempat tidak dipakai di Tebak Nama Surat, atau di Sambung Ayat mode tantangan. |
| BR-06 | Basmalah pembuka tidak dipakai sebagai soal atau pilihan; An-Naml ayat 30 bukan basmalah pembuka. |
| BR-07 | Akurasi = jawaban benar pada percobaan pertama ÷ jumlah soal dijawab. |
| BR-08 | Skor: 10 poin per jawaban benar; jawaban salah tidak mengurangi poin. |
| BR-09 | Tidak ada batas waktu menjawab. |
| BR-10 | Satu "hari aktif" mengikuti zona waktu perangkat anak. |
| BR-11 | Anak mendapat 1 hari jeda per minggu tanpa memutus rangkaian lentera. |
| BR-12 | Tidak ada papan peringkat individu yang terlihat oleh murid lain. |
| BR-13 | Batas rub\' dan hizb diambil dari metadata mushaf, tidak diketik manual. |
| BR-14 | An-Nas tidak dipakai sebagai soal Sambung Surat. Surat berikutnya boleh berada di luar rentang. |
| BR-16 | Sambung Surat hanya aktif jika rentang memuat akhir surat. Tebak Nama Surat hanya aktif jika rentang memuat minimal 2 surat. |
| BR-15 | Admin tidak dapat mengubah hasil latihan. |

## 10. Limitations

- Di Juz 1-29, rentang yang berada di dalam satu surat panjang tidak bisa memakai Sambung Surat dan Tebak Nama Surat.
- Pilihan ganda menguji kemampuan mengenali, bukan melafalkan.
- Tidak ada penilaian tajwid atau pengenalan suara.
- Login pertama santri Genqupa, unduhan pertama, dan dashboard membutuhkan internet.
- Santri umum yang menghapus data browser kehilangan profilnya; data lama tetap di server sampai dihapus admin.
- Username santri umum tidak diverifikasi, sehingga admin tidak bisa memastikan identitas pemainnya.
- Ketersediaan data bergantung pada API pihak ketiga.
- Penilaian dilakukan di perangkat agar bisa offline, sehingga hasil tidak dirancang untuk ujian resmi.
- Antarmuka hanya Bahasa Indonesia.
- Tidak ada aplikasi native di toko aplikasi.

## 11. Acceptance Criteria

| ID | Fitur | Given | When | Then |
| --- | --- | --- | --- | --- |
| AC-01 | F-02 | Pengguna umum baru dan orang tua setuju | Membuat username | Bisa langsung bermain tanpa akun |
| AC-02 | F-03 | Akun Genqupa dibuat admin dan perangkat online | Santri memasukkan username dan PIN | Beranda tampil dengan profilnya |
| AC-03 | F-03 | PIN salah atau akun nonaktif | Santri mencoba masuk | Pesan kesalahan tampil dan tidak ada data yang terbuka |
| AC-04 | F-04 | Anak memilih Juz dan porsi | Sesi dimulai | Semua soal berasal dari rentang itu |
| AC-05 | F-05 | Rentang dipilih | Anak memulai Sambung Ayat | Tiap soal punya 3-4 pilihan berbeda dengan tepat 1 benar |
| AC-06 | F-05 | Soal Sambung Ayat dibuat | Sistem memilih ayat | Ayat terakhir surat tidak pernah terpilih |
| AC-07 | F-15 | Rentang memuat minimal 2 surat | Anak menjawab benar di Tebak Nama Surat | Jumlah ayat surat tampil |
| AC-15 | F-06 | Rentang memuat akhir surat | Anak memulai Sambung Surat | Jawaban benar adalah ayat pertama surat berikutnya, tanpa basmalah |
| AC-16 | F-06 | Rentang tidak memuat akhir surat | Anak membuka pilihan mode | Sambung Surat nonaktif dengan penjelasan |
| AC-08 | F-05, F-06, F-15 | Anak menjawab salah | Pilihan diketuk | Jawaban benar ditandai dengan ikon dan warna, skor tidak berkurang |
| AC-09 | F-07 | Soal sudah dijawab | Anak mengetuk tombol audio | Ayat yang benar diputar |
| AC-17 | F-07 | Soal belum dijawab | Anak mengetuk audio soal atau pilihan | Ayat diputar tanpa memilih jawaban |
| AC-18 | F-02 | Profil santri umum punya data di server | Orang tua mengonfirmasi hapus profil | Data hilang dari perangkat dan dashboard; jika offline, penghapusan server dijalankan saat online |
| AC-19 | F-04 | Bank berisi minimal 20 soal | Anak memilih 20 soal | Sesi berisi tepat 20 soal tanpa pengulangan |
| AC-20 | F-04 | Soal tersedia hanya 14 | Anak membuka pilihan jumlah | 20, 30, dan 50 nonaktif |
| AC-10 | F-08 | Lentera hari ini padam | Anak menyelesaikan satu sesi | Lentera menyala dan skor tersimpan |
| AC-11 | F-09 | Santri umum atau Genqupa sudah berlatih | Admin membuka dashboard | Santri tampil dengan jenisnya; angka sesuai data jawaban menurut BR-07 |
| AC-12 | F-09 | Pengguna bukan admin | Meminta data santri lain | Akses ditolak |
| AC-13 | F-10 | Materi terunduh | Internet dimatikan | Kedua mode tetap bisa dimainkan |
| AC-14 | F-10 | Ada jawaban offline | Koneksi kembali | Data muncul di dashboard admin tepat satu kali |

**Kriteria rilis MVP:** seluruh AC lulus, tidak ada bug kritis, dan guru tahfidz menyetujui tampilan teks ayat.

## 12. Keputusan dan Pertanyaan Terbuka

| Topik | Keputusan |
| --- | --- |
| Usia pengguna | TK sampai SMP, sekitar 3-15 tahun |
| Pembagian 1/2 Juz 30 | Per surat |
| 1/8 dan 1/4 "dari awal" | Tidak diperlukan |
| Qari | Khalifah Al Tunaiji (EveryAyah 64 kbps) |
| Font ayat | QPC V2 Font (KFGQPC, per halaman mushaf) |
| Penyimpanan data | Sampai pengguna menghapus akun atau profilnya |

**Masih terbuka:**

1. Apakah anak usia TK cukup terbantu dengan audio, atau perlu didampingi orang tua? Perlu diuji langsung.
2. Apakah santri Genqupa perlu fitur tambahan dibanding santri umum (kelompok, target hafalan)? Saat ini fitur bermainnya sama.
