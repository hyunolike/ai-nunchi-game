# 일본어판의 도트 글꼴을 만든다: uv run --with fonttools --with brotli python scripts/font-ja.py
# Galmuri11(OFL 1.1) 보통 체에서 게임이 쓰는 글자만 남기고, 획을 반 칸 굵게 한다. 굵은 체에는 한자가 없기 때문이다.
# 고친 글꼴에는 원래 이름을 쓸 수 없어 Nunchi Dot JP라고 부른다. 라이선스는 public/fonts/OFL.txt에 있다.
import re
from pathlib import Path
from fontTools import subset
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

files = [*Path('src').glob('*.ts'), Path('src/data.ja.json')]
text = ''.join(f.read_text() for f in files)
chars = {c for c in text if ord(c) > 32 and not re.match('[가-힣ㄱ-ㅣ]', c)} | set('한국어 日本語') | {chr(c) for c in range(32, 127)} | {chr(c) for c in range(0x3041, 0x30FF)}
font = TTFont('assets/fonts/Galmuri11.ttf')
have = font.getBestCmap()
chars = sorted(c for c in chars if ord(c) in have)
opt = subset.Options(layout_features=[], name_IDs=['*'], hinting=False, notdef_outline=True)
s = subset.Subsetter(opt); s.populate(text=''.join(chars)); s.subset(font)
half = font['head'].unitsPerEm / 24
glyphs = font.getGlyphSet(); made = {}
for name in font.getGlyphOrder():
    rec = DecomposingRecordingPen(glyphs); glyphs[name].draw(rec)
    pen = TTGlyphPen(None); rec.replay(pen); rec.replay(TransformPen(pen, (1, 0, 0, 1, half, 0)))
    made[name] = pen.glyph()
for name, g in made.items(): font['glyf'][name] = g
for r in font['name'].names:
    if r.nameID in (1, 3, 4, 6, 16): r.string = 'NunchiDotJP' if r.nameID == 6 else 'Nunchi Dot JP'
font.flavor = 'woff2'
Path('public/fonts').mkdir(exist_ok=True)
font.save('public/fonts/nunchi-dot-jp.woff2')
Path('assets/fonts/nunchi-dot-jp.txt').write_text(''.join(chars) + '\n')
print(len(chars), '글자', Path('public/fonts/nunchi-dot-jp.woff2').stat().st_size // 1024, 'KB')
