import type { Performer, PerformerGroup, Show } from "./model";
import { newId } from "./ops";

/** Warna awal grup baru, bergilir. */
export const GROUP_PALETTE = ["#ef4444", "#3b82f6", "#22c55e", "#eab308", "#a855f7", "#f97316", "#14b8a6", "#ec4899"];

export type PerformerPatch = Partial<Pick<Performer, "label" | "name" | "instrument" | "color" | "groupId">>;

export function updatePerformer(show: Show, id: string, patch: PerformerPatch): Show {
  if (!show.performers.some((p) => p.id === id)) return show;
  return { ...show, performers: show.performers.map((p) => (p.id === id ? cleanPerformer({ ...p, ...patch }) : p)) };
}

/** Buang field opsional kosong supaya file tetap ringkas. */
function cleanPerformer(p: Performer): Performer {
  const out: Performer = { id: p.id, label: p.label, color: p.color };
  if (p.name) out.name = p.name;
  if (p.instrument) out.instrument = p.instrument;
  if (p.groupId) out.groupId = p.groupId;
  return out;
}

export function addGroup(show: Show, name: string, id = newId("grp")): Show {
  const color = GROUP_PALETTE[show.groups.length % GROUP_PALETTE.length];
  return { ...show, groups: [...show.groups, { id, name: name.trim() || `Grup ${show.groups.length + 1}`, color }] };
}

/** Ganti warna grup memberi warna baru ke semua anggotanya (warna performer = warna grup, D38). */
export function updateGroup(show: Show, id: string, patch: Partial<Pick<PerformerGroup, "name" | "color" | "shape">>): Show {
  if (!show.groups.some((g) => g.id === id)) return show;
  const groups = show.groups.map((g) => (g.id === id ? { ...g, ...patch } : g));
  const performers = patch.color ? show.performers.map((p) => (p.groupId === id ? { ...p, color: patch.color! } : p)) : show.performers;
  return { ...show, groups, performers };
}

/** Hapus grup; anggota jadi tanpa grup dan warnanya tetap. */
export function deleteGroup(show: Show, id: string): Show {
  return {
    ...show,
    groups: show.groups.filter((g) => g.id !== id),
    performers: show.performers.map((p) => (p.groupId === id ? cleanPerformer({ ...p, groupId: undefined }) : p)),
  };
}

/** Masukkan performer ke grup (atau null = lepas) dan pakai warna grup. */
export function assignGroup(show: Show, ids: string[], groupId: string | null): Show {
  const g = groupId === null ? null : show.groups.find((x) => x.id === groupId);
  if (groupId !== null && !g) return show;
  const sel = new Set(ids);
  return {
    ...show,
    performers: show.performers.map((p) =>
      sel.has(p.id) ? cleanPerformer({ ...p, groupId: groupId ?? undefined, color: g ? g.color : p.color }) : p,
    ),
  };
}

// ---------- CSV ----------

const HEADER = ["kode", "nama", "instrumen", "grup"];

function csvCell(v: string): string {
  return /[",;\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function rosterToCsv(show: Show): string {
  const gname = new Map(show.groups.map((g) => [g.id, g.name]));
  const rows = show.performers.map((p) => [p.label, p.name ?? "", p.instrument ?? "", p.groupId ? (gname.get(p.groupId) ?? "") : ""]);
  return [HEADER, ...rows].map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n";
}

/** Parser CSV kecil: koma atau titik koma, tanda kutip ganda, baris kosong diabaikan. */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const delim = (firstLine.match(/;/g) ?? []).length > (firstLine.match(/,/g) ?? []).length ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      rows.push(row);
      row = [];
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

export interface RosterImportResult {
  show: Show;
  matched: number;
  /** Kode di CSV yang tidak cocok dengan performer mana pun (dilewati). */
  unmatched: string[];
  groupsCreated: number;
}

/**
 * Terapkan CSV (kolom: kode, nama, instrumen, grup; baris judul opsional) ke performer yang sudah ada,
 * dicocokkan lewat kode. Grup yang belum ada dibuat. Kolom kosong tidak menimpa data lama.
 */
export function applyRosterCsv(show: Show, text: string): RosterImportResult {
  const rows = parseCsv(text);
  if (rows.length && rows[0][0].trim().toLowerCase() === HEADER[0]) rows.shift();
  let next = show;
  const unmatched: string[] = [];
  let matched = 0;
  let groupsCreated = 0;
  for (const r of rows) {
    const code = (r[0] ?? "").trim();
    const perf = next.performers.find((p) => p.label === code);
    if (!perf) {
      if (code) unmatched.push(code);
      continue;
    }
    matched++;
    const name = (r[1] ?? "").trim();
    const instrument = (r[2] ?? "").trim();
    const group = (r[3] ?? "").trim();
    next = updatePerformer(next, perf.id, { ...(name && { name }), ...(instrument && { instrument }) });
    if (group) {
      let g = next.groups.find((x) => x.name.toLowerCase() === group.toLowerCase());
      if (!g) {
        next = addGroup(next, group);
        g = next.groups[next.groups.length - 1];
        groupsCreated++;
      }
      next = assignGroup(next, [perf.id], g.id);
    }
  }
  return { show: next, matched, unmatched, groupsCreated };
}

/** Kunci "tanpa grup" untuk daftar sembunyi/kunci di UI. */
export const UNGROUPED = "__none__";
export const groupKey = (p: Pick<Performer, "groupId">): string => p.groupId ?? UNGROUPED;
