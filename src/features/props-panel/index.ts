import { registerSidePanel } from "../registry";
import { PropsPanel } from "./PropsPanel";

registerSidePanel({ id: "props", order: 40, component: PropsPanel });
