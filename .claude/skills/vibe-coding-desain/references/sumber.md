# Sumber

Skill ini disusun 21 Desember 2026 dari enam koleksi skill agent open source paling populer. Isinya adaptasi aturan dan cara kerja, bukan salinan berkas. Teks ditulis ulang untuk HafidzQuest dan diterjemahkan ke Bahasa Indonesia.

| Sumber | Bintang | Lisensi | Yang diambil |
| --- | --- | --- | --- |
| [obra/superpowers](https://github.com/obra/superpowers) | ±340 rb | MIT | Alur kerja: cari tahu yang sebenarnya diinginkan, tulis rencana sebelum kode, uji dulu, verifikasi sebelum menyatakan selesai |
| [anthropics/skills](https://github.com/anthropics/skills), skill `frontend-design` | ±210 rb | Per berkas, lihat `LICENSE.txt` | Daftar "tanda halaman buatan model", dua lintasan (rencana lalu kritik), satu aksen per halaman, aturan penulisan teks antarmuka |
| [Nutlope/hallmark](https://github.com/Nutlope/hallmark) | ±72 rb | MIT | Lantai terlarang: eyebrow, label kapital, kartu dalam kartu, `transition: all`, emoji sebagai ikon, metrik karangan, gradien, font default |
| [emilkowalski/skill](https://github.com/emilkowalski/skill) | ±67 rb | MIT | Kerangka keputusan animasi (frekuensi, tujuan, easing, durasi), format review Sebelum/Sesudah/Alasan, kebiasaan mencatat koreksi rasa |
| [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills), skill `web-design-guidelines` | ±36 rb | MIT | Aturan aksesibilitas, fokus, form, animasi, area sentuh, safe area, penanganan konten panjang, anti-pola |
| [pbakaus/impeccable](https://github.com/pbakaus/impeccable) | populer | Apache 2.0 | Mode permukaan (Persuade, Operate, Read, Experience), "brief menang", lantai kualitas, pemeriksaan akhir |

## Yang diadaptasi

- **Hallmark** menyebut daftarnya "The Floor". Di sini menjadi bagian 4 pada `SKILL.md` dan seluruh `antislop.md`.
- **frontend-design** menyebut kebiasaan model sebagai "traits". Di sini menjadi tabel per pola, bukan paragraf.
- **Emil** memakai tabel Sebelum/Sesudah/Alasan. Format itu dipakai apa adanya karena paling cepat dibaca.
- **superpowers** menekankan satu hal: jangan menyatakan selesai tanpa bukti. Karena itu ada daftar periksa dan kewajiban menjalankan tes serta build.
- **impeccable** membedakan permukaan "Persuade" dan "Operate". Di HafidzQuest, H-01 sampai H-08 adalah Persuade dan Experience, H-09 sampai H-12 adalah Operate.

## Yang tidak diambil

- Tema undian, pustaka foto, dan `sloplint` penuh dari Hallmark. Terlalu berat untuk proyek ini; pemindai di sini hanya regex.
- CLI dan MCP dari impeccable.
- Aturan khusus halaman pemasaran (hero 1280 × 800, 80 kata per layar, footer). Tidak relevan untuk aplikasi anak.

## Kalau memperbarui

Periksa sumber aslinya sebelum menambah aturan baru. Jangan menyalin berkas utuh: ambil aturan yang berlaku untuk HafidzQuest, lalu tulis ulang dalam Bahasa Indonesia dengan contoh dari proyek ini.

Lisensi sumber mengizinkan pemakaian dan modifikasi (MIT dan Apache 2.0). Berkas ini bukan pengganti lisensi aslinya.
