# Paket C: Alat bentuk dan library formasi

Branch `feat/shapes`. Folder: `src/core/shapes`, `src/features/editor-tools`, `src/features/formation-library`, `src/platform/formations.ts`.

## Fitur
- Alat bentuk: garis, busur, lingkaran, blok (baris x kolom), bezier (kuadratik/kubik), freehand. Performer terseleksi disebar merata menurut PANJANG kurva (D19) sesuai urutan seleksi.
- Operasi: align (kiri/kanan/atas/bawah/tengah H/V), distribute H/V, rotate, flip H/V, expand/contract, "Snap sekarang".
- Snap (grid 8-to-5 = 0,625 yd, garis yard 5-yard x = 10+5k, hash via `hashYards`).
- Library formasi: simpan seleksi, tempatkan ulang di titik klik pada set aktif, ubah nama, hapus.

## Cara pakai
1. Seleksi performer (urutan klik/seleksi = urutan sebaran).
2. Toolbar: pilih alat (Garis/Busur/...). Drag di kanvas; pratinjau tampil; lepas mouse = terapkan (satu entri undo). Esc = batal gestur / matikan alat. Klik kanan/tengah/Space+drag tetap menggeser kanvas.
3. Panel samping "Bentuk & operasi": parameter alat (sapuan busur, baris/kolom, jenis dan lengkung bezier) dan tombol operasi.
4. Panel "Library formasi": nama + "Simpan seleksi"; "Tempatkan" lalu klik titik di kanvas (centroid formasi di titik itu; performer ke-i memakai titik ke-i).

Semantik gestur: garis/bezier = awal→akhir; busur dan lingkaran = titik awal pusat, jarak ke kursor = radius, arah = sudut awal (performer pertama di kursor); blok = dua sudut berlawanan; freehand = jalur kursor.

## API (src/core/shapes, semua murni)
- `lineShape, arcShape, circleShape, blockShape, bezierShape, freehandShape` (`ShapeOperation`), `shapeFromGesture`, `bezierControlPoints`.
- `alignOp, distributeOp, rotateOp, flipOp, scaleOp`, `positionDeltas(before, after, ids)`.
- `snapPoint, snapPositions, isSnapActive`, `SNAP_THRESHOLD_YARDS = 1`.
- `createFormation, placeFormation, serializeFormation, parseFormation` (hasil `{ok}`; tidak pernah melempar), `FORMATION_VERSION = 1`.
- `src/platform/formations.ts`: `formationLibrary` (list/saveSelection/rename/delete), `createFormationLibrary(backend)`, backend Tauri dan localStorage.
- Import dari `src/core/shapes` (belum diekspor via `src/core/index.ts`, file itu bukan milik paket ini).

## Perilaku penting
- 1 performer: di tengah kurva terbuka; lingkaran/blok mengikuti rumus masing-masing. Bentuk tanpa panjang (garis nol, radius 0, kotak tanpa luas, jalur < 2 titik) tidak mengubah apa pun.
- Blok: baris efektif = max(baris, ceil(n/kolom)).
- Distribute: urut menurut koordinat, bukan urutan seleksi; perlu >= 3 performer.
- Atas = y terbesar (atas layar). Rotate positif = berlawanan jarum jam di layar.
- Snap mempengaruhi titik gestur (awal/akhir/jalur/titik tempat formasi), BUKAN posisi akhir tiap performer, supaya jarak merata (D19) tidak rusak. "Snap sekarang" menyejajarkan tiap performer.
- Garis yard/hash menarik dalam ambang 1 yd dan menimpa grid; hanya lapangan football.
- Penyimpanan: Tauri `AppData/formations/<id>.json`; di luar Tauri `localStorage["drill-designer.formations.v1"]`. Berkas rusak dilewati dan dilaporkan di panel.
- Editor terkunci saat playback: semua aksi lewat `moveSelected` sehingga diabaikan.

## Batasan
- Hanya set aktif. Tidak ada handle untuk mengedit bentuk setelah diterapkan (undo lalu gambar ulang).
- Formasi hanya menyimpan offset+urutan, bukan label/warna. Jumlah performer beda: hanya min(n,m) ditempatkan dan ada peringatan.
- Tidak ada ekspor/impor berkas formasi antar mesin.
- Alat bentuk menutup drag performer selama aktif (layer penangkap di atas performer).

## Checklist uji manual (pemilik produk)
- [ ] Pilih 10 performer, tiap alat: pratinjau tampil, hasil benar, Ctrl+Z membatalkan sekali.
- [ ] Jarak antar performer pada garis/busur/lingkaran/bezier terlihat rata.
- [ ] Tanpa seleksi: pesan "Pilih performer dulu", tidak ada perubahan.
- [ ] Klik kanan/Space+drag menggeser kanvas saat alat aktif; zoom tetap jalan; Esc mematikan alat.
- [ ] Toggle Grid/Yard/Hash menarik titik awal/akhir ke posisi yang benar.
- [ ] Align/distribute/rotate/flip/expand/contract, undo/redo.
- [ ] Simpan formasi, tutup lalu buka lagi aplikasi: formasi masih ada (folder AppData benar-benar dibuat).
- [ ] Tempatkan formasi di set lain; jumlah performer beda memunculkan peringatan.
- [ ] Ubah nama dan hapus (dengan konfirmasi dua langkah).
- [ ] Saat playback berjalan semua aksi diabaikan.
- [ ] Berkas formasi dirusak manual: panel menampilkan "dilewati", aplikasi tidak crash.

## Tidak terverifikasi otomatis
Interaksi mouse di kanvas (Konva), pratinjau, tampilan panel, serta akses folder AppData dan izin fs di jendela Tauri tidak diuji (test berjalan di Node). Yang diuji: logika core, serialisasi, library dengan backend memori/localStorage tiruan, dan integrasi store (satu entri undo, terkunci saat playback).

## Kebutuhan integrasi
- `src-tauri/capabilities/default.json`: izin fs terbatas pada `$APPDATA/formations/**` untuk `fs:allow-mkdir`, `fs:allow-read-dir`, `fs:allow-read-text-file`, `fs:allow-write-text-file`, `fs:allow-remove` (scope `{ "path": "$APPDATA/formations" }` dan `"$APPDATA/formations/**"`).
- Opsional: ekspor `src/core/shapes` dari `src/core/index.ts`.
