"""Ākāśa and Shunya measurement plots from the installed clean plug-ins (E:/VST3), for img/meas and meas.json.

Each unit is measured on one factory preset, set through the plug-in's own saved state as its editor loads it (akasa-clean
web/out/<product>_presets.json, web/build.sh --dump). Then Mix 100 %, Input 0 dB, Auto Gain off, and a -6 dBFS single-sample
impulse, 10 s render at 48 kHz, latency removed by pedalboard.
    python tools/make_reverb_plots.py            # renders, writes the PNG + WebP plots and the akasa / shunya entries of meas.json
One plug-in process at a time, BelowNormal priority. Light load (a few seconds per unit).
"""
import json, os, sys
import numpy as np
from scipy.signal import butter, sosfiltfilt
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
from PIL import Image
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

SR = 48000
W = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AKASA_WEB = "D:/AI/akasa-clean/web"
sys.path.insert(0, os.path.join(AKASA_WEB, "tools"))
import juce_state as js

OCT = [125, 250, 500, 1000, 2000, 4000, 8000]
UNITS = {
    # unit label, factory preset (the plug-in's menu name)
    "akasa": [("Kundala", "Creative / Classic Spring (Kundala)"), ("Megha", "Halls / Vintage Hall (Megha)"),
              ("Vayu", "Creative / Synth Wash (Vayu)"), ("Guha", "Rooms / 80s Live Room (Guha)"),
              ("Dvaya", "Halls / Dual Rack Hall (Dvaya)"), ("Valuka", "Halls / Early Digital Hall (Valuka)"),
              ("Adi", "Rooms / Grainy Live Room (Adi)"), ("Mridu", "Halls / Smooth Hall (Mridu)")],
    # Chakra is an echo, not a reverb: no reverb time to read, so it is left out of Shunya's plots
    "shunya": [("Mandapa", "Halls / Concert Hall (Mandapa)"), ("Vistara", "Halls / Concert Hall (Vistara)"),
               ("Taranga", "Halls / Studio Hall (Taranga)"), ("Kosha", "Chambers / Live Chamber (Kosha)"),
               ("Dhvani", "Halls / Glass Hall (Dhvani)"), ("Chatur", "Halls / Ducked Hall (Chatur)"),
               ("Mridu", "Halls / Smooth Hall (Mridu)")],
}
DETAIL = {"akasa": ("Megha", "megha"), "shunya": ("Vistara", "vistara")}      # the unit with its own decay-per-octave plot
WORDS = {7: "seven", 8: "eight"}
NAME = {"akasa": "Ākāśa", "shunya": "Shunya"}
COLS = ["#5eead4", "#f5a742", "#f0507a", "#7aa2f7", "#c4a7f5", "#e8e86a", "#9ece6a", "#ff9e64"]
BG, FG, DIM, GRID = "#0b0b0f", "#e6e6e6", "#8a8a96", "#25252d"
SETTINGS = "factory preset · mix 100 %, input 0 dB, auto gain off · −6 dBFS impulse, 10 s, 48 kHz"


def render(prod):
    from pedalboard import load_plugin
    nm = "Akasa" if prod == "akasa" else "Shunya"
    p = load_plugin(f"E:/VST3/{nm}.vst3/Contents/x86_64-win/{nm}.vst3")
    d = json.load(open(os.path.join(AKASA_WEB, "out", f"{prod}_presets.json"), encoding="utf-8"))
    fresh = p.raw_state
    x = np.zeros((2, 10 * SR), np.float32); x[:, 0] = 10 ** (-6 / 20)
    noise = (np.random.default_rng(0).standard_normal((2, SR)) * 0.05).astype(np.float32)
    irs = {}
    for unit, preset in UNITS[prod]:
        v = dict(next(b for b in d["bank"] if b["name"] == preset)["values"])
        v.update(mix=100.0, input=0.0, autoGain=0.0)
        props = {k: d["units"][int(v[u])] for k, u in (("earlyUnitId", "e_unit"), ("midUnitId", "m_unit"), ("unitId", "unit"))}
        assert props["unitId"] == unit.lower(), (unit, props)
        p.raw_state = fresh
        p.raw_state = js.with_xml(fresh, js.set_values(js.state_xml(fresh), v, props))
        p.process(noise, SR, reset=True)            # every engine built (Mandapa's bodies load on a worker)
        y = p.process(x, SR, reset=True).astype(np.float64)
        assert np.all(np.isfinite(y)) and np.abs(y[:, SR:]).max() > 1e-6, f"{unit}: no tail"
        irs[unit] = y
        print(prod, unit, "peak", round(20 * np.log10(np.abs(y).max()), 1), "dB", flush=True)
    return irs


def edc_db(h):
    """Schroeder backward integral in dB, cut where the band reaches its noise floor (the last second's level + 3 dB)."""
    e = h ** 2
    floor = e[-SR:].mean()
    env = np.convolve(e, np.ones(2400) / 2400, "same")        # 50 ms
    pk = int(np.argmax(env))
    below = np.nonzero(env[pk:] < floor * 2)[0]                 # the first time the decay reaches the floor (+3 dB)
    end = pk + int(below[0]) if len(below) else len(e)
    s = np.cumsum(e[:end][::-1])[::-1]
    return 10 * np.log10(s / s[0] + 1e-30)


def band(y, fc):
    sos = butter(4, [fc / np.sqrt(2), min(fc * np.sqrt(2), 0.45 * SR)], "bandpass", fs=SR, output="sos")
    return sosfiltfilt(sos, y, axis=-1)


def t20(y, fc):
    """T20 (fit −5 to −25 dB, extrapolated to 60 dB), mean of left and right; None where the band never falls 25 dB."""
    out = []
    for ch in y:
        c = edc_db(band(ch, fc))
        i5, i25 = np.argmax(c <= -5), np.argmax(c <= -25)
        if c.min() > -25 or i25 <= i5: return None
        t = np.arange(i5, i25) / SR
        k = np.polyfit(t, c[i5:i25], 1)[0]
        out.append(-60 / k)
    return float(np.mean(out))


def style(ax, fig, title, sub):
    fig.patch.set_facecolor(BG); ax.set_facecolor(BG)
    for s in ax.spines.values(): s.set_color(GRID)
    ax.tick_params(colors=DIM); ax.xaxis.label.set_color(FG); ax.yaxis.label.set_color(FG)
    ax.grid(True, color=GRID, lw=0.8)
    fig.text(0.07, 0.93, title, color=FG, fontsize=15, family="monospace")
    import textwrap
    fig.text(0.07, 0.895, "\n".join(textwrap.wrap(sub, 128)), color=DIM, fontsize=9.5, family="monospace", va="top")


def save(fig, name):
    d = os.path.join(W, "img", "meas"); path = os.path.join(d, name + ".png")
    fig.savefig(path, dpi=100, facecolor=BG); plt.close(fig)
    Image.open(path).save(os.path.join(d, name + ".webp"), "WEBP", lossless=True)
    return f"img/meas/{name}.webp"


def plots(prod, irs):
    font = {"family": "monospace"}
    out = []
    # 1. reverb time per octave, every unit
    fig, ax = plt.subplots(figsize=(12, 6.75)); fig.subplots_adjust(left=0.07, right=0.97, top=0.82, bottom=0.1)
    rt = {}
    for (unit, preset), col in zip(UNITS[prod], COLS):
        vals = [t20(irs[unit], f) for f in OCT]; rt[unit] = vals
        ax.plot(range(len(OCT)), [np.nan if v is None else v for v in vals], "-o", color=col, ms=4, lw=1.4,
                label=f"{unit} · {preset.split(' / ')[1].replace(f' ({unit})', '')}")
    ax.set_xticks(range(len(OCT))); ax.set_xticklabels(["125", "250", "500", "1k", "2k", "4k", "8k"])
    ax.set_xlabel("Octave band centre (Hz)", **font); ax.set_ylabel("RT60 (s)", **font); ax.set_ylim(bottom=0)
    leg = ax.legend(facecolor=BG, edgecolor=GRID, prop=font, fontsize=9)
    for t in leg.get_texts(): t.set_color(FG)
    style(ax, fig, f"{NAME[prod]} · reverb time per octave across units",
          f"T20 (fit −5..−25 dB of the Schroeder curve, to 60 dB) per octave · {SETTINGS}")
    n = len(UNITS[prod])
    out.append({"src": save(fig, f"{prod}_rt60_per_octave"), "title": f"{WORDS[n].capitalize()} units, {WORDS[n]} decays",
                "caption": "Reverb time per octave for every unit, measured on the finished build." + (" Chakra is an echo, so it has no reverb time and is left out." if prod == "shunya" else ""),
                "settings": f"One factory preset per unit (named in the plot) · {SETTINGS} · T20 per octave"})
    # 2. wet response per unit (1/3-octave, level matched at 1 kHz)
    fig, ax = plt.subplots(figsize=(12, 6.75)); fig.subplots_adjust(left=0.07, right=0.97, top=0.82, bottom=0.1)
    f = np.fft.rfftfreq(10 * SR, 1 / SR)
    cs = 1000 * 2 ** (np.arange(-17, 15) / 3)
    for (unit, _), col in zip(UNITS[prod], COLS):
        P = (np.abs(np.fft.rfft(irs[unit], axis=-1)) ** 2).mean(axis=0)
        lv = np.array([10 * np.log10(P[(f >= c / 2 ** (1 / 6)) & (f < c * 2 ** (1 / 6))].mean() + 1e-30) for c in cs])
        lv -= lv[np.argmin(np.abs(cs - 1000))]
        ax.semilogx(cs, lv, color=col, lw=1.4, label=unit)
    ax.set_xlim(25, 20000); ax.set_ylim(-36, 12)
    ax.set_xlabel("Frequency (Hz)", **font); ax.set_ylabel("Wet level re 1 kHz (dB)", **font)
    leg = ax.legend(facecolor=BG, edgecolor=GRID, prop=font, fontsize=9, ncol=2)
    for t in leg.get_texts(): t.set_color(FG)
    style(ax, fig, f"{NAME[prod]} · wet response per unit", f"Power spectrum of the whole response, 1/3 octave, 0 dB at 1 kHz · {SETTINGS}")
    out.append({"src": save(fig, f"{prod}_wet_response_per_unit"), "title": "Each unit\u2019s colour" if prod == "akasa" else "Wet response per unit",
                "caption": "The wet spectrum of every unit: where each one is bright, dark or full." if prod == "akasa"
                           else "No tone stage of its own: what you see is each space\u2019s air, its highs fading like a real room.",
                "settings": f"One factory preset per unit · {SETTINGS} · 1/3-octave, level matched at 1 kHz"})
    # 3. decay per octave of one unit
    unit, slug = DETAIL[prod]; preset = dict(UNITS[prod])[unit]
    fig, ax = plt.subplots(figsize=(12, 6.75)); fig.subplots_adjust(left=0.07, right=0.97, top=0.82, bottom=0.1)
    for fc, col in zip(OCT, COLS):
        c = edc_db(band(irs[unit][0], fc))
        t = np.arange(len(c)) / SR
        ax.plot(t, c, color=col, lw=1.4, label=f"{fc // 1000}k" if fc >= 1000 else str(fc))
    ax.set_xlim(0, 6); ax.set_ylim(-70, 2)
    ax.set_xlabel("Time (s)", **font); ax.set_ylabel("Energy left (dB)", **font)
    leg = ax.legend(title="Octave (Hz)", facecolor=BG, edgecolor=GRID, prop=font, fontsize=9)
    leg.get_title().set_color(FG)
    for t in leg.get_texts(): t.set_color(FG)
    style(ax, fig, f"{NAME[prod]} · {unit}: decay per octave", f"Schroeder decay of the left channel per octave · {preset} · {SETTINGS}")
    lo, hi = rt[unit][1], rt[unit][5]
    cap = (f"The highs die away faster than the lows, as in a real hall: about {lo:.1f} s at 250 Hz against {hi:.1f} s at 4 kHz."
           if lo and hi and hi < lo else "How long each band lasts.")
    out.append({"src": save(fig, f"{prod}_{slug}_decay_per_octave"), "title": f"{unit}: decay per octave", "caption": cap,
                "settings": f"{preset} · {SETTINGS}"})
    return out, rt


if __name__ == "__main__":
    meas = json.load(open(os.path.join(W, "meas.json"), encoding="utf-8"))
    for prod in ("akasa", "shunya"):
        irs = render(prod)
        meas[prod], rt = plots(prod, irs)
        for u, v in rt.items(): print(prod, u, [None if x is None else round(x, 2) for x in v])
    json.dump(meas, open(os.path.join(W, "meas.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("ok")
