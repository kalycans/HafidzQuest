#!/usr/bin/env node
/**
 * Pemindai pola terlarang (antislop) untuk HafidzQuest.
 *
 * Pakai:
 *   node antislop.mjs            # memindai ./src
 *   node antislop.mjs app/src    # memindai folder lain
 *
 * Keluar dengan kode 1 kalau ada FAIL, supaya bisa dipakai di CI.
 * Pengecualian yang sah: tulis "antislop-ok" di baris yang sama, dengan alasan.
 */
import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";

const akar = process.argv[2] ?? "src";
const ekstensi = new Set([".ts", ".tsx", ".js", ".jsx", ".css", ".html"]);
const folderDilewati = new Set(["node_modules", "dist", "build", "coverage", ".git"]);

const aturan = [
  ["FAIL", /transition\s*:\s*all\b/i, "transition: all. Sebut propertinya."],
  ["FAIL", /(?:linear|radial|conic)-gradient/i, "Gradien dekoratif. Pakai satu warna dari token."],
  ["FAIL", /backdrop-filter/i, "Glassmorphism. Pakai permukaan solid."],
  ["FAIL", /font-family\s*:[^;]*(?:Inter|Roboto|Poppins|Lato|Open Sans)/i, "Font default sebagai display."],
  ["FAIL", /#(?:000|000000|fff|ffffff)(?![0-9a-f])/i, "Hitam atau putih murni. Beri sedikit warna."],
  ["FAIL", /text-transform\s*:\s*uppercase/i, "Label kapital. Pakai sentence case."],
  ["FAIL", /\b100vw\b/, "100vw memicu scroll horizontal. Pakai width: 100%."],
  ["FAIL", /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u, "Emoji sebagai ikon. Pakai satu pustaka ikon."],
  ["FAIL", /lorem ipsum|jane doe|john doe|\bacme\b/i, "Teks contoh karangan. Pakai isi nyata."],
  ["WARN", /letter-spacing/i, "Pastikan bukan pada elemen [lang=\"ar\"]."],
  ["WARN", /outline\s*:\s*none/i, "Pastikan ada :focus-visible pengganti."],
  ["WARN", /rgba?\(\s*0\s*,\s*0\s*,\s*0/i, "Bayangan hitam pekat. Turunkan atau beri warna tinta."],
  ["WARN", /border-radius\s*:\s*9999px/i, "Pastikan tidak dipakai untuk semua elemen."],
];

function* berkas(direktori) {
  let isi;
  try {
    isi = readdirSync(direktori, { withFileTypes: true });
  } catch {
    return;
  }
  for (const entri of isi) {
    const jalur = join(direktori, entri.name);
    if (entri.isDirectory()) {
      if (!folderDilewati.has(entri.name)) yield* berkas(jalur);
    } else if (ekstensi.has(extname(entri.name))) {
      yield jalur;
    }
  }
}

let gagal = 0;
let peringatan = 0;
let jumlahBerkas = 0;
const temuan = [];

for (const jalur of berkas(akar)) {
  jumlahBerkas += 1;
  const baris = readFileSync(jalur, "utf8").split(/\r?\n/);
  baris.forEach((teks, indeks) => {
    if (teks.includes("antislop-ok")) return;
    for (const [tingkat, pola, pesan] of aturan) {
      if (!pola.test(teks)) continue;
      if (tingkat === "FAIL") gagal += 1;
      else peringatan += 1;
      temuan.push(`${tingkat.padEnd(4)}  ${jalur}:${indeks + 1}  ${pesan}`);
    }
  });
}

if (jumlahBerkas === 0) {
  console.error(`Tidak ada berkas yang dipindai di "${akar}". Jalankan dari akar proyek atau beri path.`);
  process.exit(2);
}

if (temuan.length > 0) console.log(temuan.join("\n"));

console.log(
  `\n${jumlahBerkas} berkas dipindai: ${gagal} FAIL, ${peringatan} WARN.`,
);
if (gagal > 0) {
  console.log("Perbaiki FAIL sebelum menyatakan halaman selesai.");
  process.exit(1);
}
