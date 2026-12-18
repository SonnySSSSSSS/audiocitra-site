"""blender -b --factory-startup --python-exit-code 1 -P tools/build_tula_models.py

Use the sibling AudioCitraFree checkout's exporter, layouts and manual captures.
"""
import json
from pathlib import Path
import runpy
import shutil
import struct
import sys
from tempfile import TemporaryDirectory

site = Path(__file__).resolve().parents[1]
product = site.parent / "AudioCitraFree"
skins = ("studio", "paper", "rack", "console", "citra")

with TemporaryDirectory() as temp:
    stage = Path(temp)
    for skin in skins:
        layout = json.loads((product / "skins" / skin / "layout.json").read_text(encoding="utf8"))
        capture = product / "docs/manual/images" / f"skins-{skin}.png"
        with capture.open("rb") as f:
            width, height = struct.unpack(">II", f.read(24)[16:])
        w, h = layout["size_1x"]
        # Console's manual capture includes side rails outside the design grid.
        if skin == "console":
            padded = round(width * h / height)
            offset = (padded - w) / 2
            layout["size_1x"][0] = padded
            layout["hero"][0] += offset
            for control in layout["controls"]:
                if control.get("rect"):
                    control["rect"][0] += offset
        if abs(width - height * layout["size_1x"][0] / h) > 2:
            raise ValueError(f"Check {skin} capture against layout before exporting")
        (stage / skin).mkdir()
        (stage / skin / "layout.json").write_text(json.dumps(layout), encoding="utf8")
        shutil.copyfile(capture, stage / f"{skin}.png")

    sys.argv = ["blender", "--", f"snaps={stage}", f"skins={stage}", f"out={stage}"]
    runpy.run_path(str(product / "tools/skins/tula_glb.py"), run_name="__main__")
    for skin in skins:
        model = f"tula-{skin}.glb"
        shutil.copyfile(stage / model, site / "3d" / model)
