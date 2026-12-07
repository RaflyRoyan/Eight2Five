import { registerCanvasLayer, registerCanvasOverlay, registerTransportItem } from "../registry";
import { PlaybackLayer } from "./Layer";
import { PlaybackOverlay } from "./Overlay";
import { PlaybackToolbar } from "./Toolbar";
import { installPlaybackKeys } from "./keys";

export { getPlaybackController, PlaybackController } from "./controller";

registerTransportItem({ id: "playback", order: 10, component: PlaybackToolbar });
registerCanvasOverlay({ id: "playback-hud", order: 10, component: PlaybackOverlay });
registerCanvasLayer({ id: "playback-layer", order: 10, component: PlaybackLayer });

if (typeof window !== "undefined") {
  const dispose = installPlaybackKeys();
  import.meta.hot?.dispose(dispose);
}
