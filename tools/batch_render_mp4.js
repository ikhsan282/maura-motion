#!/usr/bin/env node
/**
 * Maura Motion · High-Speed Multi-Worker Batch MP4 Renderer (Native 1080x1920 H.264 + AAC)
 * Supports all 22 studios (01..22), Chrome Canvas + double-buffered FFmpeg piping, libx264 (-preset veryfast -tune animation default) & optional Intel QSV (--encoder qsv),
 * parallel worker pool, WebAudio SFX offline mix, A/B Hook variants, and Social Upload Pack export.
 *
 * Usage examples:
 *   node tools/batch_render_mp4.js --list
 *   node tools/batch_render_mp4.js --account 17-komunikasi-kantor --episode eps01 --hook B --export-pack --out out/ep1_B.mp4
 *   node tools/batch_render_mp4.js --account 22-cahaya-kalbu --episode eps01 --fps 60 --out out/cahaya_60fps.mp4
 *   node tools/batch_render_mp4.js --all --workers 3 --skip-existing --export-pack --out-dir D:/Renders
 */

module.paths.push(require('path').join(__dirname, '..', 'node_modules'));
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const ffmpegPath = require('ffmpeg-static');

const ROOT = path.resolve(__dirname, '..');
const CHROME = process.env.CHROME_PATH || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const SR = 44100;
const CHUNK_FRAMES = 8;
const sleep = ms => new Promise(r => setTimeout(r, ms));

function parseArgs() {
  const args = process.argv.slice(2);
  const opts = {
    hook: 'A', all: false, list: false, port: 9350, dryRun: false,
    fps: 30, workers: null, encoder: 'auto', skipExisting: false,
    exportPack: false, noGpu: true, stills: null, range: null, noDuck: false
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--account') opts.account = args[++i];
    else if (a === '--episode') opts.episode = args[++i];
    else if (a === '--hook') opts.hook = (args[++i] || 'A').toUpperCase();
    else if (a === '--out') opts.out = args[++i];
    else if (a === '--out-dir') opts.outDir = args[++i];
    else if (a === '--port') opts.port = Number(args[++i]) || 9350;
    else if (a === '--fps') opts.fps = Math.max(15, Math.min(60, Number(args[++i]) || 30));
    else if (a === '--workers') opts.workers = Math.max(1, Math.min(6, Number(args[++i]) || 1));
    else if (a === '--encoder') opts.encoder = (args[++i] || 'auto').toLowerCase();
    else if (a === '--stills') opts.stills = (args[++i] || '').split(',').map(Number).filter(n => Number.isFinite(n) && n >= 0);
    else if (a === '--range') opts.range = args[++i];
    else if (a === '--no-duck') opts.noDuck = true;
    else if (a === '--all') opts.all = true;
    else if (a === '--list') opts.list = true;
    else if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--skip-existing') opts.skipExisting = true;
    else if (a === '--export-pack') opts.exportPack = true;
    else if (a === '--gpu') opts.noGpu = false;
    else if (a === '--no-gpu') opts.noGpu = true;
  }
  if (opts.workers === null) opts.workers = opts.all ? 3 : 1;
  return opts;
}

function detectEncoder(req) {
  if (req === 'qsv') return 'h264_qsv';
  return 'libx264';
}

function discoverAccounts() {
  return fs.readdirSync(ROOT)
    .filter(d => /^\d{2}-/.test(d) && fs.existsSync(path.join(ROOT, d, 'render_studio.html')))
    .sort();
}

function discoverEpisodeKeys(accDir) {
  const accPath = path.join(ROOT, accDir);
  const epsPath = path.join(accPath, 'episodes');
  if (!fs.existsSync(epsPath)) return ['eps01'];
  const dirs = fs.readdirSync(epsPath).filter(f => fs.statSync(path.join(epsPath, f)).isDirectory()).sort();
  if (!dirs.length) return ['eps01'];
  return dirs.map((d, idx) => {
    const m = d.match(/^(eps\d{2})/);
    return m ? m[1] : 'eps' + String(idx + 1).padStart(2, '0');
  });
}

function findEpisodeAudio(accDir, epKey, epFolder, hook) {
  const accPath = path.join(ROOT, accDir);
  const audioDir = path.join(accPath, 'assets', 'audio');
  const epPath = epFolder ? path.join(accPath, 'episodes', epFolder) : null;

  // 1. Bespoke score-only accounts (04 & 23)
  if ((accDir.startsWith('04-') || accDir.startsWith('23-')) && fs.existsSync(audioDir)) {
    const score = fs.readdirSync(audioDir).find(f => f.startsWith(`score_${epKey}_`) && f.endsWith('.mp3'));
    if (score) return { voFile: null, bgmFile: path.join(audioDir, score), isScoreOnly: true };
  }

  // 2. Per-episode vo.mp3 / vo_hookB.mp3 (03 & 05..21)
  let voFile = null;
  if (epPath && fs.existsSync(epPath)) {
    const voB = path.join(epPath, 'vo_hookB.mp3');
    const voA = path.join(epPath, 'vo.mp3');
    if (hook === 'B' && fs.existsSync(voB)) voFile = voB;
    else if (fs.existsSync(voA)) voFile = voA;
  }

  // 3. Legacy assets/audio/vo_epsXX_*.mp3 (01 & 02)
  if (!voFile && fs.existsSync(audioDir)) {
    const match = fs.readdirSync(audioDir).find(f => f.startsWith(`vo_${epKey}_`) && f.endsWith('.mp3'));
    if (match) voFile = path.join(audioDir, match);
  }

  // 4. Shared BGM track (03 & 05..22)
  let bgmFile = null;
  if (fs.existsSync(audioDir)) {
    const candidates = ['bgm_spiritual.mp3', 'bgm_ceria.mp3', 'bgm_modern.mp3', 'bgm_en_modern.mp3', 'bgm_tekno.mp3'];
    const found = candidates.map(f => path.join(audioDir, f)).find(p => fs.existsSync(p));
    if (found) bgmFile = found;
  }
  return { voFile, bgmFile, isScoreOnly: false };
}

function discoverHooksForEpisode(accDir, epKey, reqHook) {
  if (reqHook !== 'ALL') return [reqHook];
  const epsDir = path.join(ROOT, accDir, 'episodes');
  let hasHookB = false;
  if (fs.existsSync(epsDir)) {
    const epDirName = fs.readdirSync(epsDir).find(d => d.startsWith(epKey));
    if (epDirName && fs.existsSync(path.join(epsDir, epDirName, 'vo_hookB.mp3'))) hasHookB = true;
  }
  if (!hasHookB && epKey === 'eps01') {
    const accNum = parseInt(accDir.slice(0, 2), 10);
    if (accNum >= 15 && accNum <= 21) hasHookB = true;
  }
  return hasHookB ? ['A', 'B'] : ['A'];
}

function synthesizeSfxWav(sfxCues, durSec, outWav) {
  if (!sfxCues || !sfxCues.length) return false;
  const totalSamples = Math.ceil((durSec + 0.4) * SR);
  const L = new Float32Array(totalSamples);
  const R = new Float32Array(totalSamples);

  const addTone = (t0, dur, fnSample, gain) => {
    const s0 = Math.max(0, Math.floor(t0 * SR));
    const n = Math.floor(dur * SR);
    for (let i = 0; i < n && s0 + i < totalSamples; i++) {
      const dt = i / SR;
      const v = fnSample(dt, dur) * gain;
      L[s0 + i] += v;
      R[s0 + i] += v;
    }
  };

  const addStereoTone = (t0, dur, fnSample, gain) => {
    const s0 = Math.max(0, Math.floor(t0 * SR));
    const n = Math.floor(dur * SR);
    for (let i = 0; i < n && s0 + i < totalSamples; i++) {
      const dt = i / SR;
      const [vl, vr] = fnSample(dt, dur);
      L[s0 + i] += vl * gain;
      R[s0 + i] += vr * gain;
    }
  };

  let seed = 1337;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };

  for (const c of sfxCues) {
    const t0 = c.t || 0;
    const pitch = c.pitch || 1.0;
    const type = c.type || 'pop';
    if (type === 'pop' || type === 'tick') {
      const f0 = (type === 'tick' ? 720 : 380) * pitch;
      const f1 = (type === 'tick' ? 480 : 820) * pitch;
      let phase = 0;
      addTone(t0, 0.08, (dt, dur) => {
        const freq = f0 * Math.pow(f1 / f0, dt / dur);
        phase += (2 * Math.PI * freq) / SR;
        const osc = type === 'tick' ? (2 / Math.PI) * Math.asin(Math.sin(phase)) : Math.sin(phase);
        const env = dt < 0.005 ? dt / 0.005 : Math.exp(-(dt - 0.005) / 0.018);
        return osc * env;
      }, 0.20);
    } else if (type === 'type') {
      addTone(t0, 0.03, (dt) => {
        const sq = Math.sin(2 * Math.PI * 980 * pitch * dt) >= 0 ? 1 : -1;
        return sq * Math.exp(-dt / 0.008);
      }, 0.07);
    } else if (type === 'alert') {
      [320, 240].forEach((hz, idx) => {
        addTone(t0 + idx * 0.14, 0.16, (dt) => {
          const ph = (hz * dt) % 1;
          return (2 * ph - 1) * Math.exp(-dt / 0.045);
        }, 0.11);
      });
    } else if (type === 'crack') {
      let ph = 0;
      addTone(t0, 0.28, (dt, dur) => {
        const f = (110 - 68 * Math.min(1, dt / dur)) * pitch;
        ph += (2 * Math.PI * f) / SR;
        const env = dt < 0.008 ? dt / 0.008 : Math.exp(-(dt - 0.008) / 0.085);
        return Math.sin(ph) * env;
      }, 0.42);
      let lp = 0;
      addTone(t0, 0.14, (dt) => {
        const n = rand();
        lp = lp * 0.55 + n * 0.45;
        const hp = n - lp * 0.7;
        const env = dt < 0.003 ? dt / 0.003 : Math.exp(-dt / 0.028);
        return hp * env;
      }, 0.28);
    } else if (type === 'ripple') {
      const partials = [
        [587.33, 0.35],
        [880.0, 0.30],
        [1174.66, 0.22],
        [146.83, 0.28]
      ];
      addStereoTone(t0, 1.18, (dt, dur) => {
        const env = dt < 0.08 ? dt / 0.08 : Math.exp(-(dt - 0.08) / 0.36);
        const fadeOut = dt > dur - 0.12 ? (dur - dt) / 0.12 : 1;
        let sl = 0, sr = 0;
        for (let i = 0; i < partials.length; i++) {
          const [hz, amp] = partials[i];
          sl += Math.sin(2 * Math.PI * (hz * pitch - 0.6) * dt) * amp;
          sr += Math.sin(2 * Math.PI * (hz * pitch + 0.6) * dt) * amp;
        }
        return [sl * env * fadeOut, sr * env * fadeOut];
      }, 0.22);
    } else if (type === 'rewind') {
      let ph = 0;
      let hpPrev = 0;
      addStereoTone(t0, 0.95, (dt, dur) => {
        const p = dt / dur;
        const f = (p < 0.5 ? (320 + 1130 * (p * 2)) : (1450 - 970 * ((p - 0.5) * 2))) * pitch;
        ph += (2 * Math.PI * f) / SR;
        const flutter = 0.55 + 0.45 * Math.sin(2 * Math.PI * 26 * dt);
        const env = (dt < 0.04 ? dt / 0.04 : (dt > dur - 0.08 ? (dur - dt) / 0.08 : 1));
        const rawN = rand();
        const hiss = (rawN - hpPrev * 0.72) * 0.28;
        hpPrev = rawN;
        const tone = (Math.sin(ph) * 0.45 + Math.sin(ph * 2.02) * 0.18) * flutter;
        return [(tone + hiss) * env, (tone - hiss * 0.6) * env];
      }, 0.19);
    } else if (type === 'swell') {
      const chord = [293.66, 369.99, 440.0, 587.33, 659.25];
      addStereoTone(t0, 1.40, (dt, dur) => {
        const env = Math.sin(Math.PI * Math.min(1, dt / dur));
        const shape = Math.pow(env, 0.85);
        let sl = 0, sr = 0;
        for (let i = 0; i < chord.length; i++) {
          const hz = chord[i] * pitch;
          sl += Math.sin(2 * Math.PI * (hz - 0.45) * dt) * 0.22;
          sr += Math.sin(2 * Math.PI * (hz + 0.45) * dt) * 0.22;
        }
        return [sl * shape, sr * shape];
      }, 0.24);
    } else if (type === 'wind') {
      let lpL = 0, lpR = 0;
      addStereoTone(t0, 2.40, (dt, dur) => {
        const env = Math.sin(Math.PI * Math.min(1, dt / dur));
        const nL = rand(), nR = rand();
        lpL = lpL * 0.965 + nL * 0.035;
        lpR = lpR * 0.958 + nR * 0.042;
        return [lpL * env * 2.4, lpR * env * 2.4];
      }, 0.24);
    } else {
      const notes = type === 'cheer' ? [523.25, 659.25, 783.99, 1046.5] : [587.33, 880];
      notes.forEach((hz, idx) => {
        addTone(t0 + idx * 0.075, 0.30, (dt) => {
          const env = dt < 0.01 ? dt / 0.01 : Math.exp(-(dt - 0.01) / 0.075);
          return Math.sin(2 * Math.PI * hz * pitch * dt) * env;
        }, 0.16);
      });
    }
  }

  const buf = Buffer.alloc(44 + totalSamples * 4);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + totalSamples * 4, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(totalSamples * 4, 40);
  for (let i = 0; i < totalSamples; i++) {
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(L[i] * 32767))), 44 + i * 4);
    buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(R[i] * 32767))), 46 + i * 4);
  }
  fs.writeFileSync(outWav, buf);
  return true;
}

function fmtSrtTime(sec) {
  const ms = Math.round(Math.max(0, sec) * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`;
}

function writeSocialPack({ accDir, epKey, epFolder, hook, outMp4, meta, thumbB64, coverB64 }) {
  const baseNoExt = outMp4.replace(/\.mp4$/i, '');
  const epPath = epFolder ? path.join(ROOT, accDir, 'episodes', epFolder) : null;

  // 1. Clean mid-frame 1080p JPG + Branded Social Cover JPG
  if (thumbB64) {
    fs.writeFileSync(baseNoExt + '_thumb_1080p.jpg', Buffer.from(thumbB64, 'base64'));
  }
  if (coverB64) {
    fs.writeFileSync(baseNoExt + '_cover_1080p.jpg', Buffer.from(coverB64, 'base64'));
  }

  // 2. Subtitle .srt
  let words = meta.words || [];
  if (!words.length && epPath) {
    const wp = path.join(epPath, hook === 'B' ? 'words_parsed_hookB.json' : 'words_parsed.json');
    const wpFallback = path.join(epPath, 'words_parsed.json');
    const chosen = fs.existsSync(wp) ? wp : (fs.existsSync(wpFallback) ? wpFallback : null);
    if (chosen) {
      try { words = JSON.parse(fs.readFileSync(chosen, 'utf8')); } catch {}
    }
  }
  if (words.length) {
    const srtChunks = [];
    let cur = [], charCount = 0;
    for (const w of words) {
      if (cur.length >= 5 || (cur.length > 0 && charCount + w.word.length > 32)) {
        srtChunks.push(cur); cur = [w]; charCount = w.word.length;
      } else { cur.push(w); charCount += w.word.length + 1; }
    }
    if (cur.length) srtChunks.push(cur);
    const srtText = srtChunks.map((ch, idx) =>
      `${idx + 1}\n${fmtSrtTime(ch[0].start)} --> ${fmtSrtTime(ch[ch.length - 1].end)}\n${ch.map(x => x.word).join(' ')}\n`
    ).join('\n');
    fs.writeFileSync(baseNoExt + '_subtitles.srt', srtText, 'utf8');
  }

  // 3. Upload Metadata (Title, Description, Hashtags)
  const isEn = accDir.endsWith('-en');
  const scriptPath = epPath ? path.join(epPath, 'naskah.md') : null;
  let snippet = meta.quote || '';
  if (hook === 'B' && words.length) {
    snippet = words.slice(0, 32).map(w => w.word).join(' ') + '...';
  }
  if (!snippet && scriptPath && fs.existsSync(scriptPath)) {
    const naskah = fs.readFileSync(scriptPath, 'utf8');
    const bodyMatch = naskah.split(/## Naskah/i)[1];
    if (bodyMatch) snippet = bodyMatch.replace(/\[[^\]]+\]\s*/g, '').trim().slice(0, 220) + '...';
  }
  const tags = isEn
    ? '#shorts #reels #tiktok #education #mindset #psychology'
    : '#shorts #reels #tiktokindonesia #edukasi #fakta #produktif';
  const metaTxt = [
    `TITLE: ${meta.title || `${accDir} · ${epKey.toUpperCase()}`}`,
    `HOOK VARIANT: Hook ${hook}`,
    `DURATION: ${meta.dur}s`,
    ``,
    `DESCRIPTION:`,
    snippet || `${meta.title || epKey} — ${isEn ? 'Save & share with someone who needs this!' : 'Simpan & bagikan ke temanmu yang perlu tahu info ini!'}`,
    ``,
    `HASHTAGS:`,
    tags
  ].join('\n');
  fs.writeFileSync(baseNoExt + '_upload_meta.txt', metaTxt, 'utf8');
}

async function launchWorkerChrome(port, noGpu) {
  const userData = path.join(os.tmpdir(), `maura_batch_cdp_${port}_${process.pid}`);
  try { fs.rmSync(userData, { recursive: true, force: true }); } catch {}
  const flags = [
    '--headless=new', '--no-sandbox', `--remote-debugging-port=${port}`,
    `--user-data-dir=${userData}`, '--window-size=1280,2000', 'about:blank'
  ];
  if (noGpu) flags.push('--disable-gpu');
  const chrome = spawn(CHROME, flags, { stdio: 'ignore' });

  let tab = null;
  for (let i = 0; i < 45; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${port}/json/list`);
      if (res.ok) {
        const p = (await res.json()).find(x => x.type === 'page');
        if (p && p.webSocketDebuggerUrl) { tab = p; break; }
      }
    } catch {}
    await sleep(160);
  }
  if (!tab) {
    try { chrome.kill('SIGKILL'); } catch {}
    throw new Error(`Chrome CDP failed to start on port ${port}`);
  }
  const ws = new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.addEventListener('open', res); ws.addEventListener('error', rej); });

  let idSeq = 0;
  const pending = new Map();
  ws.addEventListener('message', ev => {
    const m = JSON.parse(ev.data.toString());
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id); pending.delete(m.id);
      if (m.error) reject(new Error(JSON.stringify(m.error))); else resolve(m.result);
    }
  });
  const cdp = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++idSeq; pending.set(id, { resolve, reject });
    ws.send(JSON.stringify({ id, method, params }));
  });
  const cdpEval = async (expression) => {
    const r = await cdp('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error('CDP Eval: ' + JSON.stringify(r.exceptionDetails));
    return r.result ? r.result.value : undefined;
  };
  await cdp('Page.enable');
  await cdp('Runtime.enable');
  await cdp('Page.addScriptToEvaluateOnNewDocument', {
    source: `(() => {
      const origGetContext = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function(type, opts) {
        if (type === '2d') opts = Object.assign({}, opts, { willReadFrequently: true });
        return origGetContext.call(this, type, opts);
      };
    })();`
  });

  return {
    cdpEval,
    cdpNavigate: (url) => cdp('Page.navigate', { url }),
    close: async () => {
      try { ws.close(); } catch {}
      try { chrome.kill('SIGKILL'); } catch {}
      await sleep(250);
      try { fs.rmSync(userData, { recursive: true, force: true }); } catch {}
    }
  };
}

async function renderOneJob(worker, job) {
  const studioUrl = 'file:///' + path.join(ROOT, job.accDir, 'render_studio.html').replace(/\\/g, '/').replace(/ /g, '%20');
  await worker.cdpNavigate(studioUrl);
  for (let i = 0; i < 45; i++) {
    const ready = await worker.cdpEval(`document.readyState === 'complete' && Boolean(window.renderFrame || document.getElementById('main-canvas'))`);
    if (ready) break;
    await sleep(120);
  }
  await sleep(160);

  const meta = await worker.cdpEval(`(() => {
    if (window.switchEpisode) window.switchEpisode(${JSON.stringify(job.epKey)});
    if (${JSON.stringify(job.hook)} === 'B' && window.setHookVariant) window.setHookVariant('B');
    window.__SAFE_ZONE = false;
    const cv = document.getElementById('stage') || document.getElementById('main-canvas');
    cv.width = 1080; cv.height = 1920;
    window.__fcanvas = cv;
    window.__fctx = cv.getContext('2d');
    const act = window.getActiveData ? window.getActiveData() : (typeof EPISODE_META !== 'undefined' ? EPISODE_META[${JSON.stringify(job.epKey)}] : null);
    const dur = act ? act.dur : (typeof TOTAL_DUR !== 'undefined' ? TOTAL_DUR : (window.DURATION || 30));
    const folder = (act && act.folder) ? act.folder : null;
    const sfxCues = (typeof STUDIO_META !== 'undefined' && STUDIO_META.sfxCues)
      ? (STUDIO_META.sfxCues[(${JSON.stringify(job.hook)} === 'B' && act && act.hookB) ? ${JSON.stringify(job.epKey)} + '_hookB' : ${JSON.stringify(job.epKey)}] || [])
      : [];
    const words = (act && act.words) ? act.words : [];
    const title = (act && act.title) ? act.title : (${JSON.stringify(job.accDir)} + ' ' + ${JSON.stringify(job.epKey)});
    const quote = (act && act.quoteHtml) ? act.quoteHtml.replace(/<[^>]+>/g, '') : '';
    return { dur, folder, sfxCues, words, title, quote };
  })()`);

  // Resolve real episode folder on disk if not present in studio JS metadata (01, 02, 03, 04, 22)
  let epFolder = meta.folder;
  if (!epFolder) {
    const epsDir = path.join(ROOT, job.accDir, 'episodes');
    if (fs.existsSync(epsDir)) {
      const dirs = fs.readdirSync(epsDir).filter(d => fs.statSync(path.join(epsDir, d)).isDirectory()).sort();
      epFolder = dirs.find(d => d.startsWith(job.epKey)) || dirs[0] || null;
    }
  }

  const audioInfo = findEpisodeAudio(job.accDir, job.epKey, epFolder, job.hook);
  const outMp4 = job.outPath || path.join(
    job.outDir || (epFolder ? path.join(ROOT, job.accDir, 'episodes', epFolder) : path.join(ROOT, job.accDir)),
    `${job.accDir}_${job.epKey}_hook${job.hook}_${job.fps}fps_1080p.mp4`
  );

  if (!job.stills && job.skipExisting && fs.existsSync(outMp4) && fs.statSync(outMp4).size > 50000) {
    console.log(`[SKIP] Exists: ${outMp4}`);
    return outMp4;
  }
  fs.mkdirSync(path.dirname(outMp4), { recursive: true });

  const totalFrames = Math.ceil(meta.dur * job.fps);

  // Quick Stills / QA Contact Sheet mode (--stills 0.5,3,10,18)
  if (job.stills && job.stills.length) {
    const sheetOut = (job.outPath && /\.(jpg|jpeg|png)$/i.test(job.outPath))
      ? job.outPath
      : outMp4.replace(/\.mp4$/i, '_stills_sheet.jpg');
    console.log(`[STILLS] ${job.accDir}/${job.epKey} (Hook ${job.hook}) @ [${job.stills.join(', ')}]s -> ${sheetOut}`);
    if (job.dryRun) return sheetOut;
    const clampedTs = job.stills.map(s => Number(Math.min(Math.max(0, meta.dur - 0.05), s).toFixed(3)));
    const b64Arr = await worker.cdpEval(`(() => {
      const ts = ${JSON.stringify(clampedTs)};
      return ts.map(t => {
        window.__fctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
        window.renderFrame(t);
        return window.__fcanvas.toDataURL('image/jpeg', 0.90).slice(23);
      });
    })()`);
    const cols = Math.min(4, b64Arr.length), rows = Math.ceil(b64Arr.length / cols);
    const ffTile = spawnSync(ffmpegPath, [
      '-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-i', '-',
      '-vf', `scale=360:-1,tile=${cols}x${rows}:padding=10:color=0x0f172a`,
      '-frames:v', '1', '-q:v', '3', sheetOut
    ], { input: Buffer.concat(b64Arr.map(b => Buffer.from(b, 'base64'))), stdio: ['pipe', 'ignore', 'pipe'] });
    if (ffTile.status !== 0) throw new Error('Stills tile failed: ' + ffTile.stderr);
    console.log(`✓ Saved Stills QA Sheet (${b64Arr.length} frames): ${sheetOut}`);
    return sheetOut;
  }

  let rangeStartSec = 0, rangeEndSec = meta.dur;
  if (job.range) {
    const parts = String(job.range).split(':').map(Number);
    rangeStartSec = Math.max(0, parts[0] || 0);
    rangeEndSec = Math.min(meta.dur, Number.isFinite(parts[1]) ? parts[1] : meta.dur);
  }
  const startFIdx = Math.floor(rangeStartSec * job.fps);
  const endFIdx = Math.max(startFIdx + 1, Math.ceil(rangeEndSec * job.fps));
  const clipFrames = endFIdx - startFIdx;
  const clipDur = Math.max(0.1, rangeEndSec - rangeStartSec);

  console.log(`[RENDER] ${job.accDir}/${job.epKey} (Hook ${job.hook}) [${job.encoder} | ${job.fps}fps${job.range ? ` | range ${rangeStartSec}-${rangeEndSec}s` : ''}] -> ${clipDur.toFixed(2)}s (${clipFrames}f) -> ${outMp4}`);
  if (job.dryRun) return outMp4;

  // Build FFmpeg audio mix (VO + BGM with sidechain auto-ducking + Synthesized Offline WebAudio SFX!)
  const tmpSfxWav = path.join(os.tmpdir(), `maura_sfx_${process.pid}_${Math.random().toString(36).slice(2)}.wav`);
  const hasSfx = (!audioInfo.isScoreOnly && meta.sfxCues && meta.sfxCues.length)
    ? synthesizeSfxWav(meta.sfxCues, meta.dur, tmpSfxWav)
    : false;

  const ffArgs = ['-y', '-f', 'image2pipe', '-vcodec', 'mjpeg', '-r', String(job.fps), '-i', '-'];
  const audInputs = [];
  if (audioInfo.voFile) {
    if (rangeStartSec > 0) ffArgs.push('-ss', String(rangeStartSec));
    ffArgs.push('-i', audioInfo.voFile); audInputs.push({ idx: audInputs.length + 1, kind: 'vo' });
  }
  if (audioInfo.bgmFile) {
    if (!audioInfo.isScoreOnly) ffArgs.push('-stream_loop', '-1');
    if (rangeStartSec > 0) ffArgs.push('-ss', String(rangeStartSec));
    ffArgs.push('-i', audioInfo.bgmFile);
    audInputs.push({ idx: audInputs.length + 1, kind: audioInfo.isScoreOnly ? 'score' : 'bgm' });
  }
  if (hasSfx) {
    if (rangeStartSec > 0) ffArgs.push('-ss', String(rangeStartSec));
    ffArgs.push('-i', tmpSfxWav); audInputs.push({ idx: audInputs.length + 1, kind: 'sfx' });
  }

  const fadeOutStart = Math.max(0, clipDur - 0.65).toFixed(2);
  if (audInputs.length === 1 && audInputs[0].kind === 'score') {
    ffArgs.push('-filter_complex', `[1:a]afade=t=out:st=${fadeOutStart}:d=0.65[aout]`, '-map', '0:v', '-map', '[aout]');
  } else if (audInputs.length >= 1) {
    const voIn = audInputs.find(a => a.kind === 'vo');
    const bgmIn = audInputs.find(a => a.kind === 'bgm' || a.kind === 'score');
    const useDuck = Boolean(!job.noDuck && voIn && bgmIn);
    const chains = [];
    const mixTags = [];
    if (useDuck) {
      const bgmVol = job.accDir.startsWith('0') ? '0.32' : '0.28';
      chains.push(`[${voIn.idx}:a]aresample=44100,aformat=channel_layouts=stereo,volume=1.0,asplit=2[a_vo][a_vo_sc]`);
      chains.push(`[${bgmIn.idx}:a]aresample=44100,aformat=channel_layouts=stereo,volume=${bgmVol},afade=t=out:st=${fadeOutStart}:d=0.65[a_bgm_pre]`);
      chains.push(`[a_bgm_pre][a_vo_sc]sidechaincompress=threshold=0.025:ratio=4:attack=30:release=300:makeup=1[a_bgm_duck]`);
      mixTags.push('[a_vo]', '[a_bgm_duck]');
      audInputs.filter(a => a.kind === 'sfx').forEach(a => {
        chains.push(`[${a.idx}:a]aresample=44100,aformat=channel_layouts=stereo,volume=0.55[a_sfx]`);
        mixTags.push('[a_sfx]');
      });
    } else {
      audInputs.forEach(a => {
        const vol = a.kind === 'vo' ? '1.0' : (a.kind === 'sfx' ? '0.55' : (job.accDir.startsWith('0') ? '0.28' : '0.25'));
        const tag = `[a_${a.kind}]`;
        const fade = (a.kind === 'bgm' || a.kind === 'score') ? `,afade=t=out:st=${fadeOutStart}:d=0.65` : '';
        chains.push(`[${a.idx}:a]aresample=44100,aformat=channel_layouts=stereo,volume=${vol}${fade}${tag}`);
        mixTags.push(tag);
      });
    }
    const filter = `${chains.join(';')};${mixTags.join('')}amix=inputs=${mixTags.length}:duration=first:dropout_transition=0:normalize=0,loudnorm=I=-14:TP=-1.5:LRA=11[aout]`;
    ffArgs.push('-filter_complex', filter, '-map', '0:v', '-map', '[aout]');
  }

  if (job.encoder === 'h264_qsv') {
    ffArgs.push('-t', String(clipDur), '-c:v', 'h264_qsv', '-global_quality', '19', '-preset', 'faster', '-pix_fmt', 'nv12');
  } else {
    ffArgs.push('-t', String(clipDur), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', '-tune', 'animation', '-pix_fmt', 'yuv420p');
  }
  ffArgs.push('-c:a', 'aac', '-ar', '44100', '-b:a', '192k', '-movflags', '+faststart', outMp4);

  let thumbB64 = null;
  const thumbFrame = startFIdx + Math.min(clipFrames - 1, Math.floor(clipFrames * 0.58));

  const t0 = Date.now();
  try {
    const ff = spawn(ffmpegPath, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', d => { ffErr += d.toString().slice(-600); });

    // Double-buffered overlap: Chrome renders chunk k+1 asynchronously while Node pipes chunk k to FFmpeg stdin
    const fetchChunk = (startF) => {
      if (startF >= endFIdx) return Promise.resolve(null);
      const endF = Math.min(endFIdx, startF + CHUNK_FRAMES);
      const times = [];
      for (let f = startF; f < endF; f++) times.push(Number((f / job.fps).toFixed(4)));
      return worker.cdpEval(`(() => {
        const ts = ${JSON.stringify(times)};
        const out = new Array(ts.length);
        for (let k = 0; k < ts.length; k++) {
          window.__fctx.setTransform(1.5, 0, 0, 1.5, 0, 0);
          window.renderFrame(ts[k]);
          out[k] = window.__fcanvas.toDataURL('image/jpeg', 0.90).slice(23);
        }
        return out;
      })()`);
    };

    let nextPromise = fetchChunk(startFIdx);
    nextPromise.catch(() => {});
    for (let startF = startFIdx; startF < endFIdx; startF += CHUNK_FRAMES) {
      const b64Arr = await nextPromise;
      nextPromise = fetchChunk(startF + CHUNK_FRAMES);
      nextPromise.catch(() => {});

      for (let k = 0; k < b64Arr.length; k++) {
        const fIdx = startF + k;
        if (fIdx === thumbFrame) thumbB64 = b64Arr[k];
        const ok = ff.stdin.write(Buffer.from(b64Arr[k], 'base64'));
        if (!ok) await new Promise(res => ff.stdin.once('drain', res));
      }
      const rendered = (startF + b64Arr.length) - startFIdx;
      if (rendered % (CHUNK_FRAMES * 36) === 0 || (startF + b64Arr.length) === endFIdx) {
        process.stdout.write(`  [${job.accDir}/${job.epKey}] ${rendered}/${clipFrames}f (${((rendered / clipFrames) * 100).toFixed(0)}%)\r`);
      }
    }
    ff.stdin.end();
    const exitCode = await new Promise(res => ff.on('close', res));
    console.log('');
    if (exitCode !== 0) throw new Error(`FFmpeg failed (${exitCode}): ${ffErr}`);

    const elapsedSec = ((Date.now() - t0) / 1000).toFixed(1);
    const mb = (fs.statSync(outMp4).size / 1024 / 1024).toFixed(2);
    console.log(`✓ Saved MP4 (${mb} MB in ${elapsedSec}s): ${outMp4}`);

    if (job.exportPack) {
      const coverT = Math.min(Math.max(0.4, meta.dur - 0.1), Math.min(2.3, meta.dur * 0.14));
      const cleanTitle = (meta.title || `${job.accDir} · ${job.epKey.toUpperCase()}`).replace(/^.*?·\s*/, '');
      const coverBadge = `${job.epKey.toUpperCase()}${job.hook === 'B' ? ' · HOOK B' : ''}`;
      const coverB64 = await worker.cdpEval(`(() => {
        const c = window.__fctx;
        c.setTransform(1.5, 0, 0, 1.5, 0, 0);
        window.renderFrame(${coverT});
        c.save();
        const bx = 42, by = 825, bw = 636, bh = 148, r = 24;
        c.fillStyle = 'rgba(15, 23, 42, 0.88)';
        c.beginPath();
        c.moveTo(bx + r, by); c.lineTo(bx + bw - r, by); c.quadraticCurveTo(bx + bw, by, bx + bw, by + r);
        c.lineTo(bx + bw, by + bh - r); c.quadraticCurveTo(bx + bw, by + bh, bx + bw - r, by + bh);
        c.lineTo(bx + r, by + bh); c.quadraticCurveTo(bx, by + bh, bx, by + bh - r);
        c.lineTo(bx, by + r); c.quadraticCurveTo(bx, by, bx + r, by); c.closePath(); c.fill();
        c.strokeStyle = 'rgba(250, 204, 21, 0.78)'; c.lineWidth = 3; c.stroke();
        c.fillStyle = '#facc15';
        c.fillRect(68, by + 22, 168, 28);
        c.fillStyle = '#0f172a'; c.font = '900 14px monospace'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText(${JSON.stringify(coverBadge)}, 152, by + 37);
        c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.font = '900 25px "Nunito", "Segoe UI", sans-serif';
        const words = ${JSON.stringify(cleanTitle)}.split(/\\s+/);
        const lines = [''];
        for (const w of words) {
          const cand = lines[lines.length - 1] ? lines[lines.length - 1] + ' ' + w : w;
          if (c.measureText(cand).width > 580 && lines.length < 2) lines.push(w);
          else lines[lines.length - 1] = cand;
        }
        lines.forEach((ln, idx) => c.fillText(ln, 68, by + 82 + idx * 34));
        c.restore();
        return window.__fcanvas.toDataURL('image/jpeg', 0.92).slice(23);
      })()`);
      writeSocialPack({ accDir: job.accDir, epKey: job.epKey, epFolder, hook: job.hook, outMp4, meta, thumbB64, coverB64 });
      console.log(`  ↳ Exported Social Pack (.srt + _thumb_1080p.jpg + _cover_1080p.jpg + _upload_meta.txt)`);
    }
    return outMp4;
  } finally {
    try { if (fs.existsSync(tmpSfxWav)) fs.unlinkSync(tmpSfxWav); } catch {}
  }
}

async function main() {
  const opts = parseArgs();
  const accounts = discoverAccounts();
  if (opts.list) {
    console.log(`Available studios (01..${String(accounts.length).padStart(2, '0')}, total ${accounts.length}):`);
    accounts.forEach(a => console.log(`  - ${a} (${discoverEpisodeKeys(a).length} eps)`));
    return;
  }

  const targetAccounts = opts.all ? accounts : (opts.account ? [opts.account] : []);
  if (!targetAccounts.length) {
    console.log('Usage: node tools/batch_render_mp4.js --account <dir> [--episode eps01] [--hook A|B] [--fps 30|60] [--export-pack] [--out path.mp4]');
    console.log('   or: node tools/batch_render_mp4.js --all [--workers 3] [--skip-existing] [--export-pack] [--out-dir D:/Renders]');
    console.log('   or: node tools/batch_render_mp4.js --list');
    process.exit(1);
  }

  const encoder = detectEncoder(opts.encoder);
  console.log(`[INIT] Encoder=${encoder} | FPS=${opts.fps} | Workers=${opts.workers} | GPU-Canvas=${!opts.noGpu}${opts.exportPack ? ' | +SocialPack' : ''}`);

  const jobs = [];
  for (const accDir of targetAccounts) {
    const eps = opts.episode ? [opts.episode] : discoverEpisodeKeys(accDir);
    for (const epKey of eps) {
      const hooks = discoverHooksForEpisode(accDir, epKey, opts.hook);
      for (const hook of hooks) {
        let outPath = opts.out;
        if (outPath && (targetAccounts.length > 1 || eps.length > 1 || hooks.length > 1)) {
          outPath = outPath.replace(/\.mp4$/i, `_${epKey}_hook${hook}.mp4`);
        }
        jobs.push({
          accDir, epKey, hook, fps: opts.fps, encoder,
          outPath, outDir: opts.outDir, dryRun: opts.dryRun,
          skipExisting: opts.skipExisting, exportPack: opts.exportPack,
          stills: opts.stills, range: opts.range, noDuck: opts.noDuck
        });
      }
    }
  }

  const workerCount = opts.dryRun ? 1 : Math.min(opts.workers, jobs.length);
  const workers = [];
  try {
    if (opts.dryRun) {
      const w = await launchWorkerChrome(opts.port, opts.noGpu);
      workers.push(w);
      for (const job of jobs) await renderOneJob(w, job);
    } else {
      for (let i = 0; i < workerCount; i++) {
        workers.push(await launchWorkerChrome(opts.port + i, opts.noGpu));
      }
      let nextIdx = 0;
      await Promise.all(workers.map(async (w) => {
        while (true) {
          const i = nextIdx++;
          if (i >= jobs.length) break;
          await renderOneJob(w, jobs[i]);
        }
      }));
    }
  } finally {
    await Promise.all(workers.map(w => w.close()));
  }
}

main().catch(err => { console.error(err); process.exit(1); });
