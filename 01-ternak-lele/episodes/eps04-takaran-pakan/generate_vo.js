const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const fs = require('fs');
const path = require('path');

async function main() {
  const audioDir = __dirname;
  const tts = new MsEdgeTTS();

  await tts.setMetadata(
    'id-ID-ArdiNeural',
    OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3,
    {
      wordBoundaryEnabled: true,
      sentenceBoundaryEnabled: true
    }
  );

  const text = `Lele kamu udah aman dari kanibal dan air kolam udah matang sempurna. Sekarang masuk ke kunci penentu untung rugi budidaya: gimana rumus takaran pakan biar lele cepat gemuk dan panen bobot maksimal tanpa bikin modal jebol? Kita bongkar hitungan matematisnya!

Aturan pertama: jangan pernah kasih pelet pakai perasaan atau sekadar tebak-tebak buah manggis! Rumus baku di dunia perikanan intensif adalah tiga persen dari total berat seluruh biomassa ikan di kolam per hari.

Mari kita simulasikan secara nyata! Misalnya kamu tebar seribu ekor bibit lele ukuran tujuh senti dengan berat total rata-rata sepuluh kilogram. Berarti, tiga persen dikali sepuluh kilogram adalah tiga ratus gram pelet per hari!

Aturan kedua: bagi jatah harian tiga ratus gram itu menjadi tiga sesi pemberian pakan. Jam delapan pagi seratus gram, jam empat sore seratus gram, dan malam sebelum jam sembilan seratus gram. Berikan sedikit demi sedikit sampai habis tanpa menyisakan pelet di permukaan!

Dengan disiplin rumus tiga persen dan rasio konversi pakan satu banding satu, untuk membesarkan seribu bibit sampai panen satu kuintal lele konsumsi, kamu cuma butuh sekitar sembilan puluh sampai seratus kilo pelet berkualitas!

Hitungan kasarnya: modal bibit seribu ekor sekitar dua ratus ribu rupiah, pelet seratus kilo sekitar satu juta rupiah. Total modal satu koma dua juta rupiah, saat panen seratus kilo lele konsumsi dijual seharga dua puluh lima ribu per kilo, omsetnya tembus dua koma lima juta rupiah! Bersih untung satu koma tiga juta rupiah hanya dari satu kolam terpal berdiameter dua meter di samping rumah!

Mau kita bedah rincian belanja perlengkapan kolam dan tips memilih bibit unggul di season berikutnya? Tulis pertanyaan kamu di kolom komentar dan follow sekarang biar nggak ketinggalan edukasi cuan berikutnya!`;

  console.log('Menghasilkan VO Episode 04 Versi Lengkap (75-85s) ke:', audioDir);
  await tts.toFile(audioDir, text, {
    pitch: '+0Hz',
    rate: '+8%',
    volume: '+0%'
  });

  const generatedAudio = path.join(audioDir, 'audio.mp3');
  const targetAudio = path.join(audioDir, 'vo.mp3');
  if (fs.existsSync(generatedAudio)) {
    if (fs.existsSync(targetAudio)) fs.unlinkSync(targetAudio);
    fs.renameSync(generatedAudio, targetAudio);
  }

  const rawMeta = JSON.parse(fs.readFileSync(path.join(audioDir, 'metadata.json'), 'utf8'));
  const words = rawMeta.Metadata
    .filter(m => m.Type === 'WordBoundary')
    .map((m, idx) => ({
      idx,
      word: m.Data.text.Text,
      start: Number((m.Data.Offset / 10000000).toFixed(3)),
      end: Number(((m.Data.Offset + m.Data.Duration) / 10000000).toFixed(3))
    }));

  console.log(`Total kata Episode 04: ${words.length}, Durasi akhir: ${words[words.length - 1].end}s`);
  fs.writeFileSync(path.join(audioDir, 'words_parsed.json'), JSON.stringify(words, null, 2));
  tts.close();
}

main().catch(console.error);
