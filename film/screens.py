"""찍어 둔 게임 화면 세 장씩을 이어 README 그림을 만든다. capture.mjs play, next, world와 real.mjs, together.mjs를 먼저 실행한다."""
import sys

from PIL import Image

W, H, GAP, V = 520, 1125, 24, 'film/work/v3'
SETS = {
    'screens': (f'{V}/play/00060.jpg', f'{V}/next/00300.jpg', f'{V}/next/00930.jpg'),
    'screens-en': tuple(f'{V}/en-{i}.png' for i in (1, 2, 3)),
    'screens-ja': tuple(f'{V}/ja-{i}.png' for i in (1, 2, 3)),
    'real': tuple(f'{V}/real-{i}.png' for i in (1, 2, 3)),
    'together': tuple(f'{V}/together-{i}.png' for i in (1, 2, 3)),
}
for name, files in SETS.items():
    if len(sys.argv) > 1 and name not in sys.argv[1:]:
        continue
    sheet = Image.new('RGB', (W * 3 + GAP * 2, H), 'white')
    for i, f in enumerate(files):
        sheet.paste(Image.open(f).convert('RGB').resize((W, H), Image.LANCZOS), (i * (W + GAP), 0))
    sheet.save(f'docs/images/{name}.jpg', quality=88, optimize=True, progressive=True)
    print(name, sheet.size)

# phone.jpg는 왼쪽의 첫 화면만 새로 찍은 것으로 바꾼다. real.mjs가 찍은 home.png를 쓴다.
if 'phone' in sys.argv[1:]:
    sheet = Image.open('docs/images/phone.jpg').convert('RGB')
    sheet.paste(Image.open(f'{V}/home.png').convert('RGB').resize((555, sheet.height), Image.LANCZOS), (0, 0))
    sheet.save('docs/images/phone.jpg', quality=92, optimize=True, progressive=True)
    print('phone', sheet.size)
