# Paket D: Validasi

Branch `feat/validation`. Folder: `src/core/validation` (murni), `src/features/validation-panel` (UI), slot `src/store/slots/validation.ts` (ditambah field `lastRun`).

## Fitur
Validator memeriksa tiap transisi (set i ke set i+1; durasi = `durationCounts` set asal, D15/D16) dan menghasilkan `ValidationIssue[]` terurut (setIndex, count, jenis, id). Pengaturan di `Show.validation` (`minDistanceYards`, `minStepsToFive`, `checkBounds`).

## Definisi isu
Count internal 0-based; pesan dan kolom Count di UI 1-based (D15). Posisi tiap count = interpolasi linear `linearPath` (Paket A) antara set asal dan tujuan, `t = k / durationCounts`.
- **collision**: jarak pusat ke pusat (D17) di bawah `minDistanceYards` pada count bulat `k = 0..D` (plus count akhir bila D pecahan). Count berurutan untuk pasangan yang sama digabung jadi SATU isu; `count` = count awal rentang, `at` = kedua posisi saat terdekat. Jarak tepat sama dengan minimum aman. `minDistanceYards <= 0` mematikan pengecekan.
- **step-too-large**: `N = D * 5 / jarak_yard`; ditandai bila `N < minStepsToFive` (D10; toleransi 1e-9, jadi N=6 tepat aman). Satu isu per performer per transisi, `count` = awal transisi, `at` = [asal, tujuan]. Performer diam (jarak 0, hold) dilewati.
- **out-of-bounds**: bila `checkBounds`, posisi di luar `[0,width] x [0,height]` dari `getFieldSpec(show.fieldType)` pada count mana pun. Satu isu per performer per transisi (count pertama di luar, `at` = titik itu). Karena lapangan cembung dan jalur linear, jalur hanya keluar bila salah satu ujung keluar; tengah jalur terdeteksi bila ujung lain di luar.
- **path-cross**: segmen jalur dua performer (asal ke tujuan, keduanya bergerak) berpotongan sejati: titik potong di bagian dalam kedua segmen. Hanya menyentuh ujung, sejajar, atau berimpit TIDAK dihitung. Waktu tidak dipertimbangkan (dua performer boleh melewati titik potong pada count berbeda; itu peringatan, bukan tabrakan). Tidak dilaporkan bila pasangan itu sudah `collision` pada transisi yang sama. `at` = titik potong.

Lewati dengan aman: show tanpa set, performer yang tidak ada di kedua set, `durationCounts` 0/negatif/NaN (transisi dilewati), koordinat bukan-angka (performer itu dilewati). Show satu set: hanya tabrakan dan batas pada posisi set itu (count `startCount`). Count awal set (k=0) tidak diperiksa dua kali: sudah diperiksa sebagai akhir transisi sebelumnya.

Id isu: `kind:setId:performerIds(+)[:count]`, stabil selama set/performer/count awal rentang sama.

## API
```ts
import { validateShow, ValidationSession } from "core/validation";
validateShow(show, show.validation);            // Validator sesuai kontrak, tanpa cache
const s = new ValidationSession();               // dengan cache per transisi
s.validate(show, settings); s.stats;             // {transitions, computed, cached}
await s.validateAsync(show, settings, { budgetMs, yieldFn, isCancelled }); // null bila dibatalkan
s.run(show, settings);                           // generator, yield per transisi
```
Kunci cache per transisi = id/indeks/durasi/startCount set asal + id set tujuan + isi posisi kedua set (kunci string di-cache per objek posisi via WeakMap) + tipe lapangan + tiga pengaturan. Label performer tidak masuk kunci (pesan dibangun sesudah cache). Entri yang tak dipakai dibuang tiap jalan.

UI: `src/features/validation-panel`. Runner (`runner.ts`) dipasang saat modul diimpor (bukan saat tab dibuka): jalan awal, lalu debounce 400 ms tiap `sets`/`performers`/`validation`/`fieldType` berubah; jalan usang dibatalkan; hitungan dipecah per transisi dengan yield (anggaran 12 ms). Tab "Masalah" (bottom tab), layer sorot Konva (`useValidation.highlighted` = id isu), klik baris = `getPlaybackController().seek(count)` + sorot. Pengaturan disimpan lewat `patchShow({ validation })` (undoable). Daftar dirender maksimal 500 baris.

## Performa (terukur, Vitest di mesin dev, Node 22)
- 200 performer x 20 set, gerak aman (0 isu): hitung penuh sekitar 36 ms; ubah 1 set dan hitung ulang: sekitar 6 ms (2 transisi).
- Kasus berat: tiap set slot diacak (86.065 isu): sekitar 190 ms.
Angka ini hitungan inti sinkron; di aplikasi ditambah debounce 400 ms. Tes performa hanya menegaskan batas longgar (15 s) agar tidak flaky; angka dicetak ke konsol.

## Batasan
- Sampel hanya pada count bulat: dua performer yang saling melintas cepat di antara dua count bisa lolos dari `collision`, tetapi terjaring sebagai `path-cross`.
- Jalur linear saja (strategi jalur lain dari Paket A belum dipakai validator; `ValidationSession` perlu menerima `PathResolver` bila nanti ada).
- Performer yang hanya ada di satu sisi transisi tidak dicek.
- Seek dari klik isu membuat status playback `paused`, sehingga editor read-only (dan input pengaturan batas dinonaktifkan) sampai Stop.
- Test UI (komponen React/Konva) tidak ada: environment Vitest = node dan include hanya `*.test.ts`.

## Checklist uji manual (pemilik produk, jendela Tauri)
1. Buka show dengan dua performer yang jalannya berpapasan: tab "Masalah" memuat satu "Tabrakan" dengan rentang count; klik baris: playhead lompat ke count itu, lingkaran merah muncul di kanvas.
2. Geser performer sehingga langkah > 8 yd dalam 8 count: muncul "Langkah besar" dengan nilai N-to-5.
3. Seret performer ke luar sideline: "Keluar lapangan"; matikan "Cek batas lapangan": isu hilang.
4. Ubah jarak minimum (mis. 1 ke 2) lalu Enter/blur: daftar berubah; Ctrl+Z mengembalikan nilai lama.
5. Jalur menyilang tanpa tabrakan: "Jalur menyilang" dengan garis putus-putus biru + lingkaran di titik potong.
6. Edit saat panel terbuka: indikator "Menghitung..." sebentar, UI tetap responsif saat drag.
7. Show 200 performer x 20 set: daftar muncul tanpa hang; tombol "Hitung ulang" bekerja.
8. Saat playback aktif/dijeda: input pengaturan nonaktif dan ada pesan terkunci.
9. Buka file .drill lain: daftar ikut diperbarui; nama set dan count (1-based) benar.
10. Tab lain aktif (mis. "Set"): isu tetap dihitung; kembali ke "Masalah" langsung terisi.

Tidak diverifikasi otomatis: semua interaksi panel/kanvas di jendela Tauri (render Konva, klik baris, seek, input angka, tab), ukuran/gaya visual, perilaku debounce di UI nyata.
