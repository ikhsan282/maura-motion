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

  const text = `Di episode satu kemarin kita udah sepakat, air sumur bening yang baru diisi itu kuburan massal buat bibit lele! Nah, sekarang gimana cara masak air kolam terpal yang benar dari nol sampai matang? Kita bongkar resep rahasianya!

Langkah pertama, cuci bersih terpal kolam lalu isi air setinggi empat puluh sampai lima puluh senti dulu. Jangan langsung penuh, biar bibit lele gampang ambil oksigen ke permukaan.

Langkah kedua, taburkan garam krosok atau garam grasak non yodium sebanyak seratus gram per meter kubik. Fungsinya untuk menstabilkan pH air sekaligus membunuh spora jamur parasit jahat!

Langkah ketiga, ini kuncinya! Siapkan ember terpisah, campurkan lima puluh mili molase atau tetes tebu murni, ditambah lima puluh mili probiotik EM-empat perikanan. Aduk rata dan diamkan dua puluh menit biar bakterinya bangun dan aktif!

Langkah keempat, tuangkan larutan probiotik tadi merata ke seluruh kolam, lalu pasang aerasi atau diamkan selama lima sampai tujuh hari!

Tandanya air sudah matang sempurna adalah warnanya berubah jadi hijau lumut lembut atau cokelat teh, dan airnya terasa licin serta nggak berbau amis! Di kondisi ini, jutaan plankton dan bakteri baik sudah siap jadi benteng tameng alami buat bibit lele kamu!

Air kolam udah matang, bibit seribu ekor udah ditebar sehat. Tapi anehnya, masuk minggu kedua kok pas dicek jumlah lele tiba-tiba berkurang drastis hampir separuh? Ke mana perginya?

Follow sekarang, besok di Episode Tiga kita selidiki dan tangkap pelaku misteriusnya!`;

  console.log('Menghasilkan VO Episode 02 Versi Lengkap (65-75s) ke:', audioDir);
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

  console.log(`Total kata Episode 02: ${words.length}, Durasi akhir: ${words[words.length - 1].end}s`);
  fs.writeFileSync(path.join(audioDir, 'words_parsed.json'), JSON.stringify(words, null, 2));
  tts.close();
}

main().catch(console.error);
