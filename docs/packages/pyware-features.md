# Fitur gelombang Pyware (D38-D45)

Format .drill v4. Kode: `src/core/{roster,clipboard,sketch,stride}.ts`, `src/core/shapes/{shapes,ops}.ts`, `src/core/export-data/{productionSheet,coordinatesCsv}.ts`, `src/core/audio/beats.ts`, `src/core/viewer/`, `src/features/{roster-panel,export-csv,export-viewer,set-clipboard,stride-zones,notices}`.

## Cara pakai
- **Grup & performer** (panel kanan): buat grup, beri warna, masukkan performer terpilih ke grup. Pilih / Sembunyi / Kunci per grup (hanya saat mengedit). Daftar performer: kode, nama, instrumen. Berkas > Impor/Ekspor daftar performer (CSV: kode, nama, instrumen, grup).
- **Catatan set**: panel Properti > Set. Tampil di drill chart PDF dan Lembar Produksi.
- **Export**: PDF jenis "Lembar produksi"; Berkas > Ekspor koordinat (CSV); Berkas > Export viewer HTML (tanpa/dengan musik).
- **Alat gambar baru**: Spiral, Poligon, Sketsa (rail kiri). Panel Bentuk: Pivot (Slant 45 / Flank 90), Counter march, Stagger, Geser tepat, Morph ke set sebelumnya, daftar sketsa (Isi performer).
- **Salin/tempel set**: menu Edit (buffer dalam aplikasi; buka file lain lalu tempel; performer dicocokkan lewat kode).
- **Zona langkah**: menu Tampilan; hijau/kuning/merah menurut N-to-5.
- **Deteksi tempo**: tab Waveform > Deteksi tempo, tinjau, Terapkan.

## Daftar uji manual (belum dicoba di jendela Tauri)
1. Buat 2 grup, masukkan performer, Sembunyi/Kunci grup, pastikan tidak bisa dipilih/digeser; playback tetap menampilkan semua.
2. Impor CSV dengan kode yang cocok dan tidak cocok; ekspor lalu impor ulang.
3. Isi catatan set; export PDF drill chart dan Lembar Produksi (banyak set, catatan panjang).
4. Ekspor koordinat CSV dan buka di Excel (pemisah koma, UTF-8).
5. Spiral/Poligon/Sketsa + Isi performer; Pivot, Counter march, Stagger, Morph; undo satu langkah tiap aksi.
6. Salin set, buka file lain, Tempel; cek performer dan grup.
7. Pilih audio ber-ketukan jelas, Deteksi tempo, Terapkan, Uji offset dengan Metronom.
8. Export viewer HTML, buka di browser (tanpa jaringan); coba dengan musik (file besar).
