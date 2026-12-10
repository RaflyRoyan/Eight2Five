import { useMemo, useState } from "react";
import { PERFORMER_SHAPES, PERFORMER_SHAPE_LABELS, UNGROUPED, groupKey, type PerformerShape } from "../../core";
import { useEditor } from "../../store/editor";
import { useUi } from "../../store/ui";
import { exportRosterCsv, importRosterCsv } from "./csv";

const cell = "w-full select-text rounded border border-gray-700 bg-gray-900 px-1 py-0.5 text-xs text-gray-100";
const btn = "rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600 disabled:opacity-40";

/** Input teks dengan draf lokal: satu entri undo per pengeditan (saat blur/Enter), bukan per huruf. */
function TextCell({ value, label, onCommit, onFocus }: { value: string; label: string; onCommit: (v: string) => void; onFocus?: () => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft !== null && draft !== value) onCommit(draft);
    setDraft(null);
  };
  return (
    <input
      className={cell}
      aria-label={label}
      value={draft ?? value}
      onFocus={onFocus}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(null);
      }}
    />
  );
}

interface GroupRowProps {
  gkey: string;
  name: React.ReactNode;
  color: string;
  count: number;
  hidden: boolean;
  locked: boolean;
  onSelect: () => void;
}

function GroupRow({ gkey, name, color, count, hidden, locked, onSelect }: GroupRowProps) {
  const ui = useUi.getState;
  return (
    <li className="space-y-1 rounded bg-gray-900 p-1.5 text-xs">
      <div className="flex items-center gap-1.5">
        <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />
        <span className="min-w-0 flex-1">{name}</span>
        <span className="text-gray-500">{count}</span>
      </div>
      <div className="flex gap-1">
      <button type="button" className={btn} title="Pilih semua anggota grup" onClick={onSelect}>Pilih</button>
      <button type="button" className={`${btn} ${hidden ? "ring-1 ring-blue-500" : ""}`} aria-pressed={hidden} title="Sembunyikan di kanvas saat mengedit (tetap tampil di playback dan export)" onClick={() => ui().toggleGroupHidden(gkey)}>
        {hidden ? "Tampil" : "Sembunyi"}
      </button>
      <button type="button" className={`${btn} ${locked ? "ring-1 ring-blue-500" : ""}`} aria-pressed={locked} title="Kunci: tidak bisa dipilih atau digeser" onClick={() => ui().toggleGroupLocked(gkey)}>
        {locked ? "Buka" : "Kunci"}
      </button>
      </div>
    </li>
  );
}

/** Grup performer (pilih/sembunyikan/kunci) dan daftar nama-instrumen (D38). */
export function RosterPanel() {
  const performers = useEditor((s) => s.show.performers);
  const groups = useEditor((s) => s.show.groups);
  const selection = useEditor((s) => s.selection);
  const hidden = useUi((s) => s.hiddenGroups);
  const locked = useUi((s) => s.lockedGroups);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const ed = useEditor.getState;
  const ui = useUi.getState;

  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const p of performers) m.set(groupKey(p), (m.get(groupKey(p)) ?? 0) + 1);
    return m;
  }, [performers]);
  const ungrouped = counts.get(UNGROUPED) ?? 0;

  const selectGroup = (key: string) => ed().setSelection(performers.filter((p) => groupKey(p) === key).map((p) => p.id));
  const q = query.trim().toLowerCase();
  const rows = performers.filter((p) => !q || [p.label, p.name, p.instrument].some((v) => v?.toLowerCase().includes(q)));

  return (
    <section className="space-y-2 border-t border-gray-700 p-3">
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-gray-400">Grup &amp; performer</h3>
      <ul className="space-y-1">
        {groups.map((g) => (
          <GroupRow
            key={g.id}
            gkey={g.id}
            color={g.color}
            count={counts.get(g.id) ?? 0}
            hidden={hidden.includes(g.id)}
            locked={locked.includes(g.id)}
            onSelect={() => selectGroup(g.id)}
            name={
              <span className="flex items-center gap-1">
                <TextCell value={g.name} label="Nama grup" onCommit={(v) => ed().updateGroup(g.id, { name: v })} />
                <input type="color" className="h-6 w-7 shrink-0 cursor-pointer rounded border border-gray-600 bg-transparent p-0" aria-label="Warna grup" value={g.color} onChange={(e) => ed().updateGroup(g.id, { color: e.target.value })} />
                <select
                  className="h-6 shrink-0 rounded border border-gray-600 bg-gray-800 px-0.5 text-[11px] text-gray-100"
                  aria-label="Bentuk titik grup"
                  title="Bentuk titik anggota grup di kanvas, PDF, video, dan viewer"
                  value={g.shape ?? "circle"}
                  onChange={(e) => ed().updateGroup(g.id, { shape: e.target.value as PerformerShape })}
                >
                  {PERFORMER_SHAPES.map((sh) => (
                    <option key={sh} value={sh}>{PERFORMER_SHAPE_LABELS[sh]}</option>
                  ))}
                </select>
                <button type="button" className={btn} title="Hapus grup (anggota jadi tanpa grup)" onClick={() => ed().deleteGroup(g.id)}>×</button>
              </span>
            }
          />
        ))}
        {ungrouped > 0 && groups.length > 0 && <GroupRow gkey={UNGROUPED} color="#6b7280" count={ungrouped} hidden={hidden.includes(UNGROUPED)} locked={locked.includes(UNGROUPED)} onSelect={() => selectGroup(UNGROUPED)} name={<span className="text-gray-400">Tanpa grup</span>} />}
      </ul>
      <div className="flex flex-wrap items-center gap-1">
        <button type="button" className={btn} onClick={() => ed().addGroup(`Grup ${groups.length + 1}`)}>+ Grup</button>
        <select
          className={`${cell} w-auto`}
          aria-label="Masukkan performer terpilih ke grup"
          disabled={selection.length === 0 || groups.length === 0}
          value=""
          onChange={(e) => e.target.value && ed().assignGroup(selection, e.target.value === UNGROUPED ? null : e.target.value)}
        >
          <option value="">Masukkan {selection.length} terpilih ke…</option>
          {groups.map((g) => (
            <option key={g.id} value={g.id}>{g.name}</option>
          ))}
          <option value={UNGROUPED}>(lepas dari grup)</option>
        </select>
      </div>
      {(hidden.length > 0 || locked.length > 0) && (
        <button type="button" className={btn} onClick={() => ui().clearGroupFlags()}>Tampilkan &amp; buka kunci semua</button>
      )}

      <div className="flex items-center gap-1 pt-1">
        <button type="button" className={`${btn} flex-1`} onClick={() => setOpen(!open)} aria-expanded={open}>
          {open ? "Tutup" : "Buka"} daftar performer ({performers.length})
        </button>
        <button type="button" className={btn} onClick={() => void importRosterCsv()} title="Cocokkan lewat kolom kode: kode, nama, instrumen, grup">Impor CSV</button>
        <button type="button" className={btn} onClick={() => void exportRosterCsv()}>Ekspor CSV</button>
      </div>
      {open && (
        <div className="space-y-1">
          <input className={cell} placeholder="Cari kode, nama, instrumen" value={query} onChange={(e) => setQuery(e.target.value)} />
          <div className="max-h-64 overflow-y-auto">
            <table className="w-full text-xs">
              <thead className="sticky top-0 bg-gray-800 text-left text-gray-400">
                <tr><th className="w-12 font-normal">Kode</th><th className="font-normal">Nama</th><th className="font-normal">Instrumen</th></tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className={selection.includes(p.id) ? "bg-blue-600/20" : ""}>
                    <td>
                      <TextCell value={p.label} label="Kode" onFocus={() => ed().setSelection([p.id])} onCommit={(v) => v.trim() && ed().updatePerformer(p.id, { label: v.trim() })} />
                    </td>
                    <td>
                      <TextCell value={p.name ?? ""} label="Nama" onFocus={() => ed().setSelection([p.id])} onCommit={(v) => ed().updatePerformer(p.id, { name: v.trim() })} />
                    </td>
                    <td>
                      <TextCell value={p.instrument ?? ""} label="Instrumen" onFocus={() => ed().setSelection([p.id])} onCommit={(v) => ed().updatePerformer(p.id, { instrument: v.trim() })} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {rows.length === 0 && <p className="py-2 text-xs text-gray-500">Tidak ada performer cocok.</p>}
          </div>
        </div>
      )}
    </section>
  );
}
