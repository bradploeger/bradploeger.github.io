#!/usr/bin/env python3
"""Render one pronunciation clip per celestial body, in Brad's own Piper voice.

Writes audio/<slug>.mp3 and data/say.json (slug -> displayed respelling).
Nothing here runs in the browser; the site serves the finished clips.
"""
import json, os, re, subprocess, sys, wave, importlib.util

HERE = os.path.dirname(os.path.abspath(__file__))
MODEL = "/home/claude/repos/piper-voice-models/brad_ploeger/en_US-brad_ploeger-medium.onnx"
OUT = os.path.join(HERE, "audio")

spec = importlib.util.spec_from_file_location("bs", os.path.join(HERE, "build_say.py"))
bs = importlib.util.module_from_spec(spec); spec.loader.exec_module(bs)

from piper_tts import PiperVoice
from piper_tts.phonemize_espeak import EspeakPhonemizer


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def main():
    sky = json.load(open(os.path.join(HERE, "data", "sky.json")))
    starnames = {s["n"] for s in sky["stars"] if s.get("n")}
    consts = [l[0] for l in sky["names"]]
    names = (sorted(starnames | set(sky["lore"])) + sorted(consts)
             + list(sky["bodies"]) + ["SN 1054", "SN 1006"])
    os.makedirs(OUT, exist_ok=True)

    voice = PiperVoice.load(MODEL)
    phon = EspeakPhonemizer()
    table, failures = {}, []

    for i, name in enumerate(names, 1):
        say = bs.OVERRIDE.get(name, name)
        assert say == say.lower() or name not in bs.OVERRIDE, name
        words = ["".join(w) for w in phon.phonemize("en-us", say)]
        show = bs.SHOW_OVERRIDE.get(name) or bs.respell(words)
        sl = slug(name)
        wav = os.path.join(OUT, sl + ".wav")
        mp3 = os.path.join(OUT, sl + ".mp3")

        with wave.open(wav, "wb") as f:
            voice.synthesize_wav(say, f)

        # mono, 22.05k, 48kbps is plenty for one spoken word
        r = subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", wav,
             "-ac", "1", "-ar", "22050", "-b:a", "48k", mp3],
            capture_output=True, text=True)
        os.remove(wav)
        if r.returncode != 0 or not os.path.exists(mp3):
            failures.append((name, r.stderr.strip()[:120]))
            continue

        table[sl] = show
        if i % 25 == 0 or i == len(names):
            print(f"  {i}/{len(names)}", flush=True)

    # Pack the clips into one sprite: one request instead of 207, and every
    # clip after the first plays with no network at all. Concatenated MP3
    # frames stay valid, so a byte-range slice is still a playable file.
    index, blob, pos = {}, bytearray(), 0
    for sl in sorted(table):
        data = open(os.path.join(OUT, sl + ".mp3"), "rb").read()
        index[sl] = {"s": table[sl], "o": pos, "n": len(data)}
        blob += data
        pos += len(data)
        os.remove(os.path.join(OUT, sl + ".mp3"))

    open(os.path.join(OUT, "say.mp3"), "wb").write(blob)
    json.dump(index, open(os.path.join(HERE, "data", "say.json"), "w"),
              ensure_ascii=False, separators=(",", ":"), sort_keys=True)

    print(f"\n{len(index)} clips packed into audio/say.mp3, "
          f"{len(blob)/1e6:.2f} MB, {len(blob)/max(len(index),1)/1024:.1f} KB each")
    if failures:
        print("FAILURES:")
        for n, e in failures:
            print("  ", n, e)
        sys.exit(1)


if __name__ == "__main__":
    main()
