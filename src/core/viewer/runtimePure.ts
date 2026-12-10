/**
 * Bagian murni runtime viewer (JS biasa, tanpa DOM) sebagai teks. Dibenamkan ke file HTML viewer dan diuji terhadap
 * `positionAt`, `propsAt`, dan `createTempoMap` inti supaya hasilnya sama. Jangan pakai backtick atau ${ di sini.
 */
export const VIEWER_PURE_JS = String.raw`
function ddClone(m) { var o = {}; for (var k in m) o[k] = m[k].slice(); return o; }
function ddSorted(D) { return D.sets.slice().sort(function (a, b) { return a.start - b.start; }); }
function ddAlong(a, b, dur, cp, k) {
  var w = [[0, a[0], a[1]]], i;
  for (i = 0; i < cp.length; i++) w.push([cp[i][2], cp[i][0], cp[i][1]]);
  w.push([dur, b[0], b[1]]);
  if (k <= 0) return [a[0], a[1]];
  if (k >= dur) return [b[0], b[1]];
  for (i = 0; i < w.length - 1; i++) {
    var p = w[i], q = w[i + 1];
    if (k <= q[0]) { var sp = q[0] - p[0]; if (sp <= 0) return [q[1], q[2]]; var u = (k - p[0]) / sp; return [p[1] + (q[1] - p[1]) * u, p[2] + (q[2] - p[2]) * u]; }
  }
  return [b[0], b[1]];
}
function ddMix(S, count, key, dims) {
  var out = {};
  if (!S.length) return out;
  if (count !== count) count = 0;
  if (count <= S[0].start) return ddClone(S[0][key] || {});
  var lo = 0, hi = S.length - 1;
  while (lo < hi) { var mid = (lo + hi + 1) >> 1; if (S[mid].start <= count) lo = mid; else hi = mid - 1; }
  if (lo === S.length - 1) return ddClone(S[lo][key] || {});
  var from = S[lo], to = S[lo + 1], A = from[key] || {}, B = to[key] || {};
  var t = from.dur > 0 ? Math.min(1, Math.max(0, (count - from.start) / from.dur)) : 1;
  var ids = {}, id, i;
  for (id in A) ids[id] = 1;
  for (id in B) ids[id] = 1;
  for (id in ids) {
    var a = A[id], b = B[id];
    if (!a || !b) { out[id] = (a || b).slice(); continue; }
    if (key === 'pos' && from.cp && from.cp[id] && from.cp[id].length && from.dur > 0) { out[id] = ddAlong(a, b, from.dur, from.cp[id], count - from.start); continue; }
    var r = [];
    for (i = 0; i < dims; i++) r.push(t <= 0 ? a[i] : t >= 1 ? b[i] : a[i] + (b[i] - a[i]) * t);
    out[id] = r;
  }
  return out;
}
function ddPositionsAt(S, count) { return ddMix(S, count, 'pos', 2); }
function ddPropsAt(S, count) { return ddMix(S, count, 'pl', 3); }
function ddEnd(S) { if (!S.length) return 0; var l = S[S.length - 1]; return l.start + Math.max(0, l.dur); }
function ddSnap(x) { return Math.abs(x - Math.round(x)) < 1e-9 ? Math.round(x) : x; }
function ddTempo(D) {
  var validBpm = function (v) { return typeof v === 'number' && isFinite(v) && v > 0; };
  var validTs = function (t) { return !!t && t.beats > 0 && Math.floor(t.beats) === t.beats && isFinite(t.unit) && t.unit > 0; };
  var segs = [{ start: 0, sec: 0, bpm: validBpm(D.tempo) ? D.tempo : 120, ts: validTs(D.ts) ? D.ts : { beats: 4, unit: 4 }, bar: 1 }];
  (D.tempoMap || []).map(function (c, i) { return { c: c, i: i }; })
    .filter(function (x) { return isFinite(x.c.count) && x.c.count > 0; })
    .sort(function (a, b) { return a.c.count - b.c.count || a.i - b.i; })
    .forEach(function (x) {
      var c = x.c, prev = segs[segs.length - 1];
      var seg = {
        start: c.count,
        sec: prev.sec + (c.count - prev.start) * 60 / prev.bpm,
        bpm: validBpm(c.bpm) ? c.bpm : prev.bpm,
        ts: validTs(c.ts) ? c.ts : prev.ts,
        bar: prev.bar + Math.ceil((c.count - prev.start) / prev.ts.beats - 1e-9)
      };
      if (prev.start === c.count) segs[segs.length - 1] = seg; else segs.push(seg);
    });
  function atCount(count) { var lo = 0, hi = segs.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (segs[m].start <= count) lo = m; else hi = m - 1; } return segs[lo]; }
  function atSec(s) { var lo = 0, hi = segs.length - 1; while (lo < hi) { var m = (lo + hi + 1) >> 1; if (segs[m].sec <= s) lo = m; else hi = m - 1; } return segs[lo]; }
  return {
    countToSeconds: function (count) { var s = atCount(count); return s.sec + (count - s.start) * 60 / s.bpm; },
    secondsToCount: function (sec) { var s = atSec(sec); return s.start + (sec - s.sec) * s.bpm / 60; },
    barBeat: function (count) {
      var s = atCount(count), beats = s.ts.beats;
      var rel = ddSnap(count - s.start), barsIn = Math.floor(ddSnap(rel / beats)), inBar = ddSnap(rel - barsIn * beats), whole = Math.floor(inBar);
      return { bar: s.bar + barsIn, beat: whole + 1, frac: ddSnap(inBar - whole) };
    }
  };
}
function ddOutline(shape, r) {
  var a, w, l;
  if (shape === 'square') { a = 0.88 * r; return [[-a, -a], [a, -a], [a, a], [-a, a]]; }
  if (shape === 'diamond') { a = 1.25 * r; return [[0, -a], [a, 0], [0, a], [-a, 0]]; }
  if (shape === 'triangle') return [[0, -1.2 * r], [1.1 * r, 0.8 * r], [-1.1 * r, 0.8 * r]];
  if (shape === 'cross') {
    w = 0.4 * r; l = 1.15 * r;
    return [[-w, -l], [w, -l], [w, -w], [l, -w], [l, w], [w, w], [w, l], [-w, l], [-w, w], [-l, w], [-l, -w], [-w, -w]];
  }
  return [];
}
`;
