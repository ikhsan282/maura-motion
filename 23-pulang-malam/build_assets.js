#!/usr/bin/env node
/**
 * Maura Motion · Account 23 (23-pulang-malam) Audio Score, Metadata & Offline Bundle Builder
 * Brand: PULANG MALAM (@pulangmalam.id)
 * Concept: Kisah Nyata Pekerja & Perantau (100% Realistic Indonesian Slice-of-Life · Silent Visual Storytelling)
 *
 * Outputs:
 *   - assets/audio/score_eps01_gaji.mp3      (38.0s · 44.1 kHz Stereo)
 *   - assets/audio/score_eps02_telepon.mp3   (36.0s · 44.1 kHz Stereo)
 *   - assets/audio/score_eps03_bapak.mp3     (38.0s · 44.1 kHz Stereo)
 *   - episodes/<folder>/{naskah.md, storyboard.md, metadata.json}
 *   - assets_bundle.js (window.STUDIO_SCORES = { eps01, eps02, eps03 })
 */

module.paths.push(require('path').join(__dirname, '..', 'node_modules'));
const ffmpegPath = require('ffmpeg-static');
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');

const ACC_DIR = __dirname;
const AUDIO_DIR = path.join(ACC_DIR, 'assets', 'audio');
const EPS_DIR = path.join(ACC_DIR, 'episodes');
const SR = 44100;

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

function createStereoBuffer(durSec) {
  const n = Math.ceil(durSec * SR);
  return { dur: durSec, n, L: new Float32Array(n), R: new Float32Array(n) };
}

function addSampleStereo(buf, idx, vl, vr) {
  if (idx >= 0 && idx < buf.n) {
    buf.L[idx] += vl;
    buf.R[idx] += vr;
  }
}

function panGains(pan) {
  const p = Math.max(-1, Math.min(1, pan));
  const ang = (p + 1) * 0.25 * Math.PI;
  return [Math.cos(ang), Math.sin(ang)];
}

/**
 * Warm felt-piano voice with hammer softness and stereo spread
 */
function addFeltPianoNote(buf, t0, midi, dur = 2.4, amp = 0.24, pan = 0) {
  const f = midiToHz(midi);
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor((dur + 0.6) * SR);
  const [gL, gR] = panGains(pan + ((midi - 60) * 0.015));
  for (let i = 0; i < len && s0 + i < buf.n; i++) {
    const t = i / SR;
    const attack = t < 0.014 ? t / 0.014 : 1;
    const bodyDecay = Math.exp(-t / (dur * 0.62));
    const tailCut = t > dur ? Math.max(0, 1 - (t - dur) / 0.55) : 1;
    const env = attack * bodyDecay * tailCut;
    const h1 = Math.sin(2 * Math.PI * f * t);
    const h2 = 0.28 * Math.exp(-t * 2.2) * Math.sin(2 * Math.PI * f * 2 * t + 0.15);
    const h3 = 0.09 * Math.exp(-t * 4.5) * Math.sin(2 * Math.PI * f * 3 * t);
    const felt = 0.04 * Math.exp(-t / 0.025) * Math.sin(2 * Math.PI * f * 0.5 * t);
    const s = (h1 + h2 + h3 + felt) * env * amp;
    addSampleStereo(buf, s0 + i, s * gL, s * gR);
  }
}

/**
 * Warm acoustic guitar fingerpicking note
 */
function addGuitarNote(buf, t0, midi, dur = 1.6, amp = 0.16, pan = -0.15) {
  const f = midiToHz(midi);
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor(dur * SR);
  const [gL, gR] = panGains(pan);
  for (let i = 0; i < len && s0 + i < buf.n; i++) {
    const t = i / SR;
    const att = t < 0.008 ? t / 0.008 : 1;
    const env = att * Math.exp(-t / (dur * 0.45));
    const s = (
      Math.sin(2 * Math.PI * f * t) * 0.72 +
      Math.sin(2 * Math.PI * f * 2 * t) * 0.26 * Math.exp(-t * 3.0) +
      Math.sin(2 * Math.PI * f * 3 * t) * 0.11 * Math.exp(-t * 6.0) +
      Math.sin(2 * Math.PI * f * 4 * t) * 0.04 * Math.exp(-t * 9.0)
    ) * env * amp;
    addSampleStereo(buf, s0 + i, s * gL, s * gR);
  }
}

/**
 * Lush orchestral string / cello swell
 */
function addStringsNote(buf, t0, midi, dur = 4.0, amp = 0.11, pan = 0) {
  const f = midiToHz(midi);
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor(dur * SR);
  const [gL, gR] = panGains(pan);
  for (let i = 0; i < len && s0 + i < buf.n; i++) {
    const t = i / SR;
    const att = Math.min(1, t / Math.min(1.1, dur * 0.32));
    const rel = t > dur - 0.9 ? Math.max(0, (dur - t) / 0.9) : 1;
    const bow = Math.sin(att * Math.PI * 0.5) * rel;
    const vib = 1 + 0.0028 * Math.sin(2 * Math.PI * 4.8 * t);
    const sigL = (
      Math.sin(2 * Math.PI * (f * vib - 0.35) * t) * 0.65 +
      Math.sin(2 * Math.PI * (f * vib * 2 - 0.45) * t) * 0.20 +
      Math.sin(2 * Math.PI * (f * vib * 3) * t) * 0.06
    ) * bow * amp;
    const sigR = (
      Math.sin(2 * Math.PI * (f * vib + 0.35) * t) * 0.65 +
      Math.sin(2 * Math.PI * (f * vib * 2 + 0.45) * t) * 0.20 +
      Math.sin(2 * Math.PI * (f * vib * 3) * t) * 0.06
    ) * bow * amp;
    addSampleStereo(buf, s0 + i, sigL * gL + sigR * 0.18, sigR * gR + sigL * 0.18);
  }
}

/**
 * Warm muted upright bass / pulse root
 */
function addWarmBass(buf, t0, midi, dur = 1.8, amp = 0.19) {
  const f = midiToHz(midi);
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor(dur * SR);
  for (let i = 0; i < len && s0 + i < buf.n; i++) {
    const t = i / SR;
    const att = t < 0.02 ? t / 0.02 : 1;
    const env = att * Math.exp(-t / (dur * 0.55));
    const s = (Math.sin(2 * Math.PI * f * t) * 0.85 + Math.sin(2 * Math.PI * f * 2 * t) * 0.16 * Math.exp(-t * 4)) * env * amp;
    addSampleStereo(buf, s0 + i, s, s);
  }
}

/**
 * Soft realistic rain ambience (pink-ish filtered rain bed, never harsh)
 */
function addRainBed(buf, t0, t1, level = 0.032) {
  const s0 = Math.max(0, Math.floor(t0 * SR));
  const s1 = Math.min(buf.n, Math.floor(t1 * SR));
  let seed = 40219;
  const rnd = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 4294967296) * 2 - 1;
  };
  let lpL = 0, lpR = 0, lp2L = 0, lp2R = 0;
  for (let i = s0; i < s1; i++) {
    const dt = (i - s0) / SR;
    const dur = (s1 - s0) / SR;
    const fadeIn = Math.min(1, dt / 1.5);
    const fadeOut = Math.min(1, (dur - dt) / 1.5);
    const nL = rnd(), nR = rnd();
    lpL = lpL * 0.90 + nL * 0.10;
    lpR = lpR * 0.89 + nR * 0.11;
    lp2L = lp2L * 0.975 + lpL * 0.025;
    lp2R = lp2R * 0.975 + lpR * 0.025;
    const outL = (lpL - lp2L * 0.65) * level * fadeIn * fadeOut;
    const outR = (lpR - lp2R * 0.65) * level * fadeIn * fadeOut;
    addSampleStereo(buf, i, outL, outR);
  }
}

/**
 * Soft debit/bill notification chime-thud (realistic banking transfer feel)
 */
function addDebitChime(buf, t0, pan = 0.15) {
  const s0 = Math.floor(t0 * SR);
  const [gL, gR] = panGains(pan);
  const len = Math.floor(0.32 * SR);
  for (let i = 0; i < len && s0 + i < buf.n; i++) {
    const t = i / SR;
    const env = (t < 0.005 ? t / 0.005 : Math.exp(-t / 0.08));
    // Gentle descending two-tone interval
    const f = t < 0.07 ? 659.25 : 493.88;
    const thump = 0.25 * Math.sin(2 * Math.PI * 105 * Math.exp(-t * 12) * t) * Math.exp(-t / 0.05);
    const s = (Math.sin(2 * Math.PI * f * t) * 0.45 * env + thump) * 0.20;
    addSampleStereo(buf, s0 + i, s * gL, s * gR);
  }
}

/**
 * Realistic gentle phone incoming ringtone pulse (soft marimba double-ring)
 */
function addPhoneRingPulse(buf, t0) {
  const notes = [
    [0.00, 783.99, 0.12],
    [0.10, 987.77, 0.12],
    [0.20, 1174.66, 0.22],
    [0.44, 783.99, 0.12],
    [0.54, 987.77, 0.12],
    [0.64, 1174.66, 0.26]
  ];
  for (const [off, hz, d] of notes) {
    const s0 = Math.floor((t0 + off) * SR);
    const len = Math.floor(d * SR);
    for (let i = 0; i < len && s0 + i < buf.n; i++) {
      const t = i / SR;
      const env = (t < 0.004 ? t / 0.004 : Math.exp(-t / 0.06));
      const s = (Math.sin(2 * Math.PI * hz * t) + 0.18 * Math.sin(2 * Math.PI * hz * 2 * t)) * env * 0.13;
      addSampleStereo(buf, s0 + i, s * 0.85, s * 0.55);
    }
  }
}

/**
 * Subtle warm wooden door latch + soft open resonance
 */
function addDoorLatch(buf, t0) {
  const s0 = Math.floor(t0 * SR);
  const len = Math.floor(0.24 * SR);
  for (let i = 0; i < len && s0 + i < buf.n; i++) {
    const t = i / SR;
    const click = Math.sin(2 * Math.PI * 185 * t) * Math.exp(-t / 0.018) * 0.18;
    const body = Math.sin(2 * Math.PI * 92 * t) * Math.exp(-t / 0.045) * 0.22;
    addSampleStereo(buf, s0 + i, (click + body) * 0.9, (click + body) * 0.9);
  }
}

/**
 * Subtle dawn birdsong undertone (2 delicate distant notes)
 */
function addDawnBird(buf, t0, pitchMul = 1.0, pan = 0.35) {
  const s0 = Math.floor(t0 * SR);
  const [gL, gR] = panGains(pan);
  for (const [off, fStart, fEnd, dur] of [[0, 2150, 2680, 0.14], [0.22, 2400, 2950, 0.16]]) {
    const st = s0 + Math.floor(off * SR);
    const len = Math.floor(dur * SR);
    let ph = 0;
    for (let i = 0; i < len && st + i < buf.n; i++) {
      const p = i / len;
      const f = (fStart + (fEnd - fStart) * Math.sin(p * Math.PI * 0.5)) * pitchMul;
      ph += (2 * Math.PI * f) / SR;
      const env = Math.sin(Math.PI * p);
      const s = Math.sin(ph) * env * 0.038;
      addSampleStereo(buf, st + i, s * gL, s * gR);
    }
  }
}

/**
 * Build Episode 1 Score: "Gaji di Tengah Jalan" (38.0s)
 * D major -> F#m/Bm bittersweet walk -> warm Dmaj9 hearth resolution
 */
function buildScoreEps01() {
  const DUR = 38.0;
  const buf = createStereoBuffer(DUR);

  // Rain drizzle bed from 11s to 32s outside street
  addRainBed(buf, 10.5, 31.5, 0.028);

  // Act 1 (0..6.5s): Optimistic payday walk — light acoustic guitar + warm piano D -> A/C#
  const g1 = [
    [0.2, 50], [0.7, 57], [1.2, 62], [1.7, 66], [2.2, 69], [2.7, 66],
    [3.4, 49], [3.9, 57], [4.4, 61], [4.9, 64], [5.4, 69], [5.9, 64]
  ];
  for (const [t, m] of g1) addGuitarNote(buf, t, m, 1.5, 0.16, -0.2);
  addFeltPianoNote(buf, 0.2, 66, 2.8, 0.20, 0.15);
  addFeltPianoNote(buf, 1.8, 69, 2.2, 0.18, 0.2);
  addFeltPianoNote(buf, 3.4, 64, 2.8, 0.20, 0.15);

  // Act 2 (6.5..24.5s): Street walk & bill deductions — Bm -> G -> Em7 -> A7sus4
  const walkChords = [
    { t0: 6.5, bass: 47, arp: [59, 62, 66, 71], mel: [74, 73] },   // Bm
    { t0: 10.5, bass: 43, arp: [55, 59, 62, 67], mel: [71, 69] },  // G
    { t0: 14.5, bass: 40, arp: [52, 55, 59, 64], mel: [67, 66] },  // Em7
    { t0: 18.5, bass: 45, arp: [57, 61, 64, 69], mel: [64, 62] },  // A
    { t0: 22.0, bass: 43, arp: [55, 59, 62, 66], mel: [62] }       // Gmaj7 pause at door
  ];
  for (const ch of walkChords) {
    addWarmBass(buf, ch.t0, ch.bass, 3.4, 0.18);
    ch.arp.forEach((m, idx) => {
      addGuitarNote(buf, ch.t0 + idx * 0.65, m, 1.7, 0.13, -0.22);
      addFeltPianoNote(buf, ch.t0 + idx * 0.90, m, 2.2, 0.16, 0.12);
    });
    ch.mel.forEach((m, idx) => {
      addFeltPianoNote(buf, ch.t0 + 0.5 + idx * 1.6, m, 2.5, 0.19, 0.18);
    });
  }

  // Exact sync deduction notification cues:
  addDebitChime(buf, 7.6, 0.15);   // Kontrakan -1.5jt
  addDebitChime(buf, 11.6, -0.15); // Kirim Ortu -1.5jt
  addDebitChime(buf, 15.6, 0.15);  // Cicilan -1jt
  addDebitChime(buf, 19.6, -0.15); // Listrik & Makan -800rb

  // Act 3 (24.8..38.0s): Door opens -> warm golden homecoming crescendo
  addDoorLatch(buf, 24.85);
  const homeChords = [
    { t0: 25.0, bass: 38, notes: [50, 57, 62, 66, 69, 74], dur: 4.5 }, // D
    { t0: 29.0, bass: 43, notes: [55, 62, 66, 71, 74], dur: 4.4 },     // Gmaj7
    { t0: 32.8, bass: 38, notes: [50, 57, 64, 66, 69, 74], dur: 5.2 }  // Dmaj9 resolution
  ];
  for (const ch of homeChords) {
    addWarmBass(buf, ch.t0, ch.bass, ch.dur, 0.21);
    addStringsNote(buf, ch.t0, ch.bass + 12, ch.dur, 0.11, -0.35);
    addStringsNote(buf, ch.t0 + 0.1, ch.notes[3], ch.dur - 0.1, 0.095, 0.35);
    addStringsNote(buf, ch.t0 + 0.2, ch.notes[4], ch.dur - 0.2, 0.085, 0.0);
    ch.notes.forEach((m, idx) => {
      addFeltPianoNote(buf, ch.t0 + idx * 0.26, m, 3.2, 0.22, (idx - 2.5) * 0.12);
    });
  }
  // Gentle lingering upper melody notes on the quote
  addFeltPianoNote(buf, 34.0, 78, 3.6, 0.17, 0.25);
  addFeltPianoNote(buf, 35.6, 74, 2.4, 0.15, 0.10);

  return buf;
}

/**
 * Build Episode 2 Score: "Lagi Aman Kok, Bu" (36.0s)
 * C major / Am7 -> intimate felt piano + cello split-screen dialogue
 */
function buildScoreEps02() {
  const DUR = 36.0;
  const buf = createStereoBuffer(DUR);

  // Cozy rainy window inside kamar kos
  addRainBed(buf, 0.2, 34.5, 0.036);

  // Act 1 (0..7.2s): Quiet lonely kamar kos — slow Am7 -> Fmaj7 sparse piano
  addFeltPianoNote(buf, 0.3, 45, 3.6, 0.18, -0.2);
  addFeltPianoNote(buf, 0.9, 60, 2.8, 0.17, 0.1);
  addFeltPianoNote(buf, 1.8, 64, 2.6, 0.17, 0.15);
  addFeltPianoNote(buf, 3.5, 41, 3.6, 0.18, -0.2);
  addFeltPianoNote(buf, 4.1, 57, 2.8, 0.17, 0.1);
  addFeltPianoNote(buf, 5.1, 64, 2.5, 0.16, 0.2);

  // Act 2 (7.2..12.5s): Incoming phone call "Ibu menelepon..."
  addPhoneRingPulse(buf, 7.5);
  addPhoneRingPulse(buf, 9.7);
  addDoorLatch(buf, 12.15); // Soft tap 'Angkat'

  // Act 3 (12.4..17.6s): Straightening up & "Lagi aman kok, Bu." — warm Cmaj7 lift
  addWarmBass(buf, 12.4, 48, 4.8, 0.17);
  addFeltPianoNote(buf, 12.5, 60, 2.6, 0.20, -0.1);
  addFeltPianoNote(buf, 13.1, 64, 2.5, 0.19, 0.1);
  addFeltPianoNote(buf, 13.7, 67, 2.6, 0.20, 0.2);
  addFeltPianoNote(buf, 14.4, 71, 3.0, 0.21, 0.25);
  addFeltPianoNote(buf, 15.8, 69, 2.2, 0.18, 0.15);

  // Act 4 (17.6..28.6s): Split screen — Son (top) + Mother in Kampung (bottom)
  const splitProg = [
    { t0: 17.6, bass: 41, notes: [57, 60, 64, 69, 72], dur: 4.0 }, // Fmaj7
    { t0: 21.4, bass: 43, notes: [59, 62, 67, 71], dur: 3.8 },     // G6
    { t0: 25.0, bass: 45, notes: [60, 64, 67, 72, 76], dur: 4.0 }  // Am9
  ];
  for (const ch of splitProg) {
    addWarmBass(buf, ch.t0, ch.bass, ch.dur, 0.18);
    addStringsNote(buf, ch.t0, ch.bass + 12, ch.dur, 0.10, -0.3);
    addStringsNote(buf, ch.t0 + 0.15, ch.notes[2], ch.dur - 0.15, 0.085, 0.3);
    ch.notes.forEach((m, idx) => {
      addFeltPianoNote(buf, ch.t0 + idx * 0.42, m, 2.8, 0.19, (idx % 2 === 0 ? -0.15 : 0.2));
    });
  }

  // Act 5 (28.6..36.0s): Call ends softly, Mother's silent prayer & closing quote
  const endProg = [
    { t0: 28.8, bass: 41, notes: [57, 60, 64, 69], dur: 3.6 },
    { t0: 31.8, bass: 36, notes: [48, 55, 60, 64, 67, 72], dur: 4.2 }
  ];
  for (const ch of endProg) {
    addWarmBass(buf, ch.t0, ch.bass, ch.dur, 0.19);
    addStringsNote(buf, ch.t0, ch.bass + 12, ch.dur, 0.11, 0.0);
    addStringsNote(buf, ch.t0 + 0.1, ch.notes[3], ch.dur - 0.1, 0.09, 0.25);
    ch.notes.forEach((m, idx) => {
      addFeltPianoNote(buf, ch.t0 + idx * 0.28, m, 3.4, 0.20, (idx - 2) * 0.1);
    });
  }
  addFeltPianoNote(buf, 33.8, 76, 2.2, 0.15, 0.2);

  return buf;
}

/**
 * Build Episode 3 Score: "Langkah Bapak" (38.0s)
 * G major dawn -> steady walking rhythm -> evening rain Em -> golden porch Gmaj9
 */
function buildScoreEps03() {
  const DUR = 38.0;
  const buf = createStereoBuffer(DUR);

  // Subtle morning birds at 05:00 dawn
  addDawnBird(buf, 1.1, 1.0, 0.35);
  addDawnBird(buf, 3.6, 0.92, -0.30);

  // Evening rain 16.5s..28.5s
  addRainBed(buf, 16.2, 29.0, 0.038);

  // Act 1 (0..8.5s): 05:00 SUBUH — Fresh calm dawn G -> D/F#
  addFeltPianoNote(buf, 0.2, 55, 3.0, 0.18, -0.15);
  addFeltPianoNote(buf, 0.8, 62, 2.6, 0.17, 0.1);
  addFeltPianoNote(buf, 1.5, 66, 2.8, 0.19, 0.2);
  addFeltPianoNote(buf, 2.4, 67, 2.6, 0.18, 0.15);
  addGuitarNote(buf, 4.0, 54, 2.2, 0.14, -0.2);
  addFeltPianoNote(buf, 4.3, 62, 2.5, 0.18, 0.1);
  addFeltPianoNote(buf, 5.2, 69, 2.8, 0.19, 0.22);
  addFeltPianoNote(buf, 6.5, 67, 2.2, 0.17, 0.15);

  // Act 2 (8.5..16.5s): 12:30 SIANG — Steady determined walking pulse Em -> C
  for (let b = 8.5; b < 16.2; b += 1.0) {
    const root = b < 12.5 ? 40 : 36;
    addWarmBass(buf, b, root, 0.9, 0.16);
    addGuitarNote(buf, b + 0.25, root + 19, 0.8, 0.12, -0.18);
    addGuitarNote(buf, b + 0.50, root + 24, 0.8, 0.12, 0.18);
  }
  addFeltPianoNote(buf, 9.0, 67, 2.6, 0.18, 0.15);
  addFeltPianoNote(buf, 11.0, 66, 2.4, 0.17, 0.15);
  addFeltPianoNote(buf, 13.0, 64, 2.6, 0.18, 0.15);
  addFeltPianoNote(buf, 14.8, 62, 2.2, 0.17, 0.15);

  // Act 3 (16.5..24.5s): 19:45 MALAM HUJAN — Weary heavy steps under rain (Em -> Am -> C)
  addStringsNote(buf, 16.6, 52, 4.2, 0.10, -0.25);
  addStringsNote(buf, 20.4, 57, 4.0, 0.11, 0.25);
  [16.8, 18.8, 20.6, 22.6].forEach((t, idx) => {
    const bass = [40, 38, 36, 33][idx];
    addWarmBass(buf, t, bass, 2.0, 0.19);
    addFeltPianoNote(buf, t + 0.2, bass + 24, 2.2, 0.17, 0.1);
    addFeltPianoNote(buf, t + 1.0, bass + 27, 2.0, 0.16, 0.2);
  });

  // Act 4 (24.5..38.0s): Warung Nasi Hangat (24.5s) -> Home Porch Light (28.5s) -> Heartfelt Finale
  addDoorLatch(buf, 28.45);
  const finale = [
    { t0: 24.5, bass: 36, notes: [48, 55, 60, 64, 67], dur: 4.0 },     // Cmaj7 warung warmth
    { t0: 28.5, bass: 43, notes: [55, 62, 66, 67, 71, 74], dur: 4.8 }, // Gmaj7 porch light
    { t0: 32.8, bass: 43, notes: [55, 62, 66, 69, 71, 74], dur: 5.2 }  // Gmaj9 closing quote
  ];
  for (const ch of finale) {
    addWarmBass(buf, ch.t0, ch.bass, ch.dur, 0.20);
    addStringsNote(buf, ch.t0, ch.bass + 12, ch.dur, 0.11, -0.3);
    addStringsNote(buf, ch.t0 + 0.15, ch.notes[4], ch.dur - 0.15, 0.095, 0.3);
    ch.notes.forEach((m, idx) => {
      addFeltPianoNote(buf, ch.t0 + idx * 0.25, m, 3.2, 0.21, (idx - 2.5) * 0.1);
    });
  }
  addFeltPianoNote(buf, 34.4, 79, 3.4, 0.16, 0.2);

  return buf;
}

function encodeNormalizedMp3(buf, outMp3) {
  const n = buf.n;
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const a = Math.max(Math.abs(buf.L[i]), Math.abs(buf.R[i]));
    if (a > peak) peak = a;
  }
  const norm = peak > 0.001 ? 0.88 / peak : 1.0;

  const wavPath = path.join(os.tmpdir(), `pm23_${process.pid}_${Math.random().toString(36).slice(2)}.wav`);
  const wav = Buffer.alloc(44 + n * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 4, 4); wav.write('WAVE', 8);
  wav.write('fmt ', 12); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(n * 4, 40);

  for (let i = 0; i < n; i++) {
    const l = Math.max(-1, Math.min(1, buf.L[i] * norm));
    const r = Math.max(-1, Math.min(1, buf.R[i] * norm));
    wav.writeInt16LE(Math.round(l * 32767), 44 + i * 4);
    wav.writeInt16LE(Math.round(r * 32767), 46 + i * 4);
  }
  fs.writeFileSync(wavPath, wav);

  const fadeStart = Math.max(0, buf.dur - 0.65).toFixed(2);
  execFileSync(ffmpegPath, [
    '-y', '-i', wavPath,
    '-af', `loudnorm=I=-14:TP=-1.5:LRA=9,afade=t=in:st=0:d=0.18,afade=t=out:st=${fadeStart}:d=0.65`,
    '-ar', '44100', '-ac', '2', '-c:a', 'libmp3lame', '-b:a', '192k',
    outMp3
  ], { stdio: 'pipe' });

  fs.unlinkSync(wavPath);
  const kb = (fs.statSync(outMp3).size / 1024).toFixed(1);
  console.log(`✓ Generated ${path.basename(outMp3)} (${buf.dur.toFixed(1)}s · ${kb} KB)`);
}

const EPISODE_DOCS = [
  {
    key: 'eps01',
    folder: 'eps01-gaji-di-tengah-jalan',
    scoreFile: 'score_eps01_gaji.mp3',
    dur: 38.0,
    title: 'Gaji di Tengah Jalan',
    tag: 'SLICE OF LIFE · PERANTAU & KELUARGA',
    hookText: 'GAJI MASUK · Rp 5.000.000',
    quoteLines: [
      'Dompetnya memang tinggal sedikit,',
      'jalannya juga terasa panjang.',
      'Tapi alasannya bertahan',
      'masih utuh di dalam rumah.'
    ],
    naskah: `# Episode 01 — Gaji di Tengah Jalan (38.0 Detik · Silent Visual Storytelling)

> **Konsep:** Tanpa voiceover. Cerita disampaikan penuh lewat postur karakter, HUD saldo yang menyusut realistis sepanjang perjalanan pulang, pencahayaan hujan vs hangatnya pintu rumah, dan musik gitar akustik–felt piano–strings.

## Beat Emosional
1. **00.0–06.5s · Lobi Kantor (18:15 WIB):** Raka keluar dari kantor sore hari dengan senyum lega. Di atasnya mengambang kartu bersih **\`GAJI MASUK · Rp 5.000.000\`** berwarna hijau segar.
2. **06.5–22.5s · Jalan Pulang Kota (Gerimis Malam):** Sepanjang jalan melewati lampu jalan, ruko, dan pantulan aspal basah, 4 tagihan nyata datang silih berganti sambil saldo turun perlahan:
   - \`KONTRAKAN  -Rp 1.500.000\` (Saldo -> Rp 3.500.000)
   - \`KIRIM ORTU  -Rp 1.500.000\` (Saldo -> Rp 2.000.000)
   - \`CICILAN  -Rp 1.000.000\` (Saldo -> Rp 1.000.000, bahu mulai turun, gerimis turun)
   - \`LISTRIK & MAKAN  -Rp 800.000\` (Saldo -> **Rp 200.000** warna amber)
3. **22.5–25.0s · Depan Pintu Rumah:** Raka berdiri sebentar di teras rumah sederhana, menatap angka \`Rp 200.000\` dengan napas berat.
4. **25.0–31.0s · Pintu Terbuka (Payoff Cahaya Hangat):** Pintu kayu terbuka! Cahaya kuning-keemasan ruang tamu tumpah menyinari teras basah. Anak kecil berlari memeluk kakinya dan istri tersenyum hangat di ambang pintu dengan uap makan malam. Kartu \`Rp 200.000\` memudar hilang.
5. **31.0–38.0s · Pullback & Quote Penutup:**
   > *"Dompetnya memang tinggal sedikit,*
   > *jalannya juga terasa panjang.*
   > *Tapi alasannya bertahan*
   > **masih utuh di dalam rumah.**"
`,
    storyboard: `# Storyboard — Episode 01: Gaji di Tengah Jalan (38.0s)

| Time | Act | Komposisi & Aksi | Pencahayaan & HUD |
| :--- | :--- | :--- | :--- |
| 0.0–6.5s | Act 1 · Lega | Raka keluar gedung kantor kaca, langkah tegap ke kanan | Senja biru-ungu, kartu hijau \`Rp 5.000.000\` |
| 6.5–14.5s | Act 2A · Tagihan Awal | Berjalan di trotoar lampu jalan; tagihan Kontrakan & Ortu muncul | Slate senja, angka saldo berputar turun |
| 14.5–22.5s | Act 2B · Gerimis | Hujan gerimis turun, bahu agak turun; Cicilan & Listrik+Makan memotong sisa | Aspal basah memantul, sisa \`Rp 200.000\` |
| 22.5–25.0s | Act 2C · Hening | Berhenti di depan pintu kayu rumah sederhana | Biru-abu malam lembap, rim lampu teras redup |
| 25.0–31.0s | Act 3A · Rumah | Pintu terbuka, anak memeluk kaki, istri tersenyum hangat | Banjir cahaya amber hangat \`#FBBF24\` dari dalam |
| 31.0–38.0s | Act 3B · Quote | Kamera pullback rumah hangat vs langit malam | Teks 4 baris di langit gelap (\`y=225\`), penutup emas |
`
  },
  {
    key: 'eps02',
    folder: 'eps02-telepon-ibu',
    scoreFile: 'score_eps02_telepon.mp3',
    dur: 36.0,
    title: 'Lagi Aman Kok, Bu',
    tag: 'SLICE OF LIFE · PERANTAU & IBU',
    hookText: 'KAMAR KOS · ENERGI 8%',
    quoteLines: [
      'Dua orang yang paling sering',
      'saling berbohong di dunia ini—',
      'cuma supaya satu sama lain',
      'nggak perlu kepikiran.'
    ],
    naskah: `# Episode 02 — Lagi Aman Kok, Bu (36.0 Detik · Silent Visual Storytelling)

> **Konsep:** Tanpa voiceover. Mengandalkan transisi kamar kos sempit saat hujan ke split-screen rumah ibu di kampung agar penonton melihat dua kebohongan paling tulus antara anak perantau dan ibunya.

## Beat Emosional
1. **00.0–07.0s · Kamar Kos (22:10 WIB):** Raka duduk membungkuk di tepi kasur kos sempit sambil jendela berderai hujan malam; di atasnya tertulis pelan **\`ENERGI 8%\`**.
2. **07.0–12.0s · Ponsel Menyala:** Layar ponsel di kasur menyala dengan kartu panggilan masuk: **\`Ibu menelepon...\`** diiringi nada dering lembut.
3. **12.0–17.5s · Tarik Napas & Tegak:** Raka mengusap mata, menarik napas dalam, menegakkan punggungnya yang lelah, menekan **Angkat**, dan memaksakan senyum hangat: **\`"Lagi aman kok, Bu."\`**
4. **17.5–28.5s · Split-Screen (Atas: Kos Jakarta / Bawah: Kampung):** Layar terbelah dua secara halus:
   - *Panel Atas:* Raka tersenyum di kamar kos biru redup.
   - *Panel Bawah:* Ibu di dapur rumah kampung dengan lampu gantung hangat, teh hangat, dan kotak obat/balsem di meja. Ibu ikut menyembunyikan lelahnya sebelum tersenyum teduh: **\`"Syukurlah... jangan telat makan ya, Nak."\`**
5. **28.5–36.0s · Doa Ibu & Quote Penutup:** Panggilan ditutup. Ibu menengadahkan tangan berdoa dalam cahaya hangat sementara langit atas meredup untuk quote penutup:
   > *"Dua orang yang paling sering*
   > *saling berbohong di dunia ini—*
   > *cuma supaya satu sama lain*
   > **nggak perlu kepikiran.**"
`,
    storyboard: `# Storyboard — Episode 02: Lagi Aman Kok, Bu (36.0s)

| Time | Act | Komposisi & Aksi | Pencahayaan & HUD |
| :--- | :--- | :--- | :--- |
| 0.0–7.0s | Act 1 · Sunyi Kos | Raka duduk bungkuk di kasur kos, laptop redup, hujan di jendela | Biru malam dingin, pill \`ENERGI 8%\` |
| 7.0–12.0s | Act 2A · Dering | Ponsel di samping menyala bergetar | Kartu panggilan \`Ibu menelepon...\` |
| 12.0–17.5s | Act 2B · Berbenah | Raka usap wajah, tegakkan bahu, angkat telepon & tersenyum | Balon kalimat \`"Lagi aman kok, Bu."\` |
| 17.5–28.5s | Act 3A · Split-Screen | Atas: Raka di kos. Bawah: Ibu di meja dapur rumah kampung | Atas biru dingin vs bawah amber dapur hangat |
| 28.5–36.0s | Act 3B · Doa & Quote | Ibu menengadah berdoa di cahaya hangat, langit atas gelap | Quote 4 baris di bagian atas (\`y=225\`), penutup emas |
`
  },
  {
    key: 'eps03',
    folder: 'eps03-langkah-bapak',
    scoreFile: 'score_eps03_bapak.mp3',
    dur: 38.0,
    title: 'Langkah Bapak',
    tag: 'SLICE OF LIFE · PENGORBANAN ORANG TUA',
    hookText: '05:00 SUBUH → 21:30 PULANG',
    quoteLines: [
      'Punggungnya makin membungkuk',
      'setiap tahun yang berlalu—',
      'supaya suatu hari nanti',
      'anaknya bisa berdiri tegak.'
    ],
    naskah: `# Episode 03 — Langkah Bapak (38.0 Detik · Silent Visual Storytelling)

> **Konsep:** Satu lintasan waktu utuh dari Subuh sampai larut malam lewat perubahan langit realistis, jam di sudut atas, dan perubahan halus postur tubuh Bapak hingga titik paling manusiawi: berhenti membeli makan hangat untuk rumah.

## Beat Emosional
1. **00.0–08.5s · 05:00 SUBUH:** Langit fajar biru-teal berkabut tipis, siluet musala & rumah kampung. Bapak berangkat kerja dengan kemeja rapi dan punggung tegak.
2. **08.5–16.0s · 12:30 SIANG:** Matahari siang terik menyengat, Bapak tetap melangkah menyusuri trotoar kota sambil sesekali menyeka peluh di dahi.
3. **16.0–23.5s · 19:45 MALAM HUJAN:** Hujan deras malam turun miring, jalanan aspal memantulkan lampu kendaraan, postur Bapak tampak jauh lebih lelah dan bahu sedikit membungkuk menahan dingin.
4. **23.5–27.5s · 21:10 WARUNG PINGGIR JALAN:** Bapak singgah di tenda warung terang jingga hangat, mengambil sebungkus **\`NASI & MARTABAK HANGAT\`** yang masih mengepul, lalu menyelipkannya ke balik jaket agar tidak basah.
5. **27.5–32.0s · 21:30 PULANG:** Tiba di teras rumah. Sebelum mengetuk, Bapak berhenti 1 detik untuk menepuk hujan dari bahu dan **menegakkan kembali punggungnya**. Lampu teras menyala, pintu terbuka, anak menyambut gembira menerima bungkusan hangat.
6. **32.0–38.0s · Pullback & Quote Penutup:**
   > *"Punggungnya makin membungkuk*
   > *setiap tahun yang berlalu—*
   > *supaya suatu hari nanti*
   > **anaknya bisa berdiri tegak.**"
`,
    storyboard: `# Storyboard — Episode 03: Langkah Bapak (38.0s)

| Time | Act | Komposisi & Aksi | Pencahayaan & HUD |
| :--- | :--- | :--- | :--- |
| 0.0–8.5s | 05:00 Subuh | Bapak keluar rumah di kabut pagi dengan postur tegap | Indigo fajar & kabut lembut, HUD \`05:00 · SUBUH\` |
| 8.5–16.0s | 12:30 Siang | Berjalan di trotoar siang terik sambil menyeka dahi | Langit siang silau & silau aspal, \`12:30 · SIANG\` |
| 16.0–23.5s | 19:45 Malam | Melangkah menembus hujan deras malam, bahu membungkuk | Indigo hujan miring + sorot lampu lalu lintas |
| 23.5–27.5s | 21:10 Warung | Singgah warung tenda oranye membeli makanan hangat | Tenda warung hangat + tag \`NASI & MARTABAK HANGAT\` |
| 27.5–32.0s | 21:30 Pulang | Berhenti sejenak menegakkan punggung, lalu disambut anak di pintu | Teras rumah banjir cahaya emas hangat |
| 32.0–38.0s | Penutup | Pullback rumah hangat vs malam tenang | Quote 4 baris di langit gelap (\`y=225\`), penutup emas |
`
  }
];

function main() {
  ensureDir(AUDIO_DIR);
  ensureDir(EPS_DIR);

  const scoreMap = {
    eps01: buildScoreEps01(),
    eps02: buildScoreEps02(),
    eps03: buildScoreEps03()
  };

  const bundleObj = {};
  for (const ep of EPISODE_DOCS) {
    const outMp3 = path.join(AUDIO_DIR, ep.scoreFile);
    encodeNormalizedMp3(scoreMap[ep.key], outMp3);
    bundleObj[ep.key] = 'data:audio/mpeg;base64,' + fs.readFileSync(outMp3).toString('base64');

    const epDir = path.join(EPS_DIR, ep.folder);
    ensureDir(epDir);
    fs.writeFileSync(path.join(epDir, 'naskah.md'), ep.naskah, 'utf8');
    fs.writeFileSync(path.join(epDir, 'storyboard.md'), ep.storyboard, 'utf8');
    fs.writeFileSync(path.join(epDir, 'metadata.json'), JSON.stringify({
      account: '23-pulang-malam',
      brand: 'PULANG MALAM',
      handle: '@pulangmalam.id',
      episode: ep.key,
      folder: ep.folder,
      title: ep.title,
      tag: ep.tag,
      duration: ep.dur,
      audioFile: `assets/audio/${ep.scoreFile}`,
      audioFormat: '44100 Hz Stereo MP3 192 kbps (-14 LUFS)',
      quoteLines: ep.quoteLines
    }, null, 2), 'utf8');
  }

  const bundleJs = `// Auto-generated by 23-pulang-malam/build_assets.js — 100% Offline Audio Bundle
window.STUDIO_SCORES = ${JSON.stringify(bundleObj)};
`;
  fs.writeFileSync(path.join(ACC_DIR, 'assets_bundle.js'), bundleJs, 'utf8');
  const bundleMb = (fs.statSync(path.join(ACC_DIR, 'assets_bundle.js')).size / (1024 * 1024)).toFixed(2);
  console.log(`✓ Generated assets_bundle.js (${bundleMb} MB) & 3 episode metadata folders.`);
}

main();
