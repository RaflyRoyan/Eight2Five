import { useCallback, useEffect, useState } from "react";
import type { Formation } from "../../core/shapes";
import { formationLibrary, type LibraryListing } from "../../platform/formations";
import { useEditor } from "../../store/editor";
import { activeSelection } from "../editor-tools/apply";
import { useToolStore } from "../editor-tools/toolStore";

const b = "rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600 disabled:opacity-40";

export function FormationPanel() {
  const [list, setList] = useState<LibraryListing>({ formations: [], errors: [] });
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [confirmDel, setConfirmDel] = useState<string | null>(null);
  const selCount = useEditor((s) => s.selection.length);
  const armed = useToolStore((s) => (s.active === "place" ? s.pendingFormation?.id ?? null : null));

  const refresh = useCallback(async () => {
    setList(await formationLibrary.list());
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await refresh();
    } catch (e) {
      setError(`Gagal: ${e instanceof Error ? e.message : String(e)}`);
    } finally {
      setBusy(false);
    }
  };

  const save = () =>
    run(async () => {
      const { ids, positions } = activeSelection();
      if (ids.length === 0) {
        setError("Pilih performer dulu untuk disimpan sebagai formasi.");
        return;
      }
      await formationLibrary.saveSelection(name || `Formasi ${list.formations.length + 1}`, positions, ids);
      setName("");
    });

  const place = (f: Formation) => {
    const st = useToolStore.getState();
    if (armed === f.id) st.setActive(null);
    else st.armPlacement(f);
  };

  return (
    <div className="space-y-2 border-t border-gray-700 p-3">
      <h3 className="text-sm font-semibold text-gray-200">Library formasi</h3>
      <div className="flex gap-1">
        <input
          className="min-w-0 flex-1 rounded bg-gray-800 px-2 py-1 text-xs text-gray-100"
          placeholder="Nama formasi"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && !busy && void save()}
        />
        <button className={b} disabled={busy || selCount === 0} title="Simpan performer terpilih (urutan seleksi dipertahankan)" onClick={() => void save()}>
          Simpan seleksi
        </button>
      </div>
      {error && <p className="rounded bg-red-500/20 px-2 py-1 text-xs text-red-300">{error}</p>}
      {armed && <p className="text-xs text-blue-300">Klik titik di kanvas untuk menempatkan formasi pada performer terpilih (Esc = batal).</p>}
      {list.formations.length === 0 && <p className="text-xs text-gray-500">Belum ada formasi tersimpan.</p>}
      <ul className="space-y-1">
        {list.formations.map((f) => (
          <li key={f.id} className="rounded bg-gray-800 p-2 text-xs">
            {editing?.id === f.id ? (
              <div className="flex gap-1">
                <input
                  autoFocus
                  className="min-w-0 flex-1 rounded bg-gray-900 px-1 py-0.5 text-gray-100"
                  value={editing.name}
                  onChange={(e) => setEditing({ id: f.id, name: e.target.value })}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") void run(async () => { await formationLibrary.rename(f, editing.name); setEditing(null); });
                    if (e.key === "Escape") setEditing(null);
                  }}
                />
                <button className={b} disabled={busy} onClick={() => void run(async () => { await formationLibrary.rename(f, editing.name); setEditing(null); })}>OK</button>
              </div>
            ) : (
              <div className="mb-1 flex items-baseline justify-between gap-2">
                <span className="truncate font-medium text-gray-100" title={f.name}>{f.name}</span>
                <span className="shrink-0 text-gray-500">{f.offsets.length} titik</span>
              </div>
            )}
            <div className="flex flex-wrap gap-1">
              <button className={`${b} ${armed === f.id ? "!bg-blue-600" : ""}`} onClick={() => place(f)}>
                {armed === f.id ? "Batal" : "Tempatkan"}
              </button>
              <button className={b} disabled={busy} onClick={() => setEditing({ id: f.id, name: f.name })}>Ubah nama</button>
              {confirmDel === f.id ? (
                <button className={`${b} !bg-red-700`} disabled={busy} onClick={() => void run(async () => { await formationLibrary.delete(f.id); setConfirmDel(null); })}>
                  Yakin hapus?
                </button>
              ) : (
                <button className={b} disabled={busy} onClick={() => setConfirmDel(f.id)}>Hapus</button>
              )}
            </div>
          </li>
        ))}
      </ul>
      {list.errors.length > 0 && (
        <details className="text-xs text-amber-300">
          <summary>{list.errors.length} berkas formasi dilewati (rusak)</summary>
          <ul className="mt-1 space-y-0.5 text-gray-400">
            {list.errors.map((e) => (
              <li key={e.id}>
                {e.id}: {e.error}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
