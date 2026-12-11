import { registerSidePanel } from "../registry";
import { PropsPanel } from "./PropsPanel";

registerSidePanel({ id: "props", title: "Prop", order: 40, component: PropsPanel });
