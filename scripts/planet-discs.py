"""Cuts the planets out of their black NASA backgrounds: public/images/discs/<planet>.webp plus a strip of small ones.

    pip install pillow && python3 scripts/planet-discs.py

The numbers are the planet's outline in public/images/<planet>.webp, fitted by least squares to the lit limb: center x, center y
and radius in pixels. Saturn is the outer edge of its rings (an ellipse) together with the top of the globe. Nothing inside the
outline is changed; the dark side of a planet stays black.
"""
from pathlib import Path
from PIL import Image, ImageDraw

SOURCE = Path(__file__).resolve().parent.parent / 'public' / 'images'
TARGET = SOURCE / 'discs'
CIRCLES = {
    'mercury': (488.6, 286.2, 258), 'venus': (518.3, 288.0, 243.4), 'earth': (520.4, 283.9, 222.8), 'mars': (515.5, 283.0, 256.4),
    'jupiter': (524.2, 295.2, 268.8), 'uranus': (506.6, 292.6, 266.4), 'neptune': (509.4, 291.6, 263),
}
RINGS, GLOBE = (556.2, 169.9, 300, 128.2), (556.2, 161.6, 133, 123.6)
ORDER = ['mercury', 'venus', 'earth', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune']
SMOOTH, SMALL = 6, 72


def cut(name):
    image = Image.open(SOURCE / f'{name}.webp').convert('RGB')
    if name == 'saturn':
        shapes = [RINGS, GLOBE]
        box = (RINGS[0] - RINGS[2], GLOBE[1] - GLOBE[3], RINGS[0] + RINGS[2], RINGS[1] + RINGS[3])
    else:
        x, y, r = CIRCLES[name]
        shapes = [(x, y, r, r)]
        box = (x - r, y - r, x + r, y + r)
    mask = Image.new('L', (image.width * SMOOTH, image.height * SMOOTH), 0)
    draw = ImageDraw.Draw(mask)
    for x, y, rx, ry in shapes:
        draw.ellipse([(x - rx) * SMOOTH, (y - ry) * SMOOTH, (x + rx) * SMOOTH, (y + ry) * SMOOTH], fill=255)
    image.putalpha(mask.resize(image.size, Image.LANCZOS))
    return image.crop(tuple(round(v) for v in box))


TARGET.mkdir(exist_ok=True)
strip = Image.new('RGBA', (SMALL * len(ORDER), SMALL), (0, 0, 0, 0))
for i, name in enumerate(ORDER):
    disc = cut(name)
    disc.save(TARGET / f'{name}.webp', quality=82, alpha_quality=95, method=6)
    small = disc.copy()
    small.thumbnail((SMALL - 4, SMALL - 4), Image.LANCZOS)
    strip.paste(small, (i * SMALL + (SMALL - small.width) // 2, (SMALL - small.height) // 2))
    print(name, disc.size, (TARGET / f'{name}.webp').stat().st_size)
strip.save(TARGET / 'strip.webp', quality=86, alpha_quality=95, method=6)
print('strip', strip.size, (TARGET / 'strip.webp').stat().st_size)
