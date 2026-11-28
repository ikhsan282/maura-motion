#!/usr/bin/env node
/**
 * Maura Motion · One-Command New Episode Generator (`tools/new_episode.js`)
 * Generates msedge-tts VO MP3, word-boundary timestamps (words_parsed.json),
 * naskah.md, storyboard.md, offline assets_bundle.js entry, and registers the
 * new episode cleanly inside <account>/render_studio.html (for 05..21).
 *
 * Supports optional inline bilingual segments `[EN: ...]` (ideal for account 17).
 *
 * Usage:
 *   node tools/new_episode.js --account 17-komunikasi-kantor --title "Cara Follow Up Atasan" --script "Kirim follow up sopan. [EN: Following up gently on the slides.] Coba besok pagi."
 *   node tools/new_episode.js --account 13-ai-skill-kantor --title "Trik Shortcut Excel" --script-file script.txt
 *   node tools/new_episode.js --account 22-cahaya-kalbu --title "Sabar & Ikhlas" --script "..." --dry-run
 */

module.paths.push(require('path').join(__dirname, '..', 'node_modules'));
const { MsEdgeTTS, OUTPUT_FORMAT } = require('msedge-tts');
const ffmpegPath = require('ffmpeg-static');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ROOT = path.resolve(__dirname, '..');
const FEMALE_ACCOUNTS = new Set(['06', '09', '10', '12', '15', '19']);

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = { dryRun: false, inject: true, rate: '+7%', pitch: '+0Hz' };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--account') opts.account = args[++i];
    else if (a === '--title') opts.title = args[++i];
    else if (a === '--ep') opts.ep = args[++i];
    else if (a === '--script') opts.script = args[++i];
    else if (a === '--script-file') opts.scriptFile = args[++i];
    else if (a === '--voice') opts.voice = args[++i];
    else if (a === '--lang') opts.lang = args[++i];
    else if (a === '--rate') opts.rate = args[++i];
    else if (a === '--pitch') opts.pitch = args[++i];
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--no-inject') opts.inject = false;
  }
  return opts;
}

function slugify(s) {
  return String(s || 'episode')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 38) || 'baru';
}

function detectNextEpisodeKey(accDir) {
  const epsPath = path.join(ROOT, accDir, 'episodes');
  if (!fs.existsSync(epsPath)) return 'eps01';
  const nums = fs.readdirSync(epsPath)
    .filter(d => fs.statSync(path.join(epsPath, d)).isDirectory())
    .map(d => {
      const m = d.match(/^eps(\d{2})/);
      return m ? parseInt(m[1], 10) : 0;
    })
    .filter(n => n > 0);
  const next = nums.length ? Math.max(...nums) + 1 : 1;
  return 'eps' + String(next).padStart(2, '0');
}

function resolveDefaultVoice(accDir, lang) {
  const accNum = accDir.slice(0, 2);
  if (lang === 'en' || accDir.endsWith('-en')) return 'en-US-AndrewNeural';
  return FEMALE_ACCOUNTS.has(accNum) ? 'id-ID-GadisNeural' : 'id-ID-ArdiNeural';
}

// Splits text into alternating ID/EN segments if inline `[EN: ...]` markers exist.
function parseBilingualSegments(script, defaultVoice, defaultLang, rate, pitch) {
  const re = /\[EN:\s*([^\]]+)\]/gi;
  const segments = [];
  let last = 0, match;
  while ((match = re.exec(script)) !== null) {
    const pre = script.slice(last, match.index).trim();
    if (pre) segments.push({ text: pre, voice: defaultVoice, lang: defaultLang, rate, pitch });
    const enTxt = match[1].trim();
    if (enTxt) segments.push({ text: enTxt, voice: 'en-US-AndrewNeural', lang: 'en', rate: '+4%', pitch: '+0Hz' });
    last = match.index + match[0].length;
  }
  const tail = script.slice(last).trim();
  if (tail) segments.push({ text: tail, voice: defaultVoice, lang: defaultLang, rate, pitch });
  if (!segments.length) segments.push({ text: script.trim(), voice: defaultVoice, lang: defaultLang, rate, pitch });
  return segments;
}

async function synthesizeTts(segments, outMp3, outMetaJson, outWordsJson) {
  const tmpDir = path.join(os.tmpdir(), `maura_new_ep_${process.pid}_${Date.now()}`);
  fs.mkdirSync(tmpDir, { recursive: true });
  const wavFiles = [];
  const allWords = [];
  const rawEvents = [];
  let offsetSec = 0;

  try {
    for (let i = 0; i < segments.length; i++) {
      const seg = segments[i];
      const segDir = path.join(tmpDir, `seg_${i}`);
      fs.mkdirSync(segDir, { recursive: true });
      const tts = new MsEdgeTTS();
      await tts.setMetadata(seg.voice, OUTPUT_FORMAT.AUDIO_24KHZ_96KBITRATE_MONO_MP3, {
        wordBoundaryEnabled: true,
        sentenceBoundaryEnabled: true
      });
      await tts.toFile(segDir, seg.text, { pitch: seg.pitch, rate: seg.rate, volume: '+0%' });
      tts.close();

      const segMp3 = path.join(segDir, 'audio.mp3');
      const segWav = path.join(segDir, 'audio.wav');
      execFileSync(ffmpegPath, [
        '-y', '-i', segMp3, '-ar', '24000', '-ac', '1',
        '-af', 'silenceremove=start_periods=1:start_silence=0.05:start_threshold=-55dB,areverse,silenceremove=start_periods=1:start_silence=0.08:start_threshold=-55dB,areverse',
        segWav
      ], { stdio: 'ignore' });
      const durSec = Math.max(0.2, (fs.statSync(segWav).size - 44) / (24000 * 2));

      const rawMeta = JSON.parse(fs.readFileSync(path.join(segDir, 'metadata.json'), 'utf8'));
      const segWords = (rawMeta.Metadata || []).filter(m => m.Type === 'WordBoundary');
      segWords.forEach(m => {
        rawEvents.push(m);
        allWords.push({
          idx: allWords.length,
          word: m.Data.text.Text,
          lang: seg.lang,
          start: Number((offsetSec + m.Data.Offset / 10000000).toFixed(3)),
          end: Number((offsetSec + (m.Data.Offset + m.Data.Duration) / 10000000).toFixed(3))
        });
      });

      wavFiles.push(segWav);
      offsetSec += durSec;
    }

    if (wavFiles.length === 1) {
      execFileSync(ffmpegPath, ['-y', '-i', wavFiles[0], '-codec:a', 'libmp3lame', '-b:a', '96k', outMp3], { stdio: 'ignore' });
    } else {
      const concatList = path.join(tmpDir, 'list.txt');
      fs.writeFileSync(concatList, wavFiles.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join('\n'), 'utf8');
      execFileSync(ffmpegPath, ['-y', '-f', 'concat', '-safe', '0', '-i', concatList, '-codec:a', 'libmp3lame', '-b:a', '96k', outMp3], { stdio: 'ignore' });
    }

    fs.writeFileSync(outMetaJson, JSON.stringify({ Metadata: rawEvents }, null, 2), 'utf8');
    fs.writeFileSync(outWordsJson, JSON.stringify(allWords, null, 2), 'utf8');
    return { words: allWords, dur: Number((offsetSec + 0.65).toFixed(2)) };
  } finally {
    try { fs.rmSync(tmpDir, { recursive: true, force: true }); } catch {}
  }
}

function buildAutoShots(dur, title) {
  const numShots = 5;
  const tags = ['HOOK', 'MASALAH', 'FAKTA', 'SOLUSI', 'CTA'];
  const labels = ['Pembuka', 'Pemicu', 'Penjelasan', 'Inti Praktis', 'Penutup & CTA'];
  const shots = [];
  for (let i = 0; i < numShots; i++) {
    const start = Number(((dur * i) / numShots).toFixed(2));
    const end = Number(((dur * (i + 1)) / numShots).toFixed(2));
    shots.push({
      id: i + 1,
      start,
      end,
      tag: tags[i],
      title: `${String(i + 1).padStart(2, '0')} · ${labels[i]}`,
      headline: i === 0 ? title.toUpperCase() : labels[i].toUpperCase()
    });
  }
  return shots;
}

function injectIntoStudioBundleAndHtml(accDir, epKey, epFolderName, title, dur, shots, words, voMp3Path) {
  const accPath = path.join(ROOT, accDir);
  const bundlePath = path.join(accPath, 'assets_bundle.js');
  if (fs.existsSync(bundlePath)) {
    const voB64 = fs.readFileSync(voMp3Path).toString('base64');
    const appendLine = `\nwindow.STUDIO_VO = window.STUDIO_VO || {}; window.STUDIO_VO[${JSON.stringify(epKey)}] = "data:audio/mpeg;base64,${voB64}";\n`;
    fs.appendFileSync(bundlePath, appendLine, 'utf8');
  }

  const studioPath = path.join(accPath, 'render_studio.html');
  if (!fs.existsSync(studioPath)) return { injected: false, reason: 'no render_studio.html' };
  let html = fs.readFileSync(studioPath, 'utf8');
  if (!html.includes('const STUDIO_META = ')) {
    return { injected: false, reason: 'custom non-STUDIO_META studio (assets saved to episodes/)' };
  }

  // 1. Update STUDIO_META JSON safely
  const marker = 'const STUDIO_META = ';
  const mIdx = html.indexOf(marker);
  const lineEnd = html.indexOf('\n', mIdx);
  if (mIdx < 0 || lineEnd < 0) return { injected: false, reason: 'STUDIO_META boundary not found' };
  const rawLine = html.slice(mIdx + marker.length, lineEnd).replace(/\r$/, '');
  const metaJsonStr = rawLine.replace(/;\s*$/, '');
  const meta = JSON.parse(metaJsonStr);

  meta.episodes = meta.episodes || {};
  meta.episodes[epKey] = {
    folder: epFolderName,
    title: `${epKey.toUpperCase()} · ${title}`,
    dur,
    shots,
    words,
    quizQ: `Poin terpenting dari "${title}" apa?`,
    quizA: 'PRAKTIKKAN SEGERA!',
    quizSub: 'Simpan & bagikan ke temanmu.'
  };
  meta.sfxCues = meta.sfxCues || {};
  meta.sfxCues[epKey] = shots.slice(1).map(s => ({ t: s.start, type: s.id === shots.length ? 'cheer' : 'pop', pitch: 1.0 }));
  html = html.slice(0, mIdx + marker.length) + JSON.stringify(meta) + ';' + html.slice(lineEnd);

  // 2. Add episode switcher button if missing
  if (!html.includes(`id="ep-tab-${epKey}"`)) {
    const epTabRe = /(<button class="ep-tab[^"]*" id="ep-tab-eps\d+"[^>]*>[^<]+<\/button>)(?![\s\S]*id="ep-tab-eps)/;
    const epNum = epKey.replace('eps', '');
    const newBtn = `$1\n      <button class="ep-tab" id="ep-tab-${epKey}" onclick="switchEpisode('${epKey}')">Eps ${epNum}</button>`;
    html = html.replace(epTabRe, newBtn);
  }

  fs.writeFileSync(studioPath, html, 'utf8');
  return { injected: true };
}

async function main() {
  const opts = parseArgs();
  if (!opts.account || !opts.title || (!opts.script && !opts.scriptFile)) {
    console.log('Usage: node tools/new_episode.js --account <dir> --title "<Title>" (--script "<Text>" | --script-file <path>) [--ep eps04] [--voice <voice>] [--lang id|en] [--dry-run] [--no-inject]');
    process.exit(1);
  }

  const accPath = path.join(ROOT, opts.account);
  if (!fs.existsSync(accPath)) throw new Error(`Account folder not found: ${opts.account}`);

  const scriptText = opts.scriptFile ? fs.readFileSync(path.resolve(opts.scriptFile), 'utf8').trim() : opts.script.trim();
  const epKey = opts.ep || detectNextEpisodeKey(opts.account);
  const lang = opts.lang || (opts.account.endsWith('-en') ? 'en' : 'id');
  const voice = opts.voice || resolveDefaultVoice(opts.account, lang);
  const epFolderName = `${epKey}-${slugify(opts.title)}`;
  const epDir = path.join(accPath, 'episodes', epFolderName);
  const segments = parseBilingualSegments(scriptText, voice, lang, opts.rate, opts.pitch);

  console.log(`[NEW EP] Account=${opts.account} | Key=${epKey} | Folder=${epFolderName}`);
  console.log(`[TTS] Voice=${voice} | Lang=${lang} | Segments=${segments.length}`);
  if (opts.dryRun) {
    console.log('[DRY RUN] Would create:', epDir);
    return;
  }

  fs.mkdirSync(epDir, { recursive: true });
  const voMp3 = path.join(epDir, 'vo.mp3');
  const metaJson = path.join(epDir, 'metadata.json');
  const wordsJson = path.join(epDir, 'words_parsed.json');
  const { words, dur } = await synthesizeTts(segments, voMp3, metaJson, wordsJson);
  const shots = buildAutoShots(dur, opts.title);

  const naskahMd = [
    `# ${epKey.toUpperCase()} · ${opts.title}`,
    ``,
    `**Akun**: ${opts.account}`,
    `**Suara TTS**: \`${voice}\``,
    `**Durasi**: ${dur}s (${words.length} kata)`,
    ``,
    `## Naskah Narasi`,
    ``,
    scriptText
  ].join('\n');
  fs.writeFileSync(path.join(epDir, 'naskah.md'), naskahMd, 'utf8');

  const sbMd = [
    `# Storyboard · ${opts.title}`,
    ``,
    ...shots.map(s => `- **${s.title}** (${s.start}s – ${s.end}s) [${s.tag}]`)
  ].join('\n');
  fs.writeFileSync(path.join(epDir, 'storyboard.md'), sbMd, 'utf8');

  console.log(`✓ Saved VO & timings (${dur}s, ${words.length} words) in ${epDir}`);

  if (opts.inject) {
    const res = injectIntoStudioBundleAndHtml(opts.account, epKey, epFolderName, opts.title, dur, shots, words, voMp3);
    if (res.injected) console.log(`✓ Registered ${epKey} into ${opts.account}/render_studio.html & assets_bundle.js`);
    else console.log(`ℹ Note: ${res.reason}`);
  }
}

main().catch(err => { console.error(err); process.exit(1); });
