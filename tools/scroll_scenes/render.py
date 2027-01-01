"""Cycles entry point. Run with the original kit's chapter, output, percent, samples, frame list, then product and take."""

import importlib
from pathlib import Path
import sys

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, "E:/AudioCitraWork/2026-12-29-stories/kit")
import bpy
import scene_lib as lib
from timing import source_frame
from stage import BASE, TULA, master, save

out = Path(lib.OUT).resolve()
if not out.is_dir() or any(out.is_relative_to(p.resolve()) for p in (BASE, TULA)):
    raise ValueError("Use a separate render directory outside the master scenes")
lib.OUT = str(out)
slug, take = sys.argv[sys.argv.index("--") + 6 :]
ch = lib.CH
frames = list(lib.FR)


def run_take():
    if take == "gallery":
        pose = importlib.import_module(take).install(out)
        for f in frames:
            pose(f)
            save(out, f)
        return
    # Dense or procedurally built sets are rebuilt for each pose, including
    # their seeded geometry. The original .blend files remain read only.
    if take in {"leaves", "sand", "crowns", "prints", "silk"}:
        scene = importlib.import_module(take)
        for f in frames:
            lib.FR = [f]
            if take == "prints":
                src = {"S": lib.start()}
            elif take == "silk":
                src = scene.load_silk(out)
            else:
                src, original = master(slug, ch)
                if take == "crowns" and ch != "engine":
                    scene.lens(src)
                anchor = source_frame(slug, ch, f)
                if take != "sand":
                    original(anchor)
            bpy.context.view_layer.update()
            scene.draw(src, ch, f)
            if take == "prints":
                src["S"].render.film_transparent = False
            save(out, f, False)
        return
    src, original = master(slug, ch)
    anchors = {"whirlpool": 36, "reel": 18, "pedals": 36}
    if slug == "spanda":
        from spanda import prepare

        pose = prepare(src, "handoff" if take == "handoff" else ch)
    elif take == "petals":
        pose = importlib.import_module(take).install(src, ch)
    elif take == "runoff":
        pose = importlib.import_module(take).install(src, lib, ch)
    elif take == "forge":
        pose = importlib.import_module(take).install(src, lib)
    elif take in anchors:
        original(anchors[take])
        bpy.context.view_layer.update()
        pose = getattr(importlib.import_module(take), take)(src)
    elif take == "water" and ch in ("more2", "gain"):
        pose = importlib.import_module(take).install(slug, ch, src, lib)
    else:
        after = importlib.import_module(take).install(slug, ch, src, lib)

        def pose(f):
            original(f)
            after(f)

    for f in frames:
        pose(f)
        save(out, f)


run_take()
