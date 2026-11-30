"""Build the OFL-licensed display-only shad subset. Requires fonttools[woff].

The source character stays U+0F0D; this font displays Jomolhari's U+0F11 glyph.
Do not use this family for ordinary body text or encode conversions in files.
"""
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

root = Path(__file__).resolve().parents[1]
font = TTFont(root / 'fonts/jomolhari-tibetan.woff2', recalcTimestamp=False)
original = font.getBestCmap()
glyph = original[0x0F11]
width = font['hmtx'].metrics[glyph]
options = subset.Options()
options.name_IDs = ['*']
options.name_legacy = True
options.name_languages = ['*']
subsetter = subset.Subsetter(options=options)
subsetter.populate(unicodes=[0x0F11])
subsetter.subset(font)
for table in font['cmap'].tables:
    if table.isUnicode():
        table.cmap = {0x0F0D: glyph}
for record in font['name'].names:
    if record.nameID in (1, 3, 4, 6, 16):
        value = 'PechaRinchenShad-Regular' if record.nameID in (3, 6) else 'Pecha Rinchen Shad'
        record.string = value.encode(record.getEncoding())
font.flavor = 'woff2'
font.save(root / 'fonts/pecha-rinchen-shad.woff2')
check = TTFont(root / 'fonts/pecha-rinchen-shad.woff2')
assert set(check.getBestCmap()) == {0x0F0D}
assert check['hmtx'].metrics[check.getBestCmap()[0x0F0D]] == width
print('PASS: source U+0F0D maps to Rinchen glyph with original advance/side bearing', width)
