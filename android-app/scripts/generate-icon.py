from pathlib import Path
from io import BytesIO
from PIL import Image
import cairosvg

OUT = Path("assets")
OUT.mkdir(exist_ok=True)
SIZE = 1024

# Premium burgundy-and-gold Brunchy badge, drawn as vector artwork for crisp
# rendering at every Android launcher density.
main_svg = r"""<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs>
  <linearGradient id="wine" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#260609"/><stop offset=".48" stop-color="#741018"/><stop offset="1" stop-color="#31070b"/></linearGradient>
  <linearGradient id="gold" x1="0" y1="0" x2="0.9" y2="1"><stop stop-color="#fff0a4"/><stop offset=".22" stop-color="#e5b84e"/><stop offset=".52" stop-color="#fff0a0"/><stop offset=".78" stop-color="#bd7b16"/><stop offset="1" stop-color="#ffe18a"/></linearGradient>
  <radialGradient id="glow"><stop stop-color="#a51d25" stop-opacity=".7"/><stop offset="1" stop-color="#39070b" stop-opacity="0"/></radialGradient>
  <filter id="shadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>
</defs>
<rect width="1024" height="1024" rx="150" fill="#120305"/>
<rect x="16" y="16" width="992" height="992" rx="142" fill="url(#wine)" stroke="url(#gold)" stroke-width="18"/>
<rect x="35" y="35" width="954" height="954" rx="126" fill="none" stroke="#f6d77c" stroke-opacity=".45" stroke-width="3"/>
<ellipse cx="512" cy="420" rx="390" ry="370" fill="url(#glow)"/>
<g fill="none" stroke="url(#gold)" stroke-width="20" stroke-linecap="round" stroke-linejoin="round">
  <path d="M290 490 C205 570 210 700 330 738"/>
  <path d="M734 738 C850 680 860 550 790 470"/>
  <path d="M300 720 Q512 825 724 720" stroke-width="9"/>
</g>
<!-- Chef hat -->
<g fill="url(#gold)" stroke="#7c4a0c" stroke-width="5" stroke-linejoin="round">
  <path d="M405 226 C355 210 350 145 398 119 C419 42 518 43 548 111 C606 75 682 126 659 194 C649 226 619 241 584 239 L584 269 L410 269 Z"/>
  <path d="M405 225 Q506 250 584 225 L576 269 L415 269 Z"/>
</g>
<!-- Interlocking serif monogram -->
<g fill="url(#gold)" stroke="#6e3d08" stroke-width="3" paint-order="stroke">
  <text x="285" y="622" font-family="Georgia,serif" font-size="430" font-weight="bold">B</text>
  <text x="465" y="695" font-family="Georgia,serif" font-size="430" font-weight="bold">R</text>
</g>
<!-- Fork and spoon accents -->
<g fill="none" stroke="url(#gold)" stroke-width="13" stroke-linecap="round">
  <path d="M770 330 L770 465 M742 324 L742 388 M760 324 L760 388 M780 324 L780 388 M798 324 L798 388"/>
  <path d="M257 370 C220 325 228 276 263 270 C298 278 302 324 270 370 L270 465"/>
</g>
<text x="512" y="820" text-anchor="middle" font-family="Georgia,serif" font-size="108" font-weight="bold" letter-spacing="8" fill="url(#gold)">BRUNCHY</text>
<path d="M195 848 H360 M664 848 H829" stroke="url(#gold)" stroke-width="5"/>
<text x="512" y="895" text-anchor="middle" font-family="Arial,sans-serif" font-size="38" font-weight="bold" letter-spacing="15" fill="#fff4df">RESTAURANT</text>
<rect x="292" y="920" width="440" height="70" rx="35" fill="url(#gold)" stroke="#7b4b0b" stroke-width="5"/>
<text x="512" y="968" text-anchor="middle" font-family="Arial,sans-serif" font-size="37" font-weight="bold" letter-spacing="8" fill="#4a1010">MANAGER</text>
</svg>"""

adaptive_svg = r"""<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop stop-color="#fff0a4"/><stop offset=".35" stop-color="#dba83c"/><stop offset=".65" stop-color="#fff0a0"/><stop offset="1" stop-color="#b87616"/></linearGradient></defs>
<circle cx="512" cy="512" r="420" fill="none" stroke="url(#g)" stroke-width="18"/>
<g fill="url(#g)" stroke="#6e3d08" stroke-width="4" paint-order="stroke">
<text x="245" y="655" font-family="Georgia,serif" font-size="520" font-weight="bold">B</text>
<text x="465" y="725" font-family="Georgia,serif" font-size="520" font-weight="bold">R</text>
</g>
<path d="M415 240 C360 215 372 135 430 125 C455 60 550 65 573 130 C630 105 680 158 650 218 L610 255 L415 255Z" fill="url(#g)" stroke="#6e3d08" stroke-width="6"/>
</svg>"""

def render(svg, path):
    png = cairosvg.svg2png(bytestring=svg.encode("utf-8"), output_width=SIZE, output_height=SIZE)
    Image.open(BytesIO(png)).convert("RGBA").save(path, optimize=True)

render(main_svg, OUT / "icon.png")
render(adaptive_svg, OUT / "adaptive-icon.png")
print("Generated Brunchy premium gold app icons.")
