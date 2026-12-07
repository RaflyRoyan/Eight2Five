# CLAUDE.md

## Stack
Tauri 2 + Vite + React 19 + TypeScript (strict), Zustand, react-konva, Tailwind CSS 4, Vitest. Package manager: npm.

## Konvensi
- Logika murni di `src/core` (tanpa import React/Zustand/Tauri). Semua test di `src/core/__tests__`.
- Koordinat selalu dalam **yard** (x sepanjang lapangan, y dari sideline depan). Konversi ke pixel hanya di `src/render/coords.ts`.
- Step size 8-to-5 (1 step = 0.625 yd); konstanta di `src/core/field.ts`.
- API Tauri hanya lewat `src/platform/files.ts`. UI/store tidak mengimpor `@tauri-apps/*` langsung.
- Sisi Rust (`src-tauri`) tetap tipis: window, plugin, command yang benar-benar perlu. Logika bisnis di TypeScript.
- Capability minimal di `src-tauri/capabilities/default.json`; tambah izin hanya jika perlu untuk buka/simpan `.drill`.
- Perubahan format file: naikkan `CURRENT_VERSION` di `src/core/model.ts` dan tambah migrasi di `src/core/project.ts`.
- Undo/redo: snapshot `Show` immutable; drag memakai `beginGesture`/`endGesture` agar satu drag = satu entri history.
- Jangan upgrade Node global (v22.21.0). Pilih dependency yang kompatibel dengan Node 22.
- Di luar scope MVP (jangan dikerjakan tanpa diminta): audio, tool bentuk, validasi tabrakan, export PDF/video.

## Perintah
- Dev: `npm run tauri dev`
- Test: `npm run test` (watch: `npm run test:watch`)
- Typecheck: `npx tsc --noEmit`
- Build: `npm run tauri build`
- Perf: panel dev-only `src/dev/PerfPanel.tsx` (muncul hanya saat `npm run tauri dev`/`npm run dev`), benchmark drag 100 dari 200 performer × 20 set.
