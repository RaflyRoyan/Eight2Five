import { registerToolbarItem } from "../registry";
import { ExportVideoButton } from "./ExportVideoButton";

registerToolbarItem({ id: "export-video", order: 510, component: ExportVideoButton });

export { probeVideoSupport } from "./probe";
export type { VideoSupportReport } from "./probe";
