# Aturan Karakter - 01-ternak-lele (2D Cutout / Vector Motion)

## Karakter 1: "Si Kumis" (Ikan Lele Maskot)
- **Peran**: Maskot lele pintar, lincah, ekspresif, dan suka makan.
- **Visual & Rig**:
  - Siluet kurva membulat menggemaskan (*chibi teardrop*).
  - Badan atas: Slate navy pekat `#1E293B`, perut bawah: Krem putih `#F8FAFC`.
  - 4 sungut/kumis lentur kuning cerah `#F59E0B` yang bergoyang dinamis.
  - Sirip dada dan ekor melambai lentur mengikuti alur berenang.
  - Mata bulat besar dengan sorot catchlight putih ganda.
- **Ekspresi Wajah**:
  - `senang`: Senyum terbuka lebar ceria dengan lidah pink.
  - `panik`: Mata melebar melotot bergetar + mulut zigzag + tetesan keringat komik.
  - `lapar`: Mata bintang berbinar + liur menetes imut.
  - `kenyang`: Mata merem melengkung puas `^ _ ^` + pipi tembam merona.
  - `fokus`: Mata menyipit tajam + kacamata hitam kartun keren.

---

## Karakter 2: "Si Pelet" (Butiran Pakan Chibi)
- **Peran**: Butiran pelet apung yang lucu dan sering kaget.
- **Visual**: Kapsul bulat cokelat karamel `#D97706` dengan kilau emas `#FBBF24`, mata titik hitam imut, pipi merah, tangan dan kaki mungil melambai panik atau ceria.

---

## File Implementasi
- Engine Render 2D Vector: Terintegrasi penuh langsung di `hasil/render_studio.html` menggunakan Canvas 2D Path Renderer berkecepatan tinggi 60 FPS.
