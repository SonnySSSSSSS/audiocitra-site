"""Render dry/processed audition pairs for the product website.

Usage:  python render_auditions.py            # all plugins, one subprocess per plugin
        python render_auditions.py --plugin Agni [--smoke]
        python render_auditions.py --finish-only

Each plugin renders in its own BelowNormal subprocess with a timeout (one plugin process at a time).
Pairs are loudness-matched (integrated LUFS, pyloudnorm), true peak capped at -1 dBTP, dry ~-16 LUFS.
"""
import os, sys, json, subprocess, argparse
import numpy as np, soundfile as sf
try:
    import psutil; psutil.Process().nice(psutil.BELOW_NORMAL_PRIORITY_CLASS)
except Exception:
    pass

SR = 48000
HERE = os.path.dirname(os.path.abspath(__file__))
STEMS = r"D:\AI\_archive\Spanda_Audition_Stems"
TMP = os.path.join(HERE, "_tmp")
AUDIO = os.path.join(os.path.dirname(HERE), "audio")
TARGET = -16.0
TP_CAP = -1.0
PACKS = "F:/Samples/Samples/packs/"
# sources outside STEMS (the owner's Splice packs, lossless; the same files as the try-it guitar samples, make_tryit_samples.py)
STEM_PATHS = {
 "Guitar - Chords.wav": PACKS + "Universal Pop and Vocals/Audentity_Records_-_Universal_Pop_&_Vocals_repack/loops/Instrumental_Loops/guitar_loops/AU_UPV_Answer_Guitar_Loop_98_Gmaj_Dry.wav",
 "Guitar - Line.wav": PACKS + "Guitar Addict/Guitar_Addict_-_Zenhiser/GUITARADDICT_-_Guitar_Lines_-_Dry/058_Guitar_Line__Dry__Amajor_128bpm_-_GUITARADDICT_Zenhiser.wav",
}
CC_BY_DRUMS = ('"Chill Groove Multitrack Drums" by boxboy333 (ccmixter.org/files/boxboy333/41488), CC BY 3.0')

# id, title, stem, clip length s, tail s, settings, summary, credit
CLIPS = {
 "Spanda": [
  ("spanda-1", "Vocal · console + compressor + EQ", "Vocal - Female (dry).wav", 12, 0,
   dict(console_active=True, console_flavor="Signature",
        compressor=True, comp_voicing="VCA", comp_vca_voicing="Smooth", comp_threshold_db=-26.0, comp_ratio=3.0,
        comp_knee_db=6.0, comp_attack_ms=8.0, comp_release_ms=150.0, comp_auto_makeup=True,
        eq=True, eq_voicing="Digital", eq_hpf_mode="Precision", eq_hpf_frequency_hz=90.0,
        eq_low_mid_freq_hz=300.0, eq_low_mid_gain_db=-2.5, eq_high_mid_freq_hz=3000.0, eq_high_mid_gain_db=2.0,
        eq_high_freq_hz=10000.0, eq_high_gain_db=3.0),
   "Spanda EQ (90 Hz high-pass, -2.5 dB at 300 Hz, +2 dB at 3 kHz, +3 dB air shelf at 10 kHz), Dynamics (VCA Smooth, 3:1, -26 dB threshold, 8 ms / 150 ms, auto makeup) and Console (Signature)", None),
  ("spanda-2", "Drums · Dynamics + Limiter", "Drums - Electronic.wav", 12, 0,
   dict(compressor=True, comp_voicing="FET", fet_mode="Balanced", comp_threshold_db=-22.0, comp_ratio=4.0,
        comp_attack_ms=20.0, comp_release_ms=80.0, comp_auto_makeup=True,
        limiter=True, limiter_mode="Transient", limiter_threshold_db=-6.0, limiter_ceiling_dbtp=-1.0),
   "Dynamics (FET, Balanced, 4:1, -22 dB threshold, 20 ms attack, 80 ms release) into Limiter (Transient mode, 6 dB drive, -1 dBTP ceiling)", None),
  ("spanda-3", "Full mix · bus chain", "Full Mix.wav", 13, 0,
   dict(console_active=True, console_flavor="Signature", tape_active=True, tape_drive_db=2.0,
        compressor=True, comp_voicing="VCA", comp_vca_voicing="BUS SNAP", comp_threshold_db=-20.0, comp_ratio=2.0,
        comp_attack_ms=30.0, comp_release_ms=300.0, comp_auto_makeup=True,
        eq=True, eq_voicing="Digital", eq_low_freq_hz=80.0, eq_low_gain_db=1.5, eq_high_freq_hz=12000.0, eq_high_gain_db=1.5,
        limiter=True, limiter_mode="Smooth", limiter_threshold_db=-3.0, limiter_ceiling_dbtp=-1.0),
   "Bus chain: Console (Signature), Tape (+2 dB drive), Dynamics (VCA Bus Snap, 2:1, 30 ms / 300 ms), EQ (+1.5 dB low and high shelves), Limiter (Smooth, 3 dB, -1 dBTP)", None),
 ],
 "Galana": [
  ("galana-1", "Pad · moving filter", "Pad - Warm.wav", 12, 2,
   dict(filter_type="Drive", filter_mode="LP 24", cutoff=900.0, resonance=70.0, drive=3.0, env_amount=0.0,
        lfo_depth=36.0, lfo_rate="1 bar", lfo_shape="Sine", chorus_mix=30.0, delay_mix=15.0),
   "Drive filter, LP 24, 900 Hz cutoff, resonance 70, movement LFO (sine, 1 bar, depth 36), chorus 30 %, delay 15 %", None),
  ("galana-2", "Drums · Comb +", "Drums - Electronic.wav", 12, 0,
   dict(filter_type="Comb +", cutoff=420.0, resonance=85.0, drive=0.0, filter_mix=60.0, env_amount=20.0,
        chorus_on=False, delay_on=False),
   "Comb + filter at 420 Hz, resonance 85, envelope 20, filter mix 60 %, chorus and delay off", None),
  ("galana-3", "Bass · resonant ladder LP", "Bass - Saw.wav", 12, 0,
   dict(filter_type="Ladder", filter_mode="LP 24", cutoff=350.0, resonance=95.0, drive=6.0, env_amount=40.0,
        env_decay=220.0, lfo_depth=0.0, chorus_on=False, delay_on=False),
   "Ladder filter, LP 24, 350 Hz cutoff, resonance 95, +6 dB drive, envelope 40 with 220 ms decay, chorus and delay off", None),
 ],
 "Agni": [
  # Agni's current build (Transient routing, the Lab) is not installed yet: AUDITION_VST_AGNI points at a VST3 built from Agni main.
  ("agni-4", "Guitar · Overdrive pedal", "Guitar - Chords.wav", 9, 0,
   dict(a_on=True, a_pedal_model="Overdrive", a_pedal_drive=6.5, a_pedal_tone=6.0, a_pedal_level=5.0, b_on=False, nam_on=False, cab_on=False, mix=100.0),
   "Engine A as the Overdrive pedal, Drive 6.5, Tone 6, Level 5; Engine B, capture and cab off", None),
  ("agni-5", "Guitar · Transient routing", "Guitar - Line.wav", 8, 0,
   dict(a_on=True, a_shape="Hard", a_drive_db=20.0, b_on=True, b_shape="Tube", b_drive_db=10.0, routing="Transient", nam_on=False, cab_on=False, mix=100.0),
   "Transient routing: Engine A Hard at 20 dB drive on the pick attack, Engine B Tube at 10 dB on the sustain; capture and cab off", None),
  ("agni-1", "Bass · Tube", "Bass - Saw.wav", 12, 0,
   dict(a_on=True, a_shape="Tube", a_drive_db=18.0, a_post_lp_hz=9000.0, b_on=False, nam_on=False, cab_on=False, mix=100.0),
   "Engine A Tube shape, 18 dB drive, 9 kHz post low-pass; Engine B, capture and cab off", None),
  ("agni-2", "Drums · Germanium", "Drums - Electronic.wav", 12, 0,
   dict(a_on=True, a_shape="Germanium", a_drive_db=14.0, a_post_lp_hz=12000.0, b_on=False, nam_on=False, cab_on=False, mix=65.0),
   "Engine A Germanium shape, 14 dB drive, 12 kHz post low-pass, Mix 65 % (parallel); Engine B, capture and cab off", None),
  ("agni-3", "Synth lead · Rectify", "Lead - Synth.wav", 12, 0,
   dict(a_on=True, a_shape="Rectify", a_drive_db=10.0, a_post_lp_hz=10000.0, b_on=False, nam_on=False, cab_on=False, mix=60.0),
   "Engine A Rectify shape, 10 dB drive, 10 kHz post low-pass, Mix 60 % (parallel); Engine B, capture and cab off", None),
 ],
 "Akasa": [
  # Factory presets of the clean build (akasa-clean src/Presets.h), set through the plug-in's own saved state: preset_state() below
  # gives every parameter the value the editor's preset load gives it (akasa-clean web/out/akasa_presets.json, web/build.sh --dump;
  # null-tested against the plug-in). Mix is the clip's own; Input stays at its default, as a preset leaves it.
  ("akasa-1", "Vocal · Halls / Vintage Hall (Megha)", "Vocal - Song (a cappella).wav", 11, 2.5,
   dict(preset="Halls / Vintage Hall (Megha)", mix=25.0), "Factory preset Halls / Vintage Hall (Megha), mix 25 %", None),
  ("akasa-2", "Drums · Rooms / 80s Live Room (Guha)", "Drums - Acoustic (Groove).wav", 11, 2,
   dict(preset="Rooms / 80s Live Room (Guha)", mix=22.0), "Factory preset Rooms / 80s Live Room (Guha), mix 22 %", CC_BY_DRUMS),
  ("akasa-3", "Male vocal · Plates / Velvet Vocal Plate (Megha)", "Vocal - Male (lead).wav", 11, 2.5,
   dict(preset="Plates / Velvet Vocal Plate (Megha)", mix=25.0), "Factory preset Plates / Velvet Vocal Plate (Megha), mix 25 %",
   '"Growing" by mykleanthony (ccmixter.org/files/mykleanthony/29576), CC BY 3.0'),
  ("akasa-4", "Electric piano · Plates / Mid Bark Plate (Dvaya)", "Keys - Electric Piano.wav", 11, 2.5,
   dict(preset="Plates / Mid Bark Plate (Dvaya)", mix=28.0), "Factory preset Plates / Mid Bark Plate (Dvaya), mix 28 %", None),
  ("akasa-5", "Electronic drums · Rooms / 12-Bit Drum Box (Adi)", "Drums - Electronic.wav", 11, 1.5,
   dict(preset="Rooms / 12-Bit Drum Box (Adi)", mix=25.0), "Factory preset Rooms / 12-Bit Drum Box (Adi), mix 25 %", None),
  ("akasa-6", "Synth lead · Creative / Classic Spring (Kundala)", "Lead - Synth.wav", 11, 2.5,
   dict(preset="Creative / Classic Spring (Kundala)", mix=30.0), "Factory preset Creative / Classic Spring (Kundala), mix 30 %", None),
  ("akasa-7", "Pad · Creative / Synth Wash (Vayu)", "Pad - Warm.wav", 11, 3,
   dict(preset="Creative / Synth Wash (Vayu)", mix=35.0), "Factory preset Creative / Synth Wash (Vayu), mix 35 %", None),
  ("akasa-8", "Plucked arp · Creative / Shimmer Halo (Valuka)", "Pluck - Arp.wav", 11, 3,
   dict(preset="Creative / Shimmer Halo (Valuka)", mix=30.0), "Factory preset Creative / Shimmer Halo (Valuka), mix 30 %", None),
  ("akasa-9", "Vocal · Halls / Smooth Hall (Mridu)", "Vocal - Female (dry).wav", 11, 3,
   dict(preset="Halls / Smooth Hall (Mridu)", mix=25.0), "Factory preset Halls / Smooth Hall (Mridu), mix 25 %", None),
  ("akasa-10", "Drums · Layered / 80s Slam Into Plate", "Drums - Acoustic (Groove).wav", 11, 2,
   dict(preset="Layered / 80s Slam Into Plate", mix=22.0), "Factory preset Layered / 80s Slam Into Plate (three slots), mix 22 %", CC_BY_DRUMS),
 ],
 "Shunya": [
  ("shunya-1", "Vocal · Halls / Short Hall (Mandapa)", "Vocal - Female (dry).wav", 11, 2.5,
   dict(preset="Halls / Short Hall (Mandapa)", mix=25.0), "Factory preset Halls / Short Hall (Mandapa), mix 25 %", None),
  ("shunya-2", "Electric piano · Plates / Classic Plate (Vistara)", "Keys - Electric Piano.wav", 11, 2.5,
   dict(preset="Plates / Classic Plate (Vistara)", mix=25.0), "Factory preset Plates / Classic Plate (Vistara), mix 25 %", None),
 ],
 # Lahari: unit and program as the menus name them; Mix set, every other control at default
 "Lahari": [
  ("lahari-1", "Plucked arp · Nadi / Stream", "Pluck - Arp.wav", 12, 0, dict(unit="Nadi  Chorus", program=0, mix=50),
   "Nadi chorus, program Stream, mix 50 %, other controls at default", None),
  ("lahari-2", "Electric piano · Sarita / Ensemble I", "Keys - Electric Piano.wav", 12, 0, dict(unit="Sarita  Chorus", program=0, mix=50),
   "Sarita chorus, program Ensemble I, mix 50 %, other controls at default", None),
  ("lahari-3", "Pad · Vrinda / Octet", "Pad - Warm.wav", 12, 0, dict(unit="Vrinda  Ensemble", program=0, mix=50),
   "Vrinda ensemble, program Octet, mix 50 %, other controls at default", None),
  ("lahari-4", "Vocal · Yugala / Shimmer I", "Vocal - Female (dry).wav", 12, 0, dict(unit="Yugala  Celeste", program=0, mix=35),
   "Yugala celeste, program Shimmer I, mix 35 %, other controls at default", None),
  ("lahari-5", "Synth lead · Bhramara / Sweep I", "Lead - Synth.wav", 12, 0, dict(unit="Bhramara  Flanger", program=0, feedback=40, mix=50),
   "Bhramara flanger, program Sweep I, feedback +40, mix 50 %, other controls at default", None),
  ("lahari-6", "Drums · Chakra / Wheel", "Drums - Electronic.wav", 12, 0, dict(unit="Chakra  Phaser", program=0, mix=50),
   "Chakra phaser, program Wheel, mix 50 %, other controls at default", None),
 ],
}


# Clip id -> the measurement plot it sits next to on the page (proof cards).
PLOTS = {
 # only where the plot was measured on exactly the clip's program
 # make_reverb_plots.py measures Megha on Halls / Vintage Hall (Megha), the preset of akasa-1
 "akasa-1": "img/meas/akasa_megha_decay_per_octave.webp",
}


def load_plugin_inner(name):
    from pedalboard import load_plugin
    alt = os.environ.get(f"AUDITION_VST_{name.upper()}")   # a build not yet installed (say so in the report)
    return load_plugin(alt or f"E:/VST3/{name}.vst3/Contents/x86_64-win/{name}.vst3")


AKASA_WEB = "D:/AI/akasa-clean/web"


def preset_state(p, name, preset, mix):
    """The plug-in's saved state with a factory preset applied as its editor applies it, and Mix set (Akasa, Shunya)."""
    sys.path.insert(0, os.path.join(AKASA_WEB, "tools"))
    import juce_state as js
    d = json.load(open(os.path.join(AKASA_WEB, "out", f"{name.lower()}_presets.json"), encoding="utf-8"))
    v = dict(next(b for b in d["bank"] if b["name"] == preset)["values"]); v["mix"] = float(mix)
    props = {k: d["units"][int(v[u])] for k, u in (("earlyUnitId", "e_unit"), ("midUnitId", "m_unit"), ("unitId", "unit"))}
    return js.with_xml(p.raw_state, js.set_values(js.state_xml(p.raw_state), v, props))


def pick_window(x, secs):
    """Start (samples) of the loudest `secs` window on a 0.5 s grid."""
    n = int(secs * SR); hop = SR // 2
    m = (x ** 2).mean(axis=0)
    c = np.concatenate([[0], np.cumsum(m)])
    best, bs = -1, 0
    for s in range(0, max(1, len(m) - n), hop):
        e = c[s + n] - c[s]
        if e > best: best, bs = e, s
    return bs


def render_plugin(name, smoke):
    p = load_plugin_inner(name)
    noise = (np.random.default_rng(0).standard_normal((2, SR)) * 0.05).astype(np.float32)
    y = p.process(noise, SR, reset=True)
    assert np.all(np.isfinite(y)) and np.abs(y).max() > 1e-4, "smoke render failed"
    print(name, "smoke ok, peak", float(np.abs(y).max()), flush=True)
    if smoke: return
    os.makedirs(TMP, exist_ok=True)
    defaults = {k: v.raw_value for k, v in p.parameters.items()}
    fresh = p.raw_state
    for cid, title, stem, secs, tail, settings, summary, credit in CLIPS[name]:
        if "preset" in settings:          # Akasa, Shunya: the preset through the saved state, then a warm-up so every engine is built
            p.raw_state = fresh
            p.raw_state = preset_state(p, name, settings["preset"], settings["mix"])
            p.process(noise, SR, reset=True)
        else:
            for k, v in defaults.items():
                try: p.parameters[k].raw_value = v
                except Exception: pass
            for k, v in settings.items():
                setattr(p, k, v)
        x, sr = sf.read(STEM_PATHS.get(stem, os.path.join(STEMS, stem)), dtype="float32", always_2d=True)
        x = x.T
        if sr != SR:
            from math import gcd
            from scipy.signal import resample_poly
            g = gcd(SR, sr); x = resample_poly(x, SR // g, sr // g, axis=1).astype(np.float32)
        if x.shape[1] < (secs + 2) * SR:   # a short loop: played twice, so there is a pre-roll
            x = np.concatenate([x, x], axis=1)
        s = pick_window(x, secs); pre = min(2 * SR, s)
        n = int(secs * SR)
        seg = x[:, s - pre: s + n].copy()
        if tail:  # let the reverb ring: fade the music out, then silence
            f = int(0.3 * SR); seg[:, -f:] *= np.linspace(1, 0, f)
            seg = np.concatenate([seg, np.zeros((2, int(tail * SR)), np.float32)], axis=1)
        wet = p.process(seg, SR, reset=True)[:, pre:]
        dry = seg[:, pre:]
        assert np.all(np.isfinite(wet))
        # a pass-through (an ended trial, a setting that did not take) passes the smoke test: the wet render must differ from the dry
        res = 10 * np.log10(np.mean((wet - dry) ** 2) / max(np.mean(dry ** 2), 1e-20))
        assert res > -30, f"{cid}: the render is the dry input ({res:.1f} dB residual)"
        sf.write(os.path.join(TMP, f"{cid}-dry.wav"), dry.T, SR, subtype="FLOAT")
        sf.write(os.path.join(TMP, f"{cid}-wet.wav"), wet.T, SR, subtype="FLOAT")
        print(cid, "rendered, start", round(s / SR, 1), "s, raw wet peak", float(np.abs(wet).max()), flush=True)


def true_peak_db(x):
    from scipy.signal import resample_poly
    up = resample_poly(x, 4, 1, axis=1)
    return 20 * np.log10(np.abs(up).max() + 1e-12)


def fade(x):
    a, b = int(0.02 * SR), int(0.3 * SR)
    x = x.copy(); x[:, :a] *= np.linspace(0, 1, a); x[:, -b:] *= np.linspace(1, 0, b)
    return x


def decode_mp3(path):
    dec = subprocess.run(["ffmpeg", "-loglevel", "error", "-i", path, "-f", "f32le", "-ac", "2", "-ar", str(SR), "-"],
                         capture_output=True, check=True).stdout
    return np.frombuffer(dec, np.float32).reshape(-1, 2).T.astype(np.float64)


def finish(only=None):
    """Loudness-match and encode. With `only`, just that plugin; other plugins' entries are kept as they are.
    Extra fields an entry already has (such as "plot", which links a clip to its measurement) are kept."""
    import pyloudnorm as pyln
    meter = pyln.Meter(SR)
    try:
        with open(os.path.join(AUDIO, "clips.json"), encoding="utf-8") as f: old = json.load(f)
    except Exception: old = []
    prev = {c["id"]: c for c in old}
    out = [c for c in old if only and c["plugin"] != only]
    for name, clips in CLIPS.items():
        if only and name != only: continue
        for cid, title, stem, secs, tail, settings, summary, credit in clips:
            d, _ = sf.read(os.path.join(TMP, f"{cid}-dry.wav"), always_2d=True); d = fade(d.T)
            w, _ = sf.read(os.path.join(TMP, f"{cid}-wet.wav"), always_2d=True); w = fade(w.T)
            ld, lw = meter.integrated_loudness(d.T), meter.integrated_loudness(w.T)
            target = TARGET
            for _ in range(3):  # lower both together until the louder-peaking one sits under the cap (MP3 margin)
                gd, gw = 10 ** ((target - ld) / 20), 10 ** ((target - lw) / 20)
                tp = max(true_peak_db(d * gd), true_peak_db(w * gw))
                if tp <= TP_CAP - 0.3: break
                target -= tp - (TP_CAP - 0.3)
            d, w = d * gd, w * gw
            stats = {}
            for tag, sig in (("dry", d), ("wet", w)):
                path = os.path.join(AUDIO, f"{cid}-{tag}.mp3")
                tmpw = os.path.join(TMP, f"{cid}-{tag}-final.wav")
                sf.write(tmpw, sig.T, SR, subtype="PCM_24")
                subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", tmpw, "-b:a", "192k", path], check=True)
                m = decode_mp3(path)
                stats[tag] = dict(lufs=round(meter.integrated_loudness(m.T), 2), tp=round(true_peak_db(m), 2),
                                  rms=round(10 * np.log10((m ** 2).mean() + 1e-20), 2),
                                  dur=round(m.shape[1] / SR, 2))
            out.append(dict(plugin=name, id=cid, title=title, source_stem=stem, settings_summary=summary,
                            dry=f"{cid}-dry.mp3", wet=f"{cid}-wet.mp3",
                            lufs_dry=stats["dry"]["lufs"], lufs_wet=stats["wet"]["lufs"], credit=credit))
            extra = {k: v for k, v in prev.get(cid, {}).items() if k not in out[-1] and k != "plot"}
            if cid in PLOTS: extra["plot"] = PLOTS[cid]  # plot links come only from PLOTS, so a changed clip never keeps a stale one
            out[-1].update(extra)
            print(cid, "target", round(target, 2), stats, flush=True)
    with open(os.path.join(AUDIO, "clips.json"), "w", encoding="utf-8") as f:
        json.dump(out, f, indent=2, ensure_ascii=False)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--plugin"); ap.add_argument("--smoke", action="store_true")
    ap.add_argument("--finish-only", action="store_true")
    ap.add_argument("--only", help="finish just this plugin (render it first with --plugin)")
    a = ap.parse_args()
    if a.only:
        finish(a.only); sys.exit(0)
    if a.plugin:
        render_plugin(a.plugin, a.smoke); sys.exit(0)
    if not a.finish_only:
        for name in CLIPS:  # one plugin process at a time, each with a timeout
            for smoke, to in ((True, 120), (False, 600)):
                subprocess.run([sys.executable, __file__, "--plugin", name] + (["--smoke"] if smoke else []),
                               check=True, timeout=to)
    finish()
