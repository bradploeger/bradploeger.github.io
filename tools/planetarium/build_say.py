#!/usr/bin/env python3
"""Pronunciation data for the planetarium.

espeak already reads most IAU star names correctly, so only the ones it gets
wrong are overridden here. An override is a lowercase respelling: espeak spells
CAPITALS out as initialisms ("AY" becomes "ay-why"), so an override must never
contain one. A hyphen forces a clean syllable boundary and its own stress,
which is how an initial /eɪ/ or /ae/ is kept from collapsing ("eigh-kernar",
"al-debberan").

The respelling SHOWN in the app is derived from the phonemes of the finished
clip rather than written by hand, so the text can never disagree with the audio.

Pronunciations follow the conventional anglicised forms used in astronomy.
Several of these names have two accepted readings.
"""

# name -> what is actually fed to the synthesiser
OVERRIDE = {
# Sun, Moon, planets: espeak knows these, but these two need help
"Mars":             "marz",
"Saturn":           "sattern",     # espeak gives a full "sat-ERN"; this reduces it
"Uranus":           "yuranus",     # keeps YOO-ra-nus rather than the other reading
"Pluto":            "plooto",

# the two guest stars
"SN 1054":          "ess enn, ten fifty four",
"SN 1006":          "ess enn, ten oh six",

# --- stars espeak mispronounces --------------------------------------
"Acamar":           "eigh-kamar",
"Achernar":         "eigh-kernar",
"Acrab":            "eigh-krab",
"Acrux":            "eigh-kruks",
"Adhara":           "uh-dahra",
"Albireo":          "al-beereeoh",
"Alcor":            "al-kore",
"Alcyone":          "alsighonee",
"Aldebaran":        "al-debberan",
"Alderamin":        "al-derramin",
"Aldhanab":         "al-thanab",
"Aldhibah":         "al-theeba",
"Algenib":          "al-jeenib",
"Algenubi":         "alje-noobee",
"Algieba":          "al-jeeba",
"Algorab":          "al-gorab",
"Alkes":            "al-keez",
"Almaaz":           "al-mahz",
"Almach":           "al-mak",
"Alniyat":          "al-neeyat",
"Alphard":          "al-fard",
"Alpheratz":        "al-feerats",
"Alrescha":         "al-resh-uh",
"Altair":           "al-tair",
"Altais":           "al-tayiss",
"Aludra":           "uh-loodra",
"Alula Borealis":   "uh-loola borreealiss",
"Antares":          "an-tairreez",
"Arcturus":         "ark-tuurus",
"Ascella":          "uh-sella",
"Aspidiske":        "aspid-iskee",
"Baten Kaitos":     "batten kye-toss",
"Betelgeuse":       "bettlejooz",
"Canopus":          "kuh-nohpus",
"Cebalrai":         "seb-alrye",
"Chara":            "karra",
"Dabih":            "dahbee",
"Dnoces":           "duh-nohseez",
"Dschubba":         "jubba",
"Dubhe":            "dubbee",
"Enif":             "ennif",
"Fomalhaut":        "fohmalhawt",
"Furud":            "fuurood",
"Giausar":          "ghee-owsar",
"Gomeisa":          "go-myza",
"Hadar":            "huh-dar",
"Hassaleh":         "hassa-leh",
"Hatysa":           "huh-tyssa",
"Heze":             "heezie",
"Izar":             "eezar",
"Kaus Australis":   "kawss oss-trayliss",
"Kaus Borealis":    "kawss borreealiss",
"Kaus Media":       "kawss meedeea",
"Kochab":           "kohkab",
"Kornephoros":      "kor-neffohross",
"Matar":            "maytahr",
"Mebsuta":          "meb-soota",
"Meissa":           "mye-suh",
"Merope":           "merropee",
"Mintaka":          "mintakuh",
"Mirach":           "myrak",
"Mirzam":           "meerzam",
"Naos":             "nay-oss",
"Navi":             "nahvee",
"Nihal":            "nyhal",
"Paikauhale":       "pye-kow-hahleh",
"Pollux":           "polluks",
"Procyon":          "prohseeon",
"Rasalgethi":       "rassal-gethee",
"Rasalhague":       "rassal-haygwee",
"Regor":            "reegore",
"Rigil Kentaurus":  "ryjil ken-torus",
"Rotanev":          "rohta-nev",
"Scheat":           "shee-at",
"Sualocin":         "soo-allosin",
"Syrma":            "sirmuh",
"Tarazed":          "tarra-zed",
"Tianguan":         "tyen-gwahn",
"Tureis":           "tuuriss",
"Unukalhai":        "oonoo-kal-hye",
"Xamidimura":       "shamidi-moora",
"Yed Posterior":    "yedd poss-teereeor",
"Yed Prior":        "yedd pryor",
"Zubenelgenubi":    "zoobenel-jenoobee",

# --- the rest of the named stars espeak mispronounces -----------------
"Acubens":          "ak-yoobenz",
"Adhafera":         "adda-feera",
"Aldhiba":          "al-theeba",
"Aldulfin":         "al-dulfin",
"Alkalurops":       "alkuh-loorops",
"Almizan":          "al-mizan",
"Alterf":           "al-terf",
"Alzirr":           "al-zeer",
"Al Dafirah":       "al dafeera",
"Namalsadirah":     "namal-sadeera",
"Deneb Kaitos Shemali": "denneb kye-toss shemahlee",
"Dziban":           "zeeban",
"Fuyue":            "foo-yweh",
"Guniibuu":         "goo-neeboo",
"Kang":             "kahng",
"Minelauva":        "minnel-awva",
"Miram":            "myram",
"Misam":            "mye-sam",
"Mula":             "moola",
"Propus":           "prohpus",
"Rasalas":          "rassa-lass",
"Rijl al Awwa":     "rijjul al ahwa",
"Saclateni":        "sackluh-teenee",
"Sadaltager":       "sadal-tayjer",
"Taiyangshou":      "tye-yang-show",
"Wei":              "way",
"Xuange":           "shwan-guh",
"Zhang":            "jahng",

# --- constellation names ----------------------------------------------
"Apus":                 "eigh-pus",
"Aquarius":             "aquaireeus",
"Aries":                "aireez",
"Auriga":               "aw-ryga",
"Camelopardalis":       "kuh-melo-pardaliss",
"Canes Venatici":       "kayneez ve-nattisy",
"Cepheus":              "seefee-us",
"Chamaeleon":           "kuh-meeleeon",
"Coma Berenices":       "kohma berruh-nyseez",
"Corona Austrina":      "kuh-rohna aws-trynuh",
"Equuleus":             "ekwoolius",
"Eridanus":             "iriddanus",
"Horologium":           "horruh-lohjeeum",
"Indus":                "inndus",
"Lacerta":              "luh-surta",
"Lepus":                "leepus",
"Monoceros":            "muh-nosserus",
"Ophiuchus":            "offee-yookus",
"Orion":                "oh-ryun",
"Pavo":                 "payvoh",
"Puppis":               "puppiss",
"Sagitta":              "suh-jitta",
"Serpens Caput":        "serpenz kap-ut",
"Triangulum Australe":  "try-anggyulum aws-traylee",
"Vela":                 "veela",
"Volans":               "vohlanz",
}




# Where the derived respelling reads badly, show this instead. The audio is
# unchanged; only the caption differs.
SHOW_OVERRIDE = {
    "SN 1054": "ess-enn ten FIF-ty-four",
    "SN 1006": "ess-enn ten-oh-SIX",
}


# ---- IPA -> readable respelling ---------------------------------------
# Longest match first. These are espeak's en-us phonemes.
MAP = [
    ("aɪ","y"),("aʊ","ow"),("eɪ","ay"),("oʊ","oh"),("ɔɪ","oy"),
    ("ɪə","eer"),("ɛə","air"),("ʊə","oor"),
    ("iː","ee"),("uː","oo"),("ɑː","ah"),("ɔː","aw"),("ɜː","ur"),
    ("tʃ","ch"),("dʒ","j"),("ʃ","sh"),("ʒ","zh"),("θ","th"),("ð","th"),
    ("ŋ","ng"),("ɹ","r"),("ɾ","t"),("ʔ","t"),("j","y"),("x","kh"),
    ("ɚ","er"),("ɐ","uh"),("ə","uh"),("æ","a"),("ɛ","e"),("ɪ","i"),
    ("ʊ","uu"),("ʌ","u"),("ɒ","o"),("ɔ","aw"),("ᵻ","i"),("ʲ",""),("n̩","n"),("l̩","l"),
    ("i","ee"),("u","oo"),("a","a"),("e","e"),("o","o"),
    ("b","b"),("d","d"),("f","f"),("ɡ","g"),("g","g"),("h","h"),("k","k"),
    ("l","l"),("m","m"),("n","n"),("p","p"),("s","s"),("t","t"),("v","v"),
    ("w","w"),("z","z"),
]
VOWELS = set("aeiouy")
NUCLEI = {"aɪ","aʊ","eɪ","oʊ","ɔɪ","ɪə","ɛə","ʊə",
          "iː","uː","ɑː","ɔː","ɜː","ɚ","ɐ","ə","æ",
          "ɛ","ɪ","ʊ","ʌ","ɒ","ɔ","ᵻ","i","u","a","e","o"}

def respell(ipa_words):
    ipa_words = [p for w in ipa_words for p in w.split(" ") if p]
    """espeak IPA -> 'al-DEB-uh-ran' style respelling.

    Segments are grouped around vowel nuclei: a single consonant between two
    vowels opens the next syllable, and in a longer run only the last one does.
    """
    out = []
    for w in ipa_words:
        segs, stress_at, i = [], None, 0
        while i < len(w):
            if w[i] in "\u02c8\u02cc":
                if w[i] == "\u02c8" and stress_at is None:
                    stress_at = len(segs)   # first primary mark wins
                i += 1
                continue
            for sym, rep in MAP:
                if w.startswith(sym, i):
                    if rep:
                        segs.append((rep, sym in NUCLEI))
                    i += len(sym)
                    break
            else:
                i += 1
        if not segs:
            continue
        nuclei = [k for k, (_, v) in enumerate(segs) if v]
        if not nuclei:
            out.append("".join(r for r, _ in segs))
            continue
        # where each syllable starts
        starts = [0]
        for a, b in zip(nuclei, nuclei[1:]):
            run = b - a - 1               # consonants between the two nuclei
            # a single one opens the next syllable (VEE-guh, not VEEG-uh);
            # in a longer run only the last one does (BET-uhl-jooz)
            starts.append(b - 1 if run >= 1 else b)
        bounds = starts + [len(segs)]
        sylls = ["".join(r for r, _ in segs[bounds[k]:bounds[k + 1]])
                 for k in range(len(starts))]
        # mark the stressed syllable
        if stress_at is not None:
            k = max([j for j, st in enumerate(starts) if st <= stress_at] or [0])
            sylls[k] = sylls[k].upper()
        out.append("-".join(s for s in sylls if s))
    return " ".join(out)
