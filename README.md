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
| Play / pause playback | Spasi |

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

## Fitur

- Playback, tempo map, scrub, kecepatan 0.25x–2x, loop, metronom: `docs/packages/playback.md`
- Alat bentuk (garis, busur, lingkaran, blok, bezier, freehand), align/distribute/rotate/flip/skala, snap, library formasi: `docs/packages/shapes.md`
- Export PDF (drill chart, dot book, binder): `docs/packages/export-pdf.md`
- Musik, waveform, offset, sinkron audio: `docs/packages/audio.md`
- Validasi (tabrakan, ukuran langkah, keluar lapangan, jalur menyilang): `docs/packages/validation.md`
- Export video MP4 (WebCodecs): `docs/packages/export-video.md`
- Lapangan kustom, area tim, garis panduan A/B/C, properti panggung, grid: `docs/packages/field-props.md`
- Gelombang fitur Pyware (grup performer, CSV, lembar produksi, alat pivot/spiral/sketsa, salin set, zona langkah, deteksi tempo, viewer HTML): `docs/packages/pyware-features.md`
- Impor tempo/birama dari partitur (MuseScore, MusicXML, PDF terbatas): D46 di `docs/DECISIONS.md`, kode `src/core/score`, UI `src/features/score-import`.

## Dokumen proyek

- `docs/DECISIONS.md` — keputusan konvensi (notasi, izin, arsitektur) dan pertanyaan terbuka.
- `docs/WORKPACKAGES.md` — paket kerja fitur lanjutan (playback, audio, bentuk, validasi, export), kepemilikan folder, urutan merge.

## Format `.drill`

JSON `{ "version": 2, "show": { ... } }`. Versi 1 otomatis dimigrasi saat dibuka. Field v2: `tempoMap`, `rehearsalMarks`, `hashStandard`, `audio`, `validation`. Koordinat dalam **yard**: x sepanjang lapangan (0–120 termasuk end zone, goal line di x=10 dan x=110), y dari sideline depan (0) ke belakang (53.33). Migrasi versi ada di `src/core/project.ts`.

## Roadmap

- Jalur melengkung dan follow-the-leader per performer (titik perluasan sudah ada di core/playback; validator masih linear)
- Lapangan indoor lengkap dengan notasi sendiri
- Export video untuk show panjang (MP4 streaming; sekarang ditahan di RAM, batas 1 GiB)
- Cadangan FFmpeg sidecar bila H.264 tidak tersedia di mesin lain (rencana di docs/packages/export-video.md)
