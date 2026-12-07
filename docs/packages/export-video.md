# Paket F - Export video (MP4)

Branch `feat/video`. Dependency baru: `mp4-muxer` 5.2.2 (MIT; transitif hanya paket tipe `@types/dom-webcodecs` dan `@types/wicg-file-system-access`, MIT). npm menandainya "deprecated, digantikan Mediabunny" (Mediabunny berlisensi MPL-2.0). Dipilih tetap `mp4-muxer` karena MIT dan API-nya kecil; migrasi ke Mediabunny hanya menyentuh `createMp4MuxerPort` di `webcodecs.ts`.

Keputusan D8: WebCodecs lebih dulu; FFmpeg hanya cadangan (belum diimplementasikan, lihat "Rencana cadangan").

## Fitur
- Export seluruh show ke MP4 (H.264 + AAC), 30 fps, 720p (1280x720) atau 1080p (1920x1080).
- Frame digambar OFFLINE dari data show ke canvas 2D (bukan Konva, bukan rekam layar): lapangan football (end zone, garis yard 5 yd, angka tiap 10 yd, hash sesuai `Show.hashStandard`) atau indoor (batas + grid 5 yd), performer berwarna, opsi label performer, nomor count (1-based, D15) + birama/ketukan, nama set.
- Audio (opsional, bila `Show.audio` ada): offset `AudioRef.offsetSeconds`, kecepatan 1.0x, hening bila audio lebih pendek, terpotong bila lebih panjang.
- Dialog toolbar "Export video": resolusi, label, count, nama set, audio, perkiraan jumlah frame/durasi/ukuran, progres + ETA, tombol Batal. Bila error terkait audio, muncul tombol "Export tanpa audio".
- `probeVideoSupport()` (`features/export-video`): melaporkan `{ webCodecs, video: {720p,1080p: {supported, codec}}, audio: {aac} }`. Dipakai dialog; integrator bisa memanggilnya dari devtools di aplikasi nyata.

## Desain
```
core/video (murni)                     features/export-video                      platform
 createFramePlan  ---frames--->   runVideoExport (runExport.ts)
 sceneForFrame (positionAt)        validasi -> probe -> dialog simpan ---------> videoFiles.pickMp4SavePath
 fillAudioChunk / layout           loadShowAudio (audioSource.ts) <------------- audioFiles.readBytes + OfflineAudioContext
 errors / progress / validate      runVideoPipeline (pipeline.ts)
                                     FrameRenderer (renderFrame.ts, canvas 2D)
                                     VideoEncoderPort / AudioEncoderPort / MuxerPort (ports.ts)
                                       nyata: webcodecs.ts (VideoEncoder, AudioEncoder, mp4-muxer)
                                   tulis byte MP4 sekali di akhir -----------> videoFiles.writeVideoFile
```
- **Frame plan**: durasi = `countToSeconds(showEndCount(show))`; `frameCount = ceil(durasi*fps) + 1` agar frame terakhir berada pada/sesudah akhir show (10 dtk = 301 frame; 10.01 dtk = 302). Frame i pada `i/30` dtk; count = `secondsToCount(t)` (tempo berubah ikut), dijepit ke `[0, endCount]`; posisi = `positionAt`. Show tanpa set = 0 frame (error "show kosong"); durasi 0 ditolak. Durasi video = `frameCount/fps` (sedikit lebih panjang dari show, maksimum 1 frame + pembulatan).
- **Timestamp** frame dalam mikrodetik `round(i*1e6/30)` (monoton), keyframe tiap 2 detik.
- **Codec**: `h264CodecCandidates` menyusun `avc1.PPCCLL` menurut level (720p30 = `avc1.64001f`, 1080p30 = `avc1.640028`), urut High, Main, Baseline. `probeVideoSupport` memilih yang pertama lolos `VideoEncoder.isConfigSupported`. Bitrate: 4 Mbps (720p), 8 Mbps (1080p); audio AAC-LC `mp4a.40.2`, 48 kHz, stereo, 128 kbps.
- **Backpressure**: render menunggu selama `encodeQueueSize > 8` (video) atau `> 24` (audio); kontrol dikembalikan ke UI (`setTimeout 0`) tiap >= 12 ms kerja dan tiap menunggu antrian. Audio dikirim berselang-seling dengan video (chunk 1024 sampel).
- **Pembatalan**: dicek tiap frame dan tiap menunggu; encoder dan renderer ditutup di `finally`, muxer dibuang, TIDAK ada berkas ditulis. Berkas hanya ditulis setelah MP4 lengkap, jadi tidak ada berkas sementara.
- **Error** (`core/video/errors.ts`, tanpa crash, pesan Indonesia): `webcodecs-unsupported`, `codec-unsupported`, `audio-codec-unsupported`, `audio-missing`, `audio-forbidden`, `audio-decode` (tiga terakhir + codec audio menawarkan "Export tanpa audio"), `empty-show`, `too-large`, `encoder-failed`, `write-disk-full`, `write-forbidden`, `write-busy`, `write-failed`, `cancelled`.
- **State**: `useExport` (`running: "video"`, `progress`, `etaSeconds`, `error`, `cancelRequested`); `usePlayback` tidak disentuh. Tombol PDF/video saling mengunci lewat `running`.
- **Audio**: Paket B tidak mengekspor API PCM (hanya peaks dan elemen `<audio>`), jadi `audioSource.ts` membaca ulang berkas lewat `platform/audioFiles.readBytes` + `OfflineAudioContext(2, 1, 48000).decodeAudioData` (resampling oleh Web Audio). Path: `useAudio.resolvedPath` lalu `Show.audio.absolutePath`. Paket B tidak diedit.

## Batas memori
MP4 dibangun in-memory (`fastStart: "in-memory"`, `ArrayBufferTarget`) agar `moov` ada di depan berkas (siap putar/seek), lalu ditulis dalam satu panggilan `writeFile`. Perkiraan ukuran = `durasi * (bitrate video + audio) / 8`: 720p ~0.5 MB/dtk, 1080p ~1 MB/dtk (show 5 menit 1080p ~ 300 MB; angka itu ditahan di RAM, ditambah salinan saat `new Uint8Array(buffer)` dan saat dikirim ke Rust, jadi puncak bisa 2-3x). Audio PCM decode ~23 MB per menit (stereo 48 kHz float). `MAX_IN_MEMORY_BYTES` = 1 GiB: perkiraan di atas itu ditolak (`too-large`). Alternatif bila perlu show sangat panjang: `StreamTarget`/fragmented MP4 dengan penulisan bertahap (butuh API tulis bertahap di platform; belum dibuat).

## Rencana cadangan (FFmpeg), hanya bila WebCodecs gagal di mesin pemilik produk
Tidak diimplementasikan. Rancangan:
1. Renderer yang sama menggambar frame, lalu mengekspor tiap frame sebagai JPEG/PNG ke folder sementara (mis. `$TEMP/drill-designer-video-<id>/frame_000001.jpg`), plus WAV audio hasil campur (potongan audio sama).
2. FFmpeg sebagai sidecar Tauri (`bundle.externalBin`), bukan biner di PATH. Izin `shell:allow-execute` hanya untuk SATU sidecar dengan argumen yang diizinkan (templat tetap: `-framerate 30 -i <dir>/frame_%06d.jpg [-i audio.wav] -c:v libx264 -pix_fmt yuv420p -c:a aac <out.mp4>`; path hanya sebagai argumen tervalidasi).
3. Sumber biner: build LGPL resmi dari ffmpeg.org/builds (tautan ke build pihak ketiga yang direkomendasikan di sana); dimasukkan pemilik produk secara sadar, TIDAK diunduh otomatis. Perhatikan syarat LGPL (tautan dinamis/penyediaan sumber, tanpa `--enable-gpl`/libx264 GPL; encoder H.264 LGPL = `h264_mf`/hardware, atau build GPL dengan konsekuensi lisensi).
4. Folder sementara dihapus di `finally` (termasuk saat batal). Kebutuhan: `src-tauri` (externalBin, capability shell), `fs` tulis/hapus di `$TEMP`.
Antarmuka `PipelineDeps` memungkinkan jalur ini menggantikan encoder + muxer tanpa mengubah renderer/perencanaan frame.

## Checklist uji manual (pemilik produk, jendela Tauri)
1. Tombol "Export video" ada di toolbar; dialog terbuka/tutup. Pesan peringatan muncul bila H.264/WebCodecs tidak didukung (jalankan `await probeVideoSupport()` di devtools untuk laporan lengkap, termasuk 720p vs 1080p).
2. Show kecil (2-3 set) 720p tanpa audio: dialog simpan Windows muncul dengan nama `<show>.mp4`; tombol batal di dialog simpan: tidak ada error.
3. Buka MP4 di pemutar (Windows Media Player/Movies & TV, VLC): berputar, durasi ~ durasi show (+ <= 1 frame), 1280x720, tanpa artefak aneh.
4. Posisi performer pada beberapa count (mis. count 1, tengah transisi, akhir) sama dengan editor/playback; lapangan (garis, angka, hash sesuai standar) benar; y=0 di bawah.
5. Label performer on/off, nomor count + birama/ketukan on/off, nama set on/off bekerja. Count mulai 1 (D15). Nama set berganti pada count yang benar.
6. Show dengan tempo berubah: kecepatan gerak berubah di titik yang benar; durasi video = durasi playback.
7. Dengan audio (mp3, wav, m4a): audio terdengar, sinkron dengan gerak; bandingkan dengan playback + metronom; coba offset positif dan negatif (audio masuk belakangan). Audio lebih pendek dari show: hening di akhir; lebih panjang: terpotong.
8. 1080p: hasil 1920x1080, tidak membeku; ukuran berkas masuk akal (~1 MB/dtk).
9. UI tidak membeku selama export (progres bergerak, bisa menggerakkan jendela), ETA wajar; playback dan editor tetap berjalan/terkunci sesuai kondisi semula (status playback tidak berubah oleh export).
10. "Batalkan export" di tengah: berhenti segera, tidak ada berkas, aplikasi normal, bisa export lagi.
11. Audio dipindah/dihapus lalu export: pesan "File audio tidak ditemukan" + tombol "Export tanpa audio" berhasil.
12. Simpan ke folder tanpa izin tulis, ke disk penuh, atau ke berkas yang sedang dibuka di pemutar: pesan error jelas, tanpa crash.
13. Show kosong: tombol Export dinonaktifkan dengan pesan.
14. Show besar (200 performer x 20 set, ~2-3 menit) 1080p: selesai, pantau memori (Task Manager) dan waktu total.

## Tidak bisa diverifikasi otomatis (belum dijalankan)
Encode nyata di WebView2 (`VideoEncoder`/`AudioEncoder`, dukungan H.264/AAC pada OS pemilik produk), validitas MP4 hasil mp4-muxer dan keterbacaan di pemutar, tampilan visual frame (tata letak, ukuran font, tumpang tindih label), sinkron audio-video nyata, dialog simpan native, izin tulis nyata, perilaku UI dialog, kinerja/memori pada show besar. Yang diuji otomatis (Vitest, `src/core/video/__tests__` dan `src/features/export-video/__tests__`): perencanaan frame, preset/codec, potongan audio, progres/ETA, pemetaan error, pipeline dengan encoder/muxer palsu (urutan, timestamp monoton, backpressure, pembatalan, penutupan encoder, error), renderer dengan context 2D palsu (jumlah panggilan, posisi piksel), probe dengan encoder palsu, alur `runVideoExport` dengan dependensi palsu. `npx vite build` memastikan bundel (termasuk mp4-muxer) jalan.

## Kebutuhan integrasi
- `fs:allow-write-file` dan `dialog:allow-save`: sudah ada di capabilities (dipakai bersama PDF). Path dari dialog simpan otomatis masuk scope.
- `fs:allow-read-file` dan CSP `media-src` dari paket B sudah terintegrasi di `main`. Export video tidak memakai `blob:` untuk media dan tidak butuh perubahan CSP; `OffscreenCanvas`/WebCodecs tidak dibatasi CSP ini.
- Tidak ada perubahan Rust/`tauri.conf.json`/`Cargo.toml`.
- WebView2 Runtime harus cukup baru (WebCodecs); H.264 encoder tergantung OS/codec Windows (edisi N tanpa Media Feature Pack bisa gagal).
