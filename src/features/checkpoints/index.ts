import { registerCanvasLayer, registerSidePanel } from "../registry";
import { CheckpointLayer } from "./CheckpointLayer";
import { CheckpointPanel } from "./CheckpointPanel";

registerSidePanel({ id: "checkpoints", title: "Checkpoint", order: 55, component: CheckpointPanel });
registerCanvasLayer({ id: "checkpoint-layer", order: 110, component: CheckpointLayer });
