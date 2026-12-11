import type { ReactNode } from "react";
import { alignOp, counterMarchOp, distributeOp, flipOp, morphOp, pivotOp, pushOp, rotateOp, scaleOp, snapPositions, staggerOp, straightenOp, type AlignMode, type PivotAbout } from "../../core/shapes";
import { useState } from "react";
import { fillSketch } from "../../core/sketch";
import { selectCurrentSet } from "../../store/editor";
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
  const fieldType = useEditor((s) => s.show.field);
  const showShapeSettings = t.active !== null && t.active !== "place" && t.active !== "measure" && t.active !== "bulk" && t.active !== "checkpoint";
  const groups = useEditor((s) => s.show.groups);
  const sketches = useEditor((s) => selectCurrentSet(s).sketches);
  const off = selCount === 0;

  return (
    <div className="space-y-3 border-t border-gray-700 p-3">
      <h3 className="text-sm font-semibold text-gray-200">Bentuk &amp; operasi</h3>
      <p className="text-xs text-gray-400">
        {t.active === "checkpoint"
          ? "Jalur: TARIK di kanvas untuk menggambar jalur performer terpilih (count dihitung otomatis), atau KLIK untuk satu titik singgah. Esc = selesai."
          : t.active === "bulk"
          ? "+ Banyak: drag di kanvas untuk menaruh performer baru sepanjang garis/lingkaran/blok. Bisa langsung masuk grup. Maksimal 25 sekali buat; satu undo."
          : t.active === "measure"
          ? "Ukur: drag dari titik awal ke titik akhir. Hasil tetap tampil sampai Esc. Titik tidak di-snap, jadi angka menunjukkan posisi sebenarnya."
          : t.active === "sketch"
          ? "Sketsa: drag di kanvas untuk menggambar garis bantu (Esc = batal). Isi dengan performer terpilih lewat daftar sketsa di bawah."
          : t.active && t.active !== "place"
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

      {t.active === "bulk" && (
        <div className="space-y-2 rounded border border-gray-700 p-2">
          <Row label="Bentuk">
            <select
              className="rounded bg-gray-800 px-1 py-0.5 text-gray-100"
              value={t.bulk.kind}
              onChange={(e) => t.patchBulk({ kind: e.target.value === "circle" ? "circle" : e.target.value === "block" ? "block" : "line" })}
            >
              <option value="line">Garis (titik awal → akhir)</option>
              <option value="circle">Lingkaran (pusat → radius)</option>
              <option value="block">Blok (dua sudut)</option>
            </select>
          </Row>
          {t.bulk.kind === "block" ? (
            <>
              <Row label="Baris">
                <Num value={t.bulk.rows} min={1} max={25} onChange={(v) => t.patchBulk({ rows: v })} />
              </Row>
              <Row label="Kolom">
                <Num value={t.bulk.cols} min={1} max={25} onChange={(v) => t.patchBulk({ cols: v })} />
              </Row>
              <p className="text-xs text-gray-400">{t.bulk.rows * t.bulk.cols} performer (baris x kolom, maks. 25)</p>
            </>
          ) : (
            <Row label="Jumlah (1-25)">
              <Num value={t.bulk.count} min={1} max={25} onChange={(v) => t.patchBulk({ count: v })} />
            </Row>
          )}
          <Row label="Masuk grup">
            <select className="rounded bg-gray-800 px-1 py-0.5 text-gray-100" value={t.bulkGroupId ?? ""} onChange={(e) => t.setBulkGroup(e.target.value || null)}>
              <option value="">Tanpa grup</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>{g.name}</option>
              ))}
            </select>
          </Row>
        </div>
      )}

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
          {t.active === "sketch" && (
            <Row label="Jenis sketsa">
              <select
                className="rounded bg-gray-800 px-1 py-0.5 text-gray-100"
                value={t.settings.sketchKind}
                onChange={(e) => t.patchSettings({ sketchKind: e.target.value === "free" ? "free" : e.target.value === "circle" ? "circle" : "line" })}
              >
                <option value="line">Garis</option>
                <option value="free">Bebas</option>
                <option value="circle">Lingkaran</option>
              </select>
            </Row>
          )}
          {t.active === "spiral" && (
            <Row label="Putaran">
              <Num value={t.settings.spiralTurns} min={0.25} max={10} step={0.25} onChange={(v) => t.patchSettings({ spiralTurns: v })} />
            </Row>
          )}
          {t.active === "polygon" && (
            <Row label="Jumlah sisi">
              <Num value={t.settings.polygonSides} min={3} max={24} onChange={(v) => t.patchSettings({ polygonSides: Math.round(v) })} />
            </Row>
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
        <div className="mb-1 text-xs text-gray-400">Luruskan (min. 2)</div>
        <div className="flex gap-1">
          <button className={b} disabled={off} title="Tarik performer ke garis lurus terbaik; miring kurang dari 3° dikunci horizontal/vertikal" onClick={() => applyToSelection((p, ids) => straightenOp(p, { ids }))}>Luruskan</button>
          <button className={b} disabled={off} title="Luruskan lalu samakan jarak antar performer" onClick={() => applyToSelection((p, ids) => straightenOp(p, { ids, even: true }))}>+ Ratakan jarak</button>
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

      {sketches && sketches.length > 0 && (
        <div>
          <div className="mb-1 text-xs text-gray-400">Sketsa di set ini</div>
          <ul className="space-y-1">
            {sketches.map((sk, i) => (
              <li key={sk.id} className="flex items-center gap-1 text-xs text-gray-300">
                <span className="flex-1">{sk.kind === "line" ? "Garis" : sk.kind === "circle" ? "Lingkaran" : "Bebas"} {i + 1}</span>
                <button className={b} disabled={off} title="Sebar performer terpilih sepanjang sketsa" onClick={() => applyToSelection((p, ids) => fillSketch(p, ids, sk))}>Isi performer</button>
                <button className={b} onClick={() => useEditor.getState().deleteSketch(sk.id)}>Hapus</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <MovesSection off={off} />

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

/** Gerakan tradisional dan alat geser: pivot (slant/flank), counter march, stagger, geser tepat, morph (D40). */
function MovesSection({ off }: { off: boolean }) {
  const [about, setAbout] = useState<PivotAbout>("first");
  const [degrees, setDegrees] = useState(45);
  const [stagger, setStagger] = useState(1.25);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(0);
  const [morph, setMorph] = useState(50);
  const prev = useEditor((s) => {
    const i = s.show.sets.findIndex((x) => x.id === selectCurrentSet(s).id);
    return i > 0 ? s.show.sets[i - 1] : null;
  });
  return (
    <div className="space-y-2">
      <div>
        <div className="mb-1 text-xs text-gray-400">Pivot (slant 45°, flank 90°)</div>
        <Row label="Poros">
          <select className="rounded bg-gray-800 px-1 py-0.5 text-gray-100" value={about} onChange={(e) => setAbout(e.target.value as PivotAbout)}>
            <option value="first">Performer pertama</option>
            <option value="last">Performer terakhir</option>
            <option value="center">Tengah (centroid)</option>
          </select>
        </Row>
        <Row label="Derajat">
          <Num value={degrees} step={15} onChange={setDegrees} />
        </Row>
        <div className="mt-1 flex flex-wrap gap-1">
          <button className={b} disabled={off} title="Berlawanan jarum jam" onClick={() => applyToSelection((p, ids) => pivotOp(p, { ids, about, degrees }))}>↺ Pivot</button>
          <button className={b} disabled={off} onClick={() => applyToSelection((p, ids) => pivotOp(p, { ids, about, degrees: -degrees }))}>↻ Pivot</button>
          <button className={b} disabled={off} onClick={() => setDegrees(45)}>Slant 45°</button>
          <button className={b} disabled={off} onClick={() => setDegrees(90)}>Flank 90°</button>
        </div>
      </div>
      <div>
        <div className="mb-1 text-xs text-gray-400">Counter march &amp; stagger</div>
        <button className={b} disabled={off} title="Bentuk tetap, urutan performer dibalik" onClick={() => applyToSelection((p, ids) => counterMarchOp(p, { ids }))}>Counter march</button>
        <Row label="Stagger (yd)">
          <Num value={stagger} step={0.625} onChange={setStagger} />
        </Row>
        <button className={`${b} mt-1`} disabled={off} title="Performer genap bergeser tegak lurus garis seleksi" onClick={() => applyToSelection((p, ids) => staggerOp(p, { ids, offset: stagger }))}>Stagger</button>
      </div>
      <div>
        <div className="mb-1 text-xs text-gray-400">Geser tepat (yard)</div>
        <Row label="X"><Num value={dx} step={0.625} onChange={setDx} /></Row>
        <Row label="Y"><Num value={dy} step={0.625} onChange={setDy} /></Row>
        <button className={`${b} mt-1`} disabled={off} onClick={() => applyToSelection((p, ids) => pushOp(p, { ids, dx, dy }))}>Geser</button>
      </div>
      <div>
        <div className="mb-1 text-xs text-gray-400">Morph ke set sebelumnya</div>
        <Row label="Persen">
          <Num value={morph} min={0} max={100} step={10} onChange={setMorph} />
        </Row>
        <button className={`${b} mt-1`} disabled={off || !prev} title={prev ? "Gerakkan seleksi sebagian jalan menuju posisinya di set sebelumnya" : "Tidak ada set sebelumnya"} onClick={() => prev && applyToSelection((p, ids) => morphOp(p, { ids, target: prev.positions, t: morph / 100 }))}>Morph</button>
      </div>
    </div>
  );
}
