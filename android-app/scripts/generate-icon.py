from PIL import Image, ImageDraw, ImageFont
from pathlib import Path

OUT = Path("assets")
OUT.mkdir(exist_ok=True)
SIZE = 1024
WINE = (100, 28, 34, 255)
GOLD = (214, 173, 97, 255)
FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/dejavu/DejaVuSerifCondensed-Italic.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif-Italic.ttf",
    "/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf",
]

def get_font(size):
    for candidate in FONT_CANDIDATES:
        if Path(candidate).exists():
            return ImageFont.truetype(candidate, size)
    return ImageFont.load_default()

def draw_mark(image, inset, font_size):
    d = ImageDraw.Draw(image)
    d.ellipse((inset, inset, SIZE-inset, SIZE-inset), outline=GOLD, width=16)
    d.ellipse((inset+22, inset+22, SIZE-inset-22, SIZE-inset-22),
              outline=(214, 173, 97, 170), width=4)
    font = get_font(font_size)
    box = d.textbbox((0, 0), "BR", font=font)
    w, h = box[2]-box[0], box[3]-box[1]
    d.text(((SIZE-w)/2-box[0], (SIZE-h)/2-box[1]-12), "BR",
           font=font, fill=GOLD)

# Main launcher icon follows the website's burgundy-and-gold circular BR monogram.
icon = Image.new("RGBA", (SIZE, SIZE), WINE)
d = ImageDraw.Draw(icon)
for radius in range(490, 0, -5):
    t = 1 - radius/490
    color = (int(100+9*t), int(28+7*t), int(34+8*t), 255)
    d.ellipse((SIZE//2-radius, SIZE//2-radius,
               SIZE//2+radius, SIZE//2+radius), fill=color)
draw_mark(icon, 110, 390)
icon.save(OUT / "icon.png", optimize=True)

# Adaptive foreground keeps the mark inside Android's safe central area.
foreground = Image.new("RGBA", (SIZE, SIZE), (0, 0, 0, 0))
draw_mark(foreground, 150, 350)
foreground.save(OUT / "adaptive-icon.png", optimize=True)
