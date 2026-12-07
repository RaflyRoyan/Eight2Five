import { useRegistry } from "../features/registry";

/** Bar kontrol playback tepat di atas panel bawah. Isinya didaftarkan paket playback. */
export function TransportBar() {
  const items = useRegistry((s) => s.transportItems);
  if (items.length === 0) return null;
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 border-t border-gray-700 bg-gray-800 px-3">
      {items.map((i) => (
        <i.component key={i.id} />
      ))}
    </div>
  );
}
