"""Map a photographed insert to the clock used by the production camera and grade."""

import numpy as np


def source_frame(slug, chapter, f):
    curves = {
        # Settle in front of the extended-range leaf before it grows.
        ("samya", "more"): ([14, 34, 53, 69, 85], [14, 28, 42, 42, 58]),
    }
    key = (slug, chapter)
    if key not in curves:
        return f
    return float(np.interp(f, *curves[key]))
