import { registerSidePanel } from "../registry";
import { ViewPanel } from "./ViewPanel";

registerSidePanel({ id: "view-aids", order: 60, component: ViewPanel });
