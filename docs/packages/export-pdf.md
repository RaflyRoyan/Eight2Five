# Paket E - Export PDF (drill chart dan dot book)

Branch `feat/export-pdf`. Dependency baru: `pdf-lib` (MIT).

## Fitur
- **Drill chart**: satu halaman landscape per set; lapangan football lengkap (batas, end zone, garis yard tiap 5 yd, angka tiap 10 yd, hash sesuai `Show.hashStandard`), titik performer berlabel, ghost set sebelumnya opsional (lingkaran transparan + garis putus). Lapangan indoor: batas + grid 5 yd.
- **Dot book**: tabel per performer (Set, Count, X/Y yard, notasi, "N to 5", arah gerak). Tiap performer mulai di halaman baru; bila baris melebihi kapasitas halaman, lanjut ke halaman berikutnya (header diulang, tidak ada baris hilang).
- **Binder**: semua drill chart (urut set) lalu semua dot book (urut performer).
- Opsi: jenis, A4/Letter, rentang set (inklusif, 0-based di API), performer terpilih, ghost, presisi step 0.5/1.
- PDF vektor dari data (garis/teks/lingkaran/persegi), bukan screenshot. Font bawaan Helvetica; karakter di luar WinAnsi diganti `?`.

## Cara pakai
Toolbar -> "Export PDF" -> atur opsi -> "Export..." -> dialog simpan native -> progres + tombol batal. Show kosong menghasilkan satu halaman pemberitahuan.

## API (core murni, `src/core/export-data`)
- `buildDotBook(show, options): DotBookRow[]` - urut performer lalu set. `row.startCount` = count pertama tampilan 1-based (`set.startCount + 1`, D15); count terakhir tampilan = `startCount + durationCounts - 1`.
- `computeStepsToFive(from, to, durationSetAsal)`, `formatStepsToFive(n)` ("8 to 5"), `computeDirection(from, to)`.
- `validateExportOptions(show, options): string[]`, `assertValidExportOptions` (melempar `ExportOptionsError`).
- `createExportPlan(show, options): { pageCount, getPage(i) }` (halaman dibangun malas), `buildExportPages` (semua sekaligus).
- `computeFieldLayout(paper, fieldType)`, `yardToPage(layout, point)`: y=0 (sideline depan) di BAWAH halaman.
- Fitur: `renderPdf(plan, {onProgress, isCancelled, yieldToUi, title})` (pdf-lib, satu-satunya pemakai), `runPdfExport(show, options)` (dialog simpan -> render -> tulis; progres di `useExport`), `requestCancelPdfExport()`.
- Platform: `src/platform/exportFiles.ts` (`pickPdfSavePath`, `writeBinaryFile`, `safeFileName`). Di luar Tauri: unduhan Blob/anchor (dev saja).

## Aturan yang diterapkan
- N to 5 (D16) = `durationCounts` set ASAL x 5 / jarak (yard), dibulatkan 1 desimal; null untuk set pertama, posisi identik, atau durasi 0. Transisi dihitung terhadap set sebelumnya di show penuh meski di luar rentang.
- Arah (D18): dx>0 "toward Side 2", dx<0 "toward Side 1", dy>0 "back", dy<0 "front"; sumbu minor ikut bila >= 25% sumbu dominan; urutan x lalu y.
- Notasi: `toNotation(point, fieldType, {hash, stepPrecision})`.
- Performer tanpa posisi pada sebuah set dilewati (baris dan titik).

## Batasan
- Label performer 5 pt; pada formasi padat bisa tumpang tindih (tidak ada penghindaran tabrakan label).
- Teks dot book dipotong "..." berdasarkan estimasi lebar (0.55 em/karakter), bukan pengukuran font.
- Nama show/performer dengan karakter non-Latin1 tampil sebagai `?`.
- Dot book: 200 performer x 20 set = 200 x ceil(20/kapasitas) halaman (satu performer per halaman; boros kertas untuk show kecil).
- Tidak ada tanda keluar lapangan, rehearsal mark, atau tempo di PDF.
- Pembatalan berlaku antar halaman (halaman yang sedang dibangun selesai dulu; `doc.save()` tidak dapat dibatalkan).

## Checklist uji manual (pemilik produk)
1. Tombol "Export PDF" muncul di toolbar; modal terbuka/tutup.
2. Binder show nyata -> dialog simpan Windows muncul, nama default `<show>-binder.pdf`; batalkan dialog: tidak ada error.
3. Buka PDF di viewer: orientasi landscape, lapangan utuh di halaman, garis/angka yard terbaca, hash benar, titik di posisi yang sama dengan editor (cek 3 performer), label terbaca.
4. Ghost on: lingkaran transparan + garis putus dari set sebelumnya; set pertama tanpa ghost.
5. Dot book: notasi cocok dengan panel properti, "N to 5" cocok hitungan manual (5 yd/8 count = "8 to 5"), arah masuk akal, count mulai dari 1.
6. Letter dan A4 tidak terpotong; cetak satu halaman uji.
7. Rentang set dan performer terpilih: jumlah halaman cocok perkiraan di modal.
8. Show besar (200 performer x 20 set): UI tidak beku, progres bergerak, "Batalkan export" menghentikan dan tidak membuat berkas.
9. Simpan ke folder tanpa izin tulis / berkas terbuka di viewer: pesan error tampil, aplikasi tidak crash.
10. Presisi 0.5 vs 1 mengubah notasi.

## Tidak bisa diverifikasi otomatis
Tampilan visual PDF di viewer (tata letak, tumpang tindih label, pemotongan teks), dialog simpan native Tauri, izin `fs:allow-write-file`, perilaku UI modal. Yang diuji otomatis: data dot book, model halaman, validasi, dan PDF valid (header `%PDF-`, jumlah halaman via `PDFDocument.load`). Sampel PDF ditulis test ke `%TEMP%\drill-designer-export-pdf-samples\` (tidak di-commit).
