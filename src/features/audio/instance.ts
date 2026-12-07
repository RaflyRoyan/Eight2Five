import { audioFiles, pickAudioFile } from "../../platform/audioFiles";
import { getPlaybackController } from "../playback";
import { AudioManager } from "./manager";
import { decodeWithWebAudio, loadAudioElement } from "./media";

let instance: AudioManager | null = null;

/** Singleton aplikasi (dibuat dan dijalankan saat modul fitur dimuat). */
export function getAudioManager(): AudioManager {
  if (!instance) {
    instance = new AudioManager({
      files: audioFiles,
      decode: decodeWithWebAudio,
      loadMedia: loadAudioElement,
      controller: getPlaybackController(),
      pickFile: pickAudioFile,
    });
  }
  return instance;
}
