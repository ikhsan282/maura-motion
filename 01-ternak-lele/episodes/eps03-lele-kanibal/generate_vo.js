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

  const text = `Pagi-pagi cek kolam terpal, kok jumlah lele kamu berkurang drastis? Nggak ada bangkai mengambang, kolam juga berpagar rapat, mustahil dimaling orang! Lalu ke mana perginya? Pelakunya ada di dalam kolam itu sendiri, mereka saling memangsa alias kanibal! Kok bisa sebrutal itu? Kita bongkar tiga pemicu utamanya!

Pemicu pertama, sifat alami biologis lele sebagai predator nokturnal. Saat malam hari tiba, penglihatan mata lele memang rabun. Tapi empat pasang kumis di moncongnya berubah jadi antena radar kemoreseptor yang sangat peka terhadap getaran mangsa di sekitarnya!

Pemicu kedua, ukuran ikan yang belang alias tidak rata. Di dunia lele berlaku hukum rimba: lele bongsor ukuran delapan senti nggak akan segan-segan menelan lele kuntet ukuran empat senti dalam sekali caplok!

Pemicu ketiga, kedinginan dan lapar di jam dua subuh! Saat tengah malam sampai subuh, metabolisme lele justru sedang aktif-aktifnya mencari makan. Kalau kolam kosong tanpa ada pakan, naluri buasnya langsung menyala dan mereka saling serang!

Tenang, solusinya ada dua dan sangat gampang! Pertama, wajib sortir ukuran pakai bak grader tiap dua minggu sekali, pisahkan yang besar dan yang kecil ke kolam berbeda! Kedua, jadwalkan pakan malam sekitar jam delapan sampai jam sembilan malam, biar lele tidur nyenyak dalam kondisi kenyang!

Nah, lele sekarang udah aman bebas kanibal. Tapi pertanyaannya: berapa sih takaran pakan harian yang pas biar lele cepat panen tanpa bikin modal pelet kamu boncos?

Follow sekarang, besok di Episode Empat kita hitung rumus takaran pakan beserta simulasi cuan rupiahnya dari nol sampai panen!`;

  console.log('Menghasilkan VO Episode 03 Versi Lengkap (60-70s) ke:', audioDir);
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

  console.log(`Total kata Episode 03: ${words.length}, Durasi akhir: ${words[words.length - 1].end}s`);
  fs.writeFileSync(path.join(audioDir, 'words_parsed.json'), JSON.stringify(words, null, 2));
  tts.close();
}

main().catch(console.error);
