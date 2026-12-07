# Lapangan kustom, garis panduan, properti, grid

Keputusan: D32 (grid), D33-D37 (format v3, lapangan, garis, properti). Kode: `src/core/{field,fieldCheck,guides,props,grid}.ts`, `src/features/{field-panel,props-panel}`, `src/components/{FieldLayer,GridLayer,PropsLayer,PropShapeNode}.tsx`.

## Cara pakai
- Panel kanan **Lapangan**: jenis (Football / Indoor / Kustom), satuan input (yard / meter), panjang x lebar (kustom), **Area tim** (persegi panjang yang dipakai tim), **Garis panduan A/B/C**. Perubahan berupa draf; klik **Terapkan** (bisa di-undo). Posisi performer tidak digeser; ada peringatan bila performer akan di luar area.
- Panel kanan **Properti**: tambah persegi panjang / persegi / lingkaran, atur nama, ukuran, warna, posisi X/Y dan rotasi pada set aktif. Properti juga bisa di-drag di kanvas.
- Grid: menu Tampilan, ikon di rail kiri, tombol `G`. Export PDF/video punya kotak "Tampilkan grid".

## Daftar uji manual
1. Pilih Kustom, isi 60 x 40, satuan meter: angka tersimpan sebagai yard, tampilan kembali ke meter saat dibuka ulang.
2. Aktifkan Area tim dan Garis panduan (4 per sisi): A di tengah area, B-E berpasangan kiri-kanan, label di atas dan bawah.
3. Taruh performer di luar area tim: panel Masalah menandai "keluar lapangan".
4. Tambah properti persegi panjang, drag, ubah rotasi 45, buat set 2 dan pindahkan: playback menggerakkan dan memutarnya.
5. Export PDF drill chart dan video: lapangan kustom, area tim, garis A/B/C, properti, dan grid (bila dicentang) tampil.
6. Simpan, tutup, buka lagi: semua kembali. File lama (v1/v2) terbuka dan jadi lapangan football/indoor tanpa properti.
