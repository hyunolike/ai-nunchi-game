"""포장 사진의 흰 여백을 잘라 정사각형으로 맞춘다. scripts/photos.mjs로 받은 뒤 한 번 돌린다. 상품 그림 자체는 고치지 않는다."""
import glob
from PIL import Image, ImageChops
for path in sorted(glob.glob('public/food/*')):
    im = Image.open(path).convert('RGB')
    box = ImageChops.difference(im, Image.new('RGB', im.size, 'white')).convert('L').point(lambda v: 255 if v > 24 else 0).getbbox()
    if not box: continue
    im = im.crop(box); side = max(im.size); out = Image.new('RGB', (side, side), 'white')
    out.paste(im, ((side - im.width) // 2, (side - im.height) // 2))
    if Image.open(path).size == out.size: continue
    out.thumbnail((480, 480), Image.LANCZOS)
    out.save(path, **({'quality': 88} if path.endswith('jpg') else {}))
