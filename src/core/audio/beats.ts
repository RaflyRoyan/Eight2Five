import { PEAKS_PER_SECOND } from "./peaks";

export interface BeatEstimate {
  /** Ketukan per menit, 1 desimal. */
  bpm: number;
  /** Detik audio ketukan pertama (0 <= t < satu periode). Dipakai sebagai offset audio (count 1 = ketukan ini). */
  firstBeatSeconds: number;
  /** 0..1: seberapa menonjol pola ketukan dibanding fase lain. Di bawah ~0.3 sebaiknya diperiksa manual. */
  confidence: number;
}

export interface BeatOptions {
  minBpm?: number;
  maxBpm?: number;
  /** Analisis hanya sampai detik ini (default 90). */
  maxSeconds?: number;
}

const ENV_RATE = 200; // Hz, resolusi envelope untuk analisis
const BASELINE_WINDOW = 0.15; // detik, rata-rata lokal untuk onset
const SMOOTH_PREF_BPM = 120;

/**
 * Perkiraan tempo dan ketukan pertama dari puncak waveform (min/max bergantian, `perSecond` bin per detik).
 * Langkah: envelope amplitudo -> kekuatan onset (kenaikan terhadap rata-rata lokal) -> kandidat periode dari autokorelasi
 * -> pencarian halus periode dan fase dengan sisir ketukan. Hasilnya perkiraan; null bila sinyal diam atau terlalu pendek.
 */
export function detectTempo(peaks: Float32Array, perSecond = PEAKS_PER_SECOND, opts: BeatOptions = {}): BeatEstimate | null {
  const minBpm = opts.minBpm ?? 70;
  const maxBpm = opts.maxBpm ?? 190;
  const bins = Math.min(peaks.length >> 1, Math.floor((opts.maxSeconds ?? 90) * perSecond));
  if (bins < perSecond * 4 || !(minBpm > 0) || maxBpm <= minBpm) return null;

  // 1. envelope pada ENV_RATE (rata-rata dari max(|min|,|max|))
  const hop = perSecond / ENV_RATE;
  const n = Math.floor(bins / hop);
  const env = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    const a = Math.floor(k * hop);
    const b = Math.max(a + 1, Math.floor((k + 1) * hop));
    let s = 0;
    for (let i = a; i < b; i++) s += Math.max(Math.abs(peaks[i * 2]), Math.abs(peaks[i * 2 + 1]));
    env[k] = s / (b - a);
  }

  // 2. onset: kenaikan terhadap rata-rata jendela sebelumnya
  const w = Math.max(2, Math.round(BASELINE_WINDOW * ENV_RATE));
  const onset = new Float32Array(n);
  let acc = 0;
  let total = 0;
  for (let k = 0; k < n; k++) {
    if (k >= w) acc -= env[k - w];
    const base = k > 0 ? acc / Math.min(k, w) : 0;
    onset[k] = Math.max(0, env[k] - base);
    total += onset[k];
    acc += env[k];
  }
  if (total < 1e-6) return null;

  // 3. autokorelasi untuk kandidat periode (lag dalam sampel envelope)
  const minLag = Math.floor((ENV_RATE * 60) / maxBpm);
  const maxLag = Math.ceil((ENV_RATE * 60) / minBpm);
  const ac = new Float64Array(maxLag + 2);
  for (let lag = minLag - 1; lag <= maxLag + 1; lag++) {
    let s = 0;
    for (let k = lag; k < n; k++) s += onset[k] * onset[k - lag];
    ac[lag] = s / (n - lag);
  }
  let bestLag = -1;
  let bestW = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    const bpm = (ENV_RATE * 60) / lag;
    const pref = Math.exp(-0.5 * Math.pow(Math.log2(bpm / SMOOTH_PREF_BPM) / 1.0, 2));
    const v = ac[lag] * (0.5 + 0.5 * pref);
    if (v > bestW) {
      bestW = v;
      bestLag = lag;
    }
  }
  if (bestLag < 0 || bestW <= 0) return null;

  // 4. sisir ketukan: cari periode (±4% dari kandidat) dan fase terbaik
  let best = { score: -1, period: bestLag, phase: 0 };
  let sumAllPhases = 0;
  let countPhases = 0;
  for (let step = -16; step <= 16; step++) {
    const period = bestLag * (1 + step * 0.0025);
    const phases = Math.ceil(period);
    for (let ph = 0; ph < phases; ph += 1) {
      let s = 0;
      let beats = 0;
      for (let t = ph; t < n; t += period) {
        const i = Math.round(t);
        // toleransi satu sampel (5 ms) di sekitar posisi ketukan
        s += Math.max(onset[i] ?? 0, onset[i - 1] ?? 0, onset[i + 1] ?? 0);
        beats++;
      }
      const score = beats > 0 ? s / beats : 0;
      if (step === 0) {
        sumAllPhases += score;
        countPhases++;
      }
      if (score > best.score) best = { score, period, phase: ph };
    }
  }
  const meanScore = countPhases ? sumAllPhases / countPhases : 0;
  const confidence = best.score > 0 ? Math.max(0, Math.min(1, 1 - meanScore / best.score)) : 0;

  const bpm = Math.round(((ENV_RATE * 60) / best.period) * 10) / 10;
  // Ketukan pertama = ketukan pertama pada sisir yang benar-benar berbunyi (>= setengah rata-rata skor), bukan sekadar fase 0..periode.
  let first = best.phase;
  const strong = best.score * 0.5;
  for (let tt = best.phase; tt < n; tt += best.period) {
    const i = Math.round(tt);
    if (Math.max(onset[i] ?? 0, onset[i - 1] ?? 0, onset[i + 1] ?? 0) >= strong) {
      first = tt;
      break;
    }
  }
  return { bpm, firstBeatSeconds: Math.round((first / ENV_RATE) * 1000) / 1000, confidence };
}
