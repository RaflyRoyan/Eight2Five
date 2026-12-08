import { registerCanvasOverlay } from "../registry";
import { NoticeHost } from "./NoticeHost";

registerCanvasOverlay({ id: "notices", order: 95, component: NoticeHost });
