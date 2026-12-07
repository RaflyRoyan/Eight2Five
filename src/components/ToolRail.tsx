import { useRegistry } from "../features/registry";
import { useUi } from "../store/ui";
import { Divider, IconButton } from "./ui";

/** Rail alat vertikal di kiri kanvas: Pilih, Tambah performer, lalu alat dari paket fitur. */
export function ToolRail() {
  const tool = useUi((s) => s.tool);
  const setTool = useUi((s) => s.setTool);
  const grid = useUi((s) => s.grid);
  const toggleGrid = useUi((s) => s.toggleGrid);
  const extra = useRegistry((s) => s.toolRailItems);
  return (
    <nav aria-label="Alat" className="flex w-12 shrink-0 flex-col items-center gap-1 overflow-y-auto border-r border-gray-700 bg-gray-800 py-2">
      <IconButton icon="select" label="Pilih / geser (Esc)" active={tool === "select"} onClick={() => setTool("select")} />
      <IconButton
        icon="add"
        label="Tambah performer: klik kanvas"
        active={tool === "add"}
        onClick={() => setTool(tool === "add" ? "select" : "add")}
      />
      {extra.length > 0 && <Divider />}
      {extra.map((i) => (
        <i.component key={i.id} />
      ))}
      <div className="mt-auto flex flex-col items-center gap-1 pt-2">
        <Divider />
        <IconButton icon="grid" label={grid ? "Sembunyikan grid (G)" : "Tampilkan grid (G)"} active={grid} onClick={toggleGrid} />
      </div>
    </nav>
  );
}
