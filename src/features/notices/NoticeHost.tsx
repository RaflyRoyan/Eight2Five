import { useNotices } from "../../store/slots/notice";

/** Toast di kiri-bawah kanvas; klik untuk menutup. */
export function NoticeHost() {
  const items = useNotices((s) => s.items);
  const dismiss = useNotices((s) => s.dismiss);
  if (items.length === 0) return null;
  return (
    <div className="pointer-events-none absolute bottom-10 left-1/2 z-40 flex w-[min(32rem,90%)] -translate-x-1/2 flex-col gap-1" role="status" aria-live="polite">
      {items.map((n) => (
        <button
          key={n.id}
          type="button"
          onClick={() => dismiss(n.id)}
          className={`pointer-events-auto rounded-md px-3 py-2 text-left text-xs shadow-lg ${n.kind === "error" ? "bg-red-900/90 text-red-100" : "bg-gray-800/95 text-gray-100 ring-1 ring-gray-600"}`}
        >
          {n.text}
        </button>
      ))}
    </div>
  );
}
