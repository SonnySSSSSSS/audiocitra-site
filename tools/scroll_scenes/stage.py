"""Load a local master in memory; its play() callback supplies the original camera and choreography."""

from pathlib import Path
import os

import bpy
import scene_lib as lib

BASE = Path(lib.ROOT)
TULA = BASE.parent / "2026-12-29-tula-scroll"


def master(product, chapter):
    path = BASE / product / "scene.py"
    env = {"__name__": "__scroll__", "__file__": str(path)}
    callbacks = {}
    play = lib.play
    try:
        # Retain the master scene's own globals, including its paths to product artwork.
        lib.play = callbacks.update
        exec(compile(path.read_bytes(), str(path), "exec"), env)
    finally:
        lib.play = play
    return env, callbacks[chapter]


def save(folder, frame, persistent=True):
    bpy.context.view_layer.update()
    scene = bpy.context.scene
    if os.environ.get("CPU"):
        scene.cycles.device = "CPU"
        scene.cycles.denoising_use_gpu = False
    opts = scene.render
    opts.use_persistent_data = persistent
    opts.use_border = False
    opts.image_settings.file_format = "PNG"
    opts.image_settings.color_mode = "RGBA"
    opts.image_settings.color_depth = "16"
    path = folder / f"r{frame:05}.png"
    partial = path.with_suffix(".part.png")
    opts.filepath = str(partial)
    bpy.ops.render.render(write_still=True)
    partial.replace(path)
    print("FRAME", folder.name, frame, flush=True)
