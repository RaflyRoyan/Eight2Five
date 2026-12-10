import type { ShapeToolId } from "../../core/shapes";
import { IconButton } from "../../components/ui";
import type { IconName } from "../../components/icons";
import { useUi } from "../../store/ui";
import { useToolStore } from "./toolStore";

const TOOLS: { id: ShapeToolId; icon: IconName; label: string; hint: string }[] = [
  { id: "line", icon: "line", label: "Garis", hint: "Drag dari titik awal ke akhir" },
  { id: "arc", icon: "arc", label: "Busur", hint: "Drag: titik awal = pusat, jarak = radius, arah = sudut awal (sapuan di panel Bentuk)" },
  { id: "circle", icon: "circle", label: "Lingkaran", hint: "Drag: titik awal = pusat, jarak = radius" },
  { id: "block", icon: "block", label: "Blok", hint: "Drag dua sudut berlawanan (baris x kolom di panel Bentuk)" },
  { id: "bezier", icon: "bezier", label: "Bezier", hint: "Drag titik awal ke akhir; lengkung diatur di panel Bentuk" },
  { id: "spiral", icon: "spiral", label: "Spiral", hint: "Drag: titik awal = pusat, jarak = radius terluar (putaran di panel Bentuk)" },
  { id: "polygon", icon: "polygon", label: "Poligon", hint: "Drag: titik awal = pusat, jarak = radius (jumlah sisi di panel Bentuk)" },
  { id: "freehand", icon: "freehand", label: "Bebas", hint: "Drag menggambar jalur; performer disebar sepanjang jalur" },
];

/** Alat bentuk di rail kiri. Snap ada di panel Bentuk (kanan). */
export function ShapeToolbar() {
  const active = useToolStore((s) => s.active);
  const toggleTool = useToolStore((s) => s.toggleTool);
  return (
    <>
      <IconButton
        icon="sketch"
        label="Sketsa: gambar garis bantu (garis, bebas, lingkaran) tanpa menggerakkan performer; isi dengan performer dari panel Bentuk"
        active={active === "sketch"}
        onClick={() => {
          if (active !== "sketch") useUi.getState().setTool("select");
          useToolStore.getState().setActive(active === "sketch" ? null : "sketch");
        }}
      />
      <IconButton
        icon="addMany"
        label="+ Banyak: drag garis, lingkaran, atau blok untuk membuat banyak performer sekaligus (maks. 25)"
        active={active === "bulk"}
        onClick={() => {
          if (active !== "bulk") useUi.getState().setTool("select");
          useToolStore.getState().setActive(active === "bulk" ? null : "bulk");
        }}
      />
      <IconButton
        icon="checkpoint"
        label="Checkpoint: pilih performer lalu klik titik singgah di jalur menuju set berikutnya (sebelum itu, set aktif harus punya set sesudahnya)"
        active={active === "checkpoint"}
        onClick={() => {
          if (active !== "checkpoint") useUi.getState().setTool("select");
          useToolStore.getState().setActive(active === "checkpoint" ? null : "checkpoint");
        }}
      />
      <IconButton
        icon="ruler"
        label="Ukur: drag dua titik untuk melihat jarak (yard dan step) dan sudut; berguna memeriksa kelurusan"
        active={active === "measure"}
        onClick={() => {
          if (active !== "measure") useUi.getState().setTool("select");
          useToolStore.getState().setActive(active === "measure" ? null : "measure");
        }}
      />
      {TOOLS.map((t) => (
        <IconButton
          key={t.id}
          icon={t.icon}
          label={`${t.label}: ${t.hint}`}
          active={active === t.id}
          onClick={() => {
            if (active !== t.id) useUi.getState().setTool("select");
            toggleTool(t.id);
          }}
        />
      ))}
    </>
  );
}
