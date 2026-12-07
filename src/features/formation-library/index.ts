import { registerSidePanel } from "../registry";
import { FormationPanel } from "./FormationPanel";

registerSidePanel({ id: "formation-library", order: 110, component: FormationPanel });
