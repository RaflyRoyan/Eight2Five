import type { ReactNode } from "react";
import type { ShapeToolId } from "../../core/shapes";
import { useUi } from "../../store/ui";
import { useToolStore } from "./toolStore";

const TOOLS: { id: ShapeToolId; label: string; hint: string }[] = [
  { id: "line", label: "Garis", hint: "Drag dari titik awal ke akhir" },
  { id: "arc", label: "Busur", hint: "Drag: titik awal = pusat, jarak = radius, arah = sudut awal (sapuan di panel Bentuk)" },
  { id: "circle", label: "Lingkaran", hint: "Drag: titik awal = pusat, jarak = radius" },
  { id: "block", label: "Blok", hint: "Drag dua sudut berlawanan (baris x kolom di panel Bentuk)" },
  { id: "bezier", label: "Bezier", hint: "Drag titik awal ke akhir; lengkung diatur di panel Bentuk" },
  { id: "freehand", label: "Bebas", hint: "Drag menggambar jalur; performer disebar sepanjang jalur" },
];

const SNAPS = [
  { k: "stepGrid", label: "Grid", hint: "Snap titik gambar ke grid 8-to-5 (0,625 yd)" },
  { k: "yardLines", label: "Yard", hint: "Snap ke garis yard 5-yard" },
  { k: "hash", label: "Hash", hint: "Snap ke hash mark" },
] as const;

const btn = (active: boolean) =>
  `rounded px-2 py-1 text-sm ${active ? "bg-blue-600 text-white" : "bg-gray-700 hover:bg-gray-600"}`;

function Group({ children }: { children: ReactNode }) {
  return <div className="flex items-center gap-1">{children}</div>;
}

export function ShapeToolbar() {
  const active = useToolStore((s) => s.active);
  const snap = useToolStore((s) => s.snap);
  const toggleTool = useToolStore((s) => s.toggleTool);
  const toggleSnap = useToolStore((s) => s.toggleSnap);
  return (
    <>
      <Group>
        {TOOLS.map((t) => (
          <button
            key={t.id}
            className={btn(active === t.id)}
            title={t.hint}
            onClick={() => {
              if (active !== t.id) useUi.getState().setTool("select");
              toggleTool(t.id);
            }}
          >
            {t.label}
          </button>
        ))}
      </Group>
      <div className="mx-1 h-5 w-px bg-gray-600" />
      <Group>
        <span className="text-xs text-gray-400">Snap</span>
        {SNAPS.map((s) => (
          <button key={s.k} className={btn(snap[s.k])} title={s.hint} onClick={() => toggleSnap(s.k)}>
            {s.label}
          </button>
        ))}
      </Group>
    </>
  );
}
