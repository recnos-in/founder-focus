#!/usr/bin/env python3
"""Generate the Founder Focus icon set with zero dependencies.

Draws a minimal mark — a graphite rounded square with a gold "focus reticle"
(a pause bar pair inside a ring) — and writes 16/32/48/128 px PNGs.

PNG is written by hand (zlib + CRC) so this runs anywhere with stdlib only.
Run:  python3 assets/make-icons.py
"""

import math
import os
import struct
import zlib

OUT_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "icons")
SIZES = (16, 32, 48, 128)

BG = (18, 18, 20)        # graphite, matches the friction screen
GOLD = (200, 164, 92)    # accent from the UI
INK = (233, 229, 220)    # light text tone


def rounded_square_alpha(x, y, size, radius):
    """Coverage in [0,1] for a rounded square filling the canvas."""
    cx, cy = size / 2.0, size / 2.0
    half = size / 2.0
    ax, ay = abs(x - cx), abs(y - cy)
    # distance into the corner region
    qx = ax - (half - radius)
    qy = ay - (half - radius)
    if qx <= 0 or qy <= 0:
        inside = max(ax, ay) <= half
        return 1.0 if inside else 0.0
    d = math.hypot(qx, qy)
    if d <= radius:
        return 1.0
    if d >= radius + 1.0:
        return 0.0
    return radius + 1.0 - d  # soft edge


def ring_alpha(x, y, size, radius, thickness):
    cx, cy = size / 2.0, size / 2.0
    d = math.hypot(x - cx, y - cy)
    outer, inner = radius + thickness / 2.0, radius - thickness / 2.0
    if d <= inner:
        return 0.0
    if d >= outer:
        return 0.0
    edge = min(outer - d, d - inner)
    return max(0.0, min(1.0, edge))


def bar_alpha(x, y, size, bar_w, bar_h, gap):
    """Two vertical pause bars centred in the ring."""
    cx, cy = size / 2.0, size / 2.0
    top, bottom = cy - bar_h / 2.0, cy + bar_h / 2.0
    if not (top <= y <= bottom):
        return 0.0
    left1, right1 = cx - gap / 2.0 - bar_w, cx - gap / 2.0
    left2, right2 = cx + gap / 2.0, cx + gap / 2.0 + bar_w
    for lo, hi in ((left1, right1), (left2, right2)):
        if lo - 1 <= x <= hi + 1:
            return max(0.0, min(1.0, min(x - lo, hi - x) + 0.5))
    return 0.0


def blend(dst, src, a):
    return tuple(int(round(d + (s - d) * a)) for d, s in zip(dst, src))


def render(size):
    px = [[(0, 0, 0, 0)] * size for _ in range(size)]
    radius = max(2.0, size * 0.22)
    ring_r = size * 0.28
    ring_t = max(1.0, size * 0.075)
    bar_h = size * 0.30
    bar_w = max(1.0, size * 0.075)
    gap = size * 0.11

    # Supersample on small canvases so 16px stays legible.
    ss = 4 if size <= 48 else 2
    step = 1.0 / ss

    for y in range(size):
        for x in range(size):
            r = g = b = a = 0.0
            for sy in range(ss):
                for sx in range(ss):
                    fx, fy = x + (sx + 0.5) * step, y + (sy + 0.5) * step
                    cov = rounded_square_alpha(fx, fy, size, radius)
                    if cov <= 0:
                        continue
                    col = BG
                    ring = ring_alpha(fx, fy, size, ring_r, ring_t)
                    if ring > 0:
                        col = blend(col, GOLD, ring)
                    bar = bar_alpha(fx, fy, size, bar_w, bar_h, gap)
                    if bar > 0:
                        col = blend(col, INK, bar)
                    r += col[0] * cov
                    g += col[1] * cov
                    b += col[2] * cov
                    a += cov
            n = ss * ss
            if a <= 0:
                continue
            px[y][x] = (
                int(round(r / a)),
                int(round(g / a)),
                int(round(b / a)),
                int(round(255 * min(1.0, a / n))),
            )
    return px


def write_png(path, pixels):
    size = len(pixels)
    raw = bytearray()
    for row in pixels:
        raw.append(0)  # filter type 0
        for r, g, b, a in row:
            raw += bytes((r, g, b, a))

    def chunk(tag, data):
        payload = tag + data
        return (
            struct.pack(">I", len(data))
            + payload
            + struct.pack(">I", zlib.crc32(payload) & 0xFFFFFFFF)
        )

    header = struct.pack(">IIBBBBB", size, size, 8, 6, 0, 0, 0)  # 8-bit RGBA
    png = (
        b"\x89PNG\r\n\x1a\n"
        + chunk(b"IHDR", header)
        + chunk(b"IDAT", zlib.compress(bytes(raw), 9))
        + chunk(b"IEND", b"")
    )
    with open(path, "wb") as fh:
        fh.write(png)


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    for size in SIZES:
        px = render(size)
        path = os.path.join(OUT_DIR, f"icon{size}.png")
        write_png(path, px)
        print(f"wrote {path} ({os.path.getsize(path)} bytes)")


if __name__ == "__main__":
    main()
