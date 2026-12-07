import { describe, expect, it } from "vitest";
import { defaultVideoBitrate, h264CodecCandidates, h264LevelIdc, resolutionSize, RESOLUTIONS } from "../presets";
import { computeVideoLayout, yardToPixel } from "../layout";
import { defaultVideoOptions } from "../options";

describe("preset resolusi", () => {
  it("720p dan 1080p", () => {
    expect(resolutionSize("720p")).toEqual({ width: 1280, height: 720 });
    expect(resolutionSize("1080p")).toEqual({ width: 1920, height: 1080 });
    resolutionSize("720p").width = 1; // salinan, bukan referensi
    expect(RESOLUTIONS["720p"].width).toBe(1280);
  });
  it("bitrate default naik menurut resolusi", () => {
    expect(defaultVideoBitrate("1080p")).toBeGreaterThan(defaultVideoBitrate("720p"));
  });
  it("opsi default: audio ikut bila Show punya audio", () => {
    expect(defaultVideoOptions({ audio: null }).includeAudio).toBe(false);
    const o = defaultVideoOptions({ audio: { fileName: "a.mp3", relativePath: null, absolutePath: "C:/a.mp3", offsetSeconds: 0.35 } });
    expect(o.includeAudio).toBe(true);
    expect(o.audioOffsetSeconds).toBe(0.35);
    expect(o.fps).toBe(30);
  });
});

describe("pemilihan codec H.264", () => {
  it("720p30 -> level 3.1, 1080p30 -> level 4.0", () => {
    expect(h264LevelIdc(1280, 720, 30)).toBe(0x1f);
    expect(h264LevelIdc(1920, 1080, 30)).toBe(0x28);
  });
  it("kandidat urut High, Main, Baseline", () => {
    expect(h264CodecCandidates(1280, 720, 30)).toEqual(["avc1.64001f", "avc1.4d001f", "avc1.42001f"]);
    expect(h264CodecCandidates(1920, 1080, 30)[0]).toBe("avc1.640028");
  });
  it("ukuran/fps lebih besar naik level", () => {
    expect(h264LevelIdc(1920, 1080, 60)).toBeGreaterThan(0x28);
    expect(h264LevelIdc(640, 360, 30)).toBe(0x1e);
    expect(h264LevelIdc(7680, 4320, 60)).toBe(0x34);
  });
});

describe("layout video", () => {
  it("lapangan football muat dan di tengah; y=0 di bawah", () => {
    const l = computeVideoLayout(1280, 720, "football");
    expect(l.originX).toBeGreaterThanOrEqual(0);
    expect(l.originX + l.fieldW * l.scale).toBeLessThanOrEqual(1280 + 1e-6);
    expect(l.originY).toBeGreaterThanOrEqual(l.headerHeight);
    expect(l.originY + l.fieldH * l.scale).toBeLessThanOrEqual(720 + 1e-6);
    const front = yardToPixel(l, { x: 60, y: 0 });
    const back = yardToPixel(l, { x: 60, y: l.fieldH });
    expect(front.y).toBeGreaterThan(back.y);
    expect(front.x).toBeCloseTo(640, 6);
  });
  it("indoor juga muat", () => {
    const l = computeVideoLayout(1920, 1080, "indoor");
    expect(l.originY + l.fieldH * l.scale).toBeLessThanOrEqual(1080);
    expect(l.originX + l.fieldW * l.scale).toBeLessThanOrEqual(1920);
  });
});
