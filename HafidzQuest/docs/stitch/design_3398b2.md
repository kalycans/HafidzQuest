# Design System — SongGuess “Sage Vinyl”

| | |
|---|---|
| **Dokumen** | `docs/design/design.md` |
| **Versi** | 1.0.0 |
| **Tanggal** | 8 Desember 2026 |
| **Status** | Arah visual berdasarkan referensi owner. **Menggantikan** baseline sementara “Neon Stage” |
| **Acuan produk** | `docs/prd.md` |
| **Acuan layar & prompt** | `docs/design/stitch-brief.md` |
| **Acuan visual** | Referensi gambar owner (nuansa playlist vinyl: cream, sage, editorial) |
| **Bukan** | Implementasi kode, spesifikasi API, atau design system lintas produk |

> **Cara membaca dokumen ini**
> `stitch-brief.md` mengatur **layar, elemen wajib, dan prompt**. Dokumen ini mengatur **tampilan**: token warna, tipografi, komponen, layout, motion, dan aturan aksesibilitas. Jika terjadi konflik visual, dokumen ini yang dipakai. Jika terjadi konflik aturan game atau copy, `docs/prd.md` yang dipakai.
>
> **Lingkup MVP tetap guest-only.** Game Selection bersifat future-ready; Login, Register, Profile, dan Leaderboard pasca-MVP; Credits dan Privacy adalah layar pendukung MVP. Desain tidak boleh menambah login wall, timer, pemilih difficulty manual, atau Admin Dashboard.

---

## 1. Ringkasan Arah Visual

**Nama arah:** **Sage Vinyl** — “sleeve notes di toko rekaman yang tenang”.

Karakter yang dituju:

- Hangat, analog, dan editorial; seperti sleeve album dan liner notes, bukan dashboard SaaS.
- Cream paper sebagai kanvas; sage/olive sebagai warna utama; charcoal hanya untuk vinyl dan teks tegas.
- Vinyl sebagai objek ikonik, bukan sekadar ilustrasi latar.
- Tipografi display serif yang tenang (Fraunces) berpadu UI sans yang bersih (Inter).
- Kartu berbentuk pill dengan thumbnail grayscale/duotone; label huruf kapital berjarak.
- Detail botani garis tipis dan tekstur kertas halus.
- Fokus tetap pada lagu, hint, jawaban, skor, dan progres. Ornamen tidak boleh mengalahkan konten.

**Yang tidak dituju:** neon, glow, gradient glossy, dashboard admin, kartu-kartu SaaS, tabel padat, ilustrasi kartun, atau suasana kasino/arcade.

---

## 2. Analisis Referensi Owner

Referensi dipakai sebagai **mood dan bahasa visual**, bukan untuk disalin mentah. Beberapa elemen tidak boleh masuk produk karena hak cipta dan aturan PRD.

| Elemen di referensi | Dipakai? | Adaptasi untuk SongGuess |
|---|---|---|
| Latar cream/kertas hangat | Ya | `paper #F4F1E1` sebagai latar utama |
| Kartu sage/olive | Ya | `sage-surface` untuk kartu, `sage-deep` untuk CTA |
| Teks olive gelap | Ya | `ink` untuk judul di atas sage; `body` untuk teks di atas paper |
| Display serif besar + nav kapital berjarak | Ya | Fraunces untuk display; Inter uppercase untuk label/nav |
| Vinyl besar terpotong di kiri | Ya | Hero Homepage dan panggung audio Game Play |
| Label vinyl berbentuk potret melingkar | Ya, dengan perubahan | Potret abstrak/geometris atau inisial; **bukan** foto orang nyata |
| Tombol play/pause kotak membulat | Ya | Kontrol audio 56×56 px, radius 16 px |
| Kartu playlist pill + thumbnail grayscale | Ya | Kartu langkah/riwayat/soal; thumbnail placeholder duotone |
| Kolom kutipan lirik di kanan | **Tidak** | Diganti dengan catatan hint, status soal, atau skor. **Jangan memakai lirik lagu** |
| Foto Park Jongseong dan foto artis lain | **Tidak** | Ganti dengan potret abstrak atau avatar pengguna |
| Cover album dan logo label | **Tidak** | Ganti dengan artwork abstrak milik sendiri |
| Foto bunga asli | Disesuaikan | Gunakan ilustrasi botani garis atau aset berlisensi |
| Nav “HOME / BIRTHDAY BOY / BLACK CAT / PLAYLIST” | Tidak literal | Nav produk: Beranda, Cara Main, Kredit, Privasi |
| Judul “PLAYLIST!” | Adaptasi | “TEBAK LAGUNYA!”, “SESI 02”, “DAFTAR SOAL” |
| Search pill di bawah | Ya | Input jawaban di Game Play |
| Garis lingkaran tipis dari vinyl | Ya | Ornamen penghubung antar-section, sangat halus |

**Batas hukum:** referensi hanya acuan suasana. Jangan menyalin foto, nama artis, lirik, cover album, logo label, atau layout persis. Semua mockup memakai data placeholder.

---

## 3. Prinsip Desain

1. **Editorial, bukan dashboard.** Setiap layar terasa seperti halaman sleeve atau liner notes, bukan panel admin.
2. **Vinyl sleeve, bukan neon stage.** Kekuatan datang dari komposisi, tekstur, dan tipografi; bukan glow.
3. **Media adalah sampul.** Di Game Play, vinyl/teks soal mendapat panggung terbesar; kontrol mengelilinginya.
4. **Satu pandangan, satu aksi.** Pemain selalu tahu soal ke berapa, skor, hint terpakai, dan langkah berikutnya.
5. **Hint transparan.** Penalti terlihat sebelum hint dibuka; hint yang sudah dibuka tidak bisa ditutup.
6. **Guest-first.** Tidak ada login wall. “Main sebagai guest” selalu terlihat sebagai jalur utama.
7. **Mobile satu tangan.** CTA dan input jawaban dalam jangkauan jempol; keyboard tidak menutup input.
8. **Aksesibel sejak desain.** Cream di atas sage tidak otomatis aman; kontras diuji, bukan diasumsikan.
9. **Legal by design.** Tanpa foto artis, cover asli, logo label, atau lirik. Placeholder abstrak dan atribusi jelas.
10. **Tenang tapi hidup.** Motion halus, seperti jarum menyentuh piringan; bukan animasi yang berebut perhatian.

---

## 4. Identitas Visual

### 4.1 Mood dan kata kunci

`warm` · `analog` · `curated` · `intimate` · `editorial` · `playful` · `premium` · `liner notes` · `record store` · `Sunday afternoon`

**Bukan:** `neon` · `cyber` · `SaaS` · `admin` · `casino` · `childish` · `glossy` · `gradient-heavy`.

### 4.2 Mode warna

**Keputusan untuk MVP: light-only “Sage Vinyl”.** Tidak ada toggle dark mode.

Alasan:

- Referensi owner adalah light/cream dan menjadi arah visual utama.
- Light-only mengurangi beban desain dan QA; fokus MVP adalah gameplay.
- Kontras dapat dijaga dengan token yang tegas.

Jika dark mode dibutuhkan setelah MVP, turunkan **“Night Vinyl”** dari token yang sama: latar `#1C1D18`, permukaan `#26271F`, teks `#F3EFDD`, aksen `#AEB795`, garis `#3B3D31`. Jangan mendesain dua tema paralel dari nol.

### 4.3 Palet warna

| Token | Hex | Pemakaian | Catatan kontras |
|---|---|---|---|
| `paper` | `#F4F1E1` | Latar utama aplikasi | Kanvas cream |
| `paper-deep` | `#E9E5D2` | Band section, hover, disabled surface | Pemisah lembut |
| `paper-card` | `#FAF7E8` | Form, modal, kartu elevasi | Lebih terang dari paper |
| `sage-light` | `#DDE0CB` | Baris terpilih, fill halus | Aman untuk `ink` |
| `sage-surface` | `#C3C9AE` | Kartu track, chip, panel hint | Gunakan `ink`/`body`, bukan cream |
| `sage-strong` | `#AEB795` | Kartu emphasis, thumbnail backdrop | Hanya `ink`; body gagal kontras |
| `sage-deep` | `#5E6650` | CTA utama, nav aktif, tombol | Teks `cream` aman |
| `sage-deeper` | `#4A5140` | Hover/pressed CTA | Teks `cream` |
| `ink` | `#34382C` | Judul, teks di atas sage, ikon | Kontras tinggi |
| `body` | `#4E5443` | Body text di atas paper | Teks utama |
| `muted` | `#626856` | Teks sekunder, metadata | Minimal 14 px |
| `cream` | `#FAF7E8` | Teks di atas `sage-deep`/`charcoal` | **Jangan** di atas sage terang |
| `line` | `#C6C8B2` | Border 1 px, divider | Non-teks |
| `charcoal` | `#1A1B16` | Vinyl, ikon tegas, overlay | Bukan latar utama |
| `ochre` | `#C9A86A` | Pita, stamp dekoratif | Hanya teks `ink` di atasnya |
| `success` | `#45603F` | Benar, skor positif | Disertai ikon + teks |
| `error` | `#8F4A40` | Salah, error | Disertai ikon + teks |
| `warning` | `#7A5A2C` | Media gagal, peringatan | Disertai ikon + teks |
| `focus` | `#34382C` | Ring fokus | 2 px + offset 2 px |

**Kontras terverifikasi (WCAG):**

| Pasangan | Rasio | Status |
|---|---:|---|
| `body` di `paper` | 6.93:1 | Lulus teks normal |
| `ink` di `paper` | 10.59:1 | Lulus |
| `muted` di `paper` | 5.10:1 | Lulus teks normal |
| `ink` di `sage-surface` | 7.03:1 | Lulus |
| `ink` di `sage-strong` | 5.72:1 | Lulus |
| `ink` di `ochre` | 5.32:1 | Lulus; dekoratif saja |
| `cream` di `sage-deep` | 5.59:1 | Lulus |
| `success` di `paper` | 6.18:1 | Lulus |
| `error` di `paper` | 5.75:1 | Lulus |
| `warning` di `paper` | 5.57:1 | Lulus |
| `cream` di `sage-surface` | 1.95:1 | **Gagal — dilarang** |
| `body` di `sage-strong` | 3.74:1 | **Gagal untuk teks normal** |
| `sage-deep` di `paper` | 4.10:1 | Hanya untuk teks besar/ikon |

**Aturan warna:**

- Sage adalah aksen utama; jangan memenuhi seluruh layar dengan sage.
- Status selalu memakai ikon + label, bukan warna saja.
- Jangan memakai cream untuk teks di atas sage terang.
- Jangan memakai `sage-deep` untuk paragraf kecil di atas paper.
- Warna status dipakai muted, bukan merah/hijau menyala.

### 4.4 Tipografi

| Peran | Font | Fallback | Berat |
|---|---|---|---|
| Display, judul, skor | **Fraunces** | Georgia, serif | 600, 700; italic 600 untuk catatan |
| Body, UI, label, tombol | **Inter** | system-ui, sans-serif | 400, 500, 600 |

**Skala tipe:**

| Token | Desktop | Mobile | Line-height | Pemakaian |
|---|---:|---:|---:|---|
| `display-xl` | 88 px | 56 px | 0.95 | Hero Homepage, skor besar |
| `display-l` | 64 px | 44 px | 1.00 | Judul layar utama |
| `h1` | 48 px | 36 px | 1.05 | Judul section |
| `h2` | 36 px | 28 px | 1.10 | Subjudul, hasil |
| `h3` | 24 px | 22 px | 1.20 | Judul kartu |
| `body-l` | 18 px | 17 px | 1.60 | Subcopy, hint panjang |
| `body` | 16 px | 16 px | 1.60 | Teks umum |
| `small` | 14 px | 14 px | 1.50 | Metadata, bantuan |
| `label` | 12 px | 11 px | 1.20 | Nav, eyebrow, status; tracking 0.14em; uppercase |
| `score` | 96 px | 64 px | 0.90 | Skor total; Fraunces tabular |
| `note` | 20 px | 18 px | 1.40 | Catatan/hint; Fraunces italic |

**Aturan tipografi:**

- Maksimal dua keluarga font. Jangan menambah font ketiga.
- Huruf kapital hanya untuk label pendek (maksimal 3 kata), bukan paragraf.
- Headline boleh sentence case; label selalu uppercase dengan tracking.
- Panjang baris body 60–70 karakter.
- Angka skor memakai Fraunces tabular; angka statistik kecil boleh Inter tabular.
- Jangan memakai font weight 300 untuk teks kecil di atas cream.
- Jangan menaruh teks panjang di atas artwork.

### 4.5 Logo dan wordmark

**Arah:** wordmark **SongGuess** dalam Fraunces SemiBold, dengan mark kecil berupa piringan hitam yang salah satu sisinya membentuk play. Mark dibuat dari bentuk geometris sederhana, bukan ilustrasi detail.

| Varian | Pemakaian | Ukuran minimum |
|---|---|---|
| Horizontal (mark + wordmark) | Header desktop, halaman kredit | 120 px lebar |
| Wordmark saja | Mobile, footer | 96 px lebar |
| Mark saja | Favicon, avatar, loading | 24 px |

**Aturan:**

- Warna mark: `ink` di paper, `cream` di sage-deep/charcoal.
- Clear space minimal setinggi huruf “S”.
- Jangan memberi gradient, glow, bayangan blur, atau rotasi.
- Jangan menaruh wordmark di atas foto/artwork sibuk tanpa scrim.

### 4.6 Citra, tekstur, dan ilustrasi

- **Foto/portrait:** grayscale atau duotone sage–ink; potret abstrak, siluet, atau objek (instrumen, piringan, tirai). **Bukan** foto artis asli.
- **Thumbnail kartu:** 64–72 px, radius 12 px, grayscale/duotone, border 1 px `line`.
- **Botani:** ilustrasi garis tipis (daun, bunga), satu warna `sage-deep` atau `ink`; boleh di sudut, footer, empty state. Jangan memakai foto bunga berhak cipta tanpa lisensi.
- **Tekstur kertas:** noise halus 2–4% opacity, hanya di latar; jangan di atas teks.
- **Vinyl:** lingkaran charcoal dengan groove tipis; label 30–34% diameter; refleksi sangat minim.
- **Ornamen garis:** satu garis lengkung tipis dari vinyl ke section berikutnya; opacity 30–40%.
- **Jangan:** gradient ungu-biru, glow neon, sticker mengkilap, emoji besar, ilustrasi kartun.

---

## 5. Layout dan Spacing

### 5.1 Breakpoint

| Nama | Lebar | Grid | Gutter |
|---|---|---:|---:|
| Mobile | 360–639 px | 4 kolom | 16 px |
| Tablet | 640–1023 px | 8 kolom | 20 px |
| Desktop | 1024–1279 px | 12 kolom | 24 px |
| Wide | ≥1280 px | 12 kolom | 24 px |

### 5.2 Container

- Konten standar: maksimal **1200 px**.
- Layar lebar/hero: maksimal **1320 px**.
- Halaman baca (Credits, Privacy): maksimal **760 px**.
- Padding vertikal section: 64–96 px desktop; 40–56 px mobile.
- Hero boleh full-bleed dengan vinyl terpotong di tepi kiri.

### 5.3 Spacing scale

`4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96 · 128`

Gunakan kelipatan 8 untuk layout; 4 untuk fine-tuning ikon/label.

### 5.4 Radius

| Elemen | Radius |
|---|---:|
| Tombol, input, chip | 999 px (pill) |
| Kartu track/sleeve | 24–28 px |
| Modal | 32 px |
| Thumbnail | 12–16 px |
| Play/pause | 16 px |
| Badge/stamp | 999 px atau 8 px |

### 5.5 Border dan elevasi

- Border utama: 1 px `line`; di atas sage gunakan `rgba(52,56,44,0.18)`.
- Elevasi “print”: `0 1px 0 rgba(52,56,44,0.10)`.
- Modal boleh memakai shadow lembut `0 16px 40px rgba(26,27,22,0.18)`.
- Jangan memakai shadow blur besar pada kartu sehari-hari.
- Jangan memakai border putih tebal atau efek emboss.

### 5.6 Komposisi khas

- **Asimetris 5/7:** vinyl di kiri, teks/aksi di kanan.
- **Sleeve center:** judul besar di tengah, kartu track di bawah, ornamen botani di sudut.
- **Liner notes:** dua kolom; kiri konten utama, kanan catatan/hint.
- **Tracklist:** daftar vertikal kartu pill; jangan membuat tabel padat kecuali Leaderboard.
- **Negative space:** biarkan cream bernapas; jangan mengisi setiap sudut.

---

## 6. Komponen

### 6.1 Top navigation

| Properti | Desktop | Mobile |
|---|---|---|
| Tinggi | 72 px | 64 px |
| Link | Inter 12 px, uppercase, tracking 0.14em | Sama |
| Aktif | Teks `ink` + underline 2 px, offset 8 px | Sama |
| Nonaktif | `muted` | `muted` |
| Guest badge | Pill `sage-light`, teks `ink` | Tetap terlihat |
| Menu | Horizontal | Wordmark + menu sheet |

- Nav MVP: **Beranda · Cara Main · Kredit · Privasi**.
- “Masuk” hanya muncul di versi pasca-MVP; jangan tampilkan sebagai jalur utama.
- Jangan memakai sidebar internal atau breadcrumb administratif.

### 6.2 Tombol

| Varian | Latar | Teks | Border | Tinggi |
|---|---|---|---|---:|
| Primary | `sage-deep` | `cream` | — | 48 px (44 mobile) |
| Secondary | `paper-card` | `ink` | 1 px `ink` | 48 px |
| Ghost | transparan | `ink` | — | 44 px |
| Danger | transparan | `error` | 1 px `error` | 44 px |
| Icon | `paper-card` | `ink` | 1 px `line` | 44×44 |
| Play/pause | `sage-deep` | `cream` | — | 56×56, radius 16 |

**State:** default, hover (`sage-deeper`/`sage-light`), focus (ring 2 px `ink`, offset 2 px), pressed (turun 1 px), disabled (opacity 40%, kursor default), loading (spinner + label tetap).

- Label tombol memakai kata kerja: “Mulai Main”, “Buka Hint”, “Kirim Jawaban”.
- Jangan memakai tombol pill dengan gradient.
- Jangan memakai ikon tanpa label untuk aksi utama.
- Target sentuh minimal 44×44 px.

### 6.3 Kartu sleeve dan track row

**Kartu sleeve** (kategori, mode, hasil):

- Latar `sage-surface`; teks `ink`; radius 28 px; padding 24 px.
- Judul `h3`; metadata `label`; aksen garis tipis.
- State terpilih: outline 2 px `ink` + tanda centang.
- State disabled: `paper-deep`, teks `muted`, badge “Segera”.

**Track row** (langkah, riwayat, soal):

- Tinggi 88–104 px; latar `sage-surface`; radius 24 px; padding 12–16 px.
- Thumbnail 64–72 px, radius 14 px, grayscale.
- Judul 20–24 px Inter 600 atau Fraunces 600; artis/metadata 12–14 px uppercase.
- Kolom kanan: catatan singkat, hint, status, atau skor. **Bukan lirik.**
- Hover: naik 1 px + `sage-light`; focus: ring; selected: outline `ink`.

### 6.4 Vinyl player

| Properti | Nilai |
|---|---|
| Ukuran desktop | 360–560 px diameter |
| Ukuran mobile | 260–320 px |
| Label | 30–34% diameter, potret abstrak/inisial |
| Groove | 6–10 lingkaran tipis `rgba(250,247,232,0.12)` |
| Warna | `charcoal` + highlight tipis |
| Kontrol | Play/pause 56×56, tombol mundur/maju 44×44 |
| Status | “Putar”, “Jeda”, “Memutar 0,5 detik” |

- Vinyl berputar pelan (12 detik/rotasi) hanya saat audio aktif.
- Jangan memakai refleksi glossy atau glow.
- Jangan autoplay bersuara.
- Saat media gagal, tampilkan panel teks tenang + opsi hint teks/lewati.

### 6.5 Progres soal

- Label: **“Soal 2 dari 5”** — bukan “Ronde”.
- Visual: lima penanda track (lingkaran/garis), bukan progress bar generik.
- Selesai: `sage-deep`; aktif: `ink` + cincin; belum: `line`.
- Di mobile, lima penanda tetap terlihat dalam satu baris.
- Jangan menampilkan timer.

### 6.6 Panel hint “liner notes”

| Elemen | Spesifikasi |
|---|---|
| Wadah | `paper-card`, border 1 px, radius 28 px |
| Label | “LINER NOTES” / “HINT 0 DARI 5” (atau “DARI 3” untuk fallback audio) |
| Tombol | Primary “Buka Hint” |
| Pratinjau penalti | “Tahap 1 · skor soal −10%” |
| Daftar tahap | 5 baris (fallback 3 untuk audio); nomor, jendela audio/teks, penalti, status |
| Terbuka | Teks hint terlihat; tidak bisa ditutup |
| Penalti | Tampilkan **total** jika tahap dibuka; tidak dijumlahkan |
| Audio | Setiap tahap punya “Baca hint sebagai teks” |
| Mobile | Bottom sheet; tombol buka tetap terlihat |

### 6.7 Input jawaban

- Bentuk pill, tinggi 56 px, latar `paper-card`, border 1 px `line`.
- Ikon kiri (kaca pembesar/jarum), placeholder “Ketik judul lagu…”.
- Tombol submit di dalam/kanan pill: “Kirim Jawaban” atau ikon panah.
- Helper: “Boleh juga: Artis - Judul”.
- Clear button 44×44; fokus ring 2 px `ink`.
- Error di bawah input, teks `error`, disertai ikon.
- Tanpa autocomplete.
- Mobile: sticky di atas safe area; keyboard tidak menutup input.

### 6.8 Skor, streak, dan level

- Skor: Fraunces 64–96 px, tabular, `ink`.
- Label: uppercase 11–12 px, `muted`.
- Streak: chip `sage-light` dengan ikon percikan/api kecil, teks `ink`.
- Level: chip outline `ink` atau `sage-deep`; jangan memakai warna neon.
- Tampilkan maksimal tiga metrik sekaligus di top bar.

### 6.9 Feedback benar/salah

| Status | Warna | Ikon | Copy contoh |
|---|---|---|---|
| Benar | `success` | centang | “Benar! +180 poin” |
| Salah pertama | `warning` | panah ulang | “Belum tepat. Satu percobaan lagi.” |
| Salah terakhir | `error` | silang | “Jawaban: … · Skor soal 0” |
| Media gagal | `warning` | kabel/audio | “Audio tidak bisa diputar.” |

- Tampilkan sebagai banner/stamp di dekat input, bukan modal penuh.
- Warna + ikon + teks; jangan hanya warna.
- Animasi stamp 180 ms, tanpa confetti.
- Tombol “Lanjut” jelas setelah feedback.

### 6.10 Modal dan bottom sheet

- Modal desktop: 480–560 px, `paper-card`, radius 32 px, overlay `rgba(26,27,22,0.45)`.
- Mobile: bottom sheet dengan handle, radius atas 28 px, maksimal 85vh.
- Judul `h2`, body `body`, aksi utama di kanan/bawah.
- Fokus terperangkap; Esc menutup; klik overlay menutup (kecuali konfirmasi destruktif).
- Contoh: konfirmasi keluar sesi, media gagal, hapus akun.

### 6.11 Form

- Label uppercase 12 px, `ink`, di atas field.
- Field tinggi 52 px, `paper-card`, border 1 px `line`, radius 16 px (bukan pill untuk form panjang).
- Helper 14 px `muted`; error 14 px `error` + ikon.
- Fokus: border `ink` + ring 2 px.
- Password: toggle tampil 44×44.
- Checkbox 20×20, label 16 px, area klik 44 px.
- Jangan memakai placeholder sebagai satu-satunya label.

### 6.12 Tabel dan list (Leaderboard)

- Baris tinggi 64 px; divider 1 px `line`.
- Peringkat memakai Fraunces 600 atau Inter tabular.
- Avatar 40 px bulat, grayscale/abstrak.
- Baris pemain saat ini: `sage-light` + border kiri 3 px `sage-deep`.
- Mobile: sembunyikan kolom tanggal; stacked meta.
- Jangan menampilkan email/IP.

### 6.13 Chart (Profile)

- Sparkline/area chart: garis `sage-deep` 2 px, fill `sage-light` 40%.
- Grid: garis putus-putus `line`; label sumbu `muted` 12 px.
- Tanpa gradient pelangi; tanpa 3D.
- Sertakan ringkasan teks untuk aksesibilitas.

### 6.14 Empty, loading, error

- Empty: ilustrasi botani garis + satu kalimat + CTA.
- Loading: vinyl berputar pelan atau skeleton kartu `paper-deep`; jangan spinner besar.
- Error: kartu `paper-card` + ikon `warning` + tindakan (“Coba lagi”, “Kembali”).
- Semua state memakai bahasa manusia, bukan kode error.

### 6.15 Ornamen botani dan garis groove

- Satu ornamen per layar; jangan mengulang di setiap kartu.
- Posisi: sudut kanan bawah, footer, empty state.
- Warna `sage-deep`/`ink`, opacity 50–70%.
- Garis groove: 1 px, melengkung dari vinyl ke section; opacity 30%.
- Jangan menutupi teks atau kontrol.

---

## 7. Spesifikasi Layar

### 7.0 Peta layar

| # | Layar | Route usulan | Status | Visual utama |
|---|---|---|---|---|
| 1 | Homepage | `/` | MVP | Vinyl hero + tracklist “cara main” |
| 2 | Game Selection | `/play` | Future-ready | Dua kartu sleeve kategori |
| 3 | Game Play | `/play/[sessionId]` | MVP | Vinyl stage + liner notes hint |
| 4 | Game Result | `/result/[sessionId]` | MVP | Back-cover tracklist + skor besar |
| 5 | Login | `/login` | Pasca-MVP | Still life vinyl + form paper |
| 6 | Register | `/register` | Pasca-MVP | Form paper + art rail |
| 7 | Profile | `/profile` | Pasca-MVP | Sleeve profil + stat liner notes |
| 8 | Leaderboard | `/leaderboard` | Pasca-MVP | Chart/playlist + podium sleeve |
| 9 | Credits | `/credits` | MVP pendukung | Colophon editorial |
| 10 | Privacy | `/privacy` | MVP pendukung | Halaman baca editorial |

### 7.1 Homepage — MVP

**Tujuan:** menjelaskan game dalam <30 detik dan mendorong **Mulai Main** tanpa registrasi.

**Desktop:**

- Top nav dengan wordmark, Guest badge, Beranda/Cara Main/Kredit/Privasi.
- Hero asimetris 5/7: vinyl besar terpotong kiri, label abstrak, tombol play/pause dekoratif; kanan: eyebrow “GAME KUIS K-POP”, H1 Fraunces “Seberapa kenal kamu dengan K-Pop?”, body, CTA **Mulai Main** (sage-deep), secondary **Cara Main**.
- Microcopy: “Tanpa daftar · 5 soal · 3–5 menit · Tanpa timer”.
- Kartu **Lanjutkan sesi** jika guest punya sesi aktif: track row sage dengan progres “Soal 2 dari 5”.
- Section “Cara main” berupa 4 track row: Dengar/Baca → Buka hint → Ketik jawaban → Lihat skor.
- 3 kartu nilai: Hint bertahap, Level adaptif, Sesi singkat.
- Footer: Credits, Privacy, “Dibuat untuk penggemar K-Pop”.

**Mobile:**

- Vinyl menjadi banner atas 220–260 px, tidak memenuhi layar.
- H1 56 px, CTA full-width, kartu resume tepat di bawah CTA.
- 4 langkah vertikal; kartu nilai horizontal-scroll atau stack.
- Navigasi disederhanakan; Guest badge tetap terlihat.

**State:** first visit, returning guest, reduced motion.

**Referensi:** komposisi vinyl + kartu playlist; kolom kutipan diganti catatan manfaat singkat, bukan lirik.

### 7.2 Game Selection — Future-ready

**Tujuan:** memilih kategori/mode dengan cepat, tanpa terasa seperti pengaturan.

**Desktop:**

- Header dengan back, wordmark, Guest badge.
- Judul “Pilih Sesi”; subcopy singkat.
- Dua kartu sleeve: K-Pop aktif (sage, artwork vinyl); Drama Korea/China disabled (`paper-deep`, lock, “Segera”).
- Baris mode: Klasik aktif; Daily/Endless disabled “Segera”.
- Panel ringkasan: 5 soal, 2 percobaan, 5 tahap hint, level adaptif, tanpa timer.
- CTA **Mulai Sesi K-Pop**; secondary **Kejutkan Saya**.
- Catatan guest 7 hari.

**Mobile:** kartu stack; ringkasan chip 2 kolom; CTA sticky.

**State:** default, disabled, loading start, error start.

**Referensi:** kartu seperti sleeve album; bukan kartu SaaS dengan ikon 3D.

### 7.3 Game Play — MVP

**Tujuan:** media menjadi fokus; hint, input, skor, dan progres mudah ditemukan.

**Desktop (12 kolom):**

- Top bar: keluar, progres “Soal 2 dari 5” dengan 5 penanda, skor, streak, level.
- Kolom kiri (7): panggung media — area vinyl besar untuk T1 atau kartu teks 16:9 untuk T5; tombol play/pause kotak; waveform tipis; chip jendela audio (0,5/2/5/10/15 detik); atribusi; di bawahnya pertanyaan dan input jawaban pill.
- Kolom kanan (5): panel **Liner Notes/Hint** dengan 5 tahap, pratinjau penalti, hint terbuka; indikator percobaan 1/2; catatan guest/level.
- Feedback benar/salah muncul sebagai banner di atas input, bukan menutupi media.
- Media gagal: panel inline dengan “Pakai hint teks” dan “Lewati soal”.
- Modal keluar sesi.

**Mobile:**

- Media di atas (vinyl 260–300 px atau kartu teks), progres ringkas, skor/streak satu baris.
- Hint menjadi bottom sheet; tombol “Buka Hint” tetap terlihat.
- Input jawaban sticky di bawah, di atas safe area; keyboard tidak menutup.
- Feedback di atas input; tombol “Lanjut” full-width.

**State:** T1 default, T5 default, hint open, correct, first wrong, final wrong, media error, submitting, invalid input, exit modal, reduced motion.

**Referensi:** vinyl + play/pause kotak; kartu playlist menjadi tangga hint; kolom kutipan menjadi teks hint; search pill menjadi input jawaban.

### 7.4 Game Result — MVP

**Tujuan:** merayakan hasil, menjelaskan skor, dan mendorong main lagi.

**Desktop:**

- Header: eyebrow “SESI SELESAI”, skor besar Fraunces, satu kalimat netral, stamp skor opsional.
- Ringkasan 4 kartu: Benar, Akurasi, Hint, Streak; kartu level “Easy → Medium”.
- Tracklist soal: hingga 5 track row sage dengan thumbnail grayscale, status pill, hint, skor; satu baris dapat diperluas menampilkan base, penalti hint, penalti percobaan, bonus streak.
- Kolom kanan: catatan level, guest notice 7 hari, tautan Credits/Privacy.
- CTA **Main Lagi** + **Ke Beranda**.
- Jika soal <5 atau ada skip, copy menyesuaikan.

**Mobile:** skor di atas, ringkasan 2×2, tracklist vertikal, guest notice, CTA sticky.

**State:** high/average/low score, skipped question, <5 soal, loading, error.

**Referensi:** kartu playlist menjadi rincian soal; kolom kutipan menjadi catatan skor/hint, bukan lirik.

### 7.5 Login — Pasca-MVP

**Tujuan:** masuk cepat tanpa menutup jalur guest.

**Desktop:** split 5/7; kiri still life vinyl + botani + cahaya hangat; kanan kartu `paper-card` dengan wordmark, “Masuk”, email, kata sandi, “Ingat saya”, CTA sage, “Lupa kata sandi?”, “Main sebagai Guest”, tautan daftar. Manfaat akun ditulis singkat.

**Mobile:** banner vinyl pendek, form full-width, CTA full-width, guest button terlihat tanpa scroll.

**State:** default, loading, invalid credentials, network error, password visible.

**Catatan:** jangan menambahkan tombol sosial palsu; login tidak boleh menjadi gate.

### 7.6 Register — Pasca-MVP

**Tujuan:** membuat akun dengan friksi rendah dan ekspektasi data yang jelas.

**Desktop:** rail art 4/8; kartu form dengan nama pengguna, email, kata sandi + strength, konfirmasi, checkbox privasi, CTA **Buat Akun**. Panel “Progres guest dapat dipindahkan” ditandai “Segera”. Tautan masuk dan guest.

**Mobile:** single column; art banner tipis; checkbox area 44 px; guest terlihat.

**State:** default, field errors, weak password, loading, success verification, email taken.

### 7.7 Profile — Pasca-MVP

**Tujuan:** memberi rasa progres dan identitas tanpa data sensitif.

**Desktop:**

- Kartu profil seperti sleeve: avatar abstrak melingkar 96 px, nama, tanggal bergabung, badge level, status Guest/Akun.
- 4 stat card: sesi, skor terbaik, akurasi, streak.
- Kiri: sparkline akurasi 10 sesi + distribusi level.
- Kanan: riwayat 5 sesi sebagai track row; tautan hasil.
- Preferensi: suara, kurangi animasi, bahasa.
- Akun: ubah nama, ganti kata sandi, keluar, hapus akun (danger).

**Mobile:** header, 2×2 stats, chart, riwayat, preferensi, akun.

**Guest state:** empty state botani + “Buat Akun untuk menyimpan progres”; jangan tampilkan statistik palsu.

### 7.8 Leaderboard — Pasca-MVP

**Tujuan:** kompetisi jangka panjang tanpa data pribadi.

**Desktop:**

- Header “Leaderboard”, tab Harian/Mingguan/Semua waktu.
- Podium 3 sleeve: rank 2 kiri, rank 1 tengah lebih tinggi dengan pita ochre, rank 3 kanan; avatar abstrak, nama, skor.
- Tabel/daftar tracklist: peringkat, pemain, skor, akurasi, level, tanggal.
- Baris pemain saat ini `sage-light` + border kiri `sage-deep`, sticky di bawah.
- Guest banner “Buat akun untuk masuk leaderboard” + “Nanti saja”.
- Catatan aturan anti-cheat.

**Mobile:** tab scroll, podium kompak, kolom tanggal hilang, baris sendiri sticky.

**State:** filled, guest, empty, loading, error.

**Catatan:** jangan implementasikan leaderboard di MVP.

### 7.9 Credits / Attribution — MVP pendukung

**Tujuan:** memenuhi atribusi dengan jujur dan tenang.

**Layout:** kolom baca 760 px; eyebrow “KREDIT”, H1 “Kredit & Atribusi”, intro; dua kartu sumber MusicBrainz dan YouTube; section “Atribusi per soal”; “Permintaan takedown atau koreksi”; “Lisensi lain”; “Terakhir diperbarui”.

**Desktop:** dua kartu sejajar; mobile stack; tautan eksternal sebagai baris 44 px.

**State:** default, external links.

**Referensi:** halaman editorial/colophon, bukan dump hukum.

### 7.10 Privacy — MVP pendukung

**Tujuan:** menjelaskan data guest dan retensi 7 hari dengan bahasa manusia.

**Layout:** kolom baca 760 px; eyebrow “PRIVASI”, H1, tanggal berlaku; kartu ringkasan 3 poin (tanpa akun, cookie guest, retensi 7 hari); section Data, Tujuan, Cookie, Pihak ketiga, Retensi, Hak, Perubahan; kontak.

**Desktop/mobile:** section pendek, bullet ringkas, anchor; mobile single column.

**State:** default, external links.

**Catatan:** jangan mengarang alamat perusahaan/DPO; isi hanya yang benar.

---

## 8. Motion dan Interaksi

| Kejadian | Animasi | Durasi |
|---|---|---:|
| Masuk halaman | Fade + translate 8 px | 240 ms |
| Hover kartu | Naik 1 px, warna | 120 ms |
| Tekan tombol | Turun 1 px | 80 ms |
| Vinyl saat audio | Rotasi linear 12 detik/putaran | Loop |
| Jarum/tombol play | Geser/scale halus | 300 ms |
| Feedback benar/salah | Stamp scale 0.96 → 1 | 180 ms |
| Bottom sheet | Translate + fade | 260 ms |
| Modal | Fade + scale 0.98 → 1 | 200 ms |

**Aturan:**

- Tidak ada confetti, parallax berat, atau animasi yang menggeser layout saat mengetik.
- Hormati `prefers-reduced-motion`: matikan rotasi/translate; pertahankan perubahan opacity.
- Audio tidak autoplay; pemutaran dipicu gesture.
- Saat audio dijeda, vinyl berhenti; jangan memutar terus tanpa alasan.
- Animasi status tidak boleh menjadi satu-satunya penanda.

---

## 9. Aksesibilitas

- Kontras mengikuti tabel §4.3; jangan mengandalkan asumsi “cream terlihat kontras”.
- Fokus: ring 2 px `ink` + offset 2 px; di atas `sage-deep` gunakan ring `cream`.
- Target sentuh ≥44×44 px; jarak antar-target ≥8 px.
- Semua kontrol dapat dijangkau keyboard; urutan fokus logis.
- Input punya label permanen; error terhubung ke field.
- Status benar/salah/skip memakai ikon + teks.
- Setiap hint audio punya alternatif teks; jangan autoplay bersuara.
- `prefers-reduced-motion` dihormati.
- Teks dapat diperbesar 200% tanpa kehilangan fungsi; hindari lebar tetap.
- Bahasa halaman `id`; judul lagu asli memakai atribut bahasa yang benar.
- Chart menyertakan ringkasan teks.
- Modal mengunci fokus dan mengembalikannya after close.
- Jangan memakai teks cream di atas sage terang; jangan memakai `sage-deep` untuk paragraf kecil.

---

## 10. Bahasa dan Copy

**Tone:** hangat, percaya diri, sedikit playful; seperti catatan sleeve, bukan manual teknis.

| Konteks | Contoh |
|---|---|
| Hero | “Seberapa kenal kamu dengan K-Pop?” |
| Aturan | “5 soal, 2 percobaan. Hint ada, tapi skormu ikut turun.” |
| Hint | “Tahap 1 · jendela audio 0,5 detik · skor −10%” |
| Salah pertama | “Belum tepat. Satu percobaan lagi.” |
| Salah terakhir | “Jawaban: … · Skor soal 0 · Streak direset.” |
| Media gagal | “Audio tidak bisa diputar. Pakai hint teks atau lewati soal.” |
| Guest | “Progres ini tersimpan 7 hari dan tidak terhubung ke akun.” |
| Leaderboard | “Buat akun untuk masuk leaderboard. Main sebagai guest tetap bisa.” |

**Aturan:**

- Bahasa Indonesia; istilah pemain: sesi, soal, hint, skor, streak, level.
- Jangan memakai jargon teknis: payload, session, API, endpoint.
- Jangan menyebut “ronde”; gunakan “soal”.
- Jangan menulis lirik lagu, kutipan lirik, atau judul lagu asli di mockup.
- Angka: format Indonesia (`1.240`, `0,5 detik`, `10%`).
- Tombol memakai kata kerja; hindari “OK” generik.
- Error menjelaskan langkah berikutnya.

---

## 11. Aset dan Kepatuhan

- **Dilarang:** foto artis asli, cover album asli, logo label, lirik, screenshot referensi, atau aset yang tidak berlisensi.
- **Placeholder:** artwork abstrak (vinyl, waveform, geometri), potret siluet/duotone, botani garis.
- **Font:** Fraunces dan Inter memakai lisensi SIL Open Font License; simpan atribusi.
- **Ikon:** gunakan set open-source (mis. Lucide) dengan lisensi yang dicatat.
- **Atribusi:** MusicBrainz/YouTube terlihat di Credits dan per soal.
- **Referensi owner:** hanya untuk mood; jangan mengunggah ulang gambar referensi ke produksi.
- **Takedown:** sediakan kanal kontak di Credits.

---

## 12. Handoff

### 12.1 Penamaan frame dan komponen

| Objek | Pola | Contoh |
|---|---|---|
| Frame | `SG / <Layar> / <Breakpoint> / <State>` | `SG / Game Play / Desktop / Hint Open` |
| Komponen | `<Area>/<Komponen>/<Varian>` | `Game/VinylPlayer/Playing` |
| Token | `sg-<kategori>-<nama>` | `sg-color-sage-deep` |
| Prompt | `docs/design/prompts/<nn>-<layar>-v<n>.txt` | `03-game-play-v1.txt` |

### 12.2 Blok gaya untuk Stitch

Gunakan blok ini untuk mengganti paragraf gaya pada prompt `stitch-brief.md`:

```text
Visual style: "Sage Vinyl" — warm cream paper (#F4F1E1) background, soft sage (#C3C9AE) and deep sage (#5E6650) surfaces, deep olive ink (#34382C), body ink (#4E5443), muted olive (#626856), fine line (#C6C8B2), cream (#FAF7E8) only on deep sage or charcoal. Typography: Fraunces for display, headings and score; Inter for body, labels and UI. Vintage record-store editorial: matte paper texture, thin rules, oversized cropped vinyl records, grayscale/duotone abstract imagery, botanical line art, pill-shaped cards, uppercase letter-spaced labels. No neon, no glossy gradients, no heavy shadows, no real artist photos, no album covers, no label logos, no lyrics. Desktop 1440x1024, mobile 390x844. UI copy in Indonesian.
```

### 12.3 Checklist handoff

- [ ] Semua layar MVP punya frame desktop dan mobile.
- [ ] Token warna dan tipografi final terkunci.
- [ ] Komponen berulang punya varian dan state.
- [ ] Semua state di `stitch-brief.md` §6.2 terlihat atau dijelaskan.
- [ ] Kontras diperiksa, terutama teks di atas sage.
- [ ] Tidak ada cream di atas sage terang.
- [ ] Tidak ada foto/cover/lirik berhak cipta.
- [ ] Atribusi terlihat di Game Play dan Credits.
- [ ] Tidak ada login wall, timer, difficulty manual, atau Admin Dashboard.
- [ ] Prompt final disimpan dan memakai blok gaya Sage Vinyl.
- [ ] Owner mengonfirmasi D1–D5.

### 12.4 Matriks state minimum

| Layar | State |
|---|---|
| Homepage | First visit, returning guest, reduced motion |
| Game Play | T1, T5, hint open, correct, first wrong, final wrong, media error, submitting, exit modal |
| Game Result | High, average, low, skip, <5 soal, loading, error |
| Login | Default, loading, invalid credentials, network error, password visible |
| Register | Default, field errors, weak password, loading, success, email taken |
| Profile | Filled, new, guest, loading, error, delete confirmation |
| Leaderboard | Filled, guest, empty, loading, error, current player |
| Credits | Default, external links |
| Privacy | Default, external links |

---

## 13. Keputusan Visual

| # | Keputusan | Arah yang dipakai | Status |
|---|---|---|---|
| D1 | Mode warna | **Light-only “Sage Vinyl”** | Diturunkan dari referensi; perlu konfirmasi |
| D2 | Palet | **Cream + sage + olive ink** | Diturunkan dari referensi; perlu konfirmasi |
| D3 | Nama | **SongGuess** | Dipertahankan untuk MVP |
| D4 | Logo | **Wordmark + vinyl/play hybrid** | Proposal; perlu konfirmasi |
| D5 | Tipografi | **Fraunces + Inter** | Diturunkan dari referensi; perlu konfirmasi |

**Cara konfirmasi:** balas `D1–D5 sesuai` atau sebutkan yang ingin diubah. Jika owner ingin dark mode, token “Night Vinyl” di §4.2 dapat diaktifkan sebagai fase berikutnya, bukan MVP.

---

## 14. Catatan Versi

| Versi | Tanggal | Perubahan |
|---|---|---|
| 1.0.0 | 8 Desember 2026 | Design system “Sage Vinyl” berdasarkan referensi owner; menggantikan baseline Neon Stage |
