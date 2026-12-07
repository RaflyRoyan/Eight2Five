import { useEditor } from "../store/editor";

export function SetTimeline() {
  const sets = useEditor((s) => s.show.sets);
  const currentId = useEditor((s) => s.currentSetId);
  const { selectSet, addSet, duplicateSet, deleteSet } = useEditor.getState();
  const total = sets.reduce((n, s) => n + s.durationCounts, 0);

  return (
    <div className="flex h-28 items-stretch gap-3 border-t border-gray-700 bg-gray-800 px-3 py-2">
      <div className="flex w-28 flex-col gap-1">
        <button className="rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600" onClick={addSet}>+ Set</button>
        <button className="rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600" onClick={duplicateSet}>Duplikat</button>
        <button
          className="rounded bg-gray-700 px-2 py-1 text-xs hover:bg-gray-600 disabled:opacity-40"
          disabled={sets.length <= 1}
          onClick={() => deleteSet(currentId)}
        >
          Hapus set
        </button>
      </div>
      <div className="flex flex-1 items-stretch gap-1 overflow-x-auto">
        {sets.map((s) => (
          <button
            key={s.id}
            onClick={() => selectSet(s.id)}
            className={`flex min-w-24 flex-col justify-between rounded border px-2 py-1 text-left text-xs ${
              s.id === currentId ? "border-blue-500 bg-blue-600/30" : "border-gray-600 bg-gray-700 hover:bg-gray-600"
            }`}
            style={{ flexBasis: `${Math.max(6, (s.durationCounts / Math.max(total, 1)) * 100)}%` }}
          >
            <span className="font-semibold">{s.name}</span>
            <span className="text-gray-400">
              count {s.startCount + 1}–{s.startCount + s.durationCounts}
            </span>
            <span className="text-gray-400">{Object.keys(s.positions).length} performer</span>
          </button>
        ))}
      </div>
    </div>
  );
}
