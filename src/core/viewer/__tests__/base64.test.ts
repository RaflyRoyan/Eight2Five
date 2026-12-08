import { describe, expect, it } from "vitest";
import { bytesToBase64 } from "../base64";

describe("bytesToBase64", () => {
  it("sama dengan Buffer untuk data kecil dan besar (lintas potongan)", () => {
    for (const n of [0, 1, 2, 3, 100, 0x8000, 0x8000 + 7, 200_000]) {
      const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 31 + 7) & 255);
      expect(bytesToBase64(bytes)).toBe(Buffer.from(bytes).toString("base64"));
    }
  });
});
