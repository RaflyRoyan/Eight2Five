import { beforeEach, describe, expect, it } from "vitest";
import { LOCAL_STORAGE_KEY, createFormationLibrary, localStorageBackend, type FormationBackend } from "../../../platform/formations";
import { serializeFormation } from "../../../core/shapes/formation";

function memoryBackend(): FormationBackend & { files: Map<string, string> } {
  const files = new Map<string, string>();
  return {
    files,
    async list() {
      return [...files].map(([id, text]) => ({ id, text }));
    },
    async write(id, text) {
      files.set(id, text);
    },
    async remove(id) {
      files.delete(id);
    },
  };
}

const positions = { a: { x: 10, y: 10 }, b: { x: 20, y: 10 }, c: { x: 15, y: 20 } };

describe("library formasi (backend memori)", () => {
  it("simpan, daftar, ubah nama, hapus", async () => {
    const be = memoryBackend();
    const lib = createFormationLibrary(be);
    const f = await lib.saveSelection("Segitiga", positions, ["a", "b", "c"]);
    expect(f?.offsets).toHaveLength(3);
    let l = await lib.list();
    expect(l.formations.map((x) => x.name)).toEqual(["Segitiga"]);
    const r = await lib.rename(f!, "Piramida");
    l = await lib.list();
    expect(l.formations[0].name).toBe("Piramida");
    expect(r.id).toBe(f!.id);
    await lib.delete(f!.id);
    expect((await lib.list()).formations).toHaveLength(0);
  });
  it("seleksi kosong tidak menyimpan; nama kosong jadi 'Formasi'", async () => {
    const lib = createFormationLibrary(memoryBackend());
    expect(await lib.saveSelection("x", positions, [])).toBeNull();
    expect((await lib.saveSelection("  ", positions, ["a"]))?.name).toBe("Formasi");
  });
  it("berkas rusak dilewati dan dilaporkan, yang valid tetap tampil", async () => {
    const be = memoryBackend();
    const lib = createFormationLibrary(be);
    const f = await lib.saveSelection("Baik", positions, ["a", "b"]);
    be.files.set("rusak", "{bukan json");
    be.files.set("beda-id", serializeFormation({ ...f!, id: "lain" }));
    const l = await lib.list();
    expect(l.formations.map((x) => x.id)).toEqual([f!.id]);
    expect(l.errors.map((e) => e.id).sort()).toEqual(["beda-id", "rusak"]);
  });
  it("backend gagal list tidak melempar", async () => {
    const lib = createFormationLibrary({ list: async () => { throw new Error("izin ditolak"); }, write: async () => {}, remove: async () => {} });
    const l = await lib.list();
    expect(l.formations).toEqual([]);
    expect(l.errors[0].error).toContain("izin ditolak");
  });
  it("hapus id berbahaya ditolak", async () => {
    const lib = createFormationLibrary(memoryBackend());
    await expect(lib.delete("../../x")).rejects.toThrow();
  });
});

describe("backend localStorage", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as { localStorage?: unknown }).localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    };
  });
  it("round-trip lewat localStorage", async () => {
    const lib = createFormationLibrary(localStorageBackend);
    const f = await lib.saveSelection("LS", positions, ["a", "b"]);
    expect((await lib.list()).formations[0].id).toBe(f!.id);
    await lib.delete(f!.id);
    expect((await lib.list()).formations).toHaveLength(0);
  });
  it("data localStorage rusak = kosong, tidak crash", async () => {
    localStorage.setItem(LOCAL_STORAGE_KEY, "{{{");
    expect((await createFormationLibrary(localStorageBackend).list()).formations).toEqual([]);
  });
});
