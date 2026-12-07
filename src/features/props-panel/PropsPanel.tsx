import { fromYards, propSize, toYards, unitLabel, type PropShape } from "../../core";
import { NumberField } from "../../components/ui";
import { selectCurrentSet, useEditor } from "../../store/editor";
import { useUi } from "../../store/ui";

const field = "w-full select-text rounded-md border border-gray-600 bg-gray-900 px-2 py-1 text-sm text-gray-100";
const SHAPES: Array<[PropShape, string]> = [
  ["rect", "Persegi panjang"],
  ["square", "Persegi"],
  ["circle", "Lingkaran"],
];
const round = (v: number) => Number(v.toFixed(3));

/** Properti panggung: tambah, ubah bentuk/ukuran/warna, atur posisi dan rotasi pada set aktif (D37). */
export function PropsPanel() {
  const props = useEditor((s) => s.show.props);
  const unit = useEditor((s) => s.show.field.unit);
  const placements = useEditor((s) => selectCurrentSet(s).propPlacements);
  const selectedId = useUi((s) => s.selectedPropId);
  const selectProp = useUi((s) => s.selectProp);
  const ed = useEditor.getState;
  const u = unitLabel(unit);
  const toUi = (yd: number) => round(fromYards(yd, unit));
  const fromUi = (v: number) => toYards(v, unit);

  const prop = props.find((p) => p.id === selectedId) ?? null;
  const at = prop ? placements?.[prop.id] : undefined;
  const size = prop ? propSize(prop) : null;

  return (
    <section className="space-y-2 border-t border-gray-700 p-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Properti</h3>
      <div className="flex flex-wrap gap-1">
        {SHAPES.map(([shape, label]) => (
          <button
            key={shape}
            type="button"
            className="rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600"
            title={`Tambah properti ${label.toLowerCase()} di set aktif`}
            onClick={() => selectProp(ed().addProp(shape))}
          >
            + {label}
          </button>
        ))}
      </div>
      {props.length === 0 && <p className="text-xs text-gray-500">Belum ada properti. Tambahkan di atas, lalu geser di kanvas.</p>}
      <ul className="space-y-1">
        {props.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              onClick={() => selectProp(p.id === selectedId ? null : p.id)}
              className={`flex w-full items-center gap-2 rounded px-2 py-1 text-left text-xs ${p.id === selectedId ? "bg-blue-600/25 text-blue-300" : "bg-gray-900 text-gray-300 hover:bg-gray-700"}`}
            >
              <span className="inline-block h-3 w-3 rounded-sm" style={{ background: p.color }} />
              <span className="flex-1 truncate">{p.label}</span>
              {!placements?.[p.id] && <span className="text-gray-500">tidak di set ini</span>}
            </button>
          </li>
        ))}
      </ul>

      {prop && size && (
        <div className="space-y-2 rounded-md bg-gray-900 p-2">
          <label className="block text-xs text-gray-400">
            Nama
            <input className={`${field} mt-1`} value={prop.label} onChange={(e) => ed().updateProp(prop.id, { label: e.target.value })} />
          </label>
          <label className="block text-xs text-gray-400">
            Bentuk
            <select
              className={`${field} mt-1`}
              value={prop.shape}
              onChange={(e) => {
                const shape = e.target.value as PropShape;
                ed().updateProp(prop.id, { shape, height: shape === "rect" ? prop.height : prop.width });
              }}
            >
              {SHAPES.map(([s, label]) => (
                <option key={s} value={s}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-gray-400">
              {prop.shape === "circle" ? `Diameter (${u})` : prop.shape === "square" ? `Sisi (${u})` : `Panjang (${u})`}
              <NumberField
                className={`${field} mt-1`}
                value={toUi(size.width)}
                onCommit={(v) => v > 0 && ed().updateProp(prop.id, { width: fromUi(v), ...(prop.shape === "rect" ? {} : { height: fromUi(v) }) })}
              />
            </label>
            {prop.shape === "rect" && (
              <label className="text-xs text-gray-400">
                Lebar ({u})
                <NumberField className={`${field} mt-1`} value={toUi(size.height)} onCommit={(v) => v > 0 && ed().updateProp(prop.id, { height: fromUi(v) })} />
              </label>
            )}
          </div>
          <label className="flex items-center gap-2 text-xs text-gray-400">
            Warna
            <input type="color" value={prop.color} onChange={(e) => ed().updateProp(prop.id, { color: e.target.value })} className="h-7 w-10 rounded border border-gray-600 bg-gray-900" />
          </label>
          {at ? (
            <div className="grid grid-cols-3 gap-2">
              <label className="text-xs text-gray-400">
                X ({u})
                <NumberField className={`${field} mt-1`} value={toUi(at.x)} onCommit={(v) => ed().moveProp(prop.id, { x: fromUi(v) })} />
              </label>
              <label className="text-xs text-gray-400">
                Y ({u})
                <NumberField className={`${field} mt-1`} value={toUi(at.y)} onCommit={(v) => ed().moveProp(prop.id, { y: fromUi(v) })} />
              </label>
              <label className="text-xs text-gray-400">
                Rotasi (°)
                <NumberField className={`${field} mt-1`} value={round(at.rotation)} onCommit={(v) => ed().moveProp(prop.id, { rotation: v })} />
              </label>
            </div>
          ) : (
            <p className="text-xs text-gray-500">Properti ini belum ditaruh di set aktif.</p>
          )}
          <button
            type="button"
            className="w-full rounded bg-gray-700 px-2 py-1.5 text-xs text-red-300 hover:bg-gray-600"
            onClick={() => {
              ed().deleteProp(prop.id);
              selectProp(null);
            }}
          >
            Hapus properti
          </button>
        </div>
      )}
      <p className="text-xs text-gray-500">Posisi dan rotasi berlaku per set; perpindahan antar set bergerak mulus saat playback.</p>
    </section>
  );
}
