import { registerSidePanel } from "../registry";
import { FormationPanel } from "./FormationPanel";

registerSidePanel({ id: "formation-library", title: "Formasi", order: 110, component: FormationPanel });
