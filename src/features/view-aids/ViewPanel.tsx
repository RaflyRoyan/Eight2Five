import { YARDS_PER_STEP } from "../../core";
import { useGuides } from "../../store/slots/guides";
import { useUi } from "../../store/ui";

const sel = "w-full rounded-md border border-gray-600 bg-gray-900 px-2 py-1 text-sm text-gray-100";

/** Pengaturan tampilan kanvas: grid, snap, penggaris. Disimpan di perangkat, bukan di file show. */
export function ViewPanel() {
  const prefs = useUi((s) => s.prefs);
  const grid = useUi((s) => s.grid);
  const setPrefs = useUi((s) => s.setPrefs);
  const toggleGrid = useUi((s) => s.toggleGrid);
  const guides = useGuides((s) => s.guides);
  return (
    <section className="space-y-3 border-t border-gray-700 p-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Grid, snap, penggaris</h3>
      <label className="flex items-center gap-2 text-xs text-gray-300">
        <input type="checkbox" checked={grid} onChange={toggleGrid} />
        Tampilkan grid
      </label>
      <label className="block text-xs text-gray-400">
        Jarak garis grid
        <select className={`${sel} mt-1`} value={prefs.gridStep} onChange={(e) => setPrefs({ gridStep: Number(e.target.value) })}>
          <option value={1}>Tiap 1 step (rapat)</option>
          <option value={2}>Tiap 2 step</option>
          <option value={4}>Tiap 4 step</option>
          <option value={8}>Tiap 8 step (5 yard)</option>
        </select>
      </label>
      <label className="block text-xs text-gray-400">
        Keterlihatan garis ({prefs.gridStrength.toFixed(1)}x)
        <input className="mt-1 w-full" type="range" min={0.5} max={3} step={0.1} value={prefs.gridStrength} onChange={(e) => setPrefs({ gridStrength: Number(e.target.value) })} />
      </label>
      <label className="block text-xs text-gray-400">
        Tebal garis ({prefs.gridWidth.toFixed(1)} px)
        <input className="mt-1 w-full" type="range" min={1} max={3} step={0.5} value={prefs.gridWidth} onChange={(e) => setPrefs({ gridWidth: Number(e.target.value) })} />
      </label>
      <label className="block text-xs text-gray-400">
        Snap performer ke grid
        <select className={`${sel} mt-1`} value={prefs.snapStep} onChange={(e) => setPrefs({ snapStep: Number(e.target.value) })}>
          <option value={0}>Mati (bebas)</option>
          <option value={0.5}>Tiap 1/2 step</option>
          <option value={1}>Tiap 1 step</option>
          <option value={2}>Tiap 2 step</option>
          <option value={4}>Tiap 4 step</option>
          <option value={8}>Tiap 8 step</option>
        </select>
      </label>
      <label className="flex items-center gap-2 text-xs text-gray-300">
        <input type="checkbox" checked={prefs.rulers} onChange={(e) => setPrefs({ rulers: e.target.checked })} />
        Tampilkan penggaris
      </label>
      {prefs.rulers && (
        <div className="text-xs text-gray-400">
          Tarik dari penggaris atas/kiri ke kanvas untuk membuat garis panduan.
          {guides.length > 0 && (
            <ul className="mt-2 space-y-1">
              {guides.map((g) => (
                <li key={g.id} className="flex items-center justify-between rounded bg-gray-800 px-2 py-1">
                  <span>
                    {g.axis === "x" ? "Vertikal x" : "Horizontal y"} = {g.at.toFixed(2)} yd ({(g.at / YARDS_PER_STEP).toFixed(1)} step)
                  </span>
                  <button className="text-gray-400 hover:text-red-300" title="Hapus garis" onClick={() => useGuides.getState().remove(g.id)}>✕</button>
                </li>
              ))}
              <li>
                <button className="rounded bg-gray-700 px-2 py-1 hover:bg-gray-600" onClick={() => useGuides.getState().clear()}>Hapus semua garis</button>
              </li>
            </ul>
          )}
        </div>
      )}
    </section>
  );
}
