import { registerCanvasLayer, registerCanvasOverlay, registerSidePanel } from "../registry";
import { GuidesLayer } from "./GuidesLayer";
import { RulerOverlay } from "./RulerOverlay";
import { ViewPanel } from "./ViewPanel";

registerSidePanel({ id: "view-aids", title: "Penggaris & grid", order: 60, component: ViewPanel });
registerCanvasLayer({ id: "ruler-guides", order: 80, component: GuidesLayer });
registerCanvasOverlay({ id: "rulers", order: 10, component: RulerOverlay });
