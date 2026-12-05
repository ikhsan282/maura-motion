# Prompt Template Produksi Episode Baru · Akun 23 (`PULANG MALAM`)

Gunakan template prompt berikut saat menambah episode baru Akun 23 agar konsisten secara visual, emosional, audio, dan teknis:

```text
Buatkan episode baru untuk akun 23-pulang-malam (PULANG MALAM · @pulangmalam.id).
Judul: "[Judul Episode]"
Durasi target: 36–40 detik (Silent Visual Storytelling · Tanpa VO)

Aturan Wajib:
1. Konsep 100% realistis, jujur, dan akrab di kehidupan pekerja/perantau Indonesia (tanpa unsur fantasi/sci-fi).
2. Gunakan gaya visual 2.5D lineless di render_studio.html dengan 3-Act Color Arc:
   - Act 1 (0–8s): Konteks realistis awal + 1 HUD sederhana (saldo/jam/status).
   - Act 2 (8–24s): Gesekan hidup nyata / hujan / kelelahan yang terlihat dari postur tubuh (tanpa narasi suara).
   - Act 3 (24–38s): Titik balik kehangatan rumah/keluarga (banjir cahaya amber hangat) + Quote Penutup 4 baris di langit atas (y=225) dengan baris ke-4 berwarna emas #FDE047.
3. Buat musik skor khusus di build_assets.js (44.1 kHz Stereo MP3 -14 LUFS) dengan foley realistis sinkron, jalankan build_assets.js untuk update assets_bundle.js, dan verifikasi frame lewat batch_render_mp4.js --stills.
```
