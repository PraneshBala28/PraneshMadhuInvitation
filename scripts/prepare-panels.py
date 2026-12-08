"""Crop simulation textures from the rendered PDF; original PNGs remain intact."""

from pathlib import Path

from PIL import Image, ImageChops

ASSETS = Path(__file__).resolve().parent.parent / "assets"

# Coordinates follow the visible dieline in the 1800 x 2400 cover render.
COVER_PANELS = {
    "wrapper-front": (206, 448, 1586, 1528),
    "wrapper-top": (206, 46, 1586, 448),
    "wrapper-bottom": (206, 1528, 1586, 2356),
    "wrapper-left": (110, 448, 206, 1528),
    "wrapper-right": (1586, 448, 1680, 1528),
}

with Image.open(ASSETS / "page-3.png") as cover:
    for name, bounds in COVER_PANELS.items():
        cover.crop(bounds).save(ASSETS / f"{name}.png")

# Remove the outer printer margin, not the artwork. Each sheet has a horizontal fold.
for number, names in ((1, ("invitation-back", "invitation-front")),
                      (2, ("invitation-english", "invitation-tamil"))):
    with Image.open(ASSETS / f"page-{number}.png") as sheet:
        for name, bounds in zip(names, ((66, 66, 1534, 1200), (66, 1200, 1534, 2334))):
            sheet.crop(bounds).save(ASSETS / f"{name}.png")

with Image.open(ASSETS / "page-1.png") as sheet:
    leaves = sheet.crop((66, 1840, 254, 2328)).convert("RGBA")
    red, green, blue = leaves.convert("RGB").split()
    green_over_red = ImageChops.subtract(green, red).point(lambda value: min(255, value * 12))
    green_over_blue = ImageChops.subtract(green, blue).point(lambda value: min(255, value * 4))
    leaves.putalpha(ImageChops.darker(green_over_red, green_over_blue))
    leaves.save(ASSETS / "banana-leaves.png")

print("Prepared five wrapper panels, four invitation faces, and original banana leaves.")
