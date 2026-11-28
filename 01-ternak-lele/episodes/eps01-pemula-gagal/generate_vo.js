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

  const text = `Niat cari cuan tambahan dari kolam terpal di rumah, tapi kok delapan puluh persen pemula justru gulung tikar di bulan pertama? Bukan karena ikan lele susah dirawat, tapi gara-gara tiga kesalahan fatal yang sering dianggap sepele ini! Kita bongkar tuntas!

Pertama, langsung cemplungin bibit ke air sumur yang masih bening kristal. Padahal, air bening itu miskin bakteri baik dan belum ada plankton! Akibatnya, lendir pelindung di kulit lele rontok, bikin lele stres, jamuran, dan mati mengambang massal dalam tiga hari!

Kedua, malas sortir ukuran bibit. Dalam satu kolam, ada lele yang bongsor dan ada yang kuntet. Ingat, lele itu hewan karnivora nokturnal! Kalau digabung, pas tengah malam yang besar bakal menganggap yang kecil sebagai camilan gratis!

Ketiga, kasih makan pakai perasaan alias asal lempar pelet. Pelet yang nggak habis bakal tenggelam, membusuk di dasar kolam, dan berubah jadi racun amonia pekat yang mematikan!

Padahal, cukup lahan dua meter di pekarangan rumah, kamu bisa panen ratusan kilo lele montok kalau tahu SOP ilmunya!

Follow sekarang, besok di Episode Dua kita praktek langsung langkah demi langkah cara masak air kolam terpal biar bibit lele kebal penyakit!`;

  console.log('Menghasilkan VO Episode 01 Versi Lengkap (55-60s) ke:', audioDir);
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

  console.log(`Total kata Episode 01: ${words.length}, Durasi akhir: ${words[words.length - 1].end}s`);
  fs.writeFileSync(path.join(audioDir, 'words_parsed.json'), JSON.stringify(words, null, 2));
  tts.close();
}

main().catch(console.error);
