import { buildFieldBackground } from "../export-data/chart";
import type { Show } from "../model";
import { shapeOfPerformer } from "../performerShape";
import { cleanCheckpoints, resolveCheckpoints } from "../checkpoints";
import { sortedSets } from "../playback/positionAt";
import { VIEWER_PURE_JS } from "./runtimePure";
import { VIEWER_CSS, VIEWER_UI_JS } from "./runtimeUi";

export interface ViewerOptions {
  /** Tampilkan grid 8-to-5 di latar. */
  showGrid?: boolean;
  /** Musik tertanam sebagai data URL (mis. "data:audio/mpeg;base64,..."); offset = detik audio di count 1. */
  audio?: { dataUrl: string; offsetSeconds: number };
}

const FIELD_SCALE = 10;

/** Checkpoint per performer sebagai [x, y, count]; hanya yang sah. */
function viewerCheckpoints(cps: Show["sets"][number]["checkpoints"], dur: number, from: Show["sets"][number], to: Show["sets"][number] | undefined): { cp?: Record<string, number[][]> } {
  if (!cps || !to) return {};
  const entries = Object.entries(cps)
    .map(([id, list]) => [id, (from.positions[id] && to.positions[id] ? resolveCheckpoints(from.positions[id], to.positions[id], cleanCheckpoints(list, dur)) : []).map((c) => [Math.round(c.x * 1000) / 1000, Math.round(c.y * 1000) / 1000, c.count])] as const)
    .filter(([, list]) => list.length > 0);
  return entries.length ? { cp: Object.fromEntries(entries) } : {};
}

/** Data show yang dibenamkan: ringkas, hanya yang dibutuhkan viewer. Posisi yard sebagai pasangan [x, y]. */
export function buildViewerData(show: Show, opts: ViewerOptions = {}): Record<string, unknown> {
  const bg = buildFieldBackground(show, FIELD_SCALE, opts.showGrid ?? true);
  const round = (n: number) => Math.round(n * 1000) / 1000;
  const sorted = sortedSets(show);
  const sets = sorted.map((s, si) => ({
    name: s.name,
    start: s.startCount,
    dur: s.durationCounts,
    pos: Object.fromEntries(Object.entries(s.positions).map(([id, p]) => [id, [round(p.x), round(p.y)]])),
    pl: Object.fromEntries(Object.entries(s.propPlacements ?? {}).map(([id, p]) => [id, [round(p.x), round(p.y), round(p.rotation)]])),
    ...(s.notes?.trim() ? { notes: s.notes.trim() } : {}),
    ...viewerCheckpoints(s.checkpoints, s.durationCounts, s, sorted[si + 1]),
  }));
  return {
    name: show.name,
    tempo: show.tempo,
    ts: show.timeSignature,
    tempoMap: show.tempoMap.map((c) => ({ count: c.count, bpm: c.bpm, ts: c.timeSignature })),
    field: { w: bg.width / FIELD_SCALE, h: bg.height / FIELD_SCALE },
    bg: { w: bg.width, h: bg.height, scale: FIELD_SCALE, items: bg.items },
    performers: show.performers.map((p) => ({ id: p.id, label: p.label, name: p.name, instrument: p.instrument, color: p.color, group: p.groupId, shape: shapeOfPerformer(p, show.groups) })),
    groups: show.groups.map((g) => ({ id: g.id, name: g.name })),
    props: show.props.map((p) => ({ id: p.id, label: p.label, shape: p.shape, width: p.width, height: p.height, color: p.color })),
    sets,
    ...(opts.audio ? { audio: { src: opts.audio.dataUrl, offset: opts.audio.offsetSeconds } } : {}),
  };
}

/** JSON aman di dalam <script>: karakter "<" (juga pemisah baris U+2028/2029) ditulis sebagai escape unicode supaya "</script>" dan "<!--" tidak bisa memutus tag. */
export function safeJsonForScript(value: unknown): string {
  const esc = (c: number) => String.fromCharCode(92) + "u" + c.toString(16).padStart(4, "0");
  return JSON.stringify(value)
    .split("<").join(esc(0x3c))
    .split(String.fromCharCode(0x2028)).join(esc(0x2028))
    .split(String.fromCharCode(0x2029)).join(esc(0x2029));
}

const escHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** File HTML tunggal (tanpa jaringan, tanpa dependensi) yang memutar show: lapangan, performer, properti, set, tempo, opsional musik. */
export function buildViewerHtml(show: Show, opts: ViewerOptions = {}): string {
  const data = safeJsonForScript(buildViewerData(show, opts));
  return `<!DOCTYPE html>
<html lang="id">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escHtml(show.name)} - Drill Viewer</title>
<style>${VIEWER_CSS}</style>
</head>
<body>
<div id="app">
<header><h1>${escHtml(show.name)}</h1><span class="info" id="info"></span></header>
<div id="main">
<div id="stage"><canvas id="cv"></canvas></div>
<aside>
<h2>Cari performer</h2>
<input id="search" type="search" placeholder="Kode, nama, instrumen" style="width:100%">
<label class="chk" style="margin-top:6px"><input id="labels" type="checkbox" checked> Tampilkan kode</label>
<h2>Detail</h2>
<div id="sel"></div>
<h2>Set</h2>
<div id="sets"></div>
</aside>
</div>
<div id="notes"></div>
<div id="bar">
<button id="prev" title="Mundur satu count (panah kiri)">&#9664;</button>
<button id="play">Putar</button>
<button id="next" title="Maju satu count (panah kanan)">&#9654;</button>
<input id="seek" type="range" min="0" max="1000" value="0">
<select id="speed" title="Kecepatan"><option value="0.25">0.25x</option><option value="0.5">0.5x</option><option value="1" selected>1x</option><option value="1.5">1.5x</option><option value="2">2x</option><option value="4">4x</option></select>
<label class="chk"><input id="loop" type="checkbox"> Ulang</label>
</div>
</div>
<script id="dd-data" type="application/json">${data}</script>
<script>${VIEWER_PURE_JS}${VIEWER_UI_JS}</script>
</body>
</html>
`;
}
