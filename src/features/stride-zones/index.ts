import { useUi } from "../../store/ui";
import { registerCanvasLayer, registerMenuItem } from "../registry";
import { StrideLayer } from "./StrideLayer";

registerCanvasLayer({ id: "stride-zones", order: 60, component: StrideLayer });
registerMenuItem({
  id: "view-stride-zones", menu: "view", order: 6, label: "Zona langkah",
  useLabel: () => (useUi((s) => s.strideZones) ? "Sembunyikan zona langkah" : "Tampilkan zona langkah"),
  run: () => useUi.getState().toggleStrideZones(),
});
