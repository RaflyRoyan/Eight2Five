# DECISIONS

Keputusan konvensi. Status: **DECIDED** (sudah disetujui pemilik produk) atau **OPEN** (menunggu jawaban; jangan menebak diam-diam).

## DECIDED

| # | Keputusan | Catatan |
|---|---|---|
| D1 | Titik tepat di tengah dua yard line (4 step): pilih garis yang lebih dekat ke goal line → "4 steps inside 35" di kedua sisi. | `notation.ts`, tabel uji |
| D2 | Dekat garis 50: tulis "N steps Side X of 50 yard line"; tepat di garis = "On 50 yard line". | |
| D3 | Antara dua hash: hash terdekat; tie → front hash. | |
| D4 | `Show.hashStandard`: college (default, 60 ft) / highschool (53'4") / nfl (70'9"). | |
| D5 | Di luar lapangan tetap ditulis ("19 steps outside 0 yard line"); penandaan "keluar lapangan" milik Paket D. | |
| D6 | Pembulatan 0.5 step (default); `stepPrecision` 0.5 atau 1, diatur saat export. | |
| D7 | Audio: path tersimpan di .drill dibaca ulang lewat izin **persisten** (plugin persisted-scope, scope lebih longgar). Diterapkan di Paket B; izin ditambah saat integrasi. Dampak keamanan: file yang pernah dipilih tetap terbaca di sesi berikutnya. | pilihan pemilik produk |
| D8 | Video (Paket F): mulai dengan spike WebCodecs (`VideoEncoder`/`AudioEncoder`) + muxer MP4 JS. FFmpeg sidecar hanya cadangan; biner tidak diunduh otomatis. | |
| D9 | `Show.tempo`/`timeSignature` = nilai di count 0. `Show.tempoMap` hanya berisi PERUBAHAN setelah count 0, urut menurut count. | satu sumber kebenaran |
| D10 | "N to 5" = langkah per 5 yard. N lebih kecil = langkah lebih besar. Default `minStepsToFive = 6`: N < 6 ditandai terlalu besar ("6-to-5" masih boleh). | Paket D |
| D11 | Posisi per frame (playback) tidak masuk state Zustand/React; dihitung dengan `PositionAt` dan diterapkan imperatif ke node Konva. Drag: node digeser langsung, store di-commit sekali di akhir. | perf: 97 FPS imperatif vs 25 FPS sebelum optimasi |
| D12 | Clock playback menerima `ClockSource`; default `performance.now`, Paket B menyediakan sumber berbasis `AudioContext` saat ada audio. | anti-drift |
| D13 | File bersama (`capabilities/default.json`, `Cargo.toml`, `package.json`, lockfile, `contracts.ts`, `model.ts`/`project.ts`) tidak diedit paralel; perubahan lewat commit terpisah saat integrasi atau Fase 0. | lihat WORKPACKAGES.md |
| D14 | Format .drill v2 dibuat sekali di Fase 0 dengan semua field antisipasi (tempoMap, rehearsalMarks, hashStandard, audio, validation). Paket tidak menaikkan versi sendiri-sendiri. | |

## OPEN (butuh jawaban)

| # | Pertanyaan | Default sementara | Memblokir |
|---|---|---|---|
| Q1 | Penomoran count: Set 1 mulai di count 0 atau count 1? Sekarang `startCount` 0 dan UI menampilkan "count 1–8". | tampil 1-based | A, E |
| Q2 | "N to 5" untuk perpindahan: pakai `durationCounts` set tujuan, termasuk count tahan (hold) atau hanya count bergerak? | semua `durationCounts` | D, E |
| Q3 | Jarak tabrakan diukur antar pusat performer (1 yard) — benar? | pusat ke pusat | D |
| Q4 | Format kolom "arah gerak" di dot book (mis. "toward Side 2, back"). | frasa Inggris singkat | E |
| Q5 | Jarak antar performer pada busur/lingkaran/freehand: merata menurut panjang kurva (bukan sudut)? | merata panjang kurva | C |
