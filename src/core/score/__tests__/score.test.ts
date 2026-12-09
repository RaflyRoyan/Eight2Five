import { deflateRawSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { buildTiming, expandRepeats, readScoreFile, parseMusicXml, parseMuseScore } from "..";
import { findHints } from "../pdfText";
import { parseXml } from "../xml";
import type { ScoreMeasure } from "../types";

const q = (n: number) => `<note><pitch><step>C</step><octave>4</octave></pitch><duration>${n}</duration></note>`;
const bar = (n: number | string, body: string, attrs = "") => `<measure number="${n}"${attrs}>${body}</measure>`;
const wrap = (measures: string) =>
  `<?xml version="1.0"?><!DOCTYPE score-partwise PUBLIC "x" "y"><score-partwise><work><work-title>Lagu &amp; Uji</work-title></work><part id="P1">${measures}</part></score-partwise>`;
const ATTR44 = `<attributes><divisions>1</divisions><time><beats>4</beats><beat-type>4</beat-type></time></attributes>`;

describe("xml", () => {
  it("baca atribut, entitas, CDATA, komentar", () => {
    const r = parseXml(`<?xml version="1.0"?><!-- c --><a x="1 &lt; 2"><b>t&amp;u<![CDATA[<z>]]></b><c/></a>`);
    expect(r.attrs.x).toBe("1 < 2");
    expect(r.children[0].text).toBe("t&u<z>");
    expect(r.children[1].name).toBe("c");
  });
  it("tag tak seimbang melempar", () => {
    expect(() => parseXml("<a><b></a>")).toThrow();
  });
});

describe("MusicXML", () => {
  it("4/4 dengan tempo, rehearsal mark, dan perubahan ke 3/4", () => {
    const xml = wrap(
      bar(1, ATTR44 + `<direction><direction-type><rehearsal>A</rehearsal></direction-type><sound tempo="100"/></direction>` + q(4)) +
        bar(2, q(4)) +
        bar(3, `<attributes><time><beats>3</beats><beat-type>4</beat-type></time></attributes><direction><sound tempo="120"/></direction>` + q(3)) +
        bar(4, q(3)),
    );
    const p = parseMusicXml(xml);
    expect(p.title).toBe("Lagu & Uji");
    const t = buildTiming(p, { expandRepeats: true });
    expect(t.tempo).toBe(100);
    expect(t.timeSignature).toEqual({ beats: 4, unit: 4 });
    expect(t.tempoMap).toEqual([{ count: 8, bpm: 120, timeSignature: { beats: 3, unit: 4 } }]);
    expect(t.rehearsalMarks).toEqual([{ name: "A", count: 0 }]);
    expect(t.totalCounts).toBe(14);
    expect(t.bars).toBe(4);
  });

  it("anakrusis tidak menggeser count 0 dan tempo-nya berlaku di birama 1", () => {
    const xml = wrap(
      bar(0, ATTR44 + `<direction><sound tempo="90"/></direction>` + q(1), ` implicit="yes"`) + bar(1, q(4)) + bar(2, q(4)),
    );
    const t = buildTiming(parseMusicXml(xml), { expandRepeats: true });
    expect(t.pickupCounts).toBe(1);
    expect(t.bars).toBe(2);
    expect(t.totalCounts).toBe(8);
    expect(t.tempo).toBe(90);
  });

  it("6/8: satu count = seperdelapan, bpm dikonversi dari quarter", () => {
    const xml = wrap(
      bar(1, `<attributes><divisions>2</divisions><time><beats>6</beats><beat-type>8</beat-type></time></attributes><direction><sound tempo="90"/></direction>` + q(6)),
    );
    const t = buildTiming(parseMusicXml(xml), { expandRepeats: true });
    expect(t.timeSignature).toEqual({ beats: 6, unit: 8 });
    expect(t.tempo).toBe(180);
    expect(t.totalCounts).toBe(6);
  });

  it("metronome tanpa sound: not seperempat bertitik", () => {
    const xml = wrap(
      bar(1, ATTR44 + `<direction><direction-type><metronome><beat-unit>quarter</beat-unit><beat-unit-dot/><per-minute>60</per-minute></metronome></direction-type></direction>` + q(4)),
    );
    expect(buildTiming(parseMusicXml(xml), { expandRepeats: true }).tempo).toBe(90);
  });

  it("repeat dengan volta dikembangkan", () => {
    const rep = (dir: string) => `<barline><repeat direction="${dir}"/></barline>`;
    const ending = (type: string, num = "1") => `<barline><ending number="${num}" type="${type}"/></barline>`;
    const xml = wrap(
      bar(1, ATTR44 + `<direction><sound tempo="100"/></direction>` + rep("forward") + q(4)) +
        bar(2, ending("start", "1") + q(4) + ending("stop", "1") + rep("backward")) +
        bar(3, ending("start", "2") + q(4) + ending("stop", "2")) +
        bar(4, q(4)),
    );
    const p = parseMusicXml(xml);
    expect(buildTiming(p, { expandRepeats: true }).bars).toBe(5); // 1,2,1,3,4
    expect(buildTiming(p, { expandRepeats: false }).bars).toBe(4);
  });

  it("repeat sederhana tanpa volta", () => {
    const ms: ScoreMeasure[] = [1, 2, 3].map((n) => ({ label: String(n), quarters: 4, ts: { beats: 4, unit: 4 }, tempos: [], marks: [] }));
    ms[0].repeatStart = true;
    ms[1].repeatEnd = 3;
    expect(expandRepeats(ms).measures.map((m) => m.label)).toEqual(["1", "2", "1", "2", "1", "2", "3"]);
  });

  it("backup/forward tidak menggandakan durasi", () => {
    const xml = wrap(bar(1, ATTR44 + q(4) + `<backup><duration>4</duration></backup>` + q(2) + q(2)) + bar(2, q(4)));
    expect(buildTiming(parseMusicXml(xml), { expandRepeats: true }).totalCounts).toBe(8);
  });

  it("tanpa tempo: default 120 dengan peringatan", () => {
    const t = buildTiming(parseMusicXml(wrap(bar(1, ATTR44 + q(4)))), { expandRepeats: true });
    expect(t.tempo).toBe(120);
    expect(t.warnings.join(" ")).toMatch(/tempo/i);
  });

  it("D.S. memberi peringatan", () => {
    const xml = wrap(bar(1, ATTR44 + `<direction><direction-type><words>D.S. al Fine</words></direction-type></direction>` + q(4)));
    expect(parseMusicXml(xml).warnings.join(" ")).toMatch(/D\.C\./);
  });

  it("elemen akar salah melempar", () => {
    expect(() => parseMusicXml("<foo/>")).toThrow(/MusicXML/);
  });
});

describe("MuseScore", () => {
  const mscx = `<?xml version="1.0"?><museScore version="4.20"><Score>
    <metaTag name="workTitle">Marching</metaTag>
    <Part><Staff id="1"/></Part>
    <Staff id="1">
      <Measure><voice><TimeSig><sigN>4</sigN><sigD>4</sigD></TimeSig><Tempo><tempo>2</tempo><followText>1</followText></Tempo>
        <RehearsalMark><text>A</text></RehearsalMark><Rest><durationType>measure</durationType><duration>4/4</duration></Rest></voice></Measure>
      <Measure><voice><TimeSig><sigN>3</sigN><sigD>4</sigD></TimeSig><Tempo><tempo>2.5</tempo></Tempo><Rest><durationType>measure</durationType><duration>3/4</duration></Rest></voice></Measure>
      <Measure><voice><Chord><durationType>half</durationType></Chord><Chord><durationType>quarter</durationType></Chord></voice></Measure>
    </Staff></Score></museScore>`;
  it("tempo quarter/detik, birama, rehearsal", () => {
    const p = parseMuseScore(mscx);
    expect(p.title).toBe("Marching");
    const t = buildTiming(p, { expandRepeats: true });
    expect(t.tempo).toBe(120);
    expect(t.tempoMap).toEqual([{ count: 4, bpm: 150, timeSignature: { beats: 3, unit: 4 } }]);
    expect(t.rehearsalMarks).toEqual([{ name: "A", count: 0 }]);
    expect(t.totalCounts).toBe(10);
  });
  it("anakrusis lewat atribut len", () => {
    const x = `<museScore><Score><Staff id="1"><Measure len="1/4"><voice><TimeSig><sigN>4</sigN><sigD>4</sigD></TimeSig><Tempo><tempo>2</tempo></Tempo></voice></Measure><Measure><voice/></Measure></Staff></Score></museScore>`;
    const t = buildTiming(parseMuseScore(x), { expandRepeats: true });
    expect(t.pickupCounts).toBe(1);
    expect(t.bars).toBe(1);
    expect(t.tempo).toBe(120);
  });
  it("repeat", () => {
    const x = `<museScore><Score><Staff id="1"><Measure><startRepeat/><voice><TimeSig><sigN>4</sigN><sigD>4</sigD></TimeSig></voice></Measure><Measure><endRepeat>2</endRepeat><voice/></Measure></Staff></Score></museScore>`;
    expect(buildTiming(parseMuseScore(x), { expandRepeats: true }).bars).toBe(4);
  });
});

/** ZIP minimal dengan satu entri (method 8 atau 0). */
function zip(name: string, data: Uint8Array, method: 0 | 8): Uint8Array {
  const body = method === 8 ? new Uint8Array(deflateRawSync(data)) : data;
  const nm = new TextEncoder().encode(name);
  const local = new Uint8Array(30 + nm.length);
  const lv = new DataView(local.buffer);
  lv.setUint32(0, 0x04034b50, true);
  lv.setUint16(8, method, true);
  lv.setUint32(18, body.length, true);
  lv.setUint32(22, data.length, true);
  lv.setUint16(26, nm.length, true);
  local.set(nm, 30);
  const cen = new Uint8Array(46 + nm.length);
  const cv = new DataView(cen.buffer);
  cv.setUint32(0, 0x02014b50, true);
  cv.setUint16(10, method, true);
  cv.setUint32(20, body.length, true);
  cv.setUint32(24, data.length, true);
  cv.setUint16(28, nm.length, true);
  cv.setUint32(42, 0, true);
  cen.set(nm, 46);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, 1, true);
  ev.setUint16(10, 1, true);
  ev.setUint32(12, cen.length, true);
  ev.setUint32(16, local.length + body.length, true);
  const out = new Uint8Array(local.length + body.length + cen.length + eocd.length);
  out.set(local, 0);
  out.set(body, local.length);
  out.set(cen, local.length + body.length);
  out.set(eocd, local.length + body.length + cen.length);
  return out;
}

describe("readScoreFile", () => {
  const xml = wrap(bar(1, ATTR44 + `<direction><sound tempo="110"/></direction>` + q(4)));
  const enc = (s: string) => new TextEncoder().encode(s);

  it(".musicxml", async () => {
    const r = await readScoreFile("a.musicxml", enc(xml));
    expect(r.kind === "score" && buildTiming(r.parsed, { expandRepeats: true }).tempo).toBe(110);
  });
  it(".mxl (deflate)", async () => {
    const r = await readScoreFile("a.mxl", zip("score.xml", enc(xml), 8));
    expect(r.kind).toBe("score");
  });
  it(".mscz (stored)", async () => {
    const ms = `<museScore><Score><Staff id="1"><Measure><voice><TimeSig><sigN>4</sigN><sigD>4</sigD></TimeSig></voice></Measure></Staff></Score></museScore>`;
    const r = await readScoreFile("a.mscz", zip("a.mscx", enc(ms), 0));
    expect(r.kind === "score" && r.parsed.format).toBe("musescore");
  });
  it(".sib memberi petunjuk ekspor", async () => {
    await expect(readScoreFile("a.sib", new Uint8Array(4))).rejects.toThrow(/MusicXML/);
  });
  it("ZIP rusak melempar", async () => {
    await expect(readScoreFile("a.mscz", new Uint8Array(40))).rejects.toThrow();
  });
  it("PDF: tempo dari teks biasa", async () => {
    const pdf = enc(`%PDF-1.4\n1 0 obj\n<< /Length 40 >>\nstream\nBT (Allegro) Tj (q = 132) Tj (6/8) Tj ET\nendstream\nendobj\n%%EOF`);
    const r = await readScoreFile("a.pdf", pdf);
    expect(r.kind === "pdf" && r.hints.tempos).toEqual([132]);
    expect(r.kind === "pdf" && r.hints.timeSignatures).toEqual([{ beats: 6, unit: 8 }]);
  });
});

describe("findHints", () => {
  it("abaikan angka di luar rentang", () => {
    expect(findHints("= 12 = 400 tempo 90").tempos).toEqual([90]);
  });
});
