#!/usr/bin/env python3
"""Generate genuine 16-bit pixel-art scenes, OG image, icons, and seamless audio loops."""

from __future__ import annotations

import math
import os
import random
import struct
import wave
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
SCENES = ROOT / "assets" / "scenes"
AUDIO = ROOT / "assets" / "audio"
IMAGES = ROOT / "assets" / "images"
PUBLIC = ROOT / "public"

NATIVE_W, NATIVE_H = 320, 180
SCALE = 4


def clamp(v: int) -> int:
    return max(0, min(255, v))


def mix(a: tuple[int, int, int], b: tuple[int, int, int], t: float) -> tuple[int, int, int]:
    return (
        clamp(int(a[0] + (b[0] - a[0]) * t)),
        clamp(int(a[1] + (b[1] - a[1]) * t)),
        clamp(int(a[2] + (b[2] - a[2]) * t)),
    )


def put(px, x: int, y: int, color: tuple[int, int, int], w: int = NATIVE_W, h: int = NATIVE_H) -> None:
    if 0 <= x < w and 0 <= y < h:
        px[x, y] = color


def rect(px, x: int, y: int, w: int, h: int, color: tuple[int, int, int], W: int = NATIVE_W, H: int = NATIVE_H) -> None:
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            put(px, xx, yy, color, W, H)


def dither_rect(px, x, y, w, h, c1, c2, W=NATIVE_W, H=NATIVE_H) -> None:
    for yy in range(y, y + h):
        for xx in range(x, x + w):
            put(px, xx, yy, c1 if (xx + yy) % 2 == 0 else c2, W, H)


def hline(px, x, y, w, color, W=NATIVE_W, H=NATIVE_H) -> None:
    for xx in range(x, x + w):
        put(px, xx, y, color, W, H)


def vline(px, x, y, h, color, W=NATIVE_W, H=NATIVE_H) -> None:
    for yy in range(y, y + h):
        put(px, x, yy, color, W, H)


def upscale(img: Image.Image, scale: int = SCALE) -> Image.Image:
    return img.resize((img.width * scale, img.height * scale), Image.Resampling.NEAREST)


def draw_rainy_night_desk() -> Image.Image:
    img = Image.new("RGB", (NATIVE_W, NATIVE_H), (8, 12, 28))
    px = img.load()

    sky_top = (10, 16, 42)
    sky_bot = (22, 34, 72)
    for y in range(0, 118):
        t = y / 118
        c = mix(sky_top, sky_bot, t)
        hline(px, 0, y, NATIVE_W, c)

    # distant city glow through the window
    for i, (bx, bh, col) in enumerate(
        [(18, 28, (28, 40, 78)), (40, 40, (24, 36, 70)), (62, 22, (32, 46, 86)), (86, 48, (20, 32, 64)),
         (118, 34, (30, 42, 80)), (148, 26, (26, 38, 74)), (176, 44, (22, 34, 68)), (208, 30, (34, 48, 88)),
         (236, 38, (24, 36, 70)), (268, 24, (30, 44, 82)), (292, 36, (20, 30, 62))]
    ):
        rect(px, bx, 78 - bh, 18 if i % 2 == 0 else 16, bh, col)
        for wy in range(82 - bh, 74, 5):
            for wx in range(bx + 3, bx + 14, 5):
                if (wx + wy + i) % 3 != 0:
                    put(px, wx, wy, (232, 196, 92) if (wx + wy) % 2 == 0 else (120, 176, 220))

    # moon
    for y in range(18, 36):
        for x in range(248, 266):
            if (x - 257) ** 2 + (y - 27) ** 2 <= 64:
                put(px, x, y, (236, 232, 196))
            if (x - 260) ** 2 + (y - 25) ** 2 <= 36:
                put(px, x, y, (22, 34, 72))

    # rain on glass
    rng = random.Random(7)
    for _ in range(140):
        x = rng.randint(8, 311)
        y = rng.randint(8, 112)
        length = rng.randint(3, 8)
        col = (150, 186, 230) if rng.random() > 0.4 else (96, 132, 186)
        for i in range(length):
            put(px, x, y + i, col)

    # window frame
    frame = (42, 30, 28)
    frame_hi = (78, 54, 42)
    rect(px, 0, 0, NATIVE_W, 8, frame)
    rect(px, 0, 112, NATIVE_W, 8, frame)
    rect(px, 0, 0, 8, 120, frame)
    rect(px, 312, 0, 8, 120, frame)
    rect(px, 156, 8, 8, 104, frame)
    hline(px, 8, 8, 304, frame_hi)
    vline(px, 8, 8, 104, frame_hi)
    # rain beads on sill
    rect(px, 0, 118, NATIVE_W, 6, (56, 38, 32))
    for x in range(12, 308, 11):
        put(px, x, 119, (120, 160, 200))
        put(px, x + 1, 120, (90, 130, 176))

    # room wall
    for y in range(124, NATIVE_H):
        hline(px, 0, y, NATIVE_W, (28, 22, 34) if y < 150 else (36, 26, 28))

    # desk
    rect(px, 0, 148, NATIVE_W, 32, (62, 40, 28))
    hline(px, 0, 148, NATIVE_W, (96, 64, 40))
    dither_rect(px, 0, 150, NATIVE_W, 8, (70, 46, 32), (58, 38, 26))
    rect(px, 0, 172, NATIVE_W, 8, (40, 26, 18))

    # monitor
    rect(px, 118, 92, 84, 54, (18, 20, 28))
    rect(px, 122, 96, 76, 42, (16, 48, 42))
    # code lines
    code_cols = [(86, 214, 164), (232, 196, 92), (120, 176, 220), (214, 122, 164)]
    rng = random.Random(21)
    for row, y in enumerate(range(100, 134, 4)):
        w = rng.randint(18, 62)
        hline(px, 126, y, w, code_cols[row % 4])
    rect(px, 150, 146, 20, 4, (28, 30, 38))
    rect(px, 142, 150, 36, 3, (22, 24, 30))

    # lamp
    rect(px, 42, 118, 6, 30, (48, 40, 36))
    rect(px, 28, 108, 34, 12, (196, 148, 64))
    rect(px, 30, 110, 30, 8, (240, 204, 110))
    # lamp glow
    for y in range(120, 148):
        for x in range(20, 78):
            dist = abs(x - 45) + abs(y - 128)
            if dist < 28 and (x + y) % 2 == 0:
                base = px[x, y]
                put(px, x, y, mix(base, (240, 196, 96), 0.28))

    # mug
    rect(px, 86, 136, 12, 12, (168, 64, 64))
    rect(px, 88, 138, 8, 8, (92, 42, 36))
    rect(px, 98, 139, 4, 6, (168, 64, 64))
    put(px, 90, 134, (200, 200, 210))
    put(px, 92, 133, (180, 186, 200))

    # plant
    rect(px, 230, 136, 16, 12, (92, 58, 40))
    for x, y in [(234, 128), (238, 124), (242, 128), (236, 122), (240, 120), (232, 132), (244, 132)]:
        put(px, x, y, (46, 122, 72))
        put(px, x + 1, y, (62, 150, 86))
        put(px, x, y - 1, (38, 104, 64))

    # notebook
    rect(px, 214, 140, 28, 10, (214, 206, 176))
    hline(px, 216, 143, 22, (90, 86, 78))
    hline(px, 216, 146, 18, (90, 86, 78))

    # headphones
    for x in range(268, 292):
        put(px, x, 132, (36, 36, 44))
    rect(px, 266, 134, 8, 12, (48, 48, 58))
    rect(px, 286, 134, 8, 12, (48, 48, 58))
    rect(px, 268, 136, 4, 8, (90, 70, 160))
    rect(px, 288, 136, 4, 8, (90, 70, 160))

    return img


def draw_fireplace_study() -> Image.Image:
    img = Image.new("RGB", (NATIVE_W, NATIVE_H), (36, 22, 18))
    px = img.load()

    # wood paneled wall
    for y in range(0, 128):
        hline(px, 0, y, NATIVE_W, (58, 34, 24) if y % 16 < 14 else (42, 24, 18))
    for x in range(0, NATIVE_W, 20):
        vline(px, x, 0, 128, (46, 26, 18))

    # bookshelf left
    rect(px, 8, 18, 70, 108, (48, 28, 18))
    rect(px, 10, 20, 66, 104, (32, 18, 12))
    shelves_y = [20, 46, 72, 98]
    book_palette = [
        (148, 52, 48), (52, 86, 132), (168, 124, 52), (62, 112, 72),
        (120, 64, 112), (176, 92, 48), (48, 72, 96), (132, 48, 64),
    ]
    rng = random.Random(11)
    for sy in shelves_y:
        hline(px, 10, sy + 22, 66, (70, 42, 26))
        x = 12
        while x < 72:
            bw = rng.randint(3, 6)
            bh = rng.randint(14, 20)
            col = book_palette[rng.randint(0, len(book_palette) - 1)]
            rect(px, x, sy + 22 - bh, bw, bh, col)
            vline(px, x, sy + 22 - bh, bh, mix(col, (255, 255, 255), 0.18))
            x += bw + 1

    # fireplace
    rect(px, 108, 36, 104, 92, (92, 48, 36))
    # bricks
    for y in range(38, 126, 6):
        offset = 0 if ((y - 38) // 6) % 2 == 0 else 6
        for x in range(110 + offset, 208, 12):
            rect(px, x, y, 11, 5, (124, 62, 44) if (x + y) % 3 else (108, 54, 40))
    rect(px, 124, 62, 72, 64, (18, 10, 8))
    # mantel
    rect(px, 100, 30, 120, 8, (86, 52, 32))
    hline(px, 100, 30, 120, (120, 78, 46))
    # fire
    fire = [
        (150, 118, (255, 214, 92)),
        (156, 112, (255, 168, 48)),
        (162, 108, (255, 122, 36)),
        (148, 110, (255, 92, 28)),
        (168, 114, (255, 196, 64)),
        (154, 104, (255, 236, 160)),
        (160, 100, (255, 180, 56)),
        (146, 116, (220, 72, 24)),
        (170, 118, (255, 140, 40)),
        (158, 96, (255, 248, 200)),
    ]
    for x, y, c in fire:
        rect(px, x, y, 6, 10, c)
        put(px, x + 2, y - 2, mix(c, (255, 255, 220), 0.4))
    # logs
    rect(px, 136, 116, 48, 6, (72, 42, 24))
    rect(px, 140, 112, 40, 5, (92, 54, 28))
    # glow on floor
    for y in range(128, 156):
        for x in range(112, 208):
            dist = abs(x - 160) + (y - 128)
            if dist < 50:
                put(px, x, y, mix(px[x, y], (180, 84, 32), max(0, 0.35 - dist / 180)))

    # painting
    rect(px, 236, 22, 64, 44, (70, 46, 28))
    rect(px, 240, 26, 56, 36, (48, 72, 92))
    rect(px, 248, 40, 18, 16, (36, 92, 64))
    rect(px, 268, 36, 20, 20, (42, 78, 58))
    hline(px, 240, 50, 56, (86, 120, 86))

    # floor
    for y in range(128, NATIVE_H):
        hline(px, 0, y, NATIVE_W, (72, 44, 28) if y % 8 < 7 else (56, 34, 22))
    # rug
    rect(px, 96, 150, 128, 24, (112, 36, 36))
    rect(px, 100, 153, 120, 18, (148, 48, 44))
    dither_rect(px, 104, 156, 112, 12, (148, 48, 44), (120, 40, 38))

    # armchair
    rect(px, 28, 118, 52, 40, (64, 42, 78))
    rect(px, 24, 126, 10, 32, (52, 34, 66))
    rect(px, 74, 126, 10, 32, (52, 34, 66))
    rect(px, 32, 122, 44, 16, (86, 56, 102))
    rect(px, 36, 140, 36, 10, (74, 48, 90))

    # side table + tea
    rect(px, 236, 132, 36, 8, (78, 48, 30))
    rect(px, 240, 140, 6, 28, (62, 38, 24))
    rect(px, 262, 140, 6, 28, (62, 38, 24))
    rect(px, 246, 122, 12, 10, (196, 188, 168))
    put(px, 250, 120, (220, 220, 230))
    put(px, 252, 119, (200, 206, 216))

    # candle on mantel
    rect(px, 196, 20, 6, 10, (232, 220, 180))
    put(px, 198, 18, (255, 196, 64))
    put(px, 199, 17, (255, 236, 140))

    return img


def draw_city_window() -> Image.Image:
    img = Image.new("RGB", (NATIVE_W, NATIVE_H), (6, 8, 20))
    px = img.load()

    for y in range(0, 130):
        t = y / 130
        hline(px, 0, y, NATIVE_W, mix((8, 10, 28), (18, 16, 42), t))

    # stars
    rng = random.Random(3)
    for _ in range(40):
        put(px, rng.randint(10, 310), rng.randint(8, 50), (210, 214, 230) if rng.random() > 0.5 else (140, 150, 190))

    # moon
    for y in range(14, 34):
        for x in range(36, 56):
            if (x - 46) ** 2 + (y - 24) ** 2 <= 70:
                put(px, x, y, (232, 228, 196))

    # skyline
    buildings = [
        (0, 70, 36, (16, 20, 40)),
        (32, 54, 28, (20, 24, 48)),
        (58, 78, 40, (14, 18, 36)),
        (96, 48, 32, (22, 26, 52)),
        (126, 86, 44, (12, 16, 34)),
        (168, 60, 30, (18, 22, 46)),
        (196, 92, 38, (14, 18, 38)),
        (232, 66, 34, (20, 24, 50)),
        (264, 80, 42, (12, 16, 32)),
        (300, 58, 20, (18, 22, 44)),
    ]
    for bx, top, bw, col in buildings:
        rect(px, bx, top, bw, 130 - top, col)
        hline(px, bx, top, bw, mix(col, (80, 90, 130), 0.35))
        for wy in range(top + 6, 122, 7):
            for wx in range(bx + 3, bx + bw - 3, 6):
                lit = ((wx * 3 + wy * 5) % 7) != 0
                if lit:
                    tone = (244, 206, 96) if (wx + wy) % 3 else (120, 196, 230)
                    if (wx + wy) % 11 == 0:
                        tone = (255, 110, 160)
                    put(px, wx, wy, tone)
                    put(px, wx + 1, wy, mix(tone, (255, 255, 255), 0.2))

    # neon sign
    rect(px, 176, 68, 28, 10, (20, 12, 28))
    hline(px, 178, 71, 24, (255, 72, 196))
    hline(px, 180, 74, 20, (80, 255, 220))

    # window frame overlay
    frame = (28, 24, 36)
    rect(px, 0, 0, NATIVE_W, 6, frame)
    rect(px, 0, 124, NATIVE_W, 8, frame)
    rect(px, 0, 0, 6, 132, frame)
    rect(px, 314, 0, 6, 132, frame)
    rect(px, 157, 6, 6, 118, frame)
    # glass reflection
    for y in range(10, 120, 9):
        put(px, 20, y, (70, 80, 120))
        put(px, 21, y + 1, (50, 58, 96))

    # interior desk
    rect(px, 0, 132, NATIVE_W, 48, (32, 24, 30))
    rect(px, 0, 146, NATIVE_W, 34, (54, 36, 32))
    hline(px, 0, 146, NATIVE_W, (86, 58, 42))
    dither_rect(px, 0, 148, NATIVE_W, 10, (60, 40, 34), (50, 34, 28))

    # laptop
    rect(px, 112, 118, 96, 28, (22, 24, 32))
    rect(px, 116, 121, 88, 20, (24, 56, 78))
    hline(px, 120, 126, 40, (90, 210, 190))
    hline(px, 120, 130, 56, (230, 190, 90))
    hline(px, 120, 134, 28, (120, 170, 220))
    rect(px, 108, 146, 104, 6, (30, 32, 40))

    # coffee
    rect(px, 78, 136, 12, 10, (40, 40, 48))
    rect(px, 80, 138, 8, 6, (70, 42, 28))
    put(px, 82, 134, (190, 196, 210))

    # small cactus
    rect(px, 236, 136, 10, 10, (120, 72, 48))
    rect(px, 239, 124, 4, 12, (46, 130, 78))
    rect(px, 236, 128, 3, 4, (46, 130, 78))
    rect(px, 243, 126, 3, 5, (46, 130, 78))

    # sticky notes
    rect(px, 256, 138, 10, 10, (236, 214, 92))
    rect(px, 268, 140, 10, 10, (236, 140, 160))

    return img


def draw_starlit_rooftop() -> Image.Image:
    """Locked pro scene so entitlement gating can be demonstrated."""
    img = Image.new("RGB", (NATIVE_W, NATIVE_H), (8, 8, 24))
    px = img.load()
    for y in range(0, 140):
        hline(px, 0, y, NATIVE_W, mix((6, 8, 28), (24, 16, 48), y / 140))
    rng = random.Random(99)
    for _ in range(70):
        put(px, rng.randint(0, 319), rng.randint(0, 90), (230, 230, 255))
    # milky way dither
    for y in range(20, 70):
        for x in range(80, 240):
            if (x * y) % 17 == 0:
                put(px, x, y, (90, 80, 140))
    # rooftop
    rect(px, 0, 130, NATIVE_W, 50, (28, 26, 36))
    for x in range(0, NATIVE_W, 16):
        rect(px, x, 130, 14, 4, (40, 38, 50))
    # railing
    hline(px, 0, 118, NATIVE_W, (70, 74, 92))
    for x in range(8, 320, 12):
        vline(px, x, 118, 14, (70, 74, 92))
    # telescope
    rect(px, 140, 108, 28, 6, (48, 52, 68))
    rect(px, 164, 100, 18, 8, (60, 64, 82))
    vline(px, 152, 114, 16, (48, 52, 68))
    # blanket + pillow
    rect(px, 40, 140, 50, 18, (92, 48, 78))
    rect(px, 46, 136, 16, 8, (180, 160, 140))
    # city silhouette
    for bx, bh in [(0, 24), (24, 36), (50, 20), (250, 30), (276, 42), (300, 22)]:
        rect(px, bx, 130 - bh, 22, bh, (12, 12, 28))
        put(px, bx + 6, 130 - bh + 8, (240, 200, 90))
    return img


def draw_og_image() -> Image.Image:
    # Compose a 240x126 native canvas then nearest-neighbor to 1200x630
    W, H = 240, 126
    img = Image.new("RGB", (W, H), (10, 12, 28))
    px = img.load()
    scene = draw_rainy_night_desk().resize((W, H), Image.Resampling.NEAREST)
    img.paste(scene, (0, 0))
    px = img.load()
    # darken for title readability
    for y in range(H):
        for x in range(W):
            put(px, x, y, mix(px[x, y], (6, 8, 18), 0.35), W, H)
    # pixel title plate
    rect(px, 18, 38, 204, 50, (12, 14, 28), W, H)
    rect(px, 20, 40, 200, 46, (22, 26, 48), W, H)
    # chunky title bars representing "FOCUS LOFI ROOM"
    title_color = (244, 214, 120)
    accent = (120, 210, 190)
    # F O C U S
    letters = [
        # F
        [(0, 0), (0, 1), (0, 2), (0, 3), (0, 4), (1, 0), (2, 0), (1, 2), (2, 2)],
        # O
        [(4, 0), (5, 0), (6, 0), (4, 1), (6, 1), (4, 2), (6, 2), (4, 3), (6, 3), (4, 4), (5, 4), (6, 4)],
        # C
        [(8, 0), (9, 0), (10, 0), (8, 1), (8, 2), (8, 3), (8, 4), (9, 4), (10, 4)],
        # U
        [(12, 0), (14, 0), (12, 1), (14, 1), (12, 2), (14, 2), (12, 3), (14, 3), (12, 4), (13, 4), (14, 4)],
        # S
        [(16, 0), (17, 0), (18, 0), (16, 1), (16, 2), (17, 2), (18, 2), (18, 3), (16, 4), (17, 4), (18, 4)],
    ]
    ox, oy, s = 28, 48, 3
    for glyph in letters:
        for gx, gy in glyph:
            rect(px, ox + gx * s, oy + gy * s, s, s, title_color, W, H)
    # LOFI ROOM
    lofi = [
        [(0, 0), (0, 1), (0, 2), (0, 3), (0, 4), (1, 4), (2, 4)],
        [(4, 0), (5, 0), (6, 0), (4, 1), (6, 1), (4, 2), (6, 2), (4, 3), (6, 3), (4, 4), (5, 4), (6, 4)],
        [(8, 0), (9, 0), (10, 0), (8, 1), (8, 2), (8, 3), (8, 4), (9, 2), (10, 2)],
        [(12, 0), (13, 0), (14, 0), (13, 1), (13, 2), (13, 3), (13, 4)],
        [(17, 0), (17, 1), (17, 2), (17, 3), (17, 4), (18, 0), (19, 0), (20, 1), (19, 2), (18, 2), (19, 3), (20, 4)],
        [(22, 0), (23, 0), (24, 0), (22, 1), (24, 1), (22, 2), (24, 2), (22, 3), (24, 3), (22, 4), (23, 4), (24, 4)],
        [(26, 0), (27, 0), (28, 0), (26, 1), (28, 1), (26, 2), (28, 2), (26, 3), (28, 3), (26, 4), (27, 4), (28, 4)],
        [(30, 0), (31, 0), (32, 0), (30, 1), (30, 2), (31, 2), (32, 2), (30, 3), (32, 4), (31, 4), (30, 4)],
    ]
    ox = 92
    s = 2
    oy = 50
    for glyph in lofi:
        for gx, gy in glyph:
            rect(px, ox + gx * s, oy + gy * s, s, s, accent, W, H)
    # subtitle pixels
    for x in range(36, 204, 3):
        put(px, x, 78, (180, 186, 210), W, H)
    return img.resize((1200, 630), Image.Resampling.NEAREST)


def draw_icon(size: int = 1024) -> Image.Image:
    native = 64
    img = Image.new("RGB", (native, native), (12, 14, 32))
    px = img.load()
    for y in range(native):
        hline(px, 0, y, native, mix((10, 12, 30), (28, 22, 48), y / native), native, native)
    # moon
    for y in range(8, 24):
        for x in range(40, 56):
            if (x - 48) ** 2 + (y - 16) ** 2 <= 40:
                put(px, x, y, (236, 228, 180), native, native)
    # window
    rect(px, 8, 10, 48, 28, (24, 40, 72), native, native)
    rect(px, 10, 12, 44, 24, (18, 32, 64), native, native)
    vline(px, 32, 12, 24, (42, 30, 28), native, native)
    hline(px, 10, 24, 44, (42, 30, 28), native, native)
    # rain
    for x, y in [(14, 16), (20, 20), (26, 14), (38, 18), (44, 22), (48, 15)]:
        put(px, x, y, (150, 186, 230), native, native)
        put(px, x, y + 1, (150, 186, 230), native, native)
    # desk
    rect(px, 6, 40, 52, 16, (70, 44, 30), native, native)
    rect(px, 22, 32, 20, 12, (20, 48, 42), native, native)
    rect(px, 12, 34, 8, 6, (220, 180, 80), native, native)
    return img.resize((size, size), Image.Resampling.NEAREST)


def write_wav(path: Path, samples: list[float], sample_rate: int = 22050) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "w") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(sample_rate)
        frames = b"".join(struct.pack("<h", max(-32767, min(32767, int(s * 32767)))) for s in samples)
        wf.writeframes(frames)


def seamless(samples: list[float], fade: int = 1024) -> list[float]:
    n = len(samples)
    fade = min(fade, n // 4)
    out = samples[:]
    for i in range(fade):
        t = i / fade
        out[i] = samples[i] * t + samples[n - fade + i] * (1 - t)
    return out[: n - fade]


def env_adsr(i: int, n: int, a=0.02, d=0.08, s=0.7, r=0.12) -> float:
    t = i / n
    if t < a:
        return t / a
    if t < a + d:
        return 1 - (1 - s) * ((t - a) / d)
    if t > 1 - r:
        return s * (1 - t) / r
    return s


def gen_lofi(seconds: float = 8.0, sr: int = 22050) -> list[float]:
    n = int(seconds * sr)
    out = [0.0] * n
    bpm = 80
    beat = int(sr * 60 / bpm)
    # Am F C G lofi progression, 2 beats each
    chords = [
        [220.00, 261.63, 329.63],
        [174.61, 220.00, 261.63],
        [261.63, 329.63, 392.00],
        [196.00, 246.94, 293.66],
    ]
    rng = random.Random(4)
    for i in range(n):
        t = i / sr
        chord = chords[(i // (beat * 2)) % 4]
        pad = 0.0
        for f in chord:
            pad += 0.07 * math.sin(2 * math.pi * f * t)
            pad += 0.03 * math.sin(2 * math.pi * (f * 0.5) * t)
        # vinyl crackle
        crackle = (rng.random() * 2 - 1) * 0.015
        # bass
        bass_f = chord[0] * 0.5
        bass = 0.12 * math.sin(2 * math.pi * bass_f * t)
        out[i] = pad + bass + crackle

    # drums
    for b in range(int(seconds * bpm / 60) + 1):
        start = b * beat
        # kick
        for i in range(int(0.12 * sr)):
            idx = start + i
            if idx >= n:
                break
            tt = i / sr
            freq = 90 * math.exp(-tt * 18)
            out[idx] += 0.55 * math.sin(2 * math.pi * freq * tt) * math.exp(-tt * 14)
        # snare on 2 and 4
        if b % 2 == 1:
            for i in range(int(0.1 * sr)):
                idx = start + i
                if idx >= n:
                    break
                tt = i / sr
                noise = rng.random() * 2 - 1
                out[idx] += 0.22 * noise * math.exp(-tt * 22)
        # hats
        for h in range(2):
            hs = start + h * (beat // 2)
            for i in range(int(0.03 * sr)):
                idx = hs + i
                if idx >= n:
                    break
                tt = i / sr
                out[idx] += 0.06 * (rng.random() * 2 - 1) * math.exp(-tt * 60)

    peak = max(0.001, max(abs(s) for s in out))
    out = [s / peak * 0.72 for s in out]
    return seamless(out, 2048)


def gen_rain(seconds: float = 4.0, sr: int = 22050) -> list[float]:
    n = int(seconds * sr)
    rng = random.Random(12)
    # brown-ish noise
    out = []
    last = 0.0
    for i in range(n):
        white = rng.random() * 2 - 1
        last = 0.98 * last + 0.02 * white
        drop = 0.0
        if rng.random() < 0.004:
            drop = (rng.random() * 0.4) * math.sin(2 * math.pi * rng.randint(800, 2400) * (i / sr))
        out.append(last * 0.9 + white * 0.08 + drop)
    peak = max(0.001, max(abs(s) for s in out))
    out = [s / peak * 0.55 for s in out]
    return seamless(out, 1500)


def gen_fireplace(seconds: float = 4.0, sr: int = 22050) -> list[float]:
    n = int(seconds * sr)
    rng = random.Random(8)
    out = []
    rumble = 0.0
    crackle_env = 0.0
    for i in range(n):
        rumble = 0.995 * rumble + 0.005 * (rng.random() * 2 - 1)
        if rng.random() < 0.01:
            crackle_env = rng.random() * 0.8
        crackle_env *= 0.92
        crackle = (rng.random() * 2 - 1) * crackle_env
        hiss = (rng.random() * 2 - 1) * 0.04
        out.append(rumble * 1.4 + crackle * 0.5 + hiss)
    peak = max(0.001, max(abs(s) for s in out))
    out = [s / peak * 0.6 for s in out]
    return seamless(out, 1500)


def gen_keyboard(seconds: float = 4.0, sr: int = 22050) -> list[float]:
    n = int(seconds * sr)
    rng = random.Random(19)
    out = [0.0] * n
    t = 0
    while t < n - 800:
        gap = rng.randint(int(0.08 * sr), int(0.28 * sr))
        t += gap
        freq = rng.choice([1800, 2100, 2400, 2700, 1500, 3200])
        length = rng.randint(int(0.012 * sr), int(0.03 * sr))
        amp = rng.uniform(0.25, 0.55)
        for i in range(length):
            idx = t + i
            if idx >= n:
                break
            tt = i / sr
            click = math.sin(2 * math.pi * freq * tt) * math.exp(-tt * 90)
            noise = (rng.random() * 2 - 1) * math.exp(-tt * 70)
            out[idx] += amp * (0.7 * click + 0.3 * noise)
        # occasional spacebar
        if rng.random() < 0.12:
            for i in range(int(0.04 * sr)):
                idx = t + i
                if idx >= n:
                    break
                tt = i / sr
                out[idx] += 0.3 * math.sin(2 * math.pi * 180 * tt) * math.exp(-tt * 40)
    peak = max(0.001, max(abs(s) for s in out))
    out = [s / peak * 0.7 for s in out]
    return seamless(out, 800)


def gen_chime(seconds: float = 1.4, sr: int = 22050) -> list[float]:
    n = int(seconds * sr)
    out = []
    freqs = [523.25, 659.25, 783.99]
    for i in range(n):
        t = i / sr
        s = 0.0
        for k, f in enumerate(freqs):
            delay = k * 0.12
            if t >= delay:
                tt = t - delay
                s += 0.28 * math.sin(2 * math.pi * f * tt) * math.exp(-tt * 2.4)
                s += 0.08 * math.sin(2 * math.pi * f * 2 * tt) * math.exp(-tt * 3.2)
        out.append(s)
    peak = max(0.001, max(abs(v) for v in out))
    return [v / peak * 0.7 for v in out]


def save_scene(name: str, img: Image.Image) -> None:
    SCENES.mkdir(parents=True, exist_ok=True)
    upscale(img).save(SCENES / f"{name}.png", optimize=True)


def main() -> None:
    save_scene("rainy-night-desk", draw_rainy_night_desk())
    save_scene("cozy-fireplace-study", draw_fireplace_study())
    save_scene("late-night-city-window", draw_city_window())
    save_scene("starlit-rooftop", draw_starlit_rooftop())

    og = draw_og_image()
    PUBLIC.mkdir(parents=True, exist_ok=True)
    IMAGES.mkdir(parents=True, exist_ok=True)
    og.save(PUBLIC / "og-image.png", optimize=True)
    og.save(IMAGES / "og-image.png", optimize=True)

    icon = draw_icon(1024)
    icon.save(IMAGES / "icon.png", optimize=True)
    icon.resize((48, 48), Image.Resampling.NEAREST).save(IMAGES / "favicon.png", optimize=True)
    icon.resize((512, 512), Image.Resampling.NEAREST).save(IMAGES / "splash-icon.png", optimize=True)
    icon.save(IMAGES / "android-icon-foreground.png", optimize=True)
    Image.new("RGB", (1024, 1024), (12, 14, 32)).save(IMAGES / "android-icon-background.png")
    icon.convert("L").resize((1024, 1024), Image.Resampling.NEAREST).save(IMAGES / "android-icon-monochrome.png")

    AUDIO.mkdir(parents=True, exist_ok=True)
    write_wav(AUDIO / "lofi.wav", gen_lofi())
    write_wav(AUDIO / "rain.wav", gen_rain())
    write_wav(AUDIO / "fireplace.wav", gen_fireplace())
    write_wav(AUDIO / "keyboard.wav", gen_keyboard())
    write_wav(AUDIO / "chime.wav", gen_chime())
    print("Generated scenes, OG image, icons, and WAV loops.")


if __name__ == "__main__":
    main()
