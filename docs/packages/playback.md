# Paket A: Playback dan tempo

Branch `feat/playback`. Folder: `src/core/tempo`, `src/core/playback`, `src/features/playback`, slot `src/store/slots/playback.ts` (tidak diubah).

## Fitur
- **TempoMap** dari Show (D9): `createTempoMap(show)` mengembalikan `TempoGrid` (kontrak `TempoMap` + `barBeatAt`). `countToSeconds`/`secondsToCount` akurat untuk tempo berubah (integral piecewise, perubahan seketika).
- **Birama/ketukan 1-based**: `barBeatAt(count)`, `formatBarBeat` ("Birama 3, ketukan 2"), `displayCount(count)` (0-based internal ke 1-based tampilan, D15).
- **Rehearsal mark**: `sortedMarks`, `markAtCount`, `nextMark`, `previousMark`, `findMarkByName`.
- **PositionAt**: `positionAt(show, count)` dan `createPositionAt(resolver)`; titik perluasan `PathStrategy` per performer (hanya `linearPath` yang ada).
- **PlaybackClock** murni dengan `ClockSource` injeksi; **BeatScheduler** murni untuk metronom.
- **UI** (lewat registry): toolbar (Putar/Jeda, Stop, kecepatan 0.25x-2x, Loop, Metronom + volume), HUD di atas kanvas (slider scrub, count, birama/ketukan, bpm, nama rehearsal mark), layer Konva imperatif, Spasi = putar/jeda.

## Aturan model yang dipakai
- Set i bergerak ke set i+1 selama `[startCount_i, startCount_i + durationCounts_i]`. Sesudah itu performer menetap di posisi set i+1 sampai `startCount_{i+1}`. Dua set posisi identik = hold.
- Akhir pertunjukan = `startCount` set terakhir + `durationCounts`-nya (`showEndCount`). Count di luar rentang di-clamp.
- Satu count = satu ketukan; `bpm` = count per menit (unit time signature tidak memengaruhi kecepatan).
- Entri `tempoMap` dengan count <= 0 diabaikan (nilai count 0 hanya dari `Show.tempo`). Time signature berubah di tengah birama memulai birama baru di titik itu.
- Akhir tanpa loop: status `paused` di count akhir; Putar lagi mengulang dari awal.
- Scrub = `paused`; Stop = count 0 + `stopped` (editor aktif lagi).

## API publik
```ts
import { createTempoMap, formatBarBeat, displayCount, markAtCount } from "core/tempo";
import { positionAt, createPositionAt, showEndCount, PlaybackClock, BeatScheduler, beatsInRange } from "core/playback";
import { getPlaybackController } from "features/playback"; // singleton
```
Controller: `play() pause() toggle() stop() seek(count) scrubTo(count) setSpeed(x) setLoop(b) setMetronome({enabled, volume}) subscribe(listener) emitFrame() setClockSource(src) tempoGrid endOfShow`.
- Paket D (lompat count): `getPlaybackController().seek(count)`.
- Paket B (audio): `getPlaybackController().setClockSource(audioContextSource)`; posisi tidak melompat.
- Paket E/F: `positionAt` dan `createTempoMap` murni dan aman dipakai di luar UI.

## Batasan
- Tanpa ramp tempo (perubahan seketika); tanpa jalur melengkung/follow-the-leader (hanya titik perluasan).
- Metronom memakai timer JS 25 ms + lookahead 120 ms; saat loop-wrap ketukan 1 bisa terlambat sedikit (ketukan terlambat <= 50 ms tetap dibunyikan segera).
- Metronom tidak mengikuti rentang loop khusus kecuali `setLoopRange` dipanggil (belum ada UI-nya).
- Jika Show diganti (buka file) saat playback aktif, playback berhenti.
- Performer ditampilkan tanpa highlight seleksi saat playback.

## Test
`npm run test` (Vitest): tempo, birama, rehearsal, PositionAt, clock (ClockSource palsu), BeatScheduler, controller (rAF palsu, store, metronom palsu). Test ada di `__tests__` di samping modul.

## Checklist uji manual (jendela Tauri; tidak bisa diverifikasi otomatis)
1. Buat 2-3 set dengan performer berbeda posisi, tekan Putar: performer bergerak mulus, editor tidak bisa diedit, performer editor tersembunyi.
2. Spasi memutar/menjeda; mengetik di input teks tidak memicu; Space+drag geser kanvas tidak memicu putar.
3. Jeda: status jeda, posisi tetap; Putar melanjutkan tanpa lompat.
4. Geser slider scrub saat berhenti/berjalan: posisi mengikuti, status jadi jeda; count/birama di HUD tampil 1-based.
5. Ganti kecepatan 0.25x-2x saat berjalan: tidak ada lompat posisi.
6. Loop on: kembali ke awal di akhir; loop off: berhenti di akhir (jeda), Putar mengulang.
7. Stop: kembali ke count 1, editor aktif lagi, performer editor muncul.
8. Metronom on: klik terdengar, ketukan 1 tiap birama lebih tinggi/keras; volume berfungsi; kecepatan 0.5x memperlambat klik; ketukan sinkron dengan HUD (cek tempo berubah dan time signature berubah bila ada di file .drill).
9. Performa: 200 performer terasa mulus (tidak ada render React per frame).
Tidak terverifikasi otomatis: audio terdengar dan sinkron, tampilan visual, rAF nyata di WebView2.
