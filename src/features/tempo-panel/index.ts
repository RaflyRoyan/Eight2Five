import { registerSidePanel } from "../registry";
import { TempoPanel } from "./TempoPanel";

registerSidePanel({ id: "tempo-changes", title: "Perubahan tempo", order: 50, component: TempoPanel });
