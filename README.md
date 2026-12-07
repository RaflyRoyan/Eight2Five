# Drill Designer

Aplikasi desktop offline-first untuk mendesain formasi dan gerak marching band. Tauri 2 + React + TypeScript.

## Prasyarat (Windows)

- Node.js 22.x (diuji dengan v22.21.0) dan npm
- Rust stable (`rustup`, toolchain `stable-x86_64-pc-windows-msvc`)
- Visual Studio Build Tools 2022 dengan workload **Desktop development with C++**
- Microsoft WebView2 Runtime (sudah ada di Windows 11)

## Menjalankan

```bash
npm install
npm run tauri dev     # dev (build Rust pertama lama)
npm run test          # unit test logika core (Vitest)
npm run tauri build   # installer produksi
```

## Shortcut

| Aksi | Tombol |
|---|---|
| Baru / Buka / Simpan | Ctrl+N / Ctrl+O / Ctrl+S (Ctrl+Shift+S = Simpan Sbg) |
| Undo / Redo | Ctrl+Z / Ctrl+Y |
| Hapus seleksi | Delete / Backspace |
| Zoom | Scroll mouse |
| Geser kanvas | Space+drag, atau drag tombol kanan/tengah |
| Seleksi banyak | Drag kotak di area kosong; Shift+klik menambah/mengurangi |
| Batal tool / seleksi | Esc |

## Struktur folder

```
src/
  core/            logika murni (tanpa React/Tauri): model, interpolasi, notasi 8-to-5, parse/migrasi .drill, ops
    __tests__/     unit test Vitest
  platform/files.ts  satu-satunya pembungkus API Tauri (dialog, fs, window)
  store/           Zustand: editor (show + undo/redo), ui (tool, zoom), actions (new/open/save)
  render/coords.ts konversi yard → pixel (hanya di layer render)
  components/      Toolbar, FieldCanvas (react-konva), FieldLayer, SetTimeline, PropertiesPanel
src-tauri/         sisi Rust tipis: window + plugin dialog/fs + capabilities
```

## Dokumen proyek

- `docs/DECISIONS.md` — keputusan konvensi (notasi, izin, arsitektur) dan pertanyaan terbuka.
- `docs/WORKPACKAGES.md` — paket kerja fitur lanjutan (playback, audio, bentuk, validasi, export), kepemilikan folder, urutan merge.

## Format `.drill`

JSON `{ "version": 2, "show": { ... } }`. Versi 1 otomatis dimigrasi saat dibuka. Field v2: `tempoMap`, `rehearsalMarks`, `hashStandard`, `audio`, `validation`. Koordinat dalam **yard**: x sepanjang lapangan (0–120 termasuk end zone, goal line di x=10 dan x=110), y dari sideline depan (0) ke belakang (53.33). Migrasi versi ada di `src/core/project.ts`.

## Roadmap

- Playback animasi (interpolasi sudah ada di core) + audio/musik, tempo map
- Tool bentuk: garis, busur, lingkaran, blok
- Deteksi tabrakan / validasi jarak antar performer
- Export PDF (coordinate sheet, drill chart) dan video
- Snap ke grid step, nudge dengan panah, edit koordinat numerik
- Lapangan indoor lengkap dengan notasi sendiri, hash high-school
- Multi-selection alat align/distribute, grup performer
