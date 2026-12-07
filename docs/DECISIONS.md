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
| D15 | Penomoran count mulai dari **1** (hitungan birama: 1,2,3,4 untuk 4/4; 1,2 untuk 2/4; dst). Secara internal sumbu waktu 0-based (`startCount: 0` = detik 0 = count 1); UI dan dokumen export selalu menampilkan 1-based. Posisi birama/ketukan diturunkan dari time signature di `tempoMap`. | dijawab pemilik produk |
| D16 | "N to 5" dihitung per transisi dari `durationCounts` set asal transisi, dan hanya count bergerak: tahan (hold) dimodelkan sebagai set tersendiri dengan posisi identik (mis. 2 beat diam + 2 beat gerak = 2 set). Transisi dengan posisi identik → `stepsToFive: null`. | dijawab pemilik produk |
| D17 | Tabrakan: jarak minimum 1 yard diukur dari pusat ke pusat performer (dapat diatur di `Show.validation`). | |
| D18 | Kolom "arah gerak" dot book: frasa Inggris singkat, mis. "toward Side 2, back". | |
| D19 | Bentuk lengkung (busur/lingkaran/bezier/freehand): performer disebar merata menurut panjang kurva, bukan sudut/parameter. | |
| D20 | Export video: tambah satu frame di akhir agar posisi akhir set terakhir tampil (frameCount = ceil(durasi*fps)+1). | Paket F, dijawab pemilik produk |
| D21 | Teks overlay video berbahasa Indonesia ("Count 5", "Birama 2, ketukan 3"). | Paket F |
| D22 | Nama berkas video default `<nama show>.mp4`. | Paket F |
| D23 | Muxer MP4 tetap `mp4-muxer` 5.2.2 (MIT, deprecated di npm); migrasi ke Mediabunny (MPL-2.0) ditunda, hanya menyentuh `createMp4MuxerPort`. | Paket F |
| D24 | Setelah Save As, `AudioRef.relativePath` tidak diperbarui otomatis; cadangan `absolutePath` tetap berlaku. | Paket B |
| D25 | Kecepatan playback di luar 0.5x–1.5x: audio dibisukan (tidak membatasi kecepatan). | Paket B |

## OPEN

Tidak ada saat ini. Tambahkan pertanyaan baru di sini dengan default sementara dan paket yang diblokir.
