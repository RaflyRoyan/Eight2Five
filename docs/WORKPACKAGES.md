# WORK PACKAGES

Branch per paket: `feat/<nama>`. Worktree per agen paralel. Kepemilikan folder ketat; folder lain hanya lewat kontrak.

| Paket | Branch | Folder milik | Butuh | Slot store | Titik sambung UI (registry) |
|---|---|---|---|---|---|
| A Playback & tempo | `feat/playback` | `src/core/playback`, `src/core/tempo`, `src/features/playback` | — | `store/slots/playback.ts` | toolbar (play/pause/stop/speed/loop), canvas layer, bottom tab opsional |
| B Musik & waveform | `feat/audio` | `src/core/audio`, `src/features/audio` | A | `store/slots/audio.ts` | bottom tab "Waveform", toolbar (pilih audio) |
| C Alat bentuk & library | `feat/shapes` | `src/core/shapes`, `src/features/editor-tools`, `src/features/formation-library` | — | — | toolbar, side panel (library) |
| D Validasi | `feat/validation` | `src/core/validation`, `src/features/validation-panel` | A (lompat count) | `store/slots/validation.ts` | bottom tab "Masalah", canvas layer (sorot) |
| E Export PDF | `feat/export-pdf` | `src/core/export-data`, `src/features/export-pdf` | — | `store/slots/export.ts` | toolbar (Export) |
| F Export video | `feat/export-video` | `src/core/video`, `src/features/export-video`, `src-tauri` (konfigurasi saja) | A, B, kanvas final | `store/slots/export.ts` | toolbar (Export video) |

## Urutan
1. Fase 0 (selesai di `main`): optimasi render, .drill v2, `contracts.ts`, slot store, registry, dokumen ini.
2. Paralel: A, C, E.
3. Setelah A merge: B dan D.
4. Terakhir: F.
5. Merge ke `main` satu paket per kali: **A → C → E → B → D → F**. Setelah tiap merge: `npm run test`, `npx tsc --noEmit`, `npm run tauri dev` jalan; perbaiki konflik sebelum paket berikutnya.

## Aturan file bersama (jangan diedit di branch paket)
- `src/core/contracts.ts`, `src/core/model.ts`, `src/core/project.ts` — kontrak/format. Butuh perubahan? Ajukan sebagai commit tersendiri ke `main` lalu rebase.
- `src-tauri/capabilities/default.json`, `src-tauri/Cargo.toml`, `src-tauri/tauri.conf.json`, `package.json`, `package-lock.json` — dikerjakan saat integrasi. Paket mencatat kebutuhan (izin/dependency) di bagian "Kebutuhan integrasi" pada laporan penutupnya.
- `src/App.tsx`, `src/components/*` (Toolbar, FieldCanvas, BottomPanel, PropertiesPanel) — pakai registry (`src/features/registry.ts`) alih-alih mengedit.
- `src/features/index.ts` — hanya tambah SATU baris impor untuk paketmu.
- `README.md`, `CLAUDE.md` — diperbarui di akhir paket (bagian milik paket saja) untuk menghindari konflik.

## Kebutuhan integrasi yang sudah diketahui
- B: `tauri-plugin-persisted-scope`, `fs:allow-read-file` (audio), `dialog:allow-open` untuk audio; keputusan D7.
- C: scope fs terbatas ke folder data aplikasi untuk library formasi.
- E: `fs:allow-write-file` (PDF biner), dependency `pdf-lib`.
- F: dependency muxer MP4 (mis. `mp4-muxer`); hanya jika WebCodecs gagal: `externalBin` + `shell` terbatas pada satu sidecar.

## Laporan penutup tiap paket
Apa yang jadi · hasil test · batasan ditemukan · keputusan OPEN di DECISIONS.md · kebutuhan integrasi · update README/CLAUDE.md · checklist uji manual untuk pemilik produk (dialog native, audio, PDF/video tidak bisa diverifikasi otomatis).
