"""게임 그림을 모두 만든다. 딱지, 판, 단추, 효과는 낮은 해상도에서 한 칸씩 그리고,
캐릭터와 스티커와 가게는 assets/pixel의 원본을 한 칸씩 옮긴다.
uv run --with pillow --with numpy --with scipy python scripts/pixel.py"""
import math
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

ROOT = Path(__file__).resolve().parent.parent; OUT, SRC = ROOT / 'public/art', ROOT / 'assets/pixel'; OUT.mkdir(parents=True, exist_ok=True)
INK, CREAM, SHADE = '#3b211c', '#fbe9c3', '#e3c792'

def save(im, name, k=4):
    im = im.resize((im.width * k, im.height * k), Image.NEAREST); im.save(OUT / f'{name}.webp', lossless=True, method=6); print(name, im.size, (OUT / f'{name}.webp').stat().st_size)

def plate(w, h, base, light, dark, edge=INK, notch=False, stitch=None):
    """모서리를 두 칸 깎은 판. 위는 밝게, 아래는 어둡게 두 줄을 둔다."""
    im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im)
    def body(i, c):
        d.rectangle((i + 2, i, w - 3 - i, h - 1 - i), fill=c); d.rectangle((i, i + 2, w - 1 - i, h - 3 - i), fill=c); d.rectangle((i + 1, i + 1, w - 2 - i, h - 2 - i), fill=c)
    body(0, edge); body(1, base)
    d.line((3, 1, w - 4, 1), fill=light); d.line((1, 3, 1, h - 5), fill=light)
    d.line((3, h - 2, w - 4, h - 2), fill=dark); d.line((2, h - 3, w - 3, h - 3), fill=dark); d.line((w - 2, 3, w - 2, h - 4), fill=dark)
    if notch:
        for y in range(5, h - 5, 5):
            for x, inner in ((0, 1), (w - 1, w - 2)):
                d.rectangle((x, y, x, y + 1), fill=(0, 0, 0, 0)); d.rectangle((inner, y, inner, y + 1), fill=edge)
    if stitch:
        for x in range(6, w - 7, 4): d.line((x, 4, x + 1, 4), fill=stitch); d.line((x, h - 6, x + 1, h - 6), fill=stitch)
        for x, y in ((4, 5), (w - 5, 5), (4, h - 7), (w - 5, h - 7)): d.point((x, y), fill=stitch)
    return im

for name, c in {'pink': ('#e2604f', '#f58d74', '#b23f3a', '#b23f3a'), 'mustard': ('#f0b23a', '#ffd76a', '#c37f22', '#c37f22'), 'blue': ('#86c0e8', '#b9e2fb', '#5790bf', '#5790bf'), 'green': ('#2f8272', '#4fae98', '#1d5a52', '#86c9b2')}.items():
    save(plate(84, 40, c[0], c[1], c[2], notch=True, stitch=c[3]), f'ticket-{name}')
save(plate(84, 40, CREAM, '#fff8e2', SHADE, notch=True, stitch='#e0bf86'), 'ticket-open')
save(plate(48, 48, '#28665c', '#3b8577', '#1b4a45', stitch='#e7cf9a'), 'board')
save(plate(24, 24, CREAM, '#fff8e2', SHADE), 'paper')
for n, c in {'btn': ('#ffd05a', '#ffe99a', '#c98a24'), 'btn-red': ('#d2483c', '#f07a62', '#93292b'), 'btn-off': ('#5b3a30', '#6d483b', '#432822')}.items(): save(plate(24, 24, *c), n)

STAR = ["......#......", "......#......", ".....###.....", ".....###.....", "#############", ".###########.", "..#########..", "...#######...", "...#######...", "..####.####..", "..##.....##..", ".##.......##."]
def star():
    im = Image.new('RGBA', (15, 15)); m = np.zeros((15, 15), bool)
    for y, row in enumerate(STAR):
        for x, c in enumerate(row): m[y + 1, x + 1] = c == '#'
    rim = nd.binary_dilation(m, np.ones((3, 3))) & ~m; a = np.zeros((15, 15, 4), 'uint8')
    a[rim] = (110, 24, 30, 255); a[m] = (222, 58, 52, 255); a[4:6, 4:8][m[4:6, 4:8]] = (255, 150, 120, 255)
    return Image.fromarray(a, 'RGBA')
save(star(), 'star')

def burst(w=76, h=56, n=13):
    im = Image.new('RGBA', (w, h)); d = ImageDraw.Draw(im); rng = np.random.default_rng(4); j = rng.uniform(.86, 1, n)
    for scale, c in ((1, INK), (.94, '#f7b731'), (.74, INK), (.70, '#fff3cf')):
        pts = []
        for i in range(n * 2):
            r = (j[i // 2] if i % 2 == 0 else .66) * scale; t = math.pi * i / n - 1.4; pts.append((w / 2 + math.cos(t) * r * w / 2, h / 2 + math.sin(t) * r * h / 2))
        d.polygon(pts, fill=c)
    return im
save(burst(), 'burst')
def smoke(w=60, h=50):
    m = Image.new('L', (w, h)); d = ImageDraw.Draw(m); blobs = [(18, 28, 14), (30, 18, 15), (43, 27, 14), (31, 34, 14)]
    for x, y, r in blobs: d.ellipse((x - r, y - r, x + r, y + r), fill=255)
    a = np.asarray(m) > 0; inner = nd.binary_erosion(a); o = np.zeros((h, w, 4), 'uint8'); o[a] = (59, 33, 28, 255); o[inner] = (150, 176, 190, 255)
    hi = np.zeros_like(a); hi[:, :] = nd.shift(inner, (-3, -2), order=0) & inner; o[hi] = (190, 214, 222, 255); return Image.fromarray(o, 'RGBA')
save(smoke(), 'smoke')

def snap(im, tall, colors=40, pink=22):
    """그림의 칸 크기를 맞춰 진짜 픽셀로 옮긴다. 칸마다 가장 많은 색 하나만 남긴다."""
    a = np.asarray(im.convert('RGB')).astype(int); mag = np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > pink
    ys, xs = np.where(~mag); a, mag = a[ys.min():ys.max() + 1, xs.min():xs.max() + 1], mag[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    H, W = mag.shape; q = Image.fromarray(a.astype('uint8')).quantize(colors, dither=0); pal = np.array(q.getpalette()[:colors * 3]).reshape(-1, 3); idx = np.asarray(q)
    # 그림의 칸이 고르지 않아, 색이 바뀌는 자리에 가깝게 줄마다 칸의 경계를 맞춘다.
    def cuts(n, size, axis):
        e = np.abs(np.diff(a, axis=axis)).sum(2).sum(1 - axis).astype(float); e = np.r_[0, e, 0]; at = [0]; step = size / n
        while at[-1] + step * 1.5 < size:
            c = at[-1] + step; near = range(max(at[-1] + 3, round(c - 1.6)), min(size - 1, round(c + 1.6)) + 1)
            at.append(max(near, key=lambda i: e[i] - abs(i - c) * e.mean() * .25))
        return at + [size]
    ys, xs = cuts(tall, H, 0), cuts(round(W * tall / H), W, 1); o = np.zeros((len(ys) - 1, len(xs) - 1, 4), 'uint8')
    for y, (y0, y1) in enumerate(zip(ys, ys[1:])):
        for x, (x0, x1) in enumerate(zip(xs, xs[1:])):
            py, px_ = (1 if y1 - y0 > 3 else 0), (1 if x1 - x0 > 3 else 0); box = np.s_[y0 + py:y1 - py, x0 + px_:x1 - px_]; g = mag[box]
            if g.size and g.mean() < .5: o[y, x] = (*pal[np.bincount(idx[box][~g]).argmax()], 255)
    return Image.fromarray(o, 'RGBA')

sheet = Image.open(SRC / 'chars.png').convert('RGB'); a = np.asarray(sheet).astype(int); solid = ~(np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 70)
lab, n = nd.label(nd.binary_dilation(solid, iterations=6)); boxes = [b for i, b in enumerate(nd.find_objects(lab)) if (lab[b] == i + 1).sum() > 4000]
rows = {}
for b in boxes: rows.setdefault(min(2, int((b[0].start + b[0].stop) / 2 / sheet.height * 3)), []).append(b)
order = [b for r in sorted(rows) for b in sorted(rows[r], key=lambda b: b[1].start)]
print('찾은 캐릭터', len(order), {r: len(v) for r, v in rows.items()})
names = ['cat-bored', 'cat-happy', 'cat-shock', *[f'robot-{k}{p}' for k in range(5) for p in ('', '-up')], 'robot-5']
# 색이 바뀌는 자리가 가장 잘 맞물리는 간격이 한 칸의 크기다.
edge = np.abs(np.diff(a.sum(2), axis=1)).sum(0).astype(float); edge -= nd.uniform_filter(edge, 41)
pitch = max(np.arange(4.6, 5.8, .01), key=lambda p: abs(np.sum(edge * np.exp(2j * np.pi * np.arange(len(edge)) / p))))
print(f'한 칸 {pitch:.2f}점'); got = {}
for name, b in zip(names, order):
    cut = sheet.crop((b[1].start, b[0].start, b[1].stop, b[0].stop)); ys = np.where(solid[b])[0]
    got[name] = snap(cut, round((ys.max() - ys.min() + 1) / pitch))
# 시트에 없는 크림 로봇의 만세: 분홍 로봇의 팔을 크림색으로 바꿔 몸 옆에 붙인다.
arm, body = np.asarray(got['robot-4-up']).copy(), np.asarray(got['robot-5'])
pink = (arm[..., 3] > 0) & (arm[..., 0] > 200) & (arm[..., 1] < 200); arm[pink] = (244, 214, 160, 255)
h, w = max(arm.shape[0], body.shape[0]), max(arm.shape[1], body.shape[1]) + 2; mix = np.zeros((h, w, 4), 'uint8'); mix[h - arm.shape[0]:, :arm.shape[1]] = arm
mid = lambda x: int(np.where(x[-2, :, 3] > 0)[0].mean()); dx = mid(arm) - mid(body)
core = body.copy(); half = int(np.ptp(np.where(body[-2, :, 3] > 0)[0]) / 2) + 3; m = mid(body); headrow = int(body.shape[0] * .56)
core[headrow:, :max(0, m - half)] = 0
for y in range(body.shape[0]):
    for x in range(body.shape[1]):
        if core[y, x, 3] and 0 <= x + dx < w: mix[h - body.shape[0] + y, x + dx] = core[y, x]
got['robot-5-up'] = Image.fromarray(mix, 'RGBA')
# 무대에서 같은 키로 서도록 칸 수를 맞춰 위를 비운다.
for group in (['cat-bored', 'cat-happy', 'cat-shock'], [n for n in got if n.startswith('robot')]):
    H, W = max(got[n].height for n in group), max(got[n].width for n in group)
    for n in group:
        foot = np.where(np.asarray(got[n])[-2, :, 3] > 0)[0]; o = Image.new('RGBA', (W + 8, H)); o.paste(got[n], (round((W + 8) / 2 - (foot.min() + foot.max()) / 2), H - got[n].height)); save(o, n)
# 스티커를 모으면 자라는 고양이. 시트의 줄은 단계, 칸은 표정이고 첫 줄은 쓰지 않는다. 원래 고양이와 가장 잘 겹치는 자리에 맞춰, 바뀌어도 몸이 움직이지 않는다.
MOODS = ['bored', 'happy', 'shock']
def cells(im): return np.asarray(im.resize((im.width // 4, im.height // 4), Image.NEAREST)).astype(int)
base = {m: cells(Image.open(OUT / f'cat-{m}.webp').convert('RGBA')) for m in MOODS}
sheet = Image.open(SRC / 'cats.png').convert('RGB'); a = np.asarray(sheet).astype(int); solid = ~(np.minimum(a[..., 0], a[..., 2]) - a[..., 1] > 70)
lab, _ = nd.label(nd.binary_dilation(solid, iterations=3)); boxes = sorted((b for i, b in enumerate(nd.find_objects(lab)) if (lab[b] == i + 1).sum() > 4000), key=lambda b: b[0].start + b[0].stop)
assert len(boxes) == 12, f'고양이가 열둘이 아니다: {len(boxes)}'
for level in range(2, 5):
    tall, step = 49, 5.4 if level == 4 else 5.05; made = {}
    for m, b in zip(MOODS, sorted(boxes[level * 3 - 3:level * 3], key=lambda b: b[1].start)):
        cut = sheet.crop((b[1].start, b[0].start, b[1].stop, b[0].stop)); ys = np.where(solid[b])[0]
        x = np.asarray(snap(cut, round((ys.max() - ys.min() + 1) / step))).astype(int); h, w = x.shape[:2]; ref = base[m]; best = None
        for dy in range(0, 4):  # 돋보기 손잡이처럼 발보다 아래로 나온 칸 수
            for dx in range(-4, 54 - w + 5):
                o = np.zeros((h + 60, 54, 4), int); l, r = max(0, dx), min(54, dx + w); o[60:, l:r] = x[:, l - dx:r - dx]; o = o[:len(o) - dy] if dy else o
                q, z = o[-26:], ref[-26:]; both = (q[..., 3] > 0) & (z[..., 3] > 0); lost = int((x[..., 3] > 0).sum() - (o[..., 3] > 0).sum())
                score = both.sum() * 60 - np.abs(q - z)[both][:, :3].sum() / 3 - lost * 40
                if best is None or score > best[0]: best = (score, o)
        made[m] = best[1][-tall:].astype('uint8')
    for m in MOODS: got[f'cat-{level}-{m}'] = Image.fromarray(made[m], 'RGBA'); save(got[f'cat-{level}-{m}'], f'cat-{level}-{m}')
def bookish(m):
    """첫 진화. 원래 고양이에게 동그란 안경과 하늘색 목도리를 씌운다. 눈이 흐려지지 않게 칸마다 그린다."""
    im = Image.fromarray(base[m].astype('uint8'), 'RGBA'); d = ImageDraw.Draw(im); left, right, top, size, tall = {'bored': (13, 28, 13, 10, 9), 'happy': (17, 29, 10, 9, 8), 'shock': (16, 29, 12, 11, 10)}[m]
    for x in (left, right):
        r = x + size; b = top + tall
        for line in ((x + 2, top, r - 2, top), (x + 2, b, r - 2, b), (x, top + 2, x, b - 2), (r, top + 2, r, b - 2)): d.line(line, fill=INK)
        d.point([(x + 1, top + 1), (r - 1, top + 1), (x + 1, b - 1), (r - 1, b - 1)], fill=INK)
    d.line((left + size, top + 3, right, top + 3), fill=INK)
    blue, light, dark = '#5fbfd8', '#94dcec', '#3686a3'
    d.rectangle((17, 27, 38, 32), fill=INK); d.rectangle((18, 28, 37, 31), fill=blue); d.line((18, 28, 37, 28), fill=light); d.line((18, 31, 37, 31), fill=dark)
    d.rectangle((31, 28, 38, 39), fill=INK); d.rectangle((32, 29, 37, 38), fill=blue); d.line((32, 29, 32, 36), fill=light); d.line((32, 35, 37, 35), fill=dark); d.point([(33, 38), (35, 38), (37, 38)], fill=INK)
    d.rectangle((25, 29, 29, 34), fill=INK); d.rectangle((26, 30, 28, 33), fill='#f0b23a'); d.point((26, 30), fill='#ffe99a'); d.point((27, 33), fill=INK)
    return im
for m in MOODS: got[f'cat-1-{m}'] = bookish(m); save(got[f'cat-1-{m}'], f'cat-1-{m}')
c = np.asarray(got['cat-bored'].crop((0, 0, got['cat-bored'].width, round(got['cat-bored'].height * .62)))).copy()
# 꼬리 끝이 함께 잘려 나오므로 가장 큰 덩어리만 남긴다.
parts, _ = nd.label(c[..., 3] > 0); c[parts != np.argmax(np.bincount(parts.ravel())[1:]) + 1] = 0
me = Image.fromarray(c, 'RGBA'); me = me.crop(me.getbbox()); save(me, 'me')
for level in range(1, 5):
    im = got[f'cat-{level}-bored']; c = np.asarray(im.crop((0, 0, im.width, im.height - 17))).copy()
    parts, _ = nd.label(c[..., 3] > 0); c[parts != np.argmax(np.bincount(parts.ravel())[1:]) + 1] = 0
    head = Image.fromarray(c, 'RGBA'); save(head.crop(head.getbbox()), f'me-{level}')
bg = Image.open(SRC / 'shop.png').convert('RGB'); bg = bg.resize((230, round(bg.height * 230 / bg.width)), Image.NEAREST); save(bg, 'shop')


def sticker(im, size=58):
    """크림색 테두리를 두 칸 두른 스티커"""
    o = Image.new('RGBA', (size, size)); k = min(1, (size - 6) / max(im.size)); im = im if k == 1 else im.resize((round(im.width * k), round(im.height * k)), Image.NEAREST)
    o.paste(im, ((size - im.width) // 2, (size - im.height) // 2)); a = np.asarray(o).copy(); m = a[..., 3] > 0
    solid = nd.binary_fill_holes(nd.binary_dilation(m, nd.generate_binary_structure(2, 1), iterations=2)); a[solid & ~m] = (255, 248, 226, 255); return Image.fromarray(a, 'RGBA')

# 둘째 시트에는 보라색 땅이 있어, 배경인 자홍색을 더 좁게 본다.
for file, cols, rows, pink, names in (('stickers', 4, 3, 22, ['paw', 'hug', 'star', 'clover', 'umbrella', 'flame', 'trophy', 'blindfold', 'rocket', 'suitcase', 'coins', 'ticket']), ('stickers-2', 3, 2, 170, ['finger', 'solo', 'shop', 'crown', 'soil', 'lord'])):
    sheet = Image.open(SRC / f'{file}.png').convert('RGB'); w, h = sheet.width / cols, sheet.height / rows
    for i, name in enumerate(names):
        cell = sheet.crop((round(i % cols * w), round(i // cols * h), round((i % cols + 1) * w), round((i // cols + 1) * h))); a = np.asarray(cell).astype(int); ys = np.where((np.minimum(a[..., 0], a[..., 2]) - a[..., 1] <= pink).any(1))[0]
        save(sticker(snap(cell, round((ys.max() - ys.min() + 1) / 5.6), pink=pink)), f'st-{name}')
for k in range(6): save(sticker(got[f'robot-{k}']), f'st-robot-{k}')

def podium():
    """2등, 1등, 3등 순서의 나무 시상대. 결과 종이가 아래를 가린다."""
    o = Image.new('RGBA', (136, 64))
    for x, y, wide, n in ((0, 22, 46, 2), (90, 34, 46, 3), (44, 0, 48, 1)):
        o.paste(plate(wide, 70 - y, '#b9713a', '#dc9a56', '#7d4526').crop((0, 0, wide, 64 - y)), (x, y))
        d = ImageDraw.Draw(o); d.rectangle((x + 1, y + 1, x + wide - 2, y + 5), fill='#f0b23a'); d.line((x + 2, y + 1, x + wide - 3, y + 1), fill='#ffd76a'); d.line((x + 1, y + 6, x + wide - 2, y + 6), fill=INK)
        for gy in range(y + 14, 64, 9): d.line((x + 4, gy, x + wide - 6, gy), fill='#9c5a2e')
        dots = {1: ['.#.', '##.', '.#.', '.#.', '###'], 2: ['###', '..#', '###', '#..', '###'], 3: ['###', '..#', '###', '..#', '###']}[n]
        for r, row in enumerate(dots):
            for c, ch in enumerate(row):
                if ch == '#': d.rectangle((x + wide // 2 - 4 + c * 3, y + 10 + r * 3, x + wide // 2 - 2 + c * 3, y + 12 + r * 3), fill='#fff3cf')
    return o
save(podium(), 'podium')

# 공유 그림은 webp를 읽지 못해 png로, 탭 아이콘은 고양이 얼굴을 칸 그대로 옮긴 svg로 둔다.
for n in ['cat-happy', *[f'robot-{k}-up' if k % 2 else f'robot-{k}' for k in range(6)]]: Image.open(OUT / f'{n}.webp').save(ROOT / 'assets/og' / f"{n.replace('-up', '')}.png", optimize=True)
a = np.asarray(me); side = max(me.size) + 6; ox, oy = (side - me.width) // 2, (side - me.height) // 2; rects = []
for y in range(me.height):
    x = 0
    while x < me.width:
        e = x
        while e < me.width and tuple(a[y, e]) == tuple(a[y, x]): e += 1
        if a[y, x, 3]: rects.append('<path fill="#%02x%02x%02x" d="M%d %dh%dv1h-%dz"/>' % (*a[y, x, :3], x + ox, y + oy, e - x, e - x))
        x = e
(ROOT / 'public/icon.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {side} {side}" shape-rendering="crispEdges"><path fill="#28665c" d="M2 0h{side - 4}v1h1v1h1v{side - 4}h-1v1h-1v1H2v-1H1v-1H0V2h1V1h1z"/>{"".join(rects)}</svg>\n')

def racer():
    """첫 화면의 「문방구 미니카」. 고양이가 탄 장난감 차를 옆에서 본 모습"""
    o = Image.new('RGBA', (38, 30)); d = ImageDraw.Draw(o); h = me.resize((round(me.width * .62), round(me.height * .62)), Image.NEAREST)
    o.alpha_composite(h, (8, 0)); d.rounded_rectangle((1, 13, 36, 24), 3, fill=INK); d.rounded_rectangle((2, 14, 35, 23), 2, fill='#e2604f'); d.line((4, 15, 32, 15), fill='#ff9a84'); d.line((3, 20, 34, 20), fill='#fff4dc')
    d.rectangle((0, 9, 7, 12), fill=INK); d.rectangle((1, 10, 6, 11), fill='#ffd05a'); d.rectangle((33, 16, 35, 18), fill='#ffd05a')
    for x in (9, 28): d.ellipse((x - 5, 19, x + 5, 29), fill=INK); d.ellipse((x - 2, 22, x + 2, 26), fill='#ffd05a')
    return o
save(racer(), 'race-car')

PAINT = ['#e2604f', '#5b9bd5', '#f0b23a', '#6fbf62', '#ee9dbb', '#efe0b8', '#f79a2b']
def head_of(k, back):
    """운전하는 머리. 뒷모습은 얼굴을 몸 색으로 덮고 로봇에는 태엽, 고양이에는 줄무늬를 그린다."""
    if k == 6:
        o = me.copy(); d = ImageDraw.Draw(o)
        if back:
            fur = Image.new('RGBA', o.size, '#f79a2b'); a = np.asarray(o).copy()
            face = (np.arange(o.height)[:, None] >= 9) & nd.binary_erosion(a[..., 3] > 0, iterations=1); a[face] = np.asarray(fur)[face]; o = Image.fromarray(a, 'RGBA'); d = ImageDraw.Draw(o); m = o.width // 2
            for y, w in ((5, 2), (9, 4), (13, 6), (17, 5)): d.rectangle((m - w, y, m + w, y + 1), fill='#d2691e')
            d.rectangle((m - 9, 21, m + 9, 22), fill='#d2691e')
        return o
    im = got[f'robot-{k}']; im = im.crop((0, 0, 46, 29)); a = np.asarray(im).copy(); parts, _ = nd.label(a[..., 3] > 0); a[parts != np.argmax(np.bincount(parts.ravel())[1:]) + 1] = 0
    o = Image.fromarray(a, 'RGBA'); o = o.crop(o.getbbox()); d = ImageDraw.Draw(o); m = o.width // 2
    if back:
        a = np.asarray(o).copy(); inner = nd.binary_erosion(a[..., 3] > 0, iterations=2) & (np.arange(o.height)[:, None] >= o.height - 15); a[inner] = (*bytes.fromhex(PAINT[k][1:]), 255); o = Image.fromarray(a, 'RGBA'); d = ImageDraw.Draw(o); y = o.height - 13
        for v in (y - 1, y + 4): d.rectangle((m - 4, v, m + 3, v + 5), fill=INK); d.rectangle((m - 3, v + 1, m + 2, v + 4), fill='#ffd05a'); d.rectangle((m - 1, v + 2, m, v + 3), fill=INK)
    return o
def kart(k, back):
    """미니카의 뒷모습과, 백미러에 비칠 앞모습"""
    o = Image.new('RGBA', (48, 48)); d = ImageDraw.Draw(o); h, c = head_of(k, back), PAINT[k]
    for x in (0, 38): d.rounded_rectangle((x, 31, x + 9, 47), 2, fill='#241612'); d.rectangle((x + 2, 34, x + 7, 35), fill='#5a5560'); d.rectangle((x + 2, 39, x + 7, 40), fill='#5a5560')
    o.alpha_composite(h, ((48 - h.width) // 2, max(0, 33 - h.height)))
    d.rounded_rectangle((5, 29, 42, 44), 3, fill=INK); d.rounded_rectangle((6, 30, 41, 43), 2, fill=c); d.rectangle((8, 31, 39, 32), fill='#fff4dc' if k != 5 else '#ffffff')
    if back:
        for x in (8, 34): d.rectangle((x, 35, x + 5, 38), fill=INK); d.rectangle((x + 1, 36, x + 4, 37), fill='#ff5a48')
        for x in (17, 25): d.rectangle((x, 38, x + 5, 43), fill=INK); d.rectangle((x + 2, 40, x + 3, 41), fill='#ffd05a')
    else:
        for x in (8, 33): d.rectangle((x, 34, x + 6, 39), fill=INK); d.rectangle((x + 1, 35, x + 5, 38), fill='#ffe99a')
        for y in (36, 39): d.rectangle((18, y, 29, y + 1), fill=INK)
    return o
for k in range(7): save(kart(k, True), f'kart-{k}')
for k in range(6): save(kart(k, False), f'kart-{k}-front')
def gear(kind):
    """미니카의 아이템. 모두 문방구에 있는 물건이다."""
    o = Image.new('RGBA', (20, 20)); d = ImageDraw.Draw(o); r = lambda x, y, X, Y, c: d.rectangle((x, y, X, Y), fill=c)
    if kind == 'missile':  # 위를 보고 나는 연필
        d.polygon([(10, 0), (14, 6), (14, 15), (6, 15), (6, 6)], fill=INK); d.polygon([(10, 2), (12, 6), (8, 6)], fill='#fde3b4'); r(9, 1, 10, 3, INK); r(7, 7, 9, 13, '#ffd05a'); r(10, 7, 13, 13, '#f0b23a'); r(7, 14, 13, 14, '#ee9dbb')
        d.polygon([(5, 11), (5, 16), (2, 17)], fill='#e2604f', outline=INK); d.polygon([(15, 11), (15, 16), (18, 17)], fill='#e2604f', outline=INK); r(8, 16, 12, 17, '#f79a2b'); r(9, 18, 11, 19, '#ffd05a')
    if kind == 'eraser': r(1, 5, 18, 15, INK); r(2, 6, 17, 14, '#fff4dc'); r(8, 6, 17, 14, '#4a8fc7'); r(8, 9, 17, 11, '#fff4dc'); r(2, 13, 7, 14, '#e3c792')
    if kind == 'shield': d.polygon([(2, 2), (17, 2), (17, 11), (10, 19), (9, 19), (2, 11)], fill=INK); d.polygon([(4, 4), (15, 4), (15, 10), (10, 16), (9, 16), (4, 10)], fill='#5fbfd8'); d.polygon([(4, 4), (9, 4), (9, 16), (4, 10)], fill='#94dcec'); r(9, 6, 10, 12, '#fff8e2'); r(6, 8, 13, 9, '#fff8e2')
    if kind == 'boost': d.polygon([(11, 0), (3, 11), (8, 11), (6, 19), (16, 7), (11, 7), (14, 0)], fill='#ffd05a', outline=INK); d.line((11, 2, 6, 9), fill='#fff8e2')
    if kind == 'box': r(1, 1, 18, 18, INK); r(2, 2, 17, 17, '#4fae7a'); r(2, 2, 17, 3, '#a3dfb4'); r(8, 2, 11, 17, '#ffd05a'); r(2, 8, 17, 11, '#ffd05a'); r(6, 6, 13, 13, INK); r(7, 7, 12, 12, '#fff4dc'); r(9, 8, 10, 10, '#d2483c'); r(9, 12, 10, 12, '#d2483c')
    return o
for n in ('missile', 'eraser', 'shield', 'boost', 'box'): save(gear(n), f'gear-{n}')

def food(kind):
    """탕비실 채우기의 먹을거리. 특정 상품이나 로고를 그리지 않는다."""
    o = Image.new('RGBA', (16, 16)); d = ImageDraw.Draw(o); r = lambda x, y, X, Y, c: d.rectangle((x, y, X, Y), fill=c)
    def dots(c, *p): d.point(p, fill=c)
    # 과자는 상품마다 모양이 달라 봉지만 그리고 색을 넷으로 나눈다.
    if kind.startswith('bag'):
        a, b = (('#d2483c', '#ff9a84'), ('#f0b23a', '#ffe08a'), ('#4fae7a', '#a3dfb4'), ('#3f8fb5', '#9fdcec'))[int(kind[-1])]
        d.polygon([(2, 1), (13, 1), (12, 4), (13, 14), (2, 14), (3, 4)], fill=a, outline=INK); r(3, 2, 12, 2, b); r(3, 13, 12, 13, b); d.ellipse((5, 5, 10, 10), fill='#fff4dc'); d.ellipse((6, 6, 9, 9), fill='#d98a45'); dots('#5a2f1e', (7, 7), (8, 8)); r(4, 5, 4, 10, b)
    if kind == 'cookie': d.ellipse((1, 1, 14, 14), fill='#d98a45', outline=INK); d.arc((2, 2, 13, 13), 170, 280, fill='#f6c07a'); [r(x, y, x + 1, y + 1, '#5a2f1e') for x, y in ((5, 4), (10, 5), (4, 8), (8, 8), (11, 10), (6, 11))]
    if kind == 'choco': r(3, 1, 12, 14, INK); r(4, 2, 11, 8, '#8a4b2c'); [r(x, y, x + 2, y + 1, '#a9633d') for x in (4, 8) for y in (2, 5)]; d.line((7, 2, 7, 8), fill='#5a2f1e'); r(4, 8, 11, 13, '#d2483c'); r(4, 8, 11, 8, '#fff4dc'); r(5, 10, 10, 11, '#ffd05a')
    if kind == 'jelly': [d.ellipse(b, fill=c, outline=INK) for b, c in (((1, 1, 8, 8), '#e2604f'), ((7, 2, 14, 9), '#ffd05a'), ((4, 7, 12, 14), '#4fae7a'))]; dots('#fff8e2', (3, 3), (9, 4), (6, 9), (4, 3), (10, 4), (7, 9))
    if kind == 'bottle': r(6, 0, 9, 3, INK); r(7, 1, 8, 2, '#d2483c'); d.polygon([(6, 3), (9, 3), (12, 6), (12, 15), (3, 15), (3, 6)], fill='#9fdcec', outline=INK); r(4, 8, 11, 11, '#fff4dc'); dots('#ffffff', (5, 6), (8, 6), (6, 13), (9, 13), (10, 5)); r(5, 9, 10, 10, '#3f8fb5')
    if kind == 'can': d.rounded_rectangle((3, 1, 12, 14), 1, fill='#e2604f', outline=INK); r(4, 2, 11, 2, '#d8dde0'); r(4, 13, 11, 13, '#d8dde0'); r(5, 4, 5, 11, '#ff9a84'); d.polygon([(4, 9), (11, 5), (11, 8), (4, 12)], fill='#fff4dc')
    if kind == 'cup': d.polygon([(2, 5), (12, 5), (11, 14), (3, 14)], fill='#fff4dc', outline=INK); d.arc((10, 6, 15, 11), 270, 90, fill=INK); r(3, 6, 11, 7, '#7d4526'); r(4, 10, 10, 11, '#b9713a'); dots('#fff4dc', (5, 1), (5, 2), (6, 3), (9, 1), (9, 2), (8, 3))
    if kind == 'bowl': d.pieslice((1, 1, 14, 15), 0, 180, fill='#d2483c', outline=INK); r(1, 6, 14, 8, INK); r(2, 7, 13, 7, '#ffd05a'); [d.line((x, 5, x + 1, 5), fill='#f0b23a') for x in (3, 6, 9)]; d.line((8, 5, 13, 0), fill='#b9713a'); d.line((10, 5, 15, 0), fill='#b9713a'); r(4, 10, 11, 10, '#ff9a84')
    if kind == 'rice': d.ellipse((2, 1, 13, 12), fill='#fffdf2', outline=INK); d.pieslice((1, 1, 14, 15), 0, 180, fill='#3f8fb5', outline=INK); r(1, 8, 14, 8, INK); dots('#e3d7b8', (5, 4), (8, 3), (10, 5), (6, 6), (9, 7)); r(4, 11, 11, 11, '#9fdcec')
    if kind == 'frozen': d.rounded_rectangle((2, 1, 13, 14), 1, fill='#3f8fb5', outline=INK); r(3, 2, 12, 3, '#9fdcec'); d.line((7, 5, 7, 12), fill='#ffffff'); d.line((4, 6, 10, 12), fill='#ffffff'); d.line((10, 6, 4, 12), fill='#ffffff'); d.line((3, 9, 11, 9), fill='#ffffff')
    if kind == 'lunch': d.rounded_rectangle((0, 3, 15, 13), 1, fill='#3b211c', outline=INK); r(1, 4, 7, 12, '#fffdf2'); r(9, 4, 14, 7, '#d98a45'); r(9, 9, 11, 12, '#4fae7a'); r(13, 9, 14, 12, '#ffd05a'); r(3, 7, 5, 9, '#d2483c')
    if kind == 'ice': d.polygon([(4, 8), (11, 8), (8, 15), (7, 15)], fill='#d98a45', outline=INK); d.ellipse((2, 0, 13, 9), fill='#ffc2cf', outline=INK); dots('#fff8e2', (5, 2), (6, 2), (4, 3)); dots('#d2483c', (9, 3), (7, 5), (10, 6))
    return o
def buddy(kind, mood):
    """먹을거리에 얼굴과 팔다리를 붙인 캐릭터. 기분마다 그림을 바꿔 낀다."""
    o = Image.new('RGBA', (18, 20)); d = ImageDraw.Draw(o); up, sad = mood == 'happy', mood == 'sad'
    for x in (6, 11): d.line((x, 15, x, 18), fill='#e3c792'); d.line((x - (x == 6), 19, x + (x == 11), 19), fill='#fff4dc')
    for x, s in ((1, 1), (16, -1)): d.line((x, 6 if up else 13, x + 2 * s, 9), fill='#e3c792'); d.point((x, 5 if up else 14), fill='#fff4dc')
    o.alpha_composite(food(kind), (1, 0)); y = {'bowl': 9, 'rice': 9, 'ice': 3, 'cup': 8, 'bottle': 7, 'lunch': 6}.get(kind, 5)
    d.rectangle((4, y, 13, y + 6), fill='#fff4dc'); d.point([(4, y), (13, y), (4, y + 6), (13, y + 6)], fill='#e3c792')
    for x in (6, 11):
        if up: d.point([(x - 1, y + 2), (x, y + 1), (x + 1, y + 2)], fill=INK)
        else: d.line((x, y + 1, x, y + 2), fill=INK)
    if up: d.rectangle((7, y + 4, 10, y + 5), fill='#b8322c')
    elif sad: d.line((7, y + 4, 10, y + 4), fill=INK); d.point([(6, y + 5), (11, y + 5)], fill=INK); d.line((12, y + 3, 12, y + 4), fill='#3f8fb5')
    else: d.line((8, y + 4, 9, y + 4), fill=INK)
    return o
for n in ['bag-0', 'bag-1', 'bag-2', 'bag-3', 'cookie', 'choco', 'jelly', 'bottle', 'can', 'cup', 'bowl', 'rice', 'frozen', 'lunch', 'ice']: save(food(n), f'food-{n}'); [save(buddy(n, m), f'food-{n}-{m}') for m in ('idle', 'happy', 'sad')]
