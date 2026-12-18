"""Build the Skyspell and Verbal Fluency word banks from Debian's hunspell-en-us package."""
from pathlib import Path
import re

root = Path(__file__).resolve().parent.parent
source = Path("/usr/share/hunspell/en_US")
affixes = {}
for line in source.with_suffix(".aff").read_text().splitlines():
    fields = line.split()
    if len(fields) == 5 and fields[0] in ("PFX", "SFX"):
        kind, flag, strip, add, condition = fields
        affixes.setdefault(flag, []).append((kind, strip, add, condition))

# Use lower-case standalone entries. Ignore names, symbols, compounds,
# contractions and words the spellchecker excludes from suggestions.
words = set()
for line in source.with_suffix(".dic").read_text().splitlines():
    stem, _, flags = line.partition("/")
    if not re.fullmatch("[a-z]{1,32}", stem) or "!" in flags or "c" in flags:
        continue
    words.add(stem)
    for flag in flags:
        for kind, strip, add, condition in affixes.get(flag, []):
            if kind == "PFX":
                words.add(add + stem)
            elif re.search(condition + "$", stem):
                words.add((stem if strip == "0" else stem[:-len(strip)]) + add)

# Keep coarse language out of shared hints and word logs.
excluded = set("ass asses sex sexy cock cocks dick dicks crap craps piss porn pussy slut rape rapes raped rapist boob boobs tits tit fag fags hoe hoes whore cum".split())
def allowed(w):
    return (re.fullmatch("[a-z]{3,32}", w) and w not in excluded and not
            re.search("fuck|shit|cunt|nigg|bitch|penis|vagina|faggot|whore|bollock|dildo|pussy|slut|piss|arsehole", w))

bank = " ".join(sorted(w.upper() for w in words if len(w) <= 9 and allowed(w)))
(root / "assets/skyspell/bank.js").write_text(
    "// Modified SCOWL list. See credits/skyspell-words.txt and scripts/skyspell-words.py.\n"
    'export default "' + bank + '".split(" ");\n')
# Verbal Fluency reuses Skyspell for short words but also accepts long entries.
long_words = " ".join(sorted(w.upper() for w in words if len(w) > 9 and allowed(w)))
(root / "assets/fluency/long-words.js").write_text(
    "// Modified SCOWL list. See credits/skyspell-words.txt and scripts/skyspell-words.py.\n"
    'export default "' + long_words + '".split(" ");\n')
license = "\n".join(line.rstrip() for line in Path("/usr/share/doc/hunspell-en-us/copyright").read_text().splitlines())
(root / "credits/skyspell-words.txt").write_text(
    "Skyspell and Verbal Fluency Engine use a modified SCOWL word list from Debian hunspell-en-us.\n"
    "It was filtered, expanded with common affixes, uppercased and sorted.\n\n" + license.rstrip() + "\n")
print(len(bank.split()), "words")
