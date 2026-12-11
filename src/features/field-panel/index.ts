import { registerSidePanel } from "../registry";
import { FieldPanel } from "./FieldPanel";

registerSidePanel({ id: "field-settings", title: "Lapangan", order: 30, component: FieldPanel });
