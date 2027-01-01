"""Build the numbered inserts outside the public site. Reuse complete frames.

Use a fresh WORK directory after changing lighting, animation or grading.
The original camera masters, product artwork and render kits are read only.
"""

from pathlib import Path
import argparse
import os
import subprocess
import sys

from sequence import CUTS, frames

HERE = Path(__file__).resolve().parent
# Output name to script and maximum poses per Blender invocation. Each take
# inherits its source chapter from its first appearance in the edit list.
SHOTS = {
    "desk": ("spanda", 8),
    "release": ("spanda", 8),
    "canal": ("spanda", 10),
    "junction": ("handoff", 8),
    "cartridges": ("spanda", 9),
    "recipe": ("spanda", 10),
    "approach": ("crowns", 4),
    "crowns": ("crowns", 6),
    "fall": ("crowns", 4),
    "shower": ("runoff", 8),
    "under": ("runoff", 9),
    "timbre": ("crowns", 5),
    "furnace": ("forge", 14),
    "swirl": ("whirlpool", 9),
    "wakes": ("water", 8),
    "tape": ("reel", 10),
    "suspend": ("water", 10),
    "frost": ("leaves", 4),
    "melt": ("leaves", 3),
    "fronds": ("leaves", 4),
    "profile": ("sand", 1),
    "settle": ("sand", 1),
    "keyboard": ("sand", 1),
    "recede": ("sand", 1),
    "bloom": ("petals", 8),
    "steps": ("petals", 8),
    "pair": ("petals", 8),
    "gold": ("mist", 12),
    "prints": ("prints", 5),
    "wisps": ("mist", 12),
    "strings": ("silk", 6),
    "cases": ("gallery", 8),
}


def shots():
    grouped = {}
    for slug, chapters in CUTS.items():
        for chapter, cut in chapters.items():
            for name, frame in frames(cut):
                if name:
                    grouped.setdefault(name, (slug, chapter, set()))[2].add(frame)
    if grouped.keys() != SHOTS.keys():
        raise ValueError("Shot names in sequence.py and build.py do not match")
    return grouped


def run(command, name, queue, folder):
    print(" ".join(map(str, command)), flush=True)
    if queue:
        command = [sys.executable, "-B", queue, "run", f"Audio Citra scroll {name}", "--", *command]
    subprocess.run(command, cwd=folder, check=True, env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1"})


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("work", type=Path)
    cli.add_argument("takes", nargs="*", help="insert names, or all inserts by default")
    cli.add_argument("--render", action="store_true", help="render missing frames in small batches")
    cli.add_argument("--finish", action="store_true", help="grade existing Blender frames")
    cli.add_argument("--queue", type=Path, help="workstation heavy.py, if sharing the GPU")
    args = cli.parse_args()
    queue = args.queue.resolve() if args.queue else None
    work = args.work.resolve()
    jobs = shots()
    unknown = set(args.takes) - jobs.keys()
    if unknown:
        cli.error("Unknown take(s): " + ", ".join(sorted(unknown)))
    for name in args.takes or jobs:
        slug, chapter, indices = jobs[name]
        script, size = SHOTS[name]
        raw = work / "raw" / name
        final = work / "final" / name

        def rendered(f):
            return (final / f"{f:04}.png" if script == "mist" else raw / f"r{f:05}.png").is_file()

        todo = sorted(f for f in indices if not rendered(f))
        graded = sum((final / f"{f:04}.png").is_file() for f in indices)
        print(
            f"{slug:8} {name:12} {len(indices) - len(todo):3}/{len(indices)} rendered, {graded} graded", flush=True
        )
        if args.render:
            output = final if script == "mist" else raw
            output.mkdir(parents=True, exist_ok=True)
            for start in range(0, len(todo), size):
                batch = todo[start : start + size]
                timings = ",".join(map(str, batch))
                if script == "mist":
                    cmd = [sys.executable, "-B", HERE / "mist.py", chapter, output, timings]
                else:
                    cmd = [
                        "blender",
                        "-b",
                        "--factory-startup",
                        "--disable-autoexec",
                        "-noaudio",
                        "-t",
                        "4",
                        "--python-exit-code",
                        "3",
                        "-P",
                        HERE / "render.py",
                        "--",
                        chapter,
                        output,
                        "100",
                        "96",
                        timings,
                        slug,
                        script,
                    ]
                run(cmd, name, queue, output)
                if not all(rendered(frame) for frame in batch):
                    raise RuntimeError(f"{name}: incomplete batch {timings}")
        if args.finish and raw.exists() and script != "mist":
            final.mkdir(parents=True, exist_ok=True)
            run([sys.executable, "-B", HERE / "finish.py", slug, chapter, raw, final], name, queue, final)


if __name__ == "__main__":
    main()
