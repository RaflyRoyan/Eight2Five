import { describe, expect, it } from "vitest";
import { probeVideoSupport } from "../probe";

const api = (ok: (c: { codec: string }) => boolean | "throw") => ({
  async isConfigSupported(c: unknown) {
    const r = ok(c as { codec: string });
    if (r === "throw") throw new TypeError("bad config");
    return { supported: r };
  },
});

describe("probeVideoSupport", () => {
  it("tanpa WebCodecs: semua tidak didukung, tanpa lempar", async () => {
    const r = await probeVideoSupport({});
    expect(r.webCodecs).toBe(false);
    expect(r.video["720p"]).toEqual({ supported: false, codec: null });
    expect(r.audio.aac).toBe(false);
  });
  it("memilih kandidat pertama yang didukung (High lalu Main lalu Baseline)", async () => {
    const tried: string[] = [];
    const r = await probeVideoSupport({
      VideoEncoder: api((c) => (tried.push(c.codec), c.codec.startsWith("avc1.42"))),
      AudioEncoder: api(() => true),
    });
    expect(r.webCodecs).toBe(true);
    expect(r.video["720p"]).toEqual({ supported: true, codec: "avc1.42001f" });
    expect(r.video["1080p"]).toEqual({ supported: true, codec: "avc1.420028" });
    expect(tried.slice(0, 3)).toEqual(["avc1.64001f", "avc1.4d001f", "avc1.42001f"]);
    expect(r.audio.aac).toBe(true);
  });
  it("H.264 hanya sampai 720p; AAC tidak ada; isConfigSupported yang melempar = tidak didukung", async () => {
    const r = await probeVideoSupport({
      VideoEncoder: api((c) => (c.codec.endsWith("28") ? "throw" : true)),
      AudioEncoder: api(() => false),
    });
    expect(r.video["720p"].supported).toBe(true);
    expect(r.video["1080p"]).toEqual({ supported: false, codec: null });
    expect(r.audio.aac).toBe(false);
  });
});
