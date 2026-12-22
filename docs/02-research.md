# Research & Reference: HafidzQuest

Disusun 21 Desember 2026. Informasi aplikasi diambil dari deskripsi toko aplikasi dan dokumentasi publik; aplikasinya **belum dicoba langsung**.

## Ringkasan

- Sambung ayat dan tebak surat **sudah ada** di aplikasi lain, jadi mode permainan saja belum cukup sebagai pembeda.
- Peluang HafidzQuest (hipotesis): gabungan **santri Genqupa dan umum + pantauan admin + Bahasa Indonesia + PWA ramah anak**. Kombinasi ini belum saya temukan dalam pencarian singkat ini.
- Usulan API: **EQuran.id** sebagai sumber utama, **Al Quran Cloud** sebagai cadangan.

## 1. Aplikasi Sejenis

| Aplikasi | Fitur yang relevan | Kelebihan | Kekurangan untuk kebutuhan kita (analisis) |
| --- | --- | --- | --- |
| [Quran Memory Game](https://apps.apple.com/us/app/-/id6744272650) | Tebak surat, ayat berikutnya, ayat sebelumnya, tantangan harian | Mode paling mirip dengan ide kita | Deskripsi tidak menyebut dashboard guru |
| [Quran Quiz](https://apps.apple.com/app/id6790435986) | Kuis pilihan ganda, duel 1 lawan 1, papan peringkat; ada versi web dan Bahasa Indonesia | Gratis, bisa dibuka di browser | Fokus kompetisi, belum tentu cocok untuk anak |
| [Itqan Ayah](https://apps.apple.com/app/id6468956692) | 6 jenis kuis, pengulangan berjarak, streak | Variasi latihan banyak | Ayat berikutnya/sebelumnya berbayar; kuis memakai batas waktu; hanya iPhone |
| [Tarteel](https://apps.apple.com/app/id1391009396) | AI mendeteksi kesalahan bacaan, riwayat kesalahan | Menguji hafalan lisan, bukan hanya pilihan ganda | Deteksi kesalahan berbayar; fitur suara butuh internet stabil |
| [NOOR](https://apps.apple.com/app/id6739999507) | Peta petualangan, hafalan terstruktur untuk usia 5-14 | Referensi gamifikasi anak | Ada pembelian dalam aplikasi |
| [Sabaq](https://apps.apple.com/app/id1568365115) | Guru mencatat progres, orang tua memantau | Referensi dashboard | Khusus sekolah yang terdaftar; bukan game |
| [QuranRecord](https://apps.apple.com/ca/app/quranrecord/id6751930130) | Kelas, guru, catatan hafalan, kehadiran | Referensi struktur data sekolah | Pencatatan manual, bukan latihan |

Penelitian lokal juga sudah pernah membuat game serupa, misalnya [game hafalan untuk siswa SDIT](https://mail.jsi.stikom-bali.ac.id/index.php/jsi/article/download/295/190) dan [game tebak kata awal ayat](https://ejournal.upi.edu/index.php/JATIKOM/article/download/33195/pdf). Berguna untuk tinjauan pustaka.

## 2. Referensi Fitur

| Fitur | Terinspirasi dari | Prioritas |
| --- | --- | --- |
| Sambung Ayat dan Tebak Surat | Quran Memory Game | Wajib (MVP) |
| Akun santri dan progres | Sabaq, QuranRecord | Wajib (MVP) |
| Audio ayat setelah menjawab | Tarteel (audio untuk penguatan) | Wajib (MVP) |
| Riwayat ayat yang sering salah | Tarteel | Tahap 2 |
| Pengulangan berjarak | Itqan Ayah | Tahap 2 |
| Peta petualangan | NOOR | Tahap 2 |

Yang sengaja dihindari: batas waktu ketat dan papan peringkat individu, supaya anak tidak tertekan.

## 3. Referensi UI/UX

Sumber:
- [Google: Designing engaging apps for kids](https://developers.google.com/building-for-kids/designing-engaging-apps)
- [Nielsen Norman Group: kemampuan fisik anak](https://www.nngroup.com/articles/children-ux-physical-development/)
- [Smashing Magazine: designing for children](https://smashingmagazine.com/2024/02/practical-guide-design-children)

Penerapan di HafidzQuest:
- Tombol jawaban besar, satu kolom, jarak antar tombol lega.
- Cukup ketuk; hindari gestur rumit.
- Setiap jawaban diberi respons visual dan suara.
- Hindari meletakkan tombol penting di tepi bawah.
- Teks Arab besar, rata kanan-ke-kiri, dengan jarak baris longgar.
- Rancang juga untuk orang tua dan admin, bukan hanya anak.
- Uji ke beberapa anak sebelum desain dikunci.

## 4. API yang Mungkin Digunakan

| API | Isi | Kelebihan | Kekurangan |
| --- | --- | --- | --- |
| [EQuran.id v2](https://equran.id/apidev/v2) | Teks Arab, Latin, terjemahan Indonesia, audio per ayat (6 qari) | Berbahasa Indonesia, struktur sederhana | Diambil per surat |
| [Al Quran Cloud](https://alquran.cloud/api) | Teks, terjemahan, audio; bisa per juz | Tanpa API key | Terjemahan dan audio dipilih lewat edisi terpisah |
| [Quran Foundation](https://api-docs.quran.foundation/docs/quickstart/) | Teks, audio, tafsir, data per kata | Lengkap dan terdokumentasi | Perlu OAuth2 dan backend |
| [quran-api (gadingnst)](https://github.com/gadingnst/quran-api) | Teks, terjemahan, tafsir, audio | Bisa di-host sendiri | Server publiknya dibatasi ketat |

Endpoint utama:

```
GET https://equran.id/api/v2/surat          # daftar surat
GET https://equran.id/api/v2/surat/{nomor}  # ayat dan audio
GET https://api.alquran.cloud/v1/juz/30/quran-uthmani
```

Juz 30 mencakup surat 78-114, jadi MVP cukup mengunduh 37 surat lalu menyimpannya di perangkat.

## 5. Dokumentasi Teknologi

| Kebutuhan | Pilihan | Dokumentasi |
| --- | --- | --- |
| Frontend | React + Vite | react.dev, vite.dev |
| PWA dan offline | vite-plugin-pwa (Workbox) | [GitHub](https://github.com/vite-pwa/vite-plugin-pwa) |
| Simpanan lokal | IndexedDB | developer.mozilla.org |
| Login, database | Supabase (aktifkan Row Level Security) | supabase.com/docs |
| Font Arab | QPC V2 Font (KFGQPC), 604 halaman | [Quran Foundation](https://verses.quran.foundation/) |

PWA butuh HTTPS agar service worker berjalan.

## 6. Yang Masih Harus Diverifikasi

- [ ] Coba langsung 2-3 aplikasi pembanding dan ambil tangkapan layar.
- [ ] Baca syarat penggunaan EQuran.id dan Al Quran Cloud.
- [ ] Cek apakah basmalah menempel pada ayat pertama di API yang dipilih.
- [ ] Minta guru tahfidz memeriksa tampilan teks dan font.
- [ ] Wawancara singkat admin, guru tahfidz, orang tua, dan anak.
