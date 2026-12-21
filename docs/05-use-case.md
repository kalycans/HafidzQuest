# Use Case: HafidzQuest

Mengacu pada `03-prd.md` dan `04-user-flow.md`.

## 1. Aktor

| Aktor | Peran |
| --- | --- |
| Santri Genqupa | Bermain dengan akun dari admin |
| Santri Umum | Bermain sebagai guest dengan username |
| Orang Tua | Memberi persetujuan dan menghapus profil guest |
| Admin | Mengelola sistem dan memantau progres |
| API Al-Qur'an | Sistem luar penyedia teks dan audio |

## 2. Use Case Diagram

```mermaid
flowchart LR
    G["👤 Santri Genqupa"]
    U["👤 Santri Umum"]
    Ortu["👤 Orang Tua"]
    Admin["👤 Admin"]
    API["🔌 API Al-Qur'an"]

    subgraph HQ["Sistem HafidzQuest"]
        U1(["UC-01 Buat username guest"])
        U2(["UC-02 Pilih mode, rentang, dan jumlah soal"])
        U3(["UC-03 Mainkan kuis"])
        U4(["UC-04 Putar audio ayat"])
        U5(["UC-05 Lihat hasil dan lentera"])
        U6(["UC-06 Beri persetujuan"])
        U7(["UC-07 Login santri Genqupa"])
        U8(["UC-08 Hapus profil guest"])
        U9(["UC-09 Login admin"])
        U10(["UC-10 Kelola akun santri"])
        U11(["UC-11 Pantau perkembangan"])
        U12(["UC-12 Hapus data santri"])
        U13(["UC-13 Ambil teks dan audio"])
    end

    G --- U2
    G --- U3
    G --- U4
    G --- U5
    G --- U7
    U --- U1
    U --- U2
    U --- U3
    U --- U4
    U --- U5
    Ortu --- U6
    Ortu --- U8
    Admin --- U9
    Admin --- U10
    Admin --- U11
    Admin --- U12
    U13 --- API
    U1 -. include .-> U6
    U3 -. include .-> U13
    U4 -. include .-> U13
```

### Versi PlantUML (notasi UML, untuk laporan)

```plantuml
@startuml
left to right direction
actor "Santri Genqupa" as G
actor "Santri Umum" as U
actor "Orang Tua" as Ortu
actor Admin
actor "API Al-Qur'an" as API

rectangle HafidzQuest {
  usecase "Buat username guest" as U1
  usecase "Pilih mode, rentang, dan jumlah soal" as U2
  usecase "Mainkan kuis" as U3
  usecase "Putar audio ayat" as U4
  usecase "Lihat hasil dan lentera" as U5
  usecase "Beri persetujuan" as U6
  usecase "Login santri Genqupa" as U7
  usecase "Hapus profil guest" as U8
  usecase "Login admin" as U9
  usecase "Kelola akun santri" as U10
  usecase "Pantau perkembangan" as U11
  usecase "Hapus data santri" as U12
  usecase "Ambil teks dan audio" as U13
}

G -- U2
G -- U3
G -- U4
G -- U5
G -- U7
U -- U1
U -- U2
U -- U3
U -- U4
U -- U5
Ortu -- U6
Ortu -- U8
Admin -- U9
Admin -- U10
Admin -- U11
Admin -- U12
U13 -- API
U1 ..> U6 : <<include>>
U3 ..> U13 : <<include>>
U4 ..> U13 : <<include>>
@enduml
```

## 3. Spesifikasi Use Case Utama

### UC-03 Mainkan Kuis
| Bagian | Isi |
| --- | --- |
| Aktor | Santri Genqupa, Santri Umum |
| Prakondisi | Sudah login atau punya username; mode, rentang, dan jumlah soal sudah dipilih; materi tersedia |
| Alur utama | 1. Sistem mengambil soal acak dari bank soal. 2. Santri memilih jawaban. 3. Sistem menandai benar atau salah. 4. Diulang sampai soal habis. 5. Sistem menampilkan hasil. |
| Alur alternatif | Sesi terputus: bisa dilanjutkan di perangkat yang sama |
| Alur gagal | Offline dan materi belum diunduh: tampil pesan untuk mengunduh |
| Pascakondisi | Jawaban tersimpan; lentera harian menyala |

### UC-01 Buat Username Guest
| Bagian | Isi |
| --- | --- |
| Aktor | Santri Umum (bersama Orang Tua) |
| Prakondisi | Aplikasi terbuka |
| Alur utama | 1. Pilih Santri Umum. 2. Orang tua membaca penjelasan dan menyetujui. 3. Isi username. 4. Beranda tampil. |
| Alur alternatif | Offline: profil dibuat di perangkat, dikirim saat online |
| Alur gagal | Tidak setuju: profil tidak dibuat |
| Pascakondisi | Profil guest dapat dipantau admin setelah tersinkron |

### UC-07 Login Santri Genqupa
| Bagian | Isi |
| --- | --- |
| Aktor | Santri Genqupa |
| Prakondisi | Akun sudah dibuat admin; perangkat online untuk login pertama |
| Alur utama | 1. Masukkan username dan PIN. 2. Sistem memvalidasi. 3. Beranda tampil. |
| Alur gagal | PIN salah atau akun nonaktif: ditolak; 5 kali gagal: jeda 5 menit |
| Pascakondisi | Sesi latihan tercatat atas nama santri |

### UC-10 Kelola Akun Santri
| Bagian | Isi |
| --- | --- |
| Aktor | Admin |
| Prakondisi | Admin sudah login |
| Alur utama | 1. Buka Kelola Santri. 2. Tambah santri dengan username dan PIN, atau pilih santri untuk reset PIN atau nonaktifkan. |
| Alur gagal | Username sudah dipakai: sistem meminta username lain |
| Pascakondisi | Akun santri Genqupa diperbarui |

### UC-11 Pantau Perkembangan
| Bagian | Isi |
| --- | --- |
| Aktor | Admin |
| Prakondisi | Admin sudah login |
| Alur utama | 1. Buka dashboard. 2. Saring jenis santri atau cari username. 3. Pilih santri. 4. Saring tanggal atau mode. 5. Lihat akurasi dan ayat yang sering salah. |
| Pascakondisi | Tidak ada data yang berubah |
