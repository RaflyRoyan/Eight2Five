import { registerSidePanel } from "../registry";
import { TempoPanel } from "./TempoPanel";

registerSidePanel({ id: "tempo-changes", order: 50, component: TempoPanel });
