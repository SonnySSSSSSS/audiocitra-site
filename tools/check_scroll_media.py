#!/usr/bin/env python3
"""Check the generated scroll-media packs against story.json and their page.

This check reads the public files without changing them. Pass product names
or HTML and story paths to check a subset.
"""

from __future__ import annotations

from collections import Counter
from html.parser import HTMLParser

import argparse
import base64
import json
import re
import subprocess
from urllib.parse import urlsplit
from pathlib import Path

try:
    from PIL import Image
except ImportError:  # still useful for the structural checks without Pillow
    Image = None

ROOT = Path(__file__).resolve().parents[1]
PRODUCTS = ("agni", "akasa", "galana", "lahari", "laya", "samya", "shunya", "spanda", "tula", "usma")


def fail(errors, where, message):
    errors.append(f"{where}: {message}")


def webp_size(path):
    if Image is None:
        return None
    try:
        with Image.open(path) as im:
            im.load()
            return im.size
    except Exception as exc:
        return f"invalid ({exc})"


def rooted_asset(value):
    """Resolve a page asset URL without allowing query strings or path escape."""
    parsed = urlsplit(value)
    if parsed.scheme or parsed.netloc or not parsed.path:
        return None
    path = (ROOT / parsed.path.lstrip("/\\")).resolve()
    try:
        path.relative_to(ROOT)
    except ValueError:
        return None
    return path


class Destinations(HTMLParser):
    """Check the actual anchor used by Skip, even if a chapter is named end."""

    def __init__(self):
        super().__init__()
        self.ids = Counter()
        self.skip = []
        self.end = []

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        classes = (attributes.get("class") or "").split()
        name = attributes.get("id")
        if name:
            self.ids[name] += 1
        if tag == "a" and "sc-skip" in classes:
            self.skip.append(attributes.get("href"))
        if "sc-end" in classes and name and attributes.get("tabindex") == "-1":
            self.end.append(name)

    def valid(self):
        return len(self.end) == 1 and self.skip == ["#" + self.end[0]] and self.ids[self.end[0]] == 1


def page_data(page):
    text = page.read_text(encoding="utf-8")
    section = re.search(r'<section\b[^>]*\bdata-scrolly=["\']([^"\']+)', text)
    if not section:
        return None
    # Restrict extraction to the scrolly section; the product may contain other
    # data-beat or data-src attributes below it.
    end = text.find("</section>", section.start())
    body = text[section.start() : end if end >= 0 else len(text)]
    chapters = []
    for m in re.finditer(
        r'<div\b[^>]*\bclass=["\'][^"\']*\bsc-ch\b[^"\']*["\'][^>]*\bdata-ch=["\']([^"\']+)', body
    ):
        tail = body[m.end() :]
        nxt = re.search(r'<div\b[^>]*\bclass=["\'][^"\']*\bsc-ch\b', tail)
        chunk = tail[: nxt.start()] if nxt else tail
        still = re.search(r'<img\b[^>]*\bdata-src=["\']([^"\']+)', chunk)
        beats = re.findall(r'\bdata-beat=["\']([^"\']+)', chunk)
        chapters.append((m.group(1), beats, still.group(1) if still else None))
    nav = re.findall(r'<a\b[^>]*\bdata-go=["\']([^"\']+)', body)
    fins = set(re.findall(r'\bdata-fin=["\']([^"\']+)', body))
    destinations = Destinations()
    destinations.feed(body)
    return section.group(1), chapters, nav, fins, destinations.valid()


def decode_move(path, entries, desc, width, height):
    """Decode an AVCC move as Annex B and check every frame without writing RGB to disk."""
    raw = path.read_bytes()
    # avcC: SPS/PPS are enough to decode each independently-keyed move.
    if len(desc) < 7 or desc[0] != 1:
        return "unsupported avcC description"
    # configurationVersion/profile/compatibility/level, then lengthSizeMinusOne
    # and numOfSequenceParameterSets (ISO/IEC 14496-15).
    nal_length = (desc[4] & 3) + 1
    if nal_length != 4:
        return f"unsupported AVCC NAL length size {nal_length}"
    p = 6
    sps = []
    for _ in range(desc[5] & 31):
        if p + 2 > len(desc):
            return "truncated SPS length"
        n = int.from_bytes(desc[p : p + 2], "big")
        p += 2
        if not n or p + n > len(desc):
            return "truncated SPS"
        sps.append(desc[p : p + n])
        p += n
    if p >= len(desc):
        return "missing PPS count"
    pps_count = desc[p]
    p += 1
    pps = []
    for _ in range(pps_count):
        if p + 2 > len(desc):
            return "truncated PPS length"
        n = int.from_bytes(desc[p : p + 2], "big")
        p += 2
        if not n or p + n > len(desc):
            return "truncated PPS"
        pps.append(desc[p : p + n])
        p += n
    if not sps or not pps:
        return "missing SPS or PPS"
    out = bytearray()
    at = 0
    for size, _, key in entries:
        packet = raw[at : at + size]
        at += size
        if key:
            for nal in sps + pps:
                out += b"\0\0\0\1" + nal
        q = 0
        while q + nal_length <= len(packet):
            n = int.from_bytes(packet[q : q + nal_length], "big")
            q += nal_length
            if n <= 0 or q + n > len(packet):
                return "bad AVCC NAL length"
            out += b"\0\0\0\1" + packet[q : q + n]
            q += n
        if q != len(packet):
            return "truncated AVCC NAL length"
    # framecrc reports the native dimensions and one record per decoded
    # picture. Keep the packet order and use passthrough to avoid padding.
    r = subprocess.run(
        [
            "ffmpeg",
            "-v",
            "error",
            "-threads",
            "2",
            "-f",
            "h264",
            "-i",
            "pipe:0",
            "-threads",
            "2",
            "-fps_mode",
            "passthrough",
            "-f",
            "framecrc",
            "pipe:1",
        ],
        input=out,
        capture_output=True,
    )
    stderr = r.stderr.decode(errors="replace").strip()
    if r.returncode or stderr:
        return stderr or f"ffmpeg exit {r.returncode}"
    lines = r.stdout.decode(errors="replace").splitlines()
    dimensions = [line.split(":", 1)[-1].strip() for line in lines if line.startswith("#dimensions ")]
    if dimensions != [f"{width}x{height}"]:
        return f"decoded dimensions {dimensions}, expected {width}x{height}"
    records = [line for line in lines if line and not line.startswith("#")]
    if any(len(line.split(",")) < 6 for line in records):
        return "malformed framecrc output"
    if len(records) != len(entries):
        return f"decoded {len(records)} frames, expected {len(entries)}"
    return None


def check(product, decode=False):
    errors = []
    base = ROOT / "3d" / "scroll" / f"{product}-story"
    story_path = base / "story.json"
    page = ROOT / f"{product}.html"
    if not story_path.is_file() or not page.is_file():
        return [f"{product}: missing story or product HTML"]
    story = json.loads(story_path.read_text(encoding="utf-8"))
    html = page_data(page)
    if not html:
        return [f"{product}: no scrolly section in {page.name}"]
    story_id, html_ch, nav, fins, skip_ok = html
    if not skip_ok:
        fail(errors, product, "Skip must lead to a single focusable end marker")
    if nav != [ch["id"] for ch in story["chapters"]]:
        fail(errors, product, "chapter links are missing or out of order")
    if story_id != f"{product}-story":
        fail(errors, product, f"HTML data-scrolly is {story_id!r}")
    if len(html_ch) != len(story["chapters"]):
        fail(errors, product, f"HTML has {len(html_ch)} chapters, story has {len(story['chapters'])}")
    stops = []
    off = 0
    for i, c in enumerate(story["chapters"]):
        frames = int(c["frames"])
        poster = int(c.get("still", -1))
        if not 0 <= poster < frames:
            fail(errors, f"{product}/{c['id']}", f"poster index {poster} outside 0..{frames - 1}")
        for beat, frame in c["stops"]:
            frame = int(frame)
            if not 0 <= frame < frames:
                fail(errors, f"{product}/{c['id']}", f"stop {beat!r} frame {frame} outside 0..{frames - 1}")
        if c.get("finishes"):
            for marker in c["finishes"]:
                if (
                    len(marker) < 3
                    or any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in marker[1:3])
                    or not (0 <= marker[1] <= marker[2] < frames)
                ):
                    fail(errors, f"{product}/{c['id']}", f"finish marker {marker!r} is outside chapter frames")
        stops.extend((i, beat, int(frame), off + int(frame)) for beat, frame in c["stops"])
        off += frames
        if i < len(html_ch):
            hid, beats, static = html_ch[i]
            if hid != c["id"]:
                fail(errors, product, f"chapter {i}: HTML {hid!r}, story {c['id']!r}")
            missing = [b for b, _ in c["stops"] if b not in beats]
            if missing:
                fail(errors, f"{product}/{c['id']}", f"stop beats absent from HTML: {', '.join(missing)}")
            static_path = rooted_asset(static) if static else None
            if static and (static_path is None or not static_path.is_file()):
                fail(errors, f"{product}/{c['id']}", f"missing or unsafe fallback {static}")
            elif static:
                size = webp_size(static_path)
                if size != (1600, 900):
                    fail(errors, f"{product}/{c['id']}", f"fallback is {size}, expected 1600x900")
        poster_path = base / c["folder"] / "still.webp"
        poster_size = webp_size(poster_path) if poster_path.is_file() else "missing"
        if poster_size != (1600, 900):
            fail(errors, f"{product}/{c['id']}", f"chapter poster is {poster_size}, expected 1600x900")
    for i, left in enumerate(stops[:-1]):
        right = stops[i + 1]
        if right[3] < left[3]:
            fail(errors, product, f"stops regress at {i}: {left[3]} then {right[3]}")
        elif right[3] == left[3] and not (product == "tula" and i == len(stops) - 2):
            fail(errors, product, f"duplicate stop offset at {i} (only Tulā's final repeat is allowed)")
    if story.get("secs") is not None and len(story["secs"]) != len(stops) - 1:
        fail(errors, product, f"secs has {len(story['secs'])}, expected {len(stops) - 1}")
    for i, seconds in enumerate(story.get("secs", [])):
        if not isinstance(seconds, (int, float)) or seconds <= 0:
            fail(errors, product, f"secs[{i}] is not positive")
    for mode, expected_size in (("d", (1600, 900)), ("m", (644, 862))):
        out = base / mode
        try:
            index = json.loads((out / "index.json").read_text(encoding="utf-8"))
        except Exception as exc:
            fail(errors, f"{product}/{mode}", f"cannot read index.json: {exc}")
            continue
        if (index.get("w"), index.get("h")) != expected_size:
            fail(
                errors,
                f"{product}/{mode}",
                f"index size {(index.get('w'), index.get('h'))}, expected {expected_size}",
            )
        try:
            desc = base64.b64decode(index["desc"], validate=True)
        except Exception as exc:
            fail(errors, f"{product}/{mode}", f"invalid codec description: {exc}")
            desc = b""
        moves = index.get("moves", [])
        if not isinstance(moves, list):
            fail(errors, f"{product}/{mode}", "moves must be an array")
            moves = []
        if len(moves) != len(stops) - 1:
            fail(errors, f"{product}/{mode}", f"{len(moves)} moves, expected {len(stops) - 1}")
        for i in range(len(stops) - 1):
            # Adjacent stops may intentionally point at the same picture (Tulā
            # repeats its final frame); that transition has no moving packets.
            want = max(0, stops[i + 1][3] - stops[i][3] - 1)
            entries = moves[i] if i < len(moves) else []
            if not isinstance(entries, list):
                fail(errors, f"{product}/{mode}/m{i:02}", "move entries must be an array")
                entries = []
            valid_entries = []
            for e in entries:
                valid = (
                    isinstance(e, list)
                    and len(e) == 3
                    and isinstance(e[0], int)
                    and not isinstance(e[0], bool)
                    and e[0] > 0
                    and isinstance(e[1], int)
                    and not isinstance(e[1], bool)
                    and e[1] >= 0
                    and isinstance(e[2], int)
                    and not isinstance(e[2], bool)
                    and e[2] in (0, 1)
                )
                if valid:
                    valid_entries.append(e)
                else:
                    fail(errors, f"{product}/{mode}/m{i:02}", f"invalid packet entry shape {e!r}")
            places = [e[1] for e in valid_entries]
            if len(entries) != want:
                fail(errors, f"{product}/{mode}/m{i:02}", f"index has {len(entries)} packets, expected {want}")
            if sorted(places) != list(range(want)):
                fail(errors, f"{product}/{mode}/m{i:02}", "packet places are not a permutation of pictures")
            keys = [p for p, e in enumerate(entries) if e in valid_entries and e[2]]
            if want and (not keys or keys != list(range(0, want, 12))):
                fail(
                    errors, f"{product}/{mode}/m{i:02}", f"key groups {keys}, expected {list(range(0, want, 12))}"
                )
            move_file = out / f"m{i:02}.bin"
            if want and not move_file.is_file():
                fail(errors, f"{product}/{mode}/m{i:02}", "missing packet file")
            elif (
                move_file.is_file()
                and len(valid_entries) == len(entries)
                and sum(int(e[0]) for e in entries) != move_file.stat().st_size
            ):
                fail(errors, f"{product}/{mode}/m{i:02}", "packet byte sizes do not equal file size")
            if decode and want and move_file.is_file() and not errors:
                problem = decode_move(move_file, entries, desc, index["w"], index["h"])
                if problem:
                    fail(errors, f"{product}/{mode}/m{i:02}", f"decode failed: {problem}")
        for i, (_, _, _, g) in enumerate(stops):
            still = out / f"s{i:02}.webp"
            if not still.is_file():
                fail(errors, f"{product}/{mode}", f"missing s{i:02}.webp")
            elif webp_size(still) not in (None, expected_size):
                fail(
                    errors, f"{product}/{mode}/s{i:02}", f"dimensions {webp_size(still)}, expected {expected_size}"
                )
    # Finish markers are a useful HTML/story cross-check, including Tulā's repeated m6 beat.
    for item in story["chapters"]:
        for name, *_ in item.get("finishes", []):
            if name not in fins:
                fail(errors, f"{product}/{item['id']}", f"finish marker {name!r} absent from HTML")
    return errors


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument(
        "products", nargs="*", help="product names, HTML files, or story directories (default: all ten)"
    )
    ap.add_argument("--decode", action="store_true", help="also decode every H.264 move with FFmpeg")
    args = ap.parse_args()
    names = args.products or list(PRODUCTS)
    normalized = []
    unknown = 0
    for value in names:
        p = Path(value)
        name = p.stem if p.suffix == ".html" else p.name
        name = re.sub(r"-story$", "", name)
        if name not in PRODUCTS:
            print(f"FAIL {value}: unknown product")
            unknown += 1
            continue
        normalized.append(name)
    total = unknown
    for name in normalized:
        errors = check(name, args.decode)
        total += len(errors)
        print(f"FAIL {name}:\n  " + "\n  ".join(errors) if errors else f"OK   {name}")
    print(f"checked {len(normalized)} product(s), {total} issue(s)")
    return 1 if total else 0


if __name__ == "__main__":
    raise SystemExit(main())
