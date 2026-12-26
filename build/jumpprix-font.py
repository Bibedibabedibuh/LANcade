"""Rebuild the Jump Mania interface font with fontTools."""
from pathlib import Path
import re
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen

root = Path(__file__).resolve().parents[1] / "app/public/jumpprix"
letters = (root / "echoes.js").read_text(encoding="utf-8").split("const letters={")[1].split("}")[0]
columns = {k: list(bytes.fromhex(v)) for k, v in re.findall(r"'?(.)'?:'([0-9a-f]{10})'", letters)}
columns.update({
    "a":[32,84,84,84,120],"b":[127,72,68,68,56],"c":[56,68,68,68],
    "d":[56,68,68,72,127],"e":[56,84,84,84,88],"f":[4,126,5,1],
    "g":[24,164,164,164,124],"h":[127,8,4,4,120],"i":[125],"j":[128,128,125],
    "k":[127,16,40,68],"l":[63,64],"m":[124,4,4,120,4,4,120],
    "n":[124,8,4,4,120],"o":[56,68,68,68,56],"p":[252,36,36,36,24],
    "q":[24,36,36,40,252],"r":[124,8,4,4],"s":[72,84,84,36],
    "t":[4,63,68,64],"u":[60,64,64,32,124],"v":[28,32,64,32,28],
    "w":[60,64,64,56,64,64,60],"x":[68,40,16,40,68],"y":[28,160,160,160,124],
    "z":[68,100,84,76,68],":":[54],",":[176],";":[182],"'":[3],"·":[16],
    "/":[64,48,8,6,1],"(":[62,65],")":[65,62],"%":[99,19,8,100,99],
    "?":[2,1,81,9,6],"→":[8,8,42,28,8],"ß":[126,1,73,73,54],
    "★":[4,100,60,31,60,100,4],"○":[28,54,99,99,99,54,28],
    "♛":[59,62,60,63,60,62,59],"▶":[127,62,62,28,8],
    "♫":[96,126,2,2,49,63],"–":[8,8,8,8,8],"−":[8,8,8,8,8],
    "…":[64,0,64,0,64],"⚔":[67,35,84,8,84,35,67],
})
for c, base in zip("ÄÖÜäöü", "AOUaou"):
    cols = columns[base].copy()
    cols[1] |= 256 if base.isupper() else 1
    cols[-2] |= 256 if base.isupper() else 1
    columns[c] = cols

font = FontBuilder(1000, isTTF=True)
mapping = {ord(c): f"uni{ord(c):04X}" for c in sorted(columns)}
font.setupGlyphOrder([".notdef", *mapping.values()])
font.setupCharacterMap(mapping)
glyphs, widths = {}, {}
for code, name in [(0, ".notdef"), *mapping.items()]:
    pen = TTGlyphPen(None)
    bits = columns.get(chr(code), [127,65,65,127])
    while len(bits)>1 and not bits[-1]: bits.pop()
    while len(bits)>1 and not bits[0]: bits.pop(0)
    for row in range(-1,8):
        x = None
        for i,col in enumerate([*bits,0]):
            if col & (1 << (row % 9)):
                if x is None: x = i
            elif x is not None:
                # Slightly heavier vertical strokes, with a full pixel of spacing.
                y = (6-row)*100
                pen.moveTo((x*100,y))
                pen.lineTo((x*100,y+100))
                pen.lineTo((i*100+28,y+100))
                pen.lineTo((i*100+28,y))
                pen.closePath()
                x = None
    glyphs[name] = pen.glyph()
    widths[name] = (350 if code==32 else 100*len(bits)+125, 0)
font.setupGlyf(glyphs)
font.setupHorizontalMetrics(widths)
font.setupHorizontalHeader(ascent=850, descent=-150)
font.setupNameTable(dict(familyName="Jump Mania Pixel",styleName="Regular"))
font.setupOS2(sTypoAscender=850,sTypoDescender=-150,usWinAscent=850,usWinDescent=150)
font.setupPost()
font.font.recalcTimestamp=False
font.font["head"].created=font.font["head"].modified=3849984000
font.save(root / "pixel.ttf")
