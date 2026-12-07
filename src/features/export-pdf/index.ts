import { registerToolbarItem } from "../registry";
import { ExportPdfButton } from "./ExportPdfButton";

registerToolbarItem({ id: "export-pdf", order: 500, component: ExportPdfButton });
