import type { ReactNode } from "react";
import { alignOp, distributeOp, flipOp, rotateOp, scaleOp, snapPositions, type AlignMode } from "../../core/shapes";
import { useEditor } from "../../store/editor";
import { applyToSelection } from "./apply";
import { snapOptions, useToolStore } from "./toolStore";

const b = "rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600 disabled:opacity-40";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex items-center justify-between gap-2 text-xs text-gray-300">
      <span>{label}</span>
      {children}
    </label>
  );
}

function Num(p: { value: number; onChange: (v: number) => void; min?: number; max?: number; step?: number }) {
  return (
    <input
      type="number"
      className="w-20 rounded bg-gray-800 px-1 py-0.5 text-right text-gray-100"
      value={p.value}
      min={p.min}
      max={p.max}
      step={p.step ?? 1}
      onChange={(e) => {
        const v = e.target.valueAsNumber;
        if (Number.isFinite(v)) p.onChange(v);
      }}
    />
  );
}

const SNAPS = [
  { k: "stepGrid", label: "Grid", hint: "Snap titik gambar ke grid 8-to-5 (0,625 yd)" },
  { k: "yardLines", label: "Yard", hint: "Snap ke garis yard 5-yard" },
  { k: "hash", label: "Hash", hint: "Snap ke hash mark" },
] as const;

const ALIGN: { mode: AlignMode; label: string }[] = [
  { mode: "left", label: "Kiri" },
  { mode: "centerH", label: "Tengah H" },
  { mode: "right", label: "Kanan" },
  { mode: "top", label: "Atas" },
  { mode: "centerV", label: "Tengah V" },
  { mode: "bottom", label: "Bawah" },
];

export function ShapePanel() {
  const t = useToolStore();
  const selCount = useEditor((s) => s.selection.length);
  const hashStandard = useEditor((s) => s.show.hashStandard);
  const fieldType = useEditor((s) => s.show.fieldType);
  const showShapeSettings = t.active !== null && t.active !== "place";
  const off = selCount === 0;

  return (
    <div className="space-y-3 border-t border-gray-700 p-3">
      <h3 className="text-sm font-semibold text-gray-200">Bentuk &amp; operasi</h3>
      <p className="text-xs text-gray-400">
        {t.active && t.active !== "place"
          ? `Alat aktif: ${t.active}. Drag di kanvas untuk menerapkan ke ${selCount} performer terpilih (Esc = batal).`
          : "Pilih performer, lalu pilih alat bentuk di rail kiri atau pakai operasi di bawah."}
      </p>
      {t.notice && <p className="rounded bg-amber-500/20 px-2 py-1 text-xs text-amber-300">{t.notice}</p>}

      <div>
        <div className="mb-1 text-xs text-gray-400">Snap titik gambar</div>
        <div className="flex gap-1">
          {SNAPS.map((s) => (
            <button
              key={s.k}
              type="button"
              title={s.hint}
              aria-pressed={t.snap[s.k]}
              onClick={() => t.toggleSnap(s.k)}
              className={`flex-1 rounded px-2 py-1 text-xs ${t.snap[s.k] ? "bg-blue-600/25 text-blue-400 ring-1 ring-blue-500/50" : "bg-gray-700 text-gray-300 hover:bg-gray-600"}`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {showShapeSettings && (
        <div className="space-y-1">
          {t.active === "arc" && (
            <Row label="Sapuan busur (°)">
              <Num value={t.settings.arcSweepDeg} min={-360} max={360} step={15} onChange={(v) => t.patchSettings({ arcSweepDeg: v })} />
            </Row>
          )}
          {t.active === "block" && (
            <>
              <Row label="Baris">
                <Num value={t.settings.blockRows} min={1} onChange={(v) => t.patchSettings({ blockRows: Math.max(1, Math.round(v)) })} />
              </Row>
              <Row label="Kolom">
                <Num value={t.settings.blockCols} min={1} onChange={(v) => t.patchSettings({ blockCols: Math.max(1, Math.round(v)) })} />
              </Row>
            </>
          )}
          {t.active === "bezier" && (
            <>
              <Row label="Jenis">
                <select
                  className="rounded bg-gray-800 px-1 py-0.5 text-gray-100"
                  value={t.settings.bezierKind}
                  onChange={(e) => t.patchSettings({ bezierKind: e.target.value === "cubic" ? "cubic" : "quadratic" })}
                >
                  <option value="quadratic">Kuadratik</option>
                  <option value="cubic">Kubik</option>
                </select>
              </Row>
              <Row label="Lengkung">
                <Num value={t.settings.bezierBulge} min={-2} max={2} step={0.1} onChange={(v) => t.patchSettings({ bezierBulge: v })} />
              </Row>
            </>
          )}
        </div>
      )}

      <div>
        <div className="mb-1 text-xs text-gray-400">Align</div>
        <div className="grid grid-cols-3 gap-1">
          {ALIGN.map((a) => (
            <button key={a.mode} className={b} disabled={off} onClick={() => applyToSelection((p, ids) => alignOp(p, { ids, mode: a.mode }))}>
              {a.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="mb-1 text-xs text-gray-400">Distribute (min. 3)</div>
        <div className="flex gap-1">
          <button className={b} disabled={off} onClick={() => applyToSelection((p, ids) => distributeOp(p, { ids, axis: "H" }))}>Horizontal</button>
          <button className={b} disabled={off} onClick={() => applyToSelection((p, ids) => distributeOp(p, { ids, axis: "V" }))}>Vertikal</button>
        </div>
      </div>

      <div>
        <div className="mb-1 text-xs text-gray-400">Putar &amp; cermin (sekitar centroid)</div>
        <Row label="Derajat">
          <Num value={t.rotateDegrees} step={15} onChange={t.setRotate} />
        </Row>
        <div className="mt-1 flex gap-1">
          <button className={b} disabled={off} title="Berlawanan jarum jam" onClick={() => applyToSelection((p, ids) => rotateOp(p, { ids, degrees: t.rotateDegrees }))}>↺ Putar</button>
          <button className={b} disabled={off} onClick={() => applyToSelection((p, ids) => rotateOp(p, { ids, degrees: -t.rotateDegrees }))}>↻ Putar</button>
          <button className={b} disabled={off} onClick={() => applyToSelection((p, ids) => flipOp(p, { ids, axis: "H" }))}>Flip H</button>
          <button className={b} disabled={off} onClick={() => applyToSelection((p, ids) => flipOp(p, { ids, axis: "V" }))}>Flip V</button>
        </div>
      </div>

      <div>
        <div className="mb-1 text-xs text-gray-400">Expand / contract</div>
        <Row label="Faktor">
          <Num value={t.scaleFactor} min={0.1} step={0.05} onChange={t.setScale} />
        </Row>
        <div className="mt-1 flex gap-1">
          <button className={b} disabled={off} onClick={() => applyToSelection((p, ids) => scaleOp(p, { ids, factor: t.scaleFactor }))}>Expand ×</button>
          <button className={b} disabled={off} onClick={() => applyToSelection((p, ids) => scaleOp(p, { ids, factor: 1 / t.scaleFactor }))}>Contract ÷</button>
        </div>
      </div>

      <div>
        <div className="mb-1 text-xs text-gray-400">Snap posisi terpilih (sesuai toggle Grid/Yard/Hash)</div>
        <button
          className={b}
          disabled={off || !(t.snap.stepGrid || t.snap.yardLines || t.snap.hash)}
          onClick={() => applyToSelection((p, ids) => snapPositions(p, ids, snapOptions(t.snap, hashStandard), fieldType))}
        >
          Snap sekarang
        </button>
      </div>
    </div>
  );
}
