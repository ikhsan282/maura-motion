# Aturan Karakter - 04-garis-pikiran (@garispikiran)

## Karakter 1: Si Putih (Protagonis / Mindset Bertumbuh)
- **Peran**: Sosok manusia sadar yang memilih ketenangan, konsistensi, kerendahan hati, dan keberanian bertindak di tengah kebisingan sosial.
- **Sifat**: Tenang, fokus, sabar, tekun, tidak reaktif terhadap cibiran, namun tegas dalam melangkah.
- **Bentuk**: Stickman proporsional 2.5D dengan kepala bulat bergradasi radial halus, tubuh tegak dengan garis tepi (*outline*) hitam pekat `#080a0d` dan *outer glow* putih lembut.
- **Warna (HEX)**:
  - Badan & Lengan Depan: Pure White `#ffffff` / Warm Ivory `#f8f6ea`
  - Lengan & Kaki Belakang (Depth 2.5D): Soft Silver `#b8c0cc`
  - Efek Cahaya: Ambient White/Gold Glow `rgba(255, 255, 255, 0.42)`
- **Pose & Gestur Tersedia**:
  - `sculpting` (memahat batu kasar dengan palu hingga menjadi berlian emas)
  - `walk_light` (melangkah tegak ringan tanpa beban gengsi)
  - `sit_peaceful` (duduk tenang menikmati kopi hangat di bawah cahaya bulan)
  - `climb_compound` (menyusun dan menaiki tangga emas `+1%` setiap hari)
  - `humble_learn` (menunduk rendah hati menampung ilmu di gelas kosong)

## Karakter 2: Si Abu (Antagonis / Jebakan Ego & Kerumunan)
- **Peran**: Representasi sifat manusia yang terjebak gengsi, suka berkomentar tanpa bertindak, mencari jalan pintas instan, atau merasa sudah paling tahu.
- **Bentuk**: Stickman 2.5D dengan warna abu-abu redup tanpa *outer glow*, sering berpose menunjuk-nunjuk, membungkuk keberatan beban pencitraan, atau menyilangkan tangan dengan angkuh.
- **Warna (HEX)**:
  - Badan & Lengan Depan: Muted Slate `#858f99`
  - Lengan & Kaki Belakang: Dark Slate `#5e666e`

## Cara Memanggil di Studio
- Fungsi utama: `drawStickman(ctx, pose)` dan `drawWalkerPose(x, floorY, scale, walkPhase, facing, isMain, extra)`
- File implementasi: tertanam di `04-garis-pikiran/render_studio.html` dan viewer interaktif di `04-garis-pikiran/00-aturan-akun/viewer_karakter.html`.

