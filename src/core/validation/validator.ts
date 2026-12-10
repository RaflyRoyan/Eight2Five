import type { ValidationIssue, Validator } from "../contracts";
import { fieldKey } from "../field";
import type { DrillSet, Positions, Show, ValidationSettings } from "../model";
import { sortedSets } from "../playback/positionAt";
import { displayCount } from "../tempo/tempoMap";
import { computeTransition, type RawIssue, type TransitionInput } from "./transition";

const KIND_ORDER: Record<ValidationIssue["kind"], number> = { collision: 0, "step-too-large": 1, "out-of-bounds": 2, "path-cross": 3 };

const posKeyCache = new WeakMap<Positions, string>();
/** Kunci isi sebuah peta posisi; di-cache per objek (snapshot immutable), jadi set yang tak berubah tak dihitung ulang. */
function positionsKey(p: Positions): string {
  let k = posKeyCache.get(p);
  if (k === undefined) {
    const parts: string[] = [];
    for (const id of Object.keys(p)) parts.push(`${id}:${p[id]?.x},${p[id]?.y}`);
    k = parts.join(";");
    posKeyCache.set(p, k);
  }
  return k;
}

const cpKeyCache = new WeakMap<object, string>();
function checkpointsKey(c: DrillSet["checkpoints"]): string {
  if (!c) return "";
  let k = cpKeyCache.get(c);
  if (k === undefined) {
    k = Object.keys(c).map((id) => `${id}=${(c[id] ?? []).map((p) => `${p.x},${p.y},${p.count}`).join("/")}`).join(";");
    cpKeyCache.set(c, k);
  }
  return k;
}

export function transitionKey(t: TransitionInput): string {
  const s = t.settings;
  return [
    t.from.id, t.fromIndex, t.to?.id ?? "-", t.from.startCount, t.from.durationCounts, t.includeStart ? 1 : 0, fieldKey(t.field),
    s.minDistanceYards, s.minStepsToFive, s.checkBounds ? 1 : 0,
    positionsKey(t.from.positions), t.to ? positionsKey(t.to.positions) : "-", checkpointsKey(t.from.checkpoints),
  ].join("|");
}

const fmt = (v: number, digits = 1) => v.toFixed(digits).replace(".", ",");

function toIssue(r: RawIssue, label: (id: string) => string, settings: ValidationSettings): ValidationIssue {
  const names = r.performerIds.map(label);
  const key = r.kind === "collision" || r.kind === "out-of-bounds" ? `:${r.count}` : "";
  let message: string;
  switch (r.kind) {
    case "collision": {
      const a = displayCount(r.count);
      const b = displayCount(r.endCount);
      message = `Tabrakan ${names[0]} dan ${names[1]}: jarak terdekat ${fmt(r.value ?? 0, 2)} yd (minimum ${fmt(settings.minDistanceYards, 2)} yd), count ${a === b ? a : `${a}-${b}`}`;
      break;
    }
    case "step-too-large":
      message = `${names[0]}: langkah terlalu besar, ${fmt(r.value ?? 0)}-to-5 (minimum ${fmt(settings.minStepsToFive)}-to-5)`;
      break;
    case "out-of-bounds":
      message = `${names[0]} keluar lapangan mulai count ${displayCount(r.count)}`;
      break;
    default:
      message = `Jalur ${names[0]} dan ${names[1]} menyilang`;
  }
  return {
    id: `${r.kind}:${r.setId}:${r.performerIds.join("+")}${key}`,
    kind: r.kind,
    setId: r.setId,
    setIndex: r.setIndex,
    count: r.count,
    performerIds: r.performerIds,
    message,
    at: r.at,
  };
}

const compareIssues = (a: ValidationIssue, b: ValidationIssue) =>
  a.setIndex - b.setIndex ||
  a.count - b.count ||
  KIND_ORDER[a.kind] - KIND_ORDER[b.kind] ||
  (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

export interface SessionStats {
  transitions: number;
  computed: number;
  cached: number;
}

export interface AsyncOptions {
  /** Yield ke event loop bila sudah memakai sebanyak ini ms (default 12). */
  budgetMs?: number;
  /** Cara yield (default setTimeout 0). */
  yieldFn?: () => Promise<void>;
  /** true = hentikan; validateAsync mengembalikan null. */
  isCancelled?: () => boolean;
  now?: () => number;
}

/**
 * Validator dengan cache per transisi. Pakai satu instance berumur panjang agar hanya transisi yang berubah dihitung ulang.
 * Logika murni; tidak menyimpan referensi ke Show.
 */
export class ValidationSession {
  private cache = new Map<string, RawIssue[]>();
  stats: SessionStats = { transitions: 0, computed: 0, cached: 0 };

  clear(): void {
    this.cache.clear();
  }

  /** Generator: yield setelah tiap transisi; mengembalikan isu terurut. */
  *run(show: Show, settings: ValidationSettings): Generator<void, ValidationIssue[], void> {
    const sets = sortedSets(show);
    const labels = new Map(show.performers.map((p) => [p.id, p.label]));
    const label = (id: string) => labels.get(id) ?? id;
    this.stats = { transitions: 0, computed: 0, cached: 0 };
    const used = new Set<string>();
    const raw: RawIssue[] = [];
    const n = sets.length;
    const transitions: TransitionInput[] = [];
    if (n === 1) {
      transitions.push({ from: sets[0], to: null, fromIndex: 0, includeStart: true, field: show.field, settings });
    } else {
      let prevValid = false;
      for (let i = 0; i < n - 1; i++) {
        const d = sets[i].durationCounts;
        const valid = Number.isFinite(d) && d > 0;
        transitions.push({
          from: sets[i], to: sets[i + 1], fromIndex: i, includeStart: !prevValid, field: show.field, settings,
        });
        prevValid = valid;
      }
    }
    for (const t of transitions) {
      const key = transitionKey(t);
      used.add(key);
      let r = this.cache.get(key);
      this.stats.transitions++;
      if (r) this.stats.cached++;
      else {
        r = computeTransition(t);
        this.cache.set(key, r);
        this.stats.computed++;
      }
      raw.push(...r);
      yield;
    }
    for (const k of this.cache.keys()) if (!used.has(k)) this.cache.delete(k);
    return raw.map((r) => toIssue(r, label, settings)).sort(compareIssues);
  }

  validate(show: Show, settings: ValidationSettings): ValidationIssue[] {
    const g = this.run(show, settings);
    for (;;) {
      const r = g.next();
      if (r.done) return r.value;
    }
  }

  /** Versi tidak membekukan UI: yield antar transisi bila anggaran waktu habis. null bila dibatalkan. */
  async validateAsync(show: Show, settings: ValidationSettings, opts: AsyncOptions = {}): Promise<ValidationIssue[] | null> {
    const budget = opts.budgetMs ?? 12;
    const now = opts.now ?? (() => performance.now());
    const yieldFn = opts.yieldFn ?? (() => new Promise<void>((res) => setTimeout(res, 0)));
    const g = this.run(show, settings);
    let slice = now();
    for (;;) {
      if (opts.isCancelled?.()) return null;
      const r = g.next();
      if (r.done) return r.value;
      if (now() - slice >= budget) {
        await yieldFn();
        slice = now();
      }
    }
  }
}

/** Validator murni tanpa cache, sesuai kontrak. */
export const validateShow: Validator = (show, settings) => new ValidationSession().validate(show, settings);
