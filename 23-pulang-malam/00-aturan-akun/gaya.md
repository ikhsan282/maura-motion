# Gaya Visual & Audio · Akun 23 (`PULANG MALAM` · `@pulangmalam.id`)

> **DNA Utama:** *2.5D Lineless Illustrated Storybook Animation* yang **100% realistis dan membumi dalam kehidupan pekerja & perantau Indonesia**, tanpa narasi/voiceover (*silent visual storytelling*), dipadukan dengan musik skor piano/akustik/strings 44.1 kHz Stereo.

---

## 1. Prinsip Realisme Mutlak (*Anti-Fantasy Guardrail*)
- **100% Nyata & Masuk Akal:** Tidak ada awan fantasi, kereta langit, perisai energi sci-fi, jam ajaib, atau metafora aneh. Semua lokasi, pakaian, dan properti adalah kehidupan sehari-hari Indonesia (lobi kantor, trotoar kota + ruko, gerimis malam, kamar kos sempit, dapur kampung, warung nasi pinggir jalan, pintu rumah sederhana).
- **Zero Cartoon Outline:** Tidak memakai garis tepi tinta hitam kartun. Kedalaman dibentuk lewat gradasi bidang warna, *contact shadow* lembut di lantai, *rim light* mengikuti arah lampu/pintu, dan kerucut cahaya (*volumetric glow*).

## 2. Alur Warna 3 Babak (*Emotional Color Arc*)
1. **Babak 1 (Senja / Awal Aktivitas):** Biru-slate perkotaan (`#172238` – `#2B3954`) atau fajar subuh berkabut (`#15293E` – `#4F7382`).
2. **Babak 2 (Tantangan / Lelah / Hujan):** Indigo malam dingin (`#0A101B` – `#162033`), pantulan aspal basah, gerimis/hujan miring multi-kedalaman.
3. **Babak 3 (Payoff Kehangatan Rumah):** Cahaya kuning-keemasan ruang tamu / lampu teras / lampu gantung dapur kampung (`#FBBF24`, `#FDE68A`, `#FFE4A0`) menembus gelapnya malam.

## 3. Tipografi, HUD & Safe Zone (`720×1280` -> `1080×1920`)
- **HUD Realistis Minimalis:** Maksimal 1 indikator bersih di bagian atas tengah (`y ≈ 164–310`), contoh: saldo rekening, panggilan masuk ponsel, atau jam waktu (`05:00 · SUBUH` → `21:30 · PULANG`).
- **Quote Penutup 4 Baris:** Ditempatkan di langit gelap bagian atas (`baseY = 225`, `lineGap = 46`) agar selalu kontras dan tidak bertabrakan dengan subjek maupun UI bawah TikTok/Reels. Baris ke-4 memakai warna emas hangat `#FDE047`.
- **Watermark:** `@pulangmalam.id` di `y = 1072` di atas zona aman bawah (`y = 1105`).

## 4. Desain Audio (Skor 44.1 kHz Stereo · Tanpa VO)
- Seluruh emosi dibangun oleh **gitar akustik lembut, felt piano, upright bass, strings/cello, gerimis hujan halus, serta foley diegetik realistis** (notifikasi debit lembut, dering ponsel halus, bunyi grendel pintu kayu, kicau burung subuh).
- Sinkronisasi wajib melalui [`build_assets.js`](../build_assets.js) ke `assets/audio/score_epsXX_*.mp3` dan `assets_bundle.js`.
