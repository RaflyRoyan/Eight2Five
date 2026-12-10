# CLAUDE.md

## Stack
Tauri 2 + Vite + React 19 + TypeScript (strict), Zustand, react-konva, Tailwind CSS 4, Vitest. Package manager: npm.

## Konvensi
- Logika murni di `src/core` (tanpa import React/Zustand/Tauri). Semua test di `src/core/__tests__`.
- Koordinat selalu dalam **yard** (x sepanjang lapangan, y dari sideline depan). Konversi ke pixel hanya di `src/render/coords.ts`.
- Step size 8-to-5 (1 step = 0.625 yd); konstanta di `src/core/field.ts`.
- API Tauri hanya lewat `src/platform/files.ts`. UI/store tidak mengimpor `@tauri-apps/*` langsung.
- Sisi Rust (`src-tauri`) tetap tipis: window, plugin, command yang benar-benar perlu. Logika bisnis di TypeScript.
- Capability minimal di `src-tauri/capabilities/default.json`; tambah izin hanya jika perlu untuk buka/simpan `.e2f`.
- Perubahan format file: naikkan `CURRENT_VERSION` di `src/core/model.ts` dan tambah migrasi di `src/core/project.ts`.
- Undo/redo: snapshot `Show` immutable; drag memakai `beginGesture`/`endGesture` agar satu drag = satu entri history.
- Jangan upgrade Node global (v22.21.0). Pilih dependency yang kompatibel dengan Node 22.
- Fitur sudah ada (paket A–F): playback+tempo+metronom, alat bentuk+library formasi, export PDF, audio+waveform, validasi, export video MP4 (WebCodecs + mp4-muxer, tanpa FFmpeg). Dokumentasi tiap paket di `docs/packages/`.
- Test boleh diletakkan di `__tests__` di sebelah modulnya (core, features, store).

- Format .e2f sekarang v6 (grup, nama, catatan, sketsa, bentuk grup, checkpoint; lihat D33, D38, D48, D49). Migrasi bertahap di `src/core/project.ts`; paket fitur tidak menaikkan versi sendiri.
- Kontrak antar paket di `src/core/contracts.ts` (hanya tipe). State per domain di `src/store/slots/`. UI fitur didaftarkan lewat `src/features/registry.ts` (menuItems, toolRailItems, transportItems, bottomTabs, sidePanels, canvasLayers, canvasOverlays), bukan mengedit App/MenuBar/FieldCanvas.
- Editor read-only saat playback (`isEditingLocked`). Posisi per frame tidak boleh masuk state React/Zustand; render imperatif (lihat docs/DECISIONS.md D11).
- Keputusan konvensi di `docs/DECISIONS.md`; pembagian paket kerja di `docs/WORKPACKAGES.md`. Jawaban OPEN jangan ditebak.

## Perintah
- Dev: `npm run tauri dev`
- Test: `npm run test` (watch: `npm run test:watch`)
- Typecheck: `npx tsc --noEmit`
- Build: `npm run tauri build`
- Perf: panel dev-only `src/dev/PerfPanel.tsx` (muncul hanya saat `npm run tauri dev`/`npm run dev`), benchmark drag 100 dari 200 performer × 20 set.
