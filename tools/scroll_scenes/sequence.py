"""Shot lists for the ten scroll stories. Frame ranges include both ends.

Each cut supplies the new stop positions, the static poster and a sequence of
takes. A bare numeric range keeps frames from that chapter's original master.
Named takes are graded PNGs from the scene scripts in this directory.
"""

from dataclasses import dataclass


@dataclass(frozen=True)
class Cut:
    stops: tuple[int, ...]
    poster: int
    takes: str


CUTS = {
    "spanda": {
        "build": Cut((0, 30, 74, 92), 92, "0-14 desk:15-92"),
        "seven": Cut((16, 32), 32, "release:0-15 16-32"),
        "talk": Cut((41, 84, 121), 121, "canal:0-121"),
        "more": Cut((16, 32, 68, 106), 106, "junction:0-15 16-32 cartridges:33-106"),
        "end": Cut((44, 65), 44, "recipe:0-65"),
    },
    "usma": {
        "home": Cut((0, 34), 34, "0-34 approach:35-48"),
        "drops": Cut((0, 20, 40), 40, "crowns:0-40 fall:41-54"),
        "family": Cut((0, 20, 44), 44, "0-20 shower:21-44"),
        "cleanlow": Cut((36,), 36, "under:0-36"),
        "engine": Cut((14,), 14, "timbre:0-20 21-28"),
    },
    "agni": {
        "more": Cut((18, 74, 120, 162, 182, 200, 218, 236), 120, "0-18 furnace:19-181 90-144"),
    },
    "lahari": {
        "more": Cut((18, 66, 96), 66, "0-18 swirl:19-95 54"),
        "more2": Cut((30, 66), 66, "wakes:0-66"),
        "end": Cut((18, 36), 36, "wakes:66-83 18-36"),
    },
    "shunya": {
        "chakra": Cut((56, 86, 107), 56, "tape:0-106 54"),
        "gain": Cut((18, 51), 51, "0-18 suspend:19-51"),
        "beta": Cut((18,), 18, "suspend:51-68 18"),
    },
    "samya": {
        "frost": Cut((34, 50, 62), 62, "0-42 frost:43-62"),
        "sides": Cut((18, 32), 18, "melt:0-8 9-32"),
        "more": Cut((14, 34, 69, 85, 101, 125), 69, "0-14 fronds:15-84 58-98"),
    },
    "galana": {
        # The wider lens for all 22 patterns is part of the approach.
        # Blend from the preceding camera before any of the ridges lift.
        "filters": Cut((44, 114), 114, "0 profile:1-114"),
        "drummer": Cut((15,), 15, "settle:0-14 15"),
        "grit": Cut((15, 62), 62, "0-15 keyboard:16-62"),
        "beta": Cut((15, 31), 31, "recede:0-14 15-31"),
    },
    "akasa": {
        "eight": Cut((30, 48, 66, 84), 30, "0 bloom:1-47 36-72"),
        "more": Cut((18, 34, 60, 80), 60, "0-34 steps:35-79 66"),
        "rest": Cut((16, 40, 62), 40, "0-16 pair:17-61 50"),
    },
    "laya": {
        "colour": Cut((32,), 32, "0 gold:1-46 19"),
        "out": Cut((24, 44, 68), 68, "0-24 prints:25-68"),
        "more": Cut((12, 31, 69, 88), 69, "0-35 wisps:36-81 63-69"),
    },
    "tula": {
        "more": Cut(
            (13, 31, 53, 83, 120, 154, 216, 256, 296, 336, 376, 384, 384),
            120,
            "0-83 strings:84-168 cases:1-208 cases:208*8",
        ),
    },
}


def frames(cut):
    for part in cut.takes.split():
        name, _, span = part.rpartition(":")
        interval, _, count = span.partition("*")
        first, _, last = interval.partition("-")
        if int(last or first) < int(first) or int(count or 1) < 1:
            raise ValueError(part)
        for _ in range(int(count or 1)):
            for index in range(int(first), int(last or first) + 1):
                yield name, index


def retime(slug, story):
    """Move beat boundaries without changing any HTML beat or finish IDs."""
    changes = CUTS[slug]
    if changes.keys() - {ch["id"] for ch in story["chapters"]}:
        raise ValueError(f"{slug}: unknown chapter")
    for chapter in story["chapters"]:
        if cut := changes.get(chapter["id"]):
            length = sum(1 for _ in frames(cut))
            if (
                sorted(cut.stops) != list(cut.stops)
                or min(cut.stops) < 0
                or max(cut.stops) >= length
                or not 0 <= cut.poster < length
            ):
                raise ValueError(f"{slug} {chapter['id']}: stop outside cut")
            for beat, pos in zip(chapter["stops"], cut.stops, strict=True):
                beat[1] = pos
            chapter.update(frames=length, still=cut.poster)
    if slug == "tula":
        more = next(chapter for chapter in story["chapters"] if chapter["id"] == "more")
        for finish, span in zip(
            more["finishes"], [(168, 168), (196, 216), (236, 256), (276, 296), (316, 336), (356, 376)], strict=True
        ):
            finish[1:] = span
        story["secs"][16:19] = [1.68, 1.55, 2.6]
    story["v"] += 1
