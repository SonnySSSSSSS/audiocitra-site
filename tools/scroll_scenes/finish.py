"""Apply the same master grading, lens bloom and caption falloff as the surrounding footage."""

from pathlib import Path
import subprocess
import sys

KIT = Path("E:/AudioCitraWork/2026-12-29-stories")


def finish(slug, chapter, source, output):
    source, output = Path(source).resolve(), Path(output).resolve()
    output.mkdir(parents=True, exist_ok=True)
    if slug == "tula":
        import cv2 as cv
        from types import ModuleType
        import numpy as np

        cv.setNumThreads(2)
        folder = KIT.parent / "2026-12-29-tula-scroll" / "story/more"
        grade = ModuleType("tula_grade")
        grade.__file__ = str(folder / "comp.py")
        # Only import the master room's final composite. Its command line
        # changes directory and writes its own raw folder, so skip it.
        text = Path(grade.__file__).read_text(encoding="utf8")
        safe = text[text.index("T='E:/") : text.index("def over(")]
        grade.__dict__.update(cv=cv, np=np, sys=sys)
        exec(compile(safe, grade.__file__, "exec"), grade.__dict__)
        for path in source.glob("r?????.png"):
            out = output / (path.stem[2:] + ".png")
            if out.exists() and out.stat().st_mtime > path.stat().st_mtime:
                continue
            partial = out.with_suffix(".part.png")
            frame = grade.finish(cv.imread(str(path), -1).astype("f") / 65535, 1.0)
            if not cv.imwrite(str(partial), frame):
                raise OSError(str(partial))
            partial.replace(out)
        return
    if slug == "laya":
        # The brick, prints, lights and wall are all in the render.
        sys.path.insert(0, str(KIT / "kit"))
        from finish_lib import run

        args = sys.argv
        try:
            sys.argv = [__file__, chapter, str(source), str(output)]
            run(glow=0.16)
        finally:
            sys.argv = args
        return
    master = KIT / slug / "finish.py"
    if slug == "akasa":
        # Use the same room plate as the product page in this checkout.
        # The original grade hard-coded the path of a temporary worktree.
        import re

        poster = Path(__file__).resolve().parents[2] / "3d/story/akasa/poster.webp"
        text = master.read_text(encoding="utf8")
        text, count = re.subn(r"cv\.imread\('[^']+/3d/story/akasa/poster\.webp'\)", "cv.imread(POSTER)", text)
        if count != 1 or not poster.is_file():
            raise ValueError("Cannot resolve the Ākāśa room plate")
        args = sys.argv
        try:
            sys.argv = [str(master), chapter, str(source), str(output)]
            exec(compile(text, str(master), "exec"), {"__file__": str(master), "POSTER": str(poster)})
        finally:
            sys.argv = args
    elif slug == "samya" and chapter == "more":
        sys.path.insert(0, str(KIT / "kit"))
        import finish_lib
        from timing import source_frame

        original = finish_lib.finish
        args = sys.argv
        try:
            sys.argv = [str(master), chapter, str(source), str(output)]
            finish_lib.finish = lambda raw, f, **kw: original(raw, source_frame(slug, chapter, f), **kw)
            exec(compile(master.read_bytes(), str(master), "exec"), {"__file__": str(master)})
        finally:
            sys.argv = args
            finish_lib.finish = original
    else:
        subprocess.run(
            [sys.executable, "-B", str(master), chapter, str(source), str(output)], cwd=output, check=True
        )


if __name__ == "__main__":
    finish(*sys.argv[1:])
