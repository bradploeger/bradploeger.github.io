#!/usr/bin/env python3
"""Where each constellation's name comes from.

Of the 88, forty-eight are Ptolemy's, listed in the Almagest around AD 150 and
inherited from Babylonian and Greek figures older still. The rest were invented
between 1590 and 1760: a dozen southern figures from Keyser and de Houtman's
voyage, published by Bayer in 1603; seven from Hevelius; fourteen instruments
from Lacaille, who also broke up Argo Navis.

Serpens is the one constellation in two pieces, so it appears twice here.
"""

LORE = {
# ---- Ptolemy's 48 ----------------------------------------------------
"Andromeda": "Greek, for the princess chained to a rock as a sacrifice to the sea monster Cetus and rescued by Perseus. One of Ptolemy's 48, and still bordered by her whole family: her mother Cassiopeia, her father Cepheus, her rescuer and the monster.",
"Aquarius": "Latin for the water carrier, pouring a stream that runs down toward Piscis Austrinus. The Babylonians knew the same figure as GU.LA, the great one, and associated it with their god of fresh water.",
"Aquila": "Latin for the eagle, the bird that carried Zeus's thunderbolts and bore the youth Ganymede up to Olympus. Its brightest star, Altair, takes its name from the Arabic for the flying eagle.",
"Ara": "Latin for the altar on which the gods swore their alliance before making war on the Titans. Ptolemy placed it below Scorpius, where the Milky Way stands in for the rising smoke.",
"Argo Navis": "The ship of Jason and the Argonauts, and the largest constellation Ptolemy listed. Lacaille broke it into Carina, Puppis and Vela in the 1750s because it was unmanageably big, so it is the only one of the 48 no longer in use.",
"Aries": "Latin for the ram, whose golden fleece Jason sailed to recover. It held the vernal equinox in Greek times, which is why the equinox is still called the first point of Aries even though precession has carried it into Pisces.",
"Auriga": "Latin for the charioteer, usually drawn carrying a goat and her kids on his shoulder. The goat is Capella, whose name is Latin for she-goat.",
"Boötes": "Greek for the ploughman or ox-driver, following the Great Bear around the pole. Its brightest star Arcturus means guardian of the bear.",
"Cancer": "Latin for the crab, crushed underfoot by Heracles while he fought the Hydra. The faintest of the zodiac figures, best known for the Beehive Cluster at its heart.",
"Canis Major": "Latin for the greater dog, one of Orion's two hunting hounds. It carries Sirius, the brightest star in the night sky, whose name comes from the Greek for scorching.",
"Canis Minor": "Latin for the lesser dog, Orion's second hound. Its brightest star Procyon means before the dog, because it rises shortly before Sirius.",
"Capricornus": "Latin for the horned goat, drawn since Babylonian times as a goat with a fish's tail. The tropic of Capricorn is named for it, though the solstice has since precessed into Sagittarius.",
"Cassiopeia": "The boastful queen of Aethiopia, whose claim that she outshone the sea nymphs brought the monster Cetus down on her daughter Andromeda. She was set in the sky on a throne that turns upside down as it circles the pole.",
"Centaurus": "Latin for the centaur, usually identified with the scholar Chiron. It holds Alpha Centauri, the nearest star system to the Sun.",
"Cepheus": "The king of Aethiopia, husband of Cassiopeia and father of Andromeda. A quiet circumpolar figure next to his far more conspicuous wife.",
"Cetus": "Latin from the Greek for a large sea creature, the monster sent to devour Andromeda. It contains Mira, the first variable star recognised as such.",
"Corona Austrina": "Latin for the southern crown, a small arc of stars below Sagittarius. Known to the Greeks as a wreath rather than a crown.",
"Corona Borealis": "Latin for the northern crown, the diadem Dionysus set in the sky for Ariadne after she was abandoned on Naxos. Its brightest star, Alphecca, is from the Arabic for the bright one of the broken ring.",
"Corvus": "Latin for the crow, sent by Apollo to fetch water and punished for dawdling. The cup it was sent with is the neighbouring Crater, and the water snake Hydra lies beneath both.",
"Crater": "Latin for the cup, the vessel the crow was sent to fill. In the story Apollo threw cup, crow and snake into the sky together.",
"Coma Berenices": "Berenice's hair. Queen Berenice II of Egypt cut off her hair as an offering for her husband's safe return from war; when it vanished from the temple, the court astronomer said the gods had set it in the sky. The one constellation named for a real person whose hair it actually is.",
"Crux": "Latin for the cross, the smallest of the 88 and unknown to Ptolemy only because precession had not yet carried it out of view from the Mediterranean. Its long axis points toward the south celestial pole, which is how the southern sky is navigated without a pole star.",
"Cygnus": "Latin for the swan, the form Zeus took to approach Leda. Also called the Northern Cross, which is what its five brightest stars actually look like.",
"Delphinus": "Latin for the dolphin that carried the poet Arion to safety after he leapt from a ship. Two of its stars, Sualocin and Rotanev, are Nicolaus Venator spelled backwards, a quiet joke left by an assistant at the Palermo Observatory in 1814.",
"Draco": "Latin for the dragon, the serpent Ladon that guarded the golden apples of the Hesperides. It winds between the two bears, and its star Thuban was the pole star when the Egyptian pyramids were built.",
"Equuleus": "Latin for the little horse, the second-smallest constellation. A faint figure of uncertain origin, perhaps the horse Hermes gave to Castor.",
"Eridanus": "A long river winding south from Orion's foot, variously identified with the Po, the Nile, or no earthly river at all. Phaethon fell into it when he lost control of the Sun's chariot.",
"Gemini": "Latin for the twins, Castor and Pollux, who sailed with Jason. Their two bright stars still carry those names, though only Pollux is the brighter of the pair.",
"Hercules": "The Latin name of the Greek hero Heracles, drawn kneeling with one foot on Draco's head. The Greeks simply called him the Kneeler, having lost track of who was meant.",
"Hydra": "The many-headed water snake Heracles fought as his second labour. The largest of the 88 constellations, stretching across more than a quarter of the sky.",
"Leo": "Latin for the lion, the Nemean lion whose hide no weapon could pierce. Its sickle-shaped head is one of the few figures that genuinely resembles its namesake.",
"Lepus": "Latin for the hare, crouched beneath Orion's feet and pursued by his dogs. It holds Hind's Crimson Star, among the reddest stars visible in a small telescope.",
"Libra": "Latin for the scales, and the only zodiac figure that is not a living thing. The Greeks counted these stars as the scorpion's claws, which their names still remember: Zubenelgenubi is the southern claw and Zubeneschamali the northern.",
"Lupus": "Latin for the wolf, an animal impaled on the centaur's spear as an offering. The Greeks drew it as an unspecified wild beast.",
"Lyra": "Latin for the lyre of Orpheus, whose playing could still rivers. Its brightest star Vega takes its name from the Arabic for the swooping eagle.",
"Ophiuchus": "Greek for the serpent bearer, usually taken to be the healer Asclepius holding Serpens. The Sun passes through it for about three weeks each year, which is why it is sometimes called the thirteenth sign.",
"Orion": "The hunter of Greek myth, killed by a scorpion and placed opposite Scorpius so the two never share the sky. Older than the Greeks: the Babylonians called it the true shepherd of Anu.",
"Pegasus": "The winged horse that sprang from Medusa's blood. Its Great Square is one of the easiest autumn landmarks, though one of its four corners now belongs to Andromeda.",
"Perseus": "The hero who killed Medusa and rescued Andromeda. He holds the Gorgon's severed head, marked by Algol, a star whose brightness drops every three days and whose name means the ghoul.",
"Pisces": "Latin for the fishes, Aphrodite and Eros transformed to escape the monster Typhon, their tails tied together so they would not be separated. The vernal equinox now sits within it.",
"Piscis Austrinus": "Latin for the southern fish, drinking the stream poured by Aquarius. Its one bright star is Fomalhaut, from the Arabic for mouth of the fish.",
"Sagitta": "Latin for the arrow, the third-smallest constellation. Variously the arrow Heracles shot at the Stymphalian birds, or the one that killed the eagle of Prometheus.",
"Sagittarius": "Latin for the archer, drawn as a centaur drawing a bow at the heart of Scorpius. Its brightest stars form the Teapot, and its spout points almost exactly at the centre of our galaxy.",
"Scorpius": "Latin for the scorpion that killed Orion. Its heart is Antares, whose name means rival of Ares, because its red colour resembles Mars.",
"Serpens Caput": "The head of the serpent held by Ophiuchus. Serpens is the only constellation split into two separate pieces, the serpent bearer standing between them.",
"Serpens Cauda": "The tail of the serpent held by Ophiuchus, east of the serpent bearer. Its other half, Serpens Caput, lies on the far side of him.",
"Taurus": "Latin for the bull, the form Zeus took to carry off Europa. Among the oldest figures in the sky, and the Pleiades on its shoulder may be the oldest recorded star group of all.",
"Triangulum": "Latin for the triangle, which is exactly what it is. The Greeks called it Deltoton, for the letter delta.",
"Ursa Major": "Latin for the greater bear, containing the seven stars of the Plough or Big Dipper. The bear with a long tail appears in Greek, Hebrew and several Native American traditions independently.",
"Ursa Minor": "Latin for the lesser bear, whose tail ends at Polaris. The Greeks took it from the Phoenicians, who steered by it.",
"Virgo": "Latin for the maiden, holding an ear of wheat marked by Spica, whose name means ear of grain. Associated with harvest goddesses from Babylonian times onward.",

# ---- the southern birds: Keyser and de Houtman, published by Bayer 1603
"Apus": "From the Greek for without feet, a bird of paradise. European naturalists first saw these birds as trade skins with the feet removed, and concluded they never landed.",
"Chamaeleon": "The lizard that changes colour, named by Dutch navigators who had seen one. A faint figure near the south celestial pole.",
"Dorado": "The dolphinfish, a swift tropical fish that chases flying fish. It holds most of the Large Magellanic Cloud, a satellite galaxy of our own.",
"Grus": "Latin for the crane. Several of its stars were originally part of Piscis Austrinus, which is why one still carries the name Alnair, from the Arabic for the bright one.",
"Hydrus": "The lesser water snake, male, distinct from Ptolemy's much larger Hydra. One of the twelve figures mapped on the first Dutch voyage to the East Indies.",
"Indus": "Latin for the Indian, a figure representing the peoples the Dutch navigators encountered. Drawn holding spears, with no particular nation intended.",
"Musca": "Latin for the fly, and the only insect among the 88. It was briefly Apis, the bee, before Lacaille settled the matter.",
"Pavo": "Latin for the peacock, the bird of Hera, whose tail carries the hundred eyes of Argus. Its brightest star is simply called Peacock, a name the Royal Air Force asked for in the 1930s so its navigators would have one to use.",
"Phoenix": "The bird that burns and is reborn from its ashes, a story the Greeks took from Egypt. The largest of the twelve southern figures from the Dutch voyage.",
"Triangulum Australe": "Latin for the southern triangle, brighter and more obvious than its northern namesake. Mapped by the Dutch navigators, though Vespucci may have noted it a century earlier.",
"Tucana": "The toucan, a South American bird with an outsized bill. It contains the Small Magellanic Cloud and 47 Tucanae, one of the finest globular clusters in the sky.",
"Volans": "Short for Piscis Volans, the flying fish, which the Dutch navigators watched leap ahead of their ships. It lies alongside Dorado, the fish that hunts it.",

# ---- Plancius -------------------------------------------------------
"Camelopardalis": "From the Greek for the camel-leopard, which is to say the giraffe: a creature with a camel's neck and a leopard's spots. Introduced by Petrus Plancius in 1612 to fill a bare stretch of northern sky.",
"Columba": "Latin for the dove, the bird Noah sent out from the ark, placed near the ship Argo Navis. Introduced by Plancius in 1592.",
"Monoceros": "Greek for the unicorn, set in the faint sky inside the triangle of Sirius, Procyon and Betelgeuse. Introduced by Plancius in 1612.",

# ---- Hevelius, 1687 -------------------------------------------------
"Canes Venatici": "Latin for the hunting dogs, Asterion and Chara, held on a leash by Bootes as he follows the bear. Invented by Hevelius, who liked to fill gaps with figures that explained their neighbours.",
"Lacerta": "Latin for the lizard, a zigzag of faint stars squeezed between Cygnus and Andromeda. Hevelius chose a small animal because only a small space was left.",
"Leo Minor": "Latin for the lesser lion, a thin strip of sky above Leo. Hevelius's addition, and the reason its brightest star is called Praecipua, the chief one, for want of anything brighter.",
"Lynx": "Named by Hevelius for how faint it is: he said you would need the eyes of a lynx to see it at all. A long, dim chain of stars filling the gap between Ursa Major and Auriga.",
"Scutum": "Latin for the shield, originally Scutum Sobiescianum, the shield of John III Sobieski, the Polish king who relieved the siege of Vienna in 1683. The only constellation named for a real historical figure that is still in use.",
"Sextans": "The sextant Hevelius used for years of naked-eye measurements, and which burned in the fire that destroyed his observatory in 1679. He put it in the sky in its memory.",
"Vulpecula": "Latin for the little fox, originally Vulpecula cum Ansere, the fox with the goose. The goose survives only in the name of its star Anser.",

# ---- Lacaille, 1756: the instruments of the Enlightenment -----------
"Antlia": "The air pump, for Denis Papin's device. One of fourteen figures Lacaille named for instruments of science and the arts after cataloguing the southern sky from the Cape of Good Hope.",
"Caelum": "The engraver's chisel, a tool for cutting printing plates. One of Lacaille's instruments, and among the faintest constellations in the sky.",
"Carina": "Latin for the keel, one of the three pieces Lacaille made of Ptolemy's enormous ship Argo Navis. It holds Canopus, the second-brightest star in the night sky.",
"Circinus": "The draughtsman's dividers, used for stepping off distances on a chart. Lacaille set it beside the centaur's feet.",
"Fornax": "The chemical furnace of the laboratory, named by Lacaille for Antoine Lavoisier's apparatus. Its emptiness of bright stars made it a useful window for deep surveys.",
"Horologium": "The pendulum clock, for Christiaan Huygens's invention, which made accurate timekeeping at sea conceivable. One of Lacaille's instruments.",
"Indus ": "Placeholder; not used.",
"Mensa": "Table Mountain above Cape Town, where Lacaille made his southern survey. The only constellation named for a place on Earth, and the faintest of all 88.",
"Microscopium": "The microscope, one of Lacaille's instruments. A dim square of stars below Capricornus.",
"Norma": "The carpenter's set square, originally Norma et Regula, the square and rule. Lacaille placed it in the Milky Way between the altar and the wolf.",
"Octans": "The octant, the navigator's instrument for measuring altitude at sea. It holds the south celestial pole, which has no bright star to mark it.",
"Pictor": "The painter's easel, originally Equuleus Pictoris, the painter's little horse, which is the name of the wooden frame rather than any animal. Its star Beta Pictoris has a disc of dust and at least two planets.",
"Puppis": "Latin for the stern, the second piece of the dismembered Argo Navis. Because the ship was broken up after its stars were lettered, Puppis has no alpha, beta or gamma: those went to Carina.",
"Pyxis": "The mariner's compass, placed by Lacaille where the ship's mast would have stood. Three faint stars, and the only figure here with no connecting lines drawn between them.",
"Reticulum": "The reticle, the grid of fine lines in an eyepiece that Lacaille used to measure star positions. He named it for the instrument that made his catalogue possible.",
"Sculptor": "The sculptor's studio, originally Apparatus Sculptoris. It contains the south galactic pole, so we look out of our own galaxy through it at others.",
"Telescopium": "The telescope, in the long aerial form used in the 1600s. One of Lacaille's instruments, lying south of Sagittarius.",
"Vela": "Latin for the sails, the third piece of Argo Navis. Its brightest star is Regor, which is Roger spelled backwards, named for the Apollo 1 astronaut Roger Chaffee.",
}
LORE.pop("Indus ", None)
LORE.pop("Argo Navis", None)   # no longer one of the 88; kept out of the data
