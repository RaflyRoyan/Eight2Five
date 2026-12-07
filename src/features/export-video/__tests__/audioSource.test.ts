import { describe, expect, it } from "vitest";
import type { AudioRef } from "../../../core/model";
import { loadShowAudio, type AudioLoadDeps } from "../audioSource";

const ref: AudioRef = { fileName: "m.mp3", relativePath: null, absolutePath: "C:/abs/m.mp3", offsetSeconds: 0 };
const deps = (over: Partial<AudioLoadDeps> = {}): AudioLoadDeps => ({
  readBytes: async () => new Uint8Array(4),
  decode: async () => ({ sampleRate: 48000, channels: [new Float32Array(10)] }),
  resolvedPath: () => null,
  ...over,
});

describe("loadShowAudio", () => {
  it("memakai path hasil resolusi Paket B sebelum absolutePath", async () => {
    const seen: string[] = [];
    await loadShowAudio({ audio: ref }, deps({ resolvedPath: () => "D:/rel/m.mp3", readBytes: async (p) => (seen.push(p), new Uint8Array(1)) }));
    expect(seen).toEqual(["D:/rel/m.mp3"]);
    await loadShowAudio({ audio: ref }, deps({ readBytes: async (p) => (seen.push(p), new Uint8Array(1)) }));
    expect(seen[1]).toBe("C:/abs/m.mp3");
  });
  it("tanpa audio / tanpa path: audio-missing", async () => {
    await expect(loadShowAudio({ audio: null }, deps())).rejects.toMatchObject({ code: "audio-missing" });
    await expect(loadShowAudio({ audio: { ...ref, absolutePath: null } }, deps())).rejects.toMatchObject({ code: "audio-missing" });
  });
  it("file tidak ditemukan / izin ditolak dari platform", async () => {
    const e1 = Object.assign(new Error("x"), { kind: "not-found" });
    const e2 = Object.assign(new Error("x"), { kind: "forbidden" });
    await expect(loadShowAudio({ audio: ref }, deps({ readBytes: async () => Promise.reject(e1) }))).rejects.toMatchObject({ code: "audio-missing" });
    await expect(loadShowAudio({ audio: ref }, deps({ readBytes: async () => Promise.reject(e2) }))).rejects.toMatchObject({ code: "audio-forbidden" });
  });
  it("decode gagal / hasil kosong: audio-decode", async () => {
    await expect(loadShowAudio({ audio: ref }, deps({ decode: async () => Promise.reject(new Error("EncodingError")) }))).rejects.toMatchObject({ code: "audio-decode" });
    await expect(loadShowAudio({ audio: ref }, deps({ decode: async () => ({ sampleRate: 48000, channels: [] }) }))).rejects.toMatchObject({ code: "audio-decode" });
  });
});
