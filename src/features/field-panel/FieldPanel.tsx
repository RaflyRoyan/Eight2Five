import { useEffect, useMemo, useState } from "react";
import { fieldKey, fromYards, performersOutside, presetField, toYards, unitLabel, validateFieldConfig, MAX_GUIDES_PER_SIDE } from "../../core";
import type { FieldConfig, FieldType, LengthUnit, TeamArea } from "../../core";
import { NumberField } from "../../components/ui";
import { useEditor } from "../../store/editor";

const field = "w-full select-text rounded-md border border-gray-600 bg-gray-900 px-2 py-1 text-sm text-gray-100";
const KINDS: Array<[FieldType, string]> = [
  ["football", "Football (120 × 53,3 yd)"],
  ["indoor", "Indoor / guard (30 × 20 yd)"],
  ["custom", "Kustom"],
];
const round = (v: number) => Number(v.toFixed(3));

/**
 * Pengaturan lapangan per show (disimpan di .drill): jenis, ukuran (yard/meter), area tim, garis panduan A/B/C.
 * Perubahan ditampung sebagai draf dan baru berlaku saat "Terapkan" (undoable). Posisi performer tidak digeser.
 */
export function FieldPanel() {
  const current = useEditor((s) => s.show.field);
  const sets = useEditor((s) => s.show.sets);
  const [draft, setDraft] = useState<FieldConfig>(current);
  useEffect(() => setDraft(current), [current]);

  const unit = draft.unit;
  const u = unitLabel(unit);
  const toUi = (yd: number) => round(fromYards(yd, unit));
  const fromUi = (v: number) => toYards(v, unit);

  const errors = useMemo(() => validateFieldConfig(draft), [draft]);
  const changed = fieldKey(draft) !== fieldKey(current) || draft.unit !== current.unit;
  const outside = useMemo(() => (errors.length === 0 ? performersOutside(sets, draft) : 0), [sets, draft, errors]);
  const outsideNow = useMemo(() => performersOutside(sets, current), [sets, current]);

  const patch = (p: Partial<FieldConfig>) => setDraft((d) => ({ ...d, ...p }));
  const patchArea = (p: Partial<TeamArea>) => setDraft((d) => (d.teamArea ? { ...d, teamArea: { ...d.teamArea, ...p } } : d));
  const setKind = (kind: FieldType) => {
    if (kind === "custom") patch({ kind });
    else {
      const pre = presetField(kind);
      patch({ kind, width: pre.width, height: pre.height });
    }
  };
  const customSize = draft.kind === "custom";

  return (
    <section className="space-y-3 border-t border-gray-700 p-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Lapangan</h3>
      <label className="block text-xs text-gray-400">
        Jenis
        <select className={`${field} mt-1`} value={draft.kind} onChange={(e) => setKind(e.target.value as FieldType)}>
          {KINDS.map(([k, label]) => (
            <option key={k} value={k}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs text-gray-400">
        Satuan input
        <select className={`${field} mt-1`} value={unit} onChange={(e) => patch({ unit: e.target.value as LengthUnit })}>
          <option value="yard">Yard</option>
          <option value="meter">Meter</option>
        </select>
      </label>
      {customSize && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-gray-400">
            Panjang ({u})
            <NumberField className={`${field} mt-1`} value={toUi(draft.width)} onCommit={(v) => patch({ width: fromUi(v) })} />
          </label>
          <label className="text-xs text-gray-400">
            Lebar ({u})
            <NumberField className={`${field} mt-1`} value={toUi(draft.height)} onCommit={(v) => patch({ height: fromUi(v) })} />
          </label>
        </div>
      )}

      <label className="flex items-center gap-2 text-xs text-gray-300">
        <input
          type="checkbox"
          checked={draft.teamArea !== null}
          onChange={(e) =>
            patch({
              teamArea: e.target.checked
                ? { x: draft.width * 0.25, y: draft.height * 0.1, width: draft.width * 0.5, height: draft.height * 0.8 }
                : null,
            })
          }
        />
        Area tim (bagian lapangan yang dipakai)
      </label>
      {draft.teamArea && (
        <div className="grid grid-cols-2 gap-2">
          <label className="text-xs text-gray-400">
            Kiri ({u})
            <NumberField className={`${field} mt-1`} value={toUi(draft.teamArea.x)} onCommit={(v) => patchArea({ x: fromUi(v) })} />
          </label>
          <label className="text-xs text-gray-400">
            Depan ({u})
            <NumberField className={`${field} mt-1`} value={toUi(draft.teamArea.y)} onCommit={(v) => patchArea({ y: fromUi(v) })} />
          </label>
          <label className="text-xs text-gray-400">
            Panjang ({u})
            <NumberField className={`${field} mt-1`} value={toUi(draft.teamArea.width)} onCommit={(v) => patchArea({ width: fromUi(v) })} />
          </label>
          <label className="text-xs text-gray-400">
            Lebar ({u})
            <NumberField className={`${field} mt-1`} value={toUi(draft.teamArea.height)} onCommit={(v) => patchArea({ height: fromUi(v) })} />
          </label>
        </div>
      )}

      <label className="flex items-center gap-2 text-xs text-gray-300">
        <input
          type="checkbox"
          checked={draft.guides !== null}
          onChange={(e) => patch({ guides: e.target.checked ? { count: 4, spacing: draft.teamArea ? draft.teamArea.width / 10 : draft.width / 10 } : null })}
        />
        Garis panduan A / B / C
      </label>
      {draft.guides && (
        <div className="space-y-1">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-gray-400">
              Garis per sisi
              <NumberField
                className={`${field} mt-1`}
                min={0}
                max={MAX_GUIDES_PER_SIDE}
                value={draft.guides.count}
                onCommit={(v) => Number.isInteger(v) && setDraft((d) => (d.guides ? { ...d, guides: { ...d.guides, count: v } } : d))}
              />
            </label>
            <label className="text-xs text-gray-400">
              Jarak ({u})
              <NumberField
                className={`${field} mt-1`}
                value={toUi(draft.guides.spacing)}
                onCommit={(v) => setDraft((d) => (d.guides ? { ...d, guides: { ...d.guides, spacing: fromUi(v) } } : d))}
              />
            </label>
          </div>
          <p className="text-xs text-gray-500">A di tengah (area tim bila ada), B/C/… berpasangan kiri dan kanan.</p>
        </div>
      )}

      {errors.map((e) => (
        <p key={e} className="rounded bg-red-500/15 px-2 py-1 text-xs text-red-300">
          {e}
        </p>
      ))}
      {errors.length === 0 && changed && outside > outsideNow && (
        <p className="rounded bg-amber-500/20 px-2 py-1 text-xs text-amber-300">
          {outside} performer akan berada di luar {draft.teamArea ? "area tim" : "lapangan"}. Posisi tidak digeser; periksa di panel Masalah.
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={!changed || errors.length > 0}
          onClick={() => useEditor.getState().patchShow({ field: draft })}
          className="flex-1 rounded bg-blue-600 px-2 py-1.5 text-xs font-medium text-white hover:bg-blue-500 disabled:opacity-40"
        >
          Terapkan
        </button>
        <button
          type="button"
          disabled={!changed}
          onClick={() => setDraft(current)}
          className="rounded bg-gray-700 px-3 py-1.5 text-xs hover:bg-gray-600 disabled:opacity-40"
        >
          Batal
        </button>
      </div>
    </section>
  );
}
