"""Android launcher icons, splash screens and the notification icon, made from public/ art.

Run after `npx cap add android` (or whenever the icon changes):  python scripts/android-assets.py
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
RES = ROOT / "android/app/src/main/res"
MASKABLE = Image.open(ROOT / "public/icon-maskable-512.png").convert("RGBA")
ROUNDED = Image.open(ROOT / "public/icon-512.png").convert("RGBA")
BADGE = Image.open(ROOT / "public/badge-96.png").convert("RGBA")
DARK = (15, 15, 14, 255)  # --bg in dark theme

DENSITIES = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def texture(size: int) -> Image.Image:
    """The orange paper texture from the maskable icon's border, stretched to fill a square."""
    corner = MASKABLE.crop((0, 0, 60, 60)).resize((size, size), Image.LANCZOS)
    return corner.filter(ImageFilter.GaussianBlur(size / 90))


def adaptive_layers(px: int) -> tuple[Image.Image, Image.Image]:
    """Adaptive icon (108dp): textured background + artwork kept inside the 66dp safe zone."""
    bg = texture(px)
    fg = Image.new("RGBA", (px, px), (0, 0, 0, 0))
    art_px = round(px * 0.60)
    art = MASKABLE.resize((art_px, art_px), Image.LANCZOS)
    # feather the square edge so it melts into the background texture
    mask = Image.new("L", (art_px, art_px), 0)
    inset = round(art_px * 0.015)
    ImageDraw.Draw(mask).rounded_rectangle((inset, inset, art_px - inset, art_px - inset), radius=art_px // 8, fill=255)
    mask = mask.filter(ImageFilter.GaussianBlur(art_px / 120))
    art.putalpha(mask)
    off = (px - art_px) // 2
    fg.alpha_composite(art, (off, off))
    return bg, fg


def save(img: Image.Image, path: Path):
    path.parent.mkdir(parents=True, exist_ok=True)
    img.save(path, optimize=True)


for name, d in DENSITIES.items():
    folder = RES / f"mipmap-{name}"
    # legacy icons (Android 7 and older): 48dp
    legacy = round(48 * d)
    save(ROUNDED.resize((legacy, legacy), Image.LANCZOS), folder / "ic_launcher.png")
    bg, fg = adaptive_layers(round(108 * d))
    flat = bg.copy()
    flat.alpha_composite(fg)
    circle = Image.new("L", flat.size, 0)
    ImageDraw.Draw(circle).ellipse((0, 0, flat.width - 1, flat.height - 1), fill=255)
    rnd = flat.resize((legacy, legacy), Image.LANCZOS)
    rnd.putalpha(circle.resize((legacy, legacy), Image.LANCZOS))
    save(rnd, folder / "ic_launcher_round.png")
    save(fg, folder / "ic_launcher_foreground.png")
    save(bg, folder / "ic_launcher_background.png")

    # notification icon: white silhouette, 24dp
    n = round(24 * d)
    save(BADGE.resize((n, n), Image.LANCZOS), RES / f"drawable-{name}" / "ic_stat_mneme.png")

# adaptive icon XML: background image + foreground image
(RES / "mipmap-anydpi-v26").mkdir(parents=True, exist_ok=True)
for f in ("ic_launcher.xml", "ic_launcher_round.xml"):
    (RES / "mipmap-anydpi-v26" / f).write_text(
        '<?xml version="1.0" encoding="utf-8"?>\n'
        '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
        '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
        '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n'
        "</adaptive-icon>\n",
        encoding="utf-8",
    )

# splash: dark background, icon in the middle (Capacitor shows drawable/splash before the page loads)
for folder in RES.glob("drawable*"):
    target = folder / "splash.png"
    if not target.exists():
        continue
    w, h = Image.open(target).size
    img = Image.new("RGBA", (w, h), DARK)
    icon_px = round(min(w, h) * 0.28)
    icon = ROUNDED.resize((icon_px, icon_px), Image.LANCZOS)
    img.alpha_composite(icon, ((w - icon_px) // 2, (h - icon_px) // 2))
    save(img.convert("RGB"), target)

print("android assets written")
