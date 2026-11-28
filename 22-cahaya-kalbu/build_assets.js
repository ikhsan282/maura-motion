#!/usr/bin/env node
/**
 * Maura Motion · Account 22 (22-cahaya-kalbu) Asset & Bilingual Audio Builder
 * Generates:
 *   1. 44.1 kHz Stereo Atmospheric Spiritual BGM (assets/audio/bgm_spiritual.mp3)
 *   2. 3 Bespoke Bilingual Episodes (ar-SA-HamedNeural + id-ID-ArdiNeural) via msedge-tts
 *   3. Exact timestamps (segments.json, words_parsed.json, studio_meta.json)
 *   4. Self-contained offline bundle (assets_bundle.js)
 */

module.paths.push(require('path').join(__dirname, '..', 'node_modules'));
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const ffmpegPath = require('ffmpeg-static');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ACC_DIR = __dirname;
const AUDIO_DIR = path.join(ACC_DIR, 'assets', 'audio');
const EPS_DIR = path.join(ACC_DIR, 'episodes');
const SR = 44100;

const EPISODE_DEFS = [
  {
    key: 'eps01',
    folder: 'eps01-tinggalkan-karena-allah',
    title: 'Episode 01 · Tinggalkan Karena Allah, Dia Ganti yang Lebih Baik',
    tag: 'REFLEKSI · HADIS',
    hookLines: ['TINGGALKAN KARENA ALLAH', 'DIA GANTI YANG'],
    hookAccent: 'LEBIH BAIK',
    closingAr: [
      'إِنَّكَ لَنْ تَدَعَ شَيْئاً لِلَّهِ عَزَّ وَجَلَّ',
      'إِلَّا بَدَّلَكَ اللَّهُ بِهِ مَا هُوَ خَيْرٌ لَكَ مِنْهُ'
    ],
    closingId: [
      'Tidaklah engkau meninggalkan sesuatu karena Allah,',
      'kecuali Allah akan menggantinya dengan yang lebih baik bagimu.'
    ],
    closingSource: 'NABI MUHAMMAD SAW · HR. AHMAD NO. 23074 (SHAHIH)',
    shotsMeta: [
      { id: 1, title: '01 · Terikat Dunia', tag: 'HOOK & KETERIKATAN' },
      { id: 2, title: '02 · Melepas Karena Allah', tag: 'TEGANG & RETAK' },
      { id: 3, title: '03 · Bersimpuh Sunyi', tag: 'TITIK HENING' },
      { id: 4, title: '04 · Sinar Pengganti', tag: 'GOD RAYS & BALASAN' },
      { id: 5, title: '05 · Rewind & Pelukan Cahaya', tag: 'REWIND → PLAY' },
      { id: 6, title: '06 · Kalam Hikmah', tag: 'HADIS PENUTUP' }
    ],
    segments: [
      {
        lang: 'ar',
        ttsText: 'قَالَ النَّبِيُّ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ',
        ar: 'قَالَ النَّبِيُّ صَلَّى اللَّهُ عَلَيْهِ وَسَلَّمَ',
        id: 'Rasulullah SAW bersabda:',
        ref: '',
        act: 'attach',
        pauseAfter: 0.28
      },
      {
        lang: 'ar',
        ttsText: 'إِنَّكَ لَنْ تَدَعَ شَيْئاً لِلَّهِ',
        ar: 'إِنَّكَ لَنْ تَدَعَ شَيْئاً لِلَّهِ',
        id: 'Tidaklah engkau meninggalkan sesuatu karena Allah...',
        ref: '',
        act: 'letgo',
        pauseAfter: 0.36
      },
      {
        lang: 'id',
        ttsText: 'Saat hatimu berat melepaskan sesuatu yang tak diridai-Nya, ingatlah janji ini.',
        ar: 'وَمَا عِندَ اللَّهِ خَيْرٌ وَأَبْقَىٰ',
        id: 'Saat hatimu berat melepaskan sesuatu yang tak diridai-Nya, ingatlah janji ini...',
        ref: '',
        act: 'kneel',
        pauseAfter: 0.44
      },
      {
        lang: 'ar',
        ttsText: 'إِلَّا بَدَّلَكَ اللَّهُ بِهِ مَا هُوَ خَيْرٌ لَكَ مِنْهُ',
        ar: 'إِلَّا بَدَّلَكَ اللَّهُ بِهِ مَا هُوَ خَيْرٌ لَكَ مِنْهُ',
        id: 'Melainkan Allah akan menggantinya dengan yang lebih baik bagimu.',
        ref: 'HR. AHMAD NO. 23074',
        act: 'godrays',
        pauseAfter: 0.34
      },
      {
        lang: 'ar',
        ttsText: 'مَنْ ذَا الَّذِي يُقْرِضُ اللَّهَ قَرْضاً حَسَناً فَيُضَاعِفَهُ لَهُ أَضْعَافاً كَثِيرَةً',
        ar: 'مَنْ ذَا الَّذِي يُقْرِضُ اللَّهَ قَرْضاً حَسَناً فَيُضَاعِفَهُ لَهُ أَضْعَافاً كَثِيرَةً',
        id: 'Siapa memberi pinjaman baik kepada Allah, Dia lipatgandakan berkali-kali lipat.',
        ref: 'QS. AL-BAQARAH : 245',
        act: 'multiply',
        pauseAfter: 1.50
      },
      {
        lang: 'id',
        ttsText: 'Yang kau lepas karena Allah, akan kembali berlipat ganda, dan jauh lebih indah.',
        ar: 'إِنَّ اللَّهَ مَعَ الصَّابِرِينَ',
        id: 'Yang kau lepas karena Allah, akan kembali berlipat ganda... dan jauh lebih indah.',
        ref: '',
        act: 'embrace',
        pauseAfter: 4.60
      }
    ]
  },
  {
    key: 'eps02',
    folder: 'eps02-bersama-kesulitan-ada-kemudahan',
    title: 'Episode 02 · Bersama Kesulitan Ada Kemudahan',
    tag: 'REFLEKSI · AL-QURAN',
    hookLines: ['SAAT JALAN TERASA BUNTU', 'CAHAYA ITU'],
    hookAccent: 'SUDAH DEKAT',
    closingAr: [
      'فَإِنَّ مَعَ الْعُسْرِ يُسْراً',
      'إِنَّ مَعَ الْعُسْرِ يُسْراً'
    ],
    closingId: [
      'Karena sesungguhnya bersama kesulitan ada kemudahan.',
      'Sesungguhnya bersama kesulitan ada kemudahan.'
    ],
    closingSource: "AL-QUR'AN · QS. AL-INSYIRAH : 5–6",
    shotsMeta: [
      { id: 1, title: '01 · Beban di Pundak', tag: 'HOOK & BEBAN' },
      { id: 2, title: '02 · Tembok Retak Gelap', tag: 'JALAN BUNTU' },
      { id: 3, title: '03 · Bersimpuh Dalam Sunyi', tag: 'TITIK HENING' },
      { id: 4, title: '04 · Fajar Menembus Retakan', tag: 'QS. AL-INSYIRAH' },
      { id: 5, title: '05 · Rewind & Dua Kemudahan', tag: 'REWIND → PLAY' },
      { id: 6, title: '06 · Firman Penenang', tag: 'AYAT PENUTUP' }
    ],
    segments: [
      {
        lang: 'id',
        ttsText: 'Ada hari-hari ketika pundakmu terasa terlalu berat untuk melangkah.',
        ar: 'لَا يُكَلِّفُ اللَّهُ نَفْساً إِلَّا وُسْعَهَا',
        id: 'Ada hari-hari ketika pundakmu terasa terlalu berat untuk melangkah.',
        ref: '',
        act: 'burden',
        pauseAfter: 0.28
      },
      {
        lang: 'id',
        ttsText: 'Jalan di depan terasa gelap, retak, dan seakan semua pintu tertutup.',
        ar: 'وَتَوَكَّلْ عَلَى اللَّهِ',
        id: 'Jalan di depan terasa gelap, retak, dan seakan semua pintu tertutup.',
        ref: '',
        act: 'wall_crack',
        pauseAfter: 0.36
      },
      {
        lang: 'id',
        ttsText: 'Saat kau hampir menyerah dalam sunyi, dengarkan firman Rabb-mu.',
        ar: 'أَلَا بِذِكْرِ اللَّهِ تَطْمَئِنُّ الْقُلُوبُ',
        id: 'Saat kau hampir menyerah dalam sunyi, dengarkan firman Rabb-mu...',
        ref: '',
        act: 'kneel',
        pauseAfter: 0.44
      },
      {
        lang: 'ar',
        ttsText: 'فَإِنَّ مَعَ الْعُسْرِ يُسْراً',
        ar: 'فَإِنَّ مَعَ الْعُسْرِ يُسْراً',
        id: 'Karena sesungguhnya bersama kesulitan itu ada kemudahan.',
        ref: 'QS. AL-INSYIRAH : 5',
        act: 'dawn_pierce',
        pauseAfter: 0.32
      },
      {
        lang: 'ar',
        ttsText: 'إِنَّ مَعَ الْعُسْرِ يُسْراً',
        ar: 'إِنَّ مَعَ الْعُسْرِ يُسْراً',
        id: 'Sesungguhnya bersama kesulitan itu ada kemudahan.',
        ref: 'QS. AL-INSYIRAH : 6',
        act: 'double_ease',
        pauseAfter: 1.50
      },
      {
        lang: 'id',
        ttsText: 'Allah ulang dua kali. Satu kesulitan tak akan pernah mengalahkan dua kemudahan.',
        ar: 'فَبِأَيِّ آلَاءِ رَبِّكُمَا تُكَذِّبَانِ',
        id: 'Allah ulang dua kali. Satu kesulitan tak akan pernah mengalahkan dua kemudahan.',
        ref: '',
        act: 'embrace',
        pauseAfter: 4.60
      }
    ]
  },
  {
    key: 'eps03',
    folder: 'eps03-doa-yang-terkabul',
    title: 'Episode 03 · Merasa Doamu Belum Dijawab? Tidak Ada yang Sia-Sia',
    tag: 'REFLEKSI · DOA',
    hookLines: ['MERASA DOAMU BELUM DIJAWAB?', 'TIDAK ADA YANG'],
    hookAccent: 'SIA-SIA',
    closingAr: [
      'وَقَالَ رَبُّكُمُ ادْعُونِي أَسْتَجِبْ لَكُمْ'
    ],
    closingId: [
      'Berdoalah kepada-Ku, niscaya akan Aku perkenankan bagimu.',
      'Setiap doa dikabulkan, menolak musibah, atau disimpan di akhirat.'
    ],
    closingSource: 'QS. GHAFIR : 60 · HR. AHMAD NO. 11133',
    shotsMeta: [
      { id: 1, title: '01 · Bisikan Doa Malam', tag: 'HOOK & MUNAJAT' },
      { id: 2, title: '02 · Badai Menguji Sabar', tag: 'UJIAN WAKTU' },
      { id: 3, title: '03 · Sujud Pengharapan', tag: 'TITIK HENING' },
      { id: 4, title: '04 · Perisai & 3 Jawaban', tag: 'QS. GHAFIR : 60' },
      { id: 5, title: '05 · Rewind & Hujan Cahaya', tag: 'REWIND → PLAY' },
      { id: 6, title: '06 · Janji Pengabulan', tag: 'AYAT & HADIS' }
    ],
    segments: [
      {
        lang: 'id',
        ttsText: 'Setiap malam kau angkat tanganmu, berbisik lirih menembus langit yang gelap.',
        ar: 'رَبَّنَا تَقَبَّلْ مِنَّا إِنَّكَ أَنْتَ السَّمِيعُ الْعَلِيمُ',
        id: 'Setiap malam kau angkat tanganmu, berbisik lirih menembus langit yang gelap.',
        ref: '',
        act: 'dua_spark',
        pauseAfter: 0.28
      },
      {
        lang: 'id',
        ttsText: 'Lalu waktu berlalu, badai datang menguji, dan kau bertanya mengapa belum terjawab.',
        ar: 'وَاللَّهُ يَعْلَمُ وَأَنْتُمْ لَا تَعْلَمُونَ',
        id: 'Lalu waktu berlalu, badai datang menguji, dan kau bertanya mengapa belum terjawab.',
        ref: '',
        act: 'danger_test',
        pauseAfter: 0.36
      },
      {
        lang: 'id',
        ttsText: 'Padahal langit tidak pernah tuli. Allah berfirman.',
        ar: 'فَإِنِّي قَرِيبٌ أُجِيبُ دَعْوَةَ الدَّاعِ',
        id: 'Padahal langit tidak pernah tuli. Allah berfirman...',
        ref: '',
        act: 'kneel',
        pauseAfter: 0.44
      },
      {
        lang: 'ar',
        ttsText: 'ادْعُونِي أَسْتَجِبْ لَكُمْ',
        ar: 'ادْعُونِي أَسْتَجِبْ لَكُمْ',
        id: 'Berdoalah kepada-Ku, niscaya akan Aku perkenankan bagimu.',
        ref: 'QS. GHAFIR : 60',
        act: 'dome_shield',
        pauseAfter: 0.34
      },
      {
        lang: 'id',
        ttsText: 'Entah dikabulkan langsung, menjadi perisai dari musibah yang tak kau lihat, atau disimpan sebagai cahaya di akhirat.',
        ar: 'إِمَّا أَنْ يُعَجَّلَ لَهُ وَإِمَّا أَنْ يُدَّخَرَ لَهُ',
        id: 'Dikabulkan langsung, jadi perisai musibah, atau disimpan jadi cahaya di akhirat.',
        ref: 'HR. AHMAD NO. 11133',
        act: 'three_stars',
        pauseAfter: 1.50
      },
      {
        lang: 'id',
        ttsText: 'Teruslah berdoa. Tidak satu pun pintamu yang jatuh sia-sia.',
        ar: 'وَاسْجُدْ وَاقْتَرِبْ',
        id: 'Teruslah berdoa. Tidak satu pun pintamu yang jatuh sia-sia.',
        ref: '',
        act: 'embrace',
        pauseAfter: 4.60
      }
    ]
  }
];

function writeWavStereo(filePath, L, R) {
  const n = L.length;
  const buf = Buffer.alloc(44 + n * 4);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + n * 4, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24);
  buf.writeUInt32LE(SR * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(n * 4, 40);
  for (let i = 0; i < n; i++) {
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * 32767))), 44 + i * 4);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * 32767))), 46 + i * 4);
  }
  fs.writeFileSync(filePath, buf);
}

function generateSpiritualBgm(outMp3) {
  console.log('Synthesizing 44.1 kHz Stereo Atmospheric Spiritual BGM...');
  const loopSec = 36.0;
  const totalSamples = Math.floor(loopSec * SR);
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  // Modal D-minor contemplative chords (4 chords x 9s = 36s)
  const chords = [
    [73.42, 110.00, 146.83, 174.61, 220.00, 329.63], // Dm9
    [58.27, 87.31, 116.54, 146.83, 174.61, 220.00],  // Bbmaj7
    [49.00, 73.42, 98.00, 116.54, 146.83, 220.00],   // Gm9
    [55.00, 82.41, 110.00, 146.83, 164.81, 277.18]   // A7sus4 -> A
  ];
  const chordDur = 9.0;
  const xfade = 1.6;

  const evalChordVoice = (freqs, t, voiceWeight) => {
    let sl = 0, sr = 0;
    const vib = Math.sin(2 * Math.PI * 4.6 * t) * 0.0022;
    for (let k = 0; k < freqs.length; k++) {
      const f = freqs[k] * (1 + vib);
      const det = (k % 2 === 0 ? 1 : -1) * 0.32;
      const w = k === 0 ? 0.32 : (k < 3 ? 0.22 : 0.14);
      const phL = 2 * Math.PI * (f - det) * t;
      const phR = 2 * Math.PI * (f + det) * t;
      // Warm choir-hum formant (fundamental + gentle 2nd & 3rd partials)
      const hL = Math.sin(phL) + 0.34 * Math.sin(phL * 2.0 + 0.4) + 0.11 * Math.sin(phL * 3.0);
      const hR = Math.sin(phR) + 0.34 * Math.sin(phR * 2.0 + 0.4) + 0.11 * Math.sin(phR * 3.0);
      sl += hL * w;
      sr += hR * w;
    }
    return [sl * voiceWeight, sr * voiceWeight];
  };

  for (let i = 0; i < totalSamples; i++) {
    const t = i / SR;
    const cIdx = Math.floor(t / chordDur) % chords.length;
    const nextIdx = (cIdx + 1) % chords.length;
    const localT = t - Math.floor(t / chordDur) * chordDur;

    let [sl, sr] = evalChordVoice(chords[cIdx], t, 1.0);
    if (localT > chordDur - xfade) {
      const p = (localT - (chordDur - xfade)) / xfade;
      const fadeOut = Math.cos(p * Math.PI * 0.5);
      const fadeIn = Math.sin(p * Math.PI * 0.5);
      const [nl, nr] = evalChordVoice(chords[nextIdx], t, 1.0);
      sl = sl * fadeOut + nl * fadeIn;
      sr = sr * fadeOut + nr * fadeIn;
    }

    // Gentle breathing shimmer
    const breath = 0.85 + 0.15 * Math.sin(2 * Math.PI * (t / 4.5));
    L[i] = sl * 0.12 * breath;
    R[i] = sr * 0.12 * breath;
  }

  // Sparse resonant felt-piano / harp reflection notes
  const arpNotes = [
    [0.8, 587.33], [3.2, 440.00], [5.8, 349.23],
    [9.8, 466.16], [12.4, 349.23], [15.0, 293.66],
    [18.8, 392.00], [21.5, 440.00], [24.2, 587.33],
    [27.8, 440.00], [30.5, 329.63], [33.2, 554.37]
  ];
  for (let n = 0; n < arpNotes.length; n++) {
    const [t0, hz] = arpNotes[n];
    const dur = 3.2;
    const s0 = Math.floor(t0 * SR);
    const len = Math.floor(dur * SR);
    const panL = n % 2 === 0 ? 0.85 : 0.58;
    const panR = n % 2 === 0 ? 0.58 : 0.85;
    for (let j = 0; j < len; j++) {
      const idx = (s0 + j) % totalSamples;
      const dt = j / SR;
      const env = (dt < 0.025 ? dt / 0.025 : 1.0) * Math.exp(-dt / 1.05);
      const tone = (Math.sin(2 * Math.PI * hz * dt) + 0.18 * Math.sin(2 * Math.PI * hz * 2 * dt)) * env * 0.065;
      L[idx] += tone * panL;
      R[idx] += tone * panR;
    }
  }

  // Stereo ambient feedback delay for spaciousness
  const delayL = Math.floor(0.37 * SR);
  const delayR = Math.floor(0.51 * SR);
  for (let i = 0; i < totalSamples; i++) {
    const srcL = L[(i - delayL + totalSamples) % totalSamples];
    const srcR = R[(i - delayR + totalSamples) % totalSamples];
    L[i] += srcR * 0.22;
    R[i] += srcL * 0.22;
  }

  // Soft loop boundary smoothing & peak normalize to ~0.18
  let peak = 0;
  for (let i = 0; i < totalSamples; i++) {
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
  }
  const norm = peak > 0 ? 0.18 / peak : 1;
  for (let i = 0; i < totalSamples; i++) {
    L[i] *= norm;
    R[i] *= norm;
  }

  const tmpWav = path.join(os.tmpdir(), `cahaya_bgm_${process.pid}.wav`);
  writeWavStereo(tmpWav, L, R);
  fs.mkdirSync(path.dirname(outMp3), { recursive: true });
  execFileSync(ffmpegPath, [
    '-y', '-i', tmpWav,
    '-af', 'lowpass=f=6800,highpass=f=45',
    '-codec:a', 'libmp3lame', '-b:a', '192k', outMp3
  ], { stdio: 'ignore' });
  try { fs.unlinkSync(tmpWav); } catch {}
  console.log('✓ BGM generated:', outMp3);
}

function buildProportionalWords(text, start, end, lang) {
  const tokens = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];
  const totalChars = tokens.reduce((s, w) => s + Math.max(2, w.length), 0);
  const span = Math.max(0.25, end - start);
  let cur = start;
  return tokens.map((w, i) => {
    const frac = Math.max(2, w.length) / totalChars;
    const dur = span * frac;
    const wStart = Number(cur.toFixed(3));
    const wEnd = Number((i === tokens.length - 1 ? end : cur + dur).toFixed(3));
    cur += dur;
    return { word: w, lang, start: wStart, end: wEnd };
  });
}

async function synthesizeSegmentWithRetry(voice, ttsText, segTmp, rate, pitch, maxAttempts = 6) {
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const tts = new MsEdgeTTS({ connectionTimeoutMs: 25000 });
    tts._connectionTimeoutMs = 25000;
    try {
      await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
        wordBoundaryEnabled: true,
        sentenceBoundaryEnabled: true
      });
      await tts.toFile(segTmp, ttsText, { rate, pitch, volume: '+0%' });
      tts.close();
      return;
    } catch (err) {
      try { tts.close(); } catch {}
      if (attempt === maxAttempts) throw err;
      console.warn(`  [retry ${attempt}/${maxAttempts}] Edge TTS timeout/error, retrying in ${(1.5 * attempt).toFixed(1)}s...`);
      await new Promise(r => setTimeout(r, 1500 * attempt));
    }
  }
}

async function synthesizeEpisode(epDef, force = false) {
  console.log(`\nBuilding ${epDef.key} (${epDef.folder})...`);
  const epDir = path.join(EPS_DIR, epDef.folder);
  const voMp3Existing = path.join(epDir, 'vo.mp3');
  const segJsonExisting = path.join(epDir, 'segments.json');
  const wordsJsonExisting = path.join(epDir, 'words_parsed.json');
  if (!force && fs.existsSync(voMp3Existing) && fs.existsSync(segJsonExisting) && fs.existsSync(wordsJsonExisting)) {
    const segData = JSON.parse(fs.readFileSync(segJsonExisting, 'utf8'));
    const allWords = JSON.parse(fs.readFileSync(wordsJsonExisting, 'utf8'));
    const segmentsOut = segData.segments;
    const s1 = segmentsOut[1], s2 = segmentsOut[2], s3 = segmentsOut[3];
    const shots = [
      { ...epDef.shotsMeta[0], start: 0.0, end: s1.start },
      { ...epDef.shotsMeta[1], start: s1.start, end: s2.start },
      { ...epDef.shotsMeta[2], start: s2.start, end: s3.start },
      { ...epDef.shotsMeta[3], start: s3.start, end: segData.rewindStart },
      { ...epDef.shotsMeta[4], start: segData.rewindStart, end: segData.closingStart },
      { ...epDef.shotsMeta[5], start: segData.closingStart, end: segData.dur }
    ];
    console.log(`✓ Reusing existing ${epDef.key}: ${segData.dur}s`);
    return {
      id: epDef.key,
      folder: epDef.folder,
      title: epDef.title,
      tag: epDef.tag,
      dur: segData.dur,
      rewindStart: segData.rewindStart,
      rewindEnd: segData.rewindEnd,
      closingStart: segData.closingStart,
      hookLines: epDef.hookLines,
      hookAccent: epDef.hookAccent,
      closingAr: epDef.closingAr,
      closingId: epDef.closingId,
      closingSource: epDef.closingSource,
      shots,
      segments: segmentsOut,
      words: allWords,
      sfxCues: segData.sfxCues,
      voMp3Path: voMp3Existing
    };
  }
  fs.mkdirSync(epDir, { recursive: true });
  const tmpDir = path.join(os.tmpdir(), `cahaya_ep_${epDef.key}_${process.pid}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  const wavPieces = [];
  const rawEvents = [];
  const segmentsOut = [];
  const allWords = [];
  let cursorSec = 0.35; // gentle 0.35s breath before first narration

  const makeSilenceWav = (durSec, outPath) => {
    execFileSync(ffmpegPath, [
      '-y', '-f', 'lavfi', '-i', `anullsrc=r=24000:cl=mono`,
      '-t', durSec.toFixed(3), '-c:a', 'pcm_s16le', outPath
    ], { stdio: 'ignore' });
  };

  const leadSil = path.join(tmpDir, 'sil_lead.wav');
  makeSilenceWav(cursorSec, leadSil);
  wavPieces.push(leadSil);

  try {
    for (let i = 0; i < epDef.segments.length; i++) {
      const seg = epDef.segments[i];
      const segTmp = path.join(tmpDir, `seg_${i}`);
      fs.mkdirSync(segTmp, { recursive: true });

      const voice = seg.lang === 'ar' ? 'ar-SA-HamedNeural' : 'id-ID-ArdiNeural';
      const rate = seg.lang === 'ar' ? '-8%' : '-4%';
      const pitch = seg.lang === 'ar' ? '-2Hz' : '-3Hz';

      await synthesizeSegmentWithRetry(voice, seg.ttsText, segTmp, rate, pitch);

      const rawMp3 = path.join(segTmp, 'audio.mp3');
      const segWav = path.join(segTmp, 'audio.wav');
      execFileSync(ffmpegPath, [
        '-y', '-i', rawMp3, '-ar', '24000', '-ac', '1',
        '-af', 'silenceremove=start_periods=1:start_silence=0.04:start_threshold=-55dB,areverse,silenceremove=start_periods=1:start_silence=0.06:start_threshold=-55dB,areverse,aecho=0.85:0.75:38:0.12',
        segWav
      ], { stdio: 'ignore' });

      const durSec = Math.max(0.25, (fs.statSync(segWav).size - 44) / (24000 * 2));
      const meta = JSON.parse(fs.readFileSync(path.join(segTmp, 'metadata.json'), 'utf8'));
      const wb = (meta.Metadata || []).filter(m => m.Type === 'WordBoundary');

      // Shift word boundary times relative to first word offset to align with trimmed WAV
      const firstOff = wb.length ? (wb[0].Data.Offset / 10000000) : 0;
      const trimOffset = Math.max(0, firstOff - 0.03);
      const segStart = Number(cursorSec.toFixed(3));
      const segEnd = Number((cursorSec + durSec).toFixed(3));

      const arWords = [];
      const idWords = [];
      wb.forEach(m => {
        rawEvents.push(m);
        const wStart = Number((cursorSec + Math.max(0, (m.Data.Offset / 10000000) - trimOffset)).toFixed(3));
        const wEnd = Number(Math.min(segEnd, wStart + (m.Data.Duration / 10000000)).toFixed(3));
        const entry = { word: m.Data.text.Text, lang: seg.lang, start: wStart, end: Math.max(wStart + 0.05, wEnd) };
        if (seg.lang === 'ar') arWords.push(entry);
        else idWords.push(entry);
      });

      const subWords = seg.lang === 'id'
        ? (idWords.length ? idWords : buildProportionalWords(seg.id, segStart, segEnd, 'id'))
        : buildProportionalWords(seg.id, segStart, segEnd, 'id');

      subWords.forEach(w => {
        allWords.push({ idx: allWords.length, ...w });
      });

      segmentsOut.push({
        idx: i,
        start: segStart,
        end: segEnd,
        pauseAfter: seg.pauseAfter,
        lang: seg.lang,
        ar: seg.ar,
        id: seg.id,
        ref: seg.ref,
        act: seg.act,
        words: subWords,
        arWords
      });

      wavPieces.push(segWav);
      cursorSec += durSec;

      const pauseSil = path.join(tmpDir, `sil_${i}.wav`);
      makeSilenceWav(seg.pauseAfter, pauseSil);
      wavPieces.push(pauseSil);
      cursorSec += seg.pauseAfter;
    }

    const totalDur = Number(cursorSec.toFixed(2));
    const voMp3 = path.join(epDir, 'vo.mp3');
    const concatTxt = path.join(tmpDir, 'concat.txt');
    fs.writeFileSync(concatTxt, wavPieces.map(p => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
    execFileSync(ffmpegPath, [
      '-y', '-f', 'concat', '-safe', '0', '-i', concatTxt,
      '-codec:a', 'libmp3lame', '-b:a', '128k', voMp3
    ], { stdio: 'ignore' });

    // Compute exact timings for shots, rewind window, and cinematic SFX cues
    const s0 = segmentsOut[0], s1 = segmentsOut[1], s2 = segmentsOut[2];
    const s3 = segmentsOut[3], s4 = segmentsOut[4], s5 = segmentsOut[5];
    const rewindStart = Number((s4.end + 0.10).toFixed(3));
    const rewindEnd = Number((s5.start - 0.05).toFixed(3));
    const closingStart = Number((s5.end + 0.30).toFixed(3));

    const shots = [
      { ...epDef.shotsMeta[0], start: 0.0, end: s1.start },
      { ...epDef.shotsMeta[1], start: s1.start, end: s2.start },
      { ...epDef.shotsMeta[2], start: s2.start, end: s3.start },
      { ...epDef.shotsMeta[3], start: s3.start, end: rewindStart },
      { ...epDef.shotsMeta[4], start: rewindStart, end: closingStart },
      { ...epDef.shotsMeta[5], start: closingStart, end: totalDur }
    ];

    const sfxCues = [
      { t: Number((s1.start + 0.25).toFixed(2)), type: 'crack', pitch: 1.0 },
      { t: Number((s3.start + 0.12).toFixed(2)), type: 'ripple', pitch: 1.0 },
      { t: Number((s4.start + 0.22).toFixed(2)), type: 'ripple', pitch: 1.12 },
      { t: Number(rewindStart.toFixed(2)), type: 'rewind', pitch: 1.0 },
      { t: Number(s5.start.toFixed(2)), type: 'swell', pitch: 1.0 },
      { t: Number((closingStart + 0.20).toFixed(2)), type: 'wind', pitch: 1.0 }
    ];

    fs.writeFileSync(path.join(epDir, 'metadata.json'), JSON.stringify({ Metadata: rawEvents }, null, 2), 'utf8');
    fs.writeFileSync(path.join(epDir, 'words_parsed.json'), JSON.stringify(allWords, null, 2), 'utf8');
    fs.writeFileSync(path.join(epDir, 'segments.json'), JSON.stringify({
      dur: totalDur,
      rewindStart,
      rewindEnd,
      closingStart,
      segments: segmentsOut,
      sfxCues
    }, null, 2), 'utf8');

    const naskahMd = [
      `# ${epDef.title}`,
      ``,
      `- **Durasi**: ${totalDur}s`,
      `- **Hook Atas**: ${epDef.hookLines.join(' ')} **${epDef.hookAccent}**`,
      `- **Sumber**: ${epDef.closingSource}`,
      ``,
      `## Naskah`,
      ...segmentsOut.map((s, idx) => `${idx + 1}. **[${s.start}s–${s.end}s | ${s.lang.toUpperCase()} | ${s.act}]**\n   - AR: ${s.ar}\n   - ID: ${s.id}${s.ref ? ` (${s.ref})` : ''}`),
      ``,
      `## Kartu Penutup (${closingStart}s–${totalDur}s)`,
      `- AR: ${epDef.closingAr.join(' ')}`,
      `- ID: ${epDef.closingId.join(' ')}`
    ].join('\n');
    fs.writeFileSync(path.join(epDir, 'naskah.md'), naskahMd, 'utf8');

    const sbMd = [
      `# Storyboard · ${epDef.title}`,
      ``,
      ...shots.map(sh => `- **${sh.title}** (\`${sh.start.toFixed(2)}s – ${sh.end.toFixed(2)}s\`) · \`${sh.tag}\``)
    ].join('\n');
    fs.writeFileSync(path.join(epDir, 'storyboard.md'), sbMd, 'utf8');

    console.log(`✓ ${epDef.key}: ${totalDur}s (${segmentsOut.length} segments, rewind ${rewindStart}s–${rewindEnd}s, closing ${closingStart}s)`);

    return {
      id: epDef.key,
      folder: epDef.folder,
      title: epDef.title,
      tag: epDef.tag,
      dur: totalDur,
      rewindStart,
      rewindEnd,
      closingStart,
      hookLines: epDef.hookLines,
      hookAccent: epDef.hookAccent,
      closingAr: epDef.closingAr,
      closingId: epDef.closingId,
      closingSource: epDef.closingSource,
      shots,
      segments: segmentsOut,
      words: allWords,
      sfxCues,
      voMp3Path: voMp3
    };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  const force = process.argv.includes('--force');
  const bgmPath = path.join(AUDIO_DIR, 'bgm_spiritual.mp3');
  if (force || !fs.existsSync(bgmPath)) {
    generateSpiritualBgm(bgmPath);
  } else {
    console.log('✓ Reusing existing BGM:', bgmPath);
  }

  const episodesMeta = {};
  const sfxCues = {};
  const voBundles = {};

  for (const epDef of EPISODE_DEFS) {
    const res = await synthesizeEpisode(epDef, force);
    const { voMp3Path, sfxCues: cues, ...cleanMeta } = res;
    episodesMeta[epDef.key] = cleanMeta;
    sfxCues[epDef.key] = cues;
    voBundles[epDef.key] = 'data:audio/mpeg;base64,' + fs.readFileSync(voMp3Path).toString('base64');
  }

  const studioMeta = {
    dir: '22-cahaya-kalbu',
    lang: 'id',
    styleFamily: 'luminous_spiritual',
    brand: 'CAHAYA KALBU',
    handle: '@cahayakalbu.id',
    courseTag: 'REFLEKSI ISLAMI · BILINGUAL AR+ID',
    accent: '#f5b82e',
    voices: ['ar-SA-HamedNeural', 'id-ID-ArdiNeural'],
    episodes: episodesMeta,
    sfxCues
  };

  fs.writeFileSync(path.join(ACC_DIR, 'studio_meta.json'), JSON.stringify(studioMeta, null, 2), 'utf8');

  const bgmUri = 'data:audio/mpeg;base64,' + fs.readFileSync(bgmPath).toString('base64');
  const bundleJs = [
    `window.STUDIO_BGM = ${JSON.stringify(bgmUri)};`,
    `window.STUDIO_VO = ${JSON.stringify(voBundles)};`
  ].join('\n');
  fs.writeFileSync(path.join(ACC_DIR, 'assets_bundle.js'), bundleJs, 'utf8');

  console.log('\n✓ All audio, episode metadata, and assets_bundle.js built cleanly!');
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
