import { registerCanvasLayer, registerSidePanel, registerToolRailItem } from "../registry";
import { SketchLayer } from "./SketchLayer";
import { ShapeLayer } from "./ShapeLayer";
import { ShapePanel } from "./ShapePanel";
import { ShapeToolbar } from "./ShapeToolbar";

registerToolRailItem({ id: "shape-tools", order: 100, component: ShapeToolbar });
registerSidePanel({ id: "shape-ops", title: "Bentuk", order: 100, component: ShapePanel });
registerCanvasLayer({ id: "shape-layer", order: 100, component: ShapeLayer });
registerCanvasLayer({ id: "sketch-layer", order: 90, component: SketchLayer });
