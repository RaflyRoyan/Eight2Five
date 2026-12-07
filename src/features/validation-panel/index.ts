import { registerBottomTab, registerCanvasLayer } from "../registry";
import { HighlightLayer } from "./HighlightLayer";
import { installValidationRunner } from "./runner";
import { ValidationPanel } from "./ValidationPanel";

registerBottomTab({ id: "validation", order: 100, label: "Masalah", component: ValidationPanel });
registerCanvasLayer({ id: "validation-highlight", order: 90, component: HighlightLayer });

if (typeof window !== "undefined") {
  const runner = installValidationRunner();
  import.meta.hot?.dispose(() => runner.dispose());
}
