import { registerBottomTab, registerCanvasOverlay } from "../registry";
import { getAudioManager } from "./instance";
import { AudioRelinkDialog } from "./RelinkDialog";
import { WaveformPanel } from "./WaveformPanel";

registerBottomTab({ id: "audio-waveform", order: 20, label: "Waveform", component: WaveformPanel });
registerCanvasOverlay({ id: "audio-relink", order: 90, component: AudioRelinkDialog });

if (typeof window !== "undefined") {
  const mgr = getAudioManager();
  mgr.start();
  import.meta.hot?.dispose(() => mgr.stop());
}

export { getAudioManager } from "./instance";
