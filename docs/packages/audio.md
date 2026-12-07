# Paket B: Musik dan waveform

Branch `feat/audio`. Folder: `src/core/audio` (logika murni), `src/features/audio` (manager, UI), `src/platform/audioFiles.ts` (pembungkus Tauri), slot `src/store/slots/audio.ts`. Satu baris impor ditambah di `src/features/index.ts`.

## Fitur
1. **Pilih audio** (mp3/wav/m4a) lewat dialog native: tab "Waveform" > "Pilih audio...". Disimpan ke `Show.audio` (`AudioRef`) lewat `patchShow` (satu entri undo; terkunci saat playback aktif). `relativePath` = path relatif terhadap folder file `.drill` (pemisah `/`), dihitung `buildAudioRef`; bernilai `null` bila `.drill` belum tersimpan atau beda drive. `absolutePath` selalu diisi sebagai cadangan.
2. **Resolusi saat Show dibuka/berubah**: urutan percobaan relatif (terhadap lokasi .drill saat ini) lalu absolut. Hilang -> status `missing` + dialog relink (modal, bisa ditutup "Nanti"; tombol relink tetap ada di tab). Izin baca ditolak -> status `error` dengan pesan jelas + dialog relink (memilih lewat dialog memberi izin baru). Gagal decode/format -> status `error` tanpa dialog. Tidak ada crash.
3. **Waveform** (tab bawah): puncak [min,max] 400 kolom/detik hasil `OfflineAudioContext.decodeAudioData`, di-cache per path (3 terakhir, valid selama ukuran file sama). Sumbu x = count (via `TempoMap`, jadi tempo berubah ikut), label 1-based (D15). Roda = zoom di kursor, Shift+roda = geser, klik/seret = `seek`, playhead imperatif (tanpa render React per frame, D11) dan view mengikuti playhead saat playing.
4. **Offset**: kolom numerik (detik, langkah 0.01). Positif = audio mulai lebih awal dari count 1 (`audioTime = detikMusik(count) + offset`). Tombol "Uji offset" memutar dari count 1 selama 6 detik lewat jalur playback asli (nyalakan Metronom untuk membandingkan klik dengan audio). Count tidak bisa negatif, jadi uji tidak memutar "sebelum" count 1.
5. **Playback sinkron** (lihat desain di bawah), kecepatan 0.5x-1.5x dengan nada dijaga (`preservesPitch = true`).

## Desain sinkron (D12)
`PlaybackClock` menghitung `posisi = anchor + (source.now - anchorSource) * speed`. Sumber harus berlaju waktu nyata dan tidak mundur, sedangkan `audio.currentTime` maju `playbackRate` per detik nyata dan melompat saat seek. Karena itu adapter `AudioClockSource` (`core/audio/clockSource.ts`) tidak mengembalikan `currentTime` mentah:
- Akumulator `acc` maju mulus mengikuti jam nyata (`performance.now`), jadi animasi tidak bergetar oleh granularitas `currentTime`.
- Saat elemen audio benar-benar berjalan (`!paused && !ended && readyState >= 3`), `acc` dikoreksi ke target `accBase + (currentTime - audioBase) / rate` dengan slew maksimum 25% per detik nyata (anti-drift tanpa lompatan). Selisih > 0.25 s dianggap lompatan (seek/loop): hanya acuan dipasang ulang, `acc` tidak bergeser. `markDiscontinuity()` melakukan hal yang sama secara eksplisit.
- Saat audio tidak berjalan (jeda, pre-roll offset negatif, audio habis, buffering) `acc` tetap maju dengan jam nyata, jadi clock tidak membeku. `acc` tidak pernah turun, sehingga monoton walau audio di-seek mundur.
- Dipasang `getPlaybackController().setClockSource(src)` hanya setelah audio siap (decode + elemen `canplay`), dan `setClockSource(performanceClock)` saat audio dihapus/hilang/diganti. `PlaybackClock.setSource` memasang anchor baru, jadi posisi tidak melompat.

Posisi audio diselaraskan ke clock oleh `planAudioSync` (murni) yang dipanggil `AudioManager.sync(count)` dari `controller.subscribe` (tiap frame dan tiap perintah):
- playing dan `expected` di dalam audio: audio dijalankan; di-seek bila selisih > 80 ms (ditahan 350 ms setelah seek/start agar buffering tidak memicu seek berulang).
- offset negatif / `expected < 0` atau melewati akhir audio: audio dijeda, clock jalan terus; audio masuk otomatis saat waktunya.
- jeda/stop/scrub: audio dijeda dan diposisikan ke `expected` (toleransi 20 ms) supaya Putar langsung bunyi.
- loop wrap dan seek saat playing: terdeteksi sebagai drift, audio di-seek (celah kecil mungkin terdengar).
- kecepatan: `playbackRate = speed`. Di luar 0.5x-1.5x audio **dibisukan** (pitch/kualitas tak terjamin) tetapi tetap berjalan pada laju asli agar clock konsisten; di dalam rentang bersuara.

## API
```ts
import { getAudioManager } from "features/audio"; // chooseAudio() relink() removeAudio() setOffset(s) previewFromStart(s) dismissRelink() sync(count)
import { buildAudioRef, resolveAudioRef, audioCandidates, countToAudioSeconds, audioSecondsToCount,
         downsamplePeaks, computeTrackPeaks, planAudioSync, AudioClockSource, fitView, zoomAt, waveformColumns } from "core/audio";
import { useAudio } from "store/slots/audio"; // track {ref,durationSeconds,sampleRate,peaks}, status, error, resolvedPath, relinkPrompt
```
Paket F (video): `useAudio.getState().resolvedPath` + `track.ref.offsetSeconds` untuk mixing audio; peaks tidak diperlukan.

## Format (WebView2 / Chromium)
- mp3 dan wav: didukung. m4a/AAC: umumnya didukung di Windows (butuh codec Media Foundation bawaan Windows; edisi N tanpa Media Feature Pack bisa gagal). Format lain (ogg, flac, opus, wma) tidak dijamin dan tidak ditawarkan di dialog. Gagal decode ditampilkan sebagai status `error` dengan pesan.
- **CSP**: `default-src 'self'` memblokir `blob:` untuk media. Elemen audio memakai Blob URL, jadi integrator harus menambah `media-src 'self' blob:` di `tauri.conf.json`. Tanpa itu decode/waveform tetap jalan (`decodeAudioData` atas byte, tanpa URL), tetapi elemen audio gagal (status `error`, pesan menyebut CSP) dan tidak ada suara.
- Alternatif tanpa blob (tidak dibuat): memutar `AudioBuffer` dari `decodeAudioData` lewat `AudioBufferSourceNode` (tanpa CSP baru), tetapi kecepatan mengubah nada (tidak ada pitch preservation) dan memori lebih besar. Alternatif lain: protokol `asset:` Tauri (butuh fitur Cargo + CSP + scope).

## Izin dan keamanan
- Perlu `fs:allow-read-file` (BELUM ada di capabilities). Memakai `readFile` (bukan `exists`), jadi tidak perlu `fs:allow-exists`.
- D7: agar path tersimpan terbaca di sesi berikutnya, integrator menambah plugin persisted-scope (dan scope baca yang lebih longgar) sesuai keputusan. Tanpa itu, membuka `.drill` dengan audio di sesi baru menghasilkan "izin ditolak" + dialog relink (memilih ulang memberi izin sesi itu).

## Batasan
- Seluruh file dibaca ke memori (byte dibaca sekali, di-decode, lalu dibungkus Blob). File sangat besar (puluhan menit WAV) boros memori.
- Peaks dihitung di main thread (beberapa puluh ms untuk lagu 5 menit); decode bisa menahan UI sebentar.
- `relativePath` tidak diperbarui otomatis saat `.drill` disimpan ke lokasi lain (menghindari tanda "belum disimpan" palsu); cadangan absolut tetap bekerja. Lihat KEBUTUHAN INTEGRASI.
- Seek paksa saat loop-wrap/seek terdengar sebagai celah kecil. Latensi output audio perangkat (Bluetooth) tidak dikompensasi; gunakan offset.
- Audio tidak ikut jalan saat editor terkunci mengubah offset: ganti file/offset/hapus diblokir selama playback (patchShow terkunci); pesan ditampilkan.

## Test
`npm run test`: `src/core/audio/__tests__` (paths, time/offset+tempo berubah, peaks, waveformView, sync, clockSource dengan audio palsu + PlaybackClock) dan `src/features/audio/__tests__/manager.test.ts` (resolusi, missing/forbidden/error, relink, perubahan Show.audio, cache, sinkron play/pause/seek/rate/offset).

## Checklist uji manual (jendela Tauri; pemilik produk)
Prasyarat integrasi: `fs:allow-read-file`, CSP `media-src 'self' blob:` (lihat laporan).
1. Tab Waveform > Pilih audio: pilih mp3, lalu wav, lalu m4a. Waveform tampil, nama file dan durasi muncul. Ctrl+Z membatalkan pemilihan.
2. Zoom roda mouse di waveform, Shift+roda geser, "Fit". Label count mulai 1. Ubah tempo di file (tempoMap) dan cek garis count mengikuti.
3. Klik/seret waveform: playhead dan performer di kanvas lompat; HUD sinkron.
4. Putar: audio mulai di posisi playhead (juga setelah klik waveform, setelah slider scrub, setelah Jeda lalu Putar). Jeda/Stop menghentikan suara.
5. Kecepatan 0.5x, 0.75x, 1.25x, 1.5x: nada tidak berubah, gerak performer tetap sinkron dengan musik. 0.25x dan 2x: audio bisu, gerak tetap jalan.
6. Metronom on + Uji offset: klik metronom sejajar ketukan lagu; ubah offset (mis. 0.35) sampai selaras. Coba offset negatif: audio masuk setelah count 1.
7. Loop on: setelah wrap audio kembali ke awal; durasi pertunjukan lebih panjang dari audio: audio berhenti, gerak terus.
8. Simpan .drill, tutup, buka lagi: audio termuat (butuh persisted-scope; tanpa itu muncul dialog relink dan memilih ulang berhasil).
9. Pindahkan .drill + audio ke folder lain bersama-sama: audio tetap ditemukan lewat path relatif. Ganti nama file audio: dialog relink muncul, "Nanti" menutup tanpa crash, "Pilih ulang file..." memulihkan dan offset dipertahankan.
10. Pilih file non-audio yang diganti ekstensi `.mp3`: pesan error format, tanpa crash.
11. Lama (3+ menit) memutar: tidak ada drift terdengar antara klik metronom dan musik; tidak ada lonjakan CPU.

Tidak bisa diverifikasi otomatis (belum dijalankan): audio terdengar dan sinkron, drift jangka panjang, dialog native, izin baca nyata dan persisted-scope, CSP, dukungan codec m4a, kinerja decode file besar, tampilan visual waveform di WebView2.
