# HafidzQuest
PWA kuis muraja'ah Al-Qur'an untuk anak. Antarmuka hanya Bahasa Indonesia.

## Peta dokumen
- Produk: `docs/01-project-brief.md` sampai `docs/07-database-design.md` (utama `docs/03-prd.md`).
- Teknis: `docs/10-tech-stack.md`, `docs/11-project-structure.md`, `docs/12-development-roadmap.md`.
- Tampilan: `docs/design.md`; mockup referensi di `docs/stitch/`.
- Aturan kerja agent: `.claude/skills/` (mulai dari `hafidzquest-proyek`).

## Aturan kerja
- Kerjakan satu tahap per sesi (skill `hafidzquest-proyek`), lalu jalankan tes dan build.
- Sebelum menyentuh tampilan, baca `docs/design.md` dan skill `vibe-coding-desain`.
- Teks ayat tidak pernah dikarang; ambil dari API dan simpan sebagai fixture (NFR-13).
- Setiap update dikerjakan di branch baru `update/YYYYMMDD-topik` dari `main`, lalu push branch itu. Jangan commit langsung ke `main`.
- Jika dokumen tidak menjawab atau saling bertentangan, tanyakan; jangan mengarang aturan.
