import { registerCanvasLayer, registerSidePanel, registerToolbarItem } from "../registry";
import { ShapeLayer } from "./ShapeLayer";
import { ShapePanel } from "./ShapePanel";
import { ShapeToolbar } from "./ShapeToolbar";

registerToolbarItem({ id: "shape-tools", order: 100, component: ShapeToolbar });
registerSidePanel({ id: "shape-ops", order: 100, component: ShapePanel });
registerCanvasLayer({ id: "shape-layer", order: 100, component: ShapeLayer });
