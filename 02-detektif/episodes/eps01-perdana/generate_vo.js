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

  const text = `Tepat jam sembilan malam, sirine museum berbunyi histeris! Brankas baja berbobot dua ton yang menyimpan berlian biru senilai sepuluh miliar rupiah ditemukan kosong melompong!

Yang bikin aneh: tidak ada pintu yang dibobol, kunci kombinasi masih utuh terkunci rapat, dan tidak ada ventilasi udara yang bisa dilewati manusia! Ruangan itu adalah ruang kedap suara total!

Detektif Kancil langsung mengunci tempat kejadian perkara dan memeriksa tiga orang yang punya akses malam itu!

Tersangka pertama, Pak Satpam: dia bersumpah tidur pulas di pos depan karena kopi malamnya diberi obat bius oleh seseorang misterius.

Tersangka kedua, Bu Kebersihan: dia mengaku hanya mengepel lantai koridor utama dari jam delapan sampai jam sepuluh dan tidak pernah memegang kunci brankas.

Tersangka ketiga, Tuan Kurator: dia bersikeras satu-satunya kunci brankas selalu menggantung di saku jasnya sepanjang malam!

Sekilas semua alibi terlihat sempurna dan tanpa celah. Tapi saat Detektif Kancil menyenter lantai di bawah celah pintu brankas dengan lampu ultraviolet, dia menemukan satu petunjuk kecil yang sangat janggal: genangan air dingin tanpa garam dan sebuah sumpit bambu kecil!

Bisakah kamu tebak siapa pelakunya dan trik apa yang digunakan sebelum waktu habis? Tiga, dua, satu!

Pelakunya adalah Tuan Kurator! Dia memanfaatkan balok es padat untuk menahan tuas pengunci brankas tetap terbuka setelah jam kerja, lalu membiarkan es mencair perlahan dari suhu ruangan. Setelah es mencair habis, tuas otomatis menutup sendiri seolah-olah brankas terkunci dari dalam!

Kasus berlian terpecahkan, tapi tunggu dulu! Di dinding ruang sebelah, lukisan legendaris Monalisa justru hilang dengan jam dinding yang jarumnya berputar terbalik!

Follow sekarang, besok di Kasus Kedua kita bongkar manipulasi alibi waktu sang pelaku!`;

  console.log('Menghasilkan VO Detektif Episode 01 ke:', audioDir);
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

  console.log(`Total kata Detektif Ep 01: ${words.length}, Durasi akhir: ${words[words.length - 1].end}s`);
  fs.writeFileSync(path.join(audioDir, 'words_parsed.json'), JSON.stringify(words, null, 2));
  tts.close();
}

main().catch(console.error);

