#!/usr/bin/env python3
"""Usage: python scripts/make-icons.py path/to/logo.png [site_icons_dir]  (needs: pip install pillow)"""
import os, sys
from PIL import Image
src = Image.open(sys.argv[1]).convert("RGBA")
out = sys.argv[2] if len(sys.argv) > 2 else "icons"
def icon(size, scale, bg=(255, 255, 255, 255)):
    c = Image.new("RGBA", (size, size), bg)
    l = src.resize((int(size * scale),) * 2, Image.LANCZOS)
    o = (size - l.width) // 2
    c.paste(l, (o, o), l)
    return c.convert("RGB")
for d in (out, "desktop", "mobile/assets"): os.makedirs(d, exist_ok=True)
icon(512, 1).save("desktop/icon.png"); icon(1024, .8).save("mobile/assets/icon.png")
print("app icons created")
