import { registerSidePanel } from "../registry";
import { FieldPanel } from "./FieldPanel";

registerSidePanel({ id: "field-settings", order: 30, component: FieldPanel });
