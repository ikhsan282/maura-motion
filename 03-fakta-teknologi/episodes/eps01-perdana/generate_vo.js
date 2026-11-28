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

  const text = `Saat kamu streaming video empat K atau kirim pesan WhatsApp ke temanmu di belahan bumi lain, datanya terkirim cuma dalam waktu nol koma satu detik!

Banyak orang mengira internet global melayang lewat satelit canggih di langit. Padahal itu mitos besar! Lebih dari sembilan puluh sembilan persen lalu lintas data dunia mengalir lewat kabel serat optik selebar selang air di dasar samudra terdalam!

Kabel bawah laut ini membentang sepanjang satu koma empat juta kilometer, cukup untuk melilit bumi sebanyak tiga puluh lima kali! Tapi gimana caranya benang kaca setipis rambut manusia bisa membawa miliaran data video tanpa bocor ke air laut?

Kita bedah rahasianya bersama Byte-Bot!

Di inti terdalam kabel ini terdapat tabung kaca silika super murni. Informasi digital kamu diubah menjadi pulsa cahaya laser miliaran kedipan per detik. Menggunakan prinsip fisika pemantulan internal total, berkas laser ini memantul secara zigzag menyusuri kabel dengan kecepatan mendekati kecepatan cahaya!

Agar tidak remuk digencet tekanan air laut sedalam delapan ribu meter dan kebal dari gigitan hiu yang penasaran, inti kaca tadi dibungkus delapan lapis pelindung: mulai dari gel anti air tahan beku, pipa tembaga transmisi listrik, anyaman baja tebal, hingga polietilen anti karat!

Hebatnya lagi, setiap seratus kilometer di dasar laut, ada tabung penguat sinyal optik bertenaga sepuluh ribu volt agar cahayanya tidak redup menyeberangi Samudra Pasifik!

Tapi pernahkah kamu bayangkan: gimana kalau kabel kaca mikroskopis ini tiba-tiba putus tersangkut jangkar kapal di dasar palung laut sedalam empat ribu meter? Gimana cara memperbaikinya?

Follow sekarang, besok di Episode Dua kita bongkar misi darurat kapal robot penyelam yang menyambung kaca di kegelapan samudra!`;

  console.log('Menghasilkan VO Fakta Teknologi Episode 01 ke:', audioDir);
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

  console.log(`Total kata Fakta Teknologi Ep 01: ${words.length}, Durasi akhir: ${words[words.length - 1].end}s`);
  fs.writeFileSync(path.join(audioDir, 'words_parsed.json'), JSON.stringify(words, null, 2));
  tts.close();
}

main().catch(console.error);

