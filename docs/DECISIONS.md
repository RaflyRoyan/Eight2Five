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
| D26 | Paket A: akhir pertunjukan = `startCount` set terakhir + `durationCounts`-nya (set terakhir ditahan). Antar set: performer menetap di tujuan bila ada celah; durasi melebihi jarak → transisi dipotong di `startCount` berikutnya. Selesai tanpa loop → status "paused" di count akhir (Putar lagi mengulang dari awal). Satu count = satu ketukan; penyebut time signature tidak mengubah kecepatan. Time signature berubah di tengah birama → birama baru mulai di titik perubahan. Scrub selalu menjeda. Tampilan "Count N" = floor(count)+1. | diterima pemilik produk (semua default) |
| D27 | Paket C: snap dikenakan pada titik gestur (ada tombol "Snap sekarang" per performer); "Tengah H/V" = tengah kotak pembatas seleksi; "Atas" = y terbesar; rotate positif = berlawanan jarum jam; distribute diurutkan menurut koordinat, min 3 performer; 1 performer pada kurva ditaruh di tengah; formasi dengan jumlah titik beda → hanya min(n, m) ditempatkan + peringatan; blok: baris = max(baris, ceil(n/kolom)); ambang tarik garis yard/hash 1 yd dan menimpa grid; garis yard/hash hanya di football; selama alat bentuk aktif performer tidak bisa di-drag. | diterima |
| D28 | Paket D: show satu set dicek tabrakan dan batas pada set itu; path-cross hanya perpotongan sejati tanpa melihat waktu (ujung menyentuh/sejajar/berimpit tidak dihitung); keluar lapangan = satu isu per performer per transisi; tabrakan statis pada set yang ditahan dilaporkan di tiap transisi; sampel di count bulat; klik isu memanggil `seek()` yang menjeda playback sehingga editor terkunci sampai Stop (usul metode seek tanpa mengunci: belum diputuskan). | diterima, kecuali usul seek (OPEN) |
| D29 | Paket E: `startCount` dot book 1-based (count terakhir = startCount+durasi-1); binder = semua drill chart dulu lalu dot book per performer; lapangan di halaman: sideline depan di bawah, Side 1 di kiri; performer tanpa posisi di sebuah set dilewati; transisi pertama dalam rentang set dan ghost memakai set sebelum rentang (show penuh); angka yard tiap 10 yd; hasil kosong → satu halaman pemberitahuan. | diterima |
| D30 | Revamp UI: bar atas hanya menu (Berkas, Edit, Tampilan) + nama show/penanda simpan; alat (Pilih, + Performer, bentuk) di rail kiri; kontrol playback di bar transport di atas panel bawah; snap pindah ke panel Bentuk; export lewat menu Berkas. Registry: toolbarItems diganti menuItems, toolRailItems, transportItems. Tema lewat @theme di index.css (tanpa font eksternal). | permintaan pemilik produk |
| D31 | Perubahan tempo di tengah lagu: panel "Perubahan tempo" (kolom kanan) mengedit `Show.tempoMap`. Count ditampilkan 1-based (D15) dan bilangan bulat mulai 2; BPM 20-300; birama opsional per perubahan (kosong = ikut sebelumnya); tombol "+ Tambah" menaruh perubahan di awal set aktif. Perubahan seketika, tanpa ramp. Input angka memakai draft lokal agar bisa mengetik bertahap. | permintaan pemilik produk |
| D32 | Grid 8-to-5 sebagai alat bantu tampilan: garis tiap 1 step (minor), 4 step (medium), 8 step = 5 yard (major), dihitung dari tepi kiri dan sideline depan (garis major x jatuh di garis yard). Default ON; toggle di menu Tampilan, tombol rail kiri, dan tombol G. Hanya tampilan: tidak disimpan di .drill, tidak snap. Tingkat yang terlalu rapat disembunyikan saat zoom jauh (minor < 5 px/step, medium < 2.5 px/step). Football dan indoor sama (indoor tanpa garis yard). Export PDF (drill chart) dan video punya opsi "Tampilkan grid" per export; nilai awal mengikuti toggle editor. | pemilik produk |
| D33 | Format .drill v3: `Show.fieldType` diganti `Show.field` (FieldConfig: kind football/indoor/custom, width/height yard, unit yard/meter, teamArea, guides), ditambah `Show.props` dan `DrillSet.propPlacements`. Migrasi v2→v3: fieldType → preset, props kosong. Satuan hanya yard dan meter (feet tidak dipakai); penyimpanan selalu yard, unit hanya untuk input/tampilan. | pemilik produk |
| D34 | Lapangan kustom disimpan hanya di file .drill (tanpa library lintas show). Ganti ukuran tidak menggeser performer; panel Lapangan memberi peringatan jumlah performer yang akan di luar area. Perubahan lewat draf + "Terapkan" (undoable). | pemilik produk |
| D35 | Area tim = persegi panjang di dalam lapangan; batas "keluar lapangan" (validasi) dan notasi non-football mengacu ke area tim bila ada. Notasi football (yard line/hash) tetap mengacu ke lapangan football penuh. | pemilik produk |
| D36 | Garis panduan: A di tengah (tengah area tim bila ada), B, C, ... berpasangan kiri-kanan dengan jarak seragam, 0-25 per sisi, vertikal saja; garis di luar lapangan dibuang. Label di kanvas, PDF, dan video. Notasi lapangan kustom memakai garis terdekat: "2 steps right of line B (right)", "On line A". | pemilik produk |
| D37 | Properti panggung: bentuk persegi panjang, persegi (persegi panjang dengan sisi sama), atau lingkaran; ukuran dalam yard/meter, nama, warna, rotasi per set. Posisi per set, perpindahan diinterpolasi seperti performer. Tampil di editor, PDF, dan video. Tidak ikut validasi tabrakan dan dot book; performer boleh berada di atas properti (mis. solois). | pemilik produk |
| D38 | Format .drill v4 (sekali untuk gelombang fitur Pyware): `Show.groups`, `Performer.name/groupId`, `DrillSet.notes`. Satu performer paling banyak satu grup; warna performer = warna grup saat ditetapkan (ubah warna grup mengubah anggota; hapus grup melepas anggota, warna tetap). Sembunyikan/kunci grup hanya alat bantu edit (tidak disimpan, tidak berlaku di playback/export). Daftar performer dapat diimpor/diekspor CSV (kolom kode, nama, instrumen, grup; dicocokkan lewat kode; kolom kosong tidak menimpa; kode tak dikenal dilewati). | pemilik produk |
| D39 | Lembar produksi (PDF, jenis export baru `production-sheet`): satu baris per set (nama, count 1-based, birama:ketukan, BPM, waktu, jumlah performer, catatan; catatan dibungkus maks 4 baris, halaman bertambah otomatis). Catatan set (`DrillSet.notes`) juga tampil satu baris di header drill chart. Ekspor koordinat CSV (menu Berkas): satu baris per performer per set, x/y dalam yard 3 desimal, notasi, n-to-5, arah; memakai data dot book. | pemilik produk |

## OPEN

| # | Pertanyaan | Default sementara | Memblokir |
|---|---|---|---|
| Q6 | Klik isu di panel validasi mengunci editor (seek menjeda playback). Usul: metode `seek` di controller Paket A yang memindahkan playhead tanpa mengubah status. | Perilaku sekarang (mengunci) tetap berlaku | Paket D, A |

Tambahkan pertanyaan baru di sini dengan default sementara dan paket yang diblokir.
