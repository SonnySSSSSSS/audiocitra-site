# Scroll story inserts

The site serves the finished assets in `3d/scroll/<product>-story/`. No scene
scripts, Blender files, external worktrees or Python packages are needed by
the browser. A move is a series of AVC packets strictly between two WebP
stops. The player can decode a short group in either direction. Each chapter
also has a poster for reduced motion, data saver and browsers without JS.

## Source material

These are inserts for the December 2026 masters. They use the studio's
original cameras, product rigs, materials, environment plates and compositors.
Re-rendering needs the following local sources, which are outside the site.

- `E:/AudioCitraWork/2026-12-29-stories` with the shared kit, product scripts,
  rigs, artwork, full raw passes, camera data and the graded `full/play` frames.
- `E:/AudioCitraWork/2026-12-29-tula-scroll` with the film, per-chapter sources
  in `sources_full.json`, original silk rig, strand solver and finish cases.
- `E:/AudioCitraWork/SpandaHeroes` for the Ākāśa room assets and the
  original Skin capture. The Noir builder in `D:/AI/akasa-clean/tools/skins3d`
  was checked at `ceeb5ad`. The ten Outsiders designs come from
  `research/laya-outsiders/design/all-ten.jpg` in the AudioCitraFree checkout.
  The paths are set in `petals.py` and `prints.py`.
- A Git checkout containing the source edit at `2ada649609856af8bc43ab1fe903a40a2e6a8963`.
  The packer reads its manifests directly from Git to prevent retiming an
  already edited sequence. It leaves unchanged media byte-for-byte in place.

The working setup uses Blender 5.2.1 with Cycles, Python 3.12 with NumPy,
OpenCV and Pillow, and FFmpeg 8.1 with libx264 and ffprobe. Use a separate,
empty work directory for a new edit. Completed poses are reused on resume.
After changing geometry, lights or timing, give that edit a fresh directory.

## Local build

From the checkout root in PowerShell, set `$work` to the output directory.
On the shared workstation set `$queue` to the existing `heavy.py` helper.
A dedicated machine can omit the queue argument.

```powershell
python -B tools/scroll_scenes/build.py $work
python -B tools/scroll_scenes/pack.py $work --plan
python -B tools/scroll_scenes/build.py $work --render --finish --queue $queue
python -B $queue run "Scroll packaging" -- python -B tools/scroll_scenes/pack.py $work
python -B tools/scroll_scenes/pack.py $work --apply
python -B tools/check_scroll_media.py --decode
python -B tools/check_scroll_layout.py --playback --sizes 1440x900,390x844,320x568,667x375
```

Pass take names after `$work` to build a subset, for example
`build.py $work desk release --render --finish`. Pass product slugs to the
packer, for example `pack.py $work spanda --partial`. The latter caches
only finished shots in `packed/` and records input checksums in `encoded/`.
Moving a work directory leaves those checksums valid. Editing the master pixels,
changing the order of the inputs or changing the encoder invalidates the cache.
The `--apply` pass requires a complete product and copies only the selected
media and manifests into the checkout. HTML cache versions for changed
posters and the shared player live in the ten product pages.

## Edit and check

- `sequence.py` describes the ordered takes, stop numbers, chapter posters,
  and Tulā finish timings. Every range is inclusive. A take spanning a cut
  uses the first chapter's camera and keeps the shared pose on both sides.
- `build.py` maps those takes to renderers. `render.py` loads production
  scenes in Blender. `mist.py` uses Laya's camera and particle passes.
  `finish.py` grades the 16-bit renders. All new output goes under the work
  directory. The original scene scripts are loaded without their render loops.
- `pack.py` computes changes across chapter boundaries, preserves the
  dedicated upright FX masters in Tulā, checks decoder compatibility, and
  uses the same packet format as `../scroll_video.py`. Both output sizes
  must have the same stop order and motion frame counts.
- `../check_scroll_media.py` reads the public files and product HTML.
  Add `--decode` for a complete FFmpeg decode of both tracks. This check
  can run on the site alone without the studio masters.
- `../check_scroll_layout.py` serves this checkout on loopback. It uses
  Python Playwright with Chrome to check the decoded pose, visible text,
  charts, navigation, Skip and media track at each size. Pass `--capture $work/screens`
  to save each stop. It finishes CSS transitions and takes long jumps to
  measure settled layouts. Add `--playback` to require a decoded picture
  between the first two stops. Use `--traverse` for the full forward and
  reverse passes. This checks the recorded image and caption at both ends
  of each move and looks for a decoded frame in between. The last two
  Tulā captions share a pose and have no motion packets between them.
  Use `--rotate` to delay a phone's opening image, switch to landscape,
  and require the wide frame to paint while the portrait request is still
  blocked. Returning to portrait must also fetch and paint the opening pose.
  It also rotates during playback and verifies the intended stop.
  Use `--early-scroll` to pause the story manifest at the first requested
  viewport size. A single scroll into the section must display the opening
  pose when the manifest arrives, without another gesture.
  Short portrait screens use the wide track
  to show the surrounding scene. Phones with a reported 3G connection or
  at most 2 GB of memory use the lighter portrait crop in this layout.

Serve the checkout over HTTP on localhost. Test a forward and reverse
move, chapter jumps, Skip, orientation changes, reduced motion and the
no-WebCodecs dissolve. Check both sides of each splice and every resting
pose. The section's `scrollyState` exposes the requested stop, drawn frame,
active beat, decode count and focus bounds. A video-capable browser should
reach the expected stop WebP and show intermediate frames on the way.
