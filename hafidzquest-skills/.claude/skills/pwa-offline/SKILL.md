---
name: pwa-offline
description: >-
  Service worker, cache, IndexedDB, unduhan materi, dan perilaku saat tanpa internet. Gunakan saat mengerjakan fitur offline, instalasi PWA, penyimpanan lokal, atau bug data hilang dan ganda.
---
# PWA dan Offline

- `vite-plugin-pwa` untuk cache aplikasi; audio dan teks diunduh per surat sesuai rentang, dengan progres dan perkiraan ukuran.
- Store IndexedDB: `profiles`, `surah_cache`, `question_banks`, `local_sessions`, `outbox`. Beri versi skema dan migrasi.
- Minta `navigator.storage.persist()`, tetapi tetap tangani penolakan dan cache yang terhapus.
- Simpan jawaban ke perangkat dulu, baru kirim ke server.
- Jalankan antrean saat aplikasi dibuka dan saat event `online`; jangan bergantung pada Background Sync karena tidak didukung semua browser.
- Guest bisa membuat profil saat offline; akun anonim dibuat saat online. Login pertama Genqupa wajib online.
- Penghapusan profil saat offline masuk antrean.
- Update service worker tidak boleh memuat ulang halaman di tengah permainan.
- Uji pada build produksi (`npm run build && npm run preview`): matikan jaringan, mainkan, hidupkan lagi, pastikan data muncul tepat satu kali.
