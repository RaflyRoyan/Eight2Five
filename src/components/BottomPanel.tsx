import { useState } from "react";
import { useRegistry } from "../features/registry";
import { SetTimeline } from "./SetTimeline";

/** Panel bawah: tab bawaan "Set" + tab yang didaftarkan paket fitur (waveform, validasi, ...). */
export function BottomPanel() {
  const tabs = useRegistry((s) => s.bottomTabs);
  const [active, setActive] = useState("sets");
  const current = tabs.find((t) => t.id === active);
  const all = [{ id: "sets", label: "Set" }, ...tabs];

  return (
    <div className="shrink-0 border-t border-gray-700 bg-gray-800">
      {tabs.length > 0 && (
        <div role="tablist" className="flex gap-1 border-b border-gray-700 px-3 pt-1 text-xs">
          {all.map((t) => (
            <button
              key={t.id}
              role="tab"
              aria-selected={(current?.id ?? "sets") === t.id}
              onClick={() => setActive(t.id)}
              className={`rounded-t px-3 py-1.5 font-medium ${
                (current?.id ?? "sets") === t.id ? "bg-gray-700 text-white" : "text-gray-400 hover:text-gray-200"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}
      {current ? <current.component /> : <SetTimeline />}
    </div>
  );
}
