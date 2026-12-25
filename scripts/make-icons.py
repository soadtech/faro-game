"""Dibuja los iconos de la app (faro sobre cielo de atardecer) sin dependencias.

    python3 scripts/make-icons.py
"""
import math, struct, zlib, os

def lerp(a, b, t): return a + (b - a) * t
def mix(c1, c2, t): return tuple(lerp(a, b, t) for a, b in zip(c1, c2))
def hexc(h): return ((h >> 16) & 255, (h >> 8) & 255, h & 255)

TOP, MID, LOW = hexc(0x2f5a78), hexc(0xe9a98f), hexc(0xf6d2b0)
CREAM, TEAL, DARK, ROOF, LIGHT = hexc(0xfff6ea), hexc(0x2f8f86), hexc(0x12343b), hexc(0x6fcbbd), hexc(0xffd27a)
CLOUD = hexc(0xfbe8de)

def sky(y):
    return mix(TOP, MID, y / 0.62) if y < 0.62 else mix(MID, LOW, (y - 0.62) / 0.38)

def color_at(x, y):
    c = sky(y)
    lx, ly = 0.5, 0.295  # centro del farol
    # Halo del farol
    d = math.hypot(x - lx, y - ly)
    c = mix(c, LIGHT, max(0, 1 - d / 0.28) ** 2 * 0.55)
    # Haces de luz hacia los lados
    for s in (-1, 1):
        dx = (x - lx) * s
        if dx > 0.05 and abs(y - ly) < 0.02 + dx * 0.16:
            c = mix(c, LIGHT, 0.32 * max(0, 1 - dx / 0.5))
    # Torre: tronco de cono con franjas
    if 0.38 <= y <= 0.80:
        k = (y - 0.38) / 0.42
        half = lerp(0.085, 0.13, k)
        if abs(x - 0.5) <= half:
            band = int((y - 0.38) / 0.084) % 2
            c = CREAM if band == 0 else TEAL
            if x > 0.5 + half * 0.35: c = mix(c, DARK, 0.18)  # cara en sombra
    # Galería, farol y tejado
    if 0.345 <= y < 0.38 and abs(x - 0.5) <= 0.125: c = DARK
    if 0.25 <= y < 0.345 and abs(x - 0.5) <= 0.065: c = LIGHT
    if 0.25 <= y < 0.345 and abs(x - 0.5) <= 0.075 and abs(x - 0.5) > 0.06: c = DARK
    if 0.15 <= y < 0.25:
        half = 0.09 * (y - 0.15) / 0.1
        if abs(x - 0.5) <= half: c = ROOF
    if math.hypot(x - 0.5, y - 0.14) < 0.018: c = LIGHT
    # Mar de nubes
    for cx, cy, r in ((0.12, 0.86, 0.17), (0.34, 0.9, 0.16), (0.62, 0.89, 0.18), (0.88, 0.85, 0.17), (0.5, 0.97, 0.2)):
        if math.hypot((x - cx) * 0.8, y - cy) < r * 0.6:
            c = mix(CLOUD, hexc(0xe8c4c0), max(0, (y - cy) / (r * 0.6)))
    return c

def render(n, ss=2):
    rows = []
    for j in range(n):
        row = bytearray()
        for i in range(n):
            acc = [0, 0, 0]
            for a in range(ss):
                for b in range(ss):
                    c = color_at((i + (a + 0.5) / ss) / n, (j + (b + 0.5) / ss) / n)
                    for k in range(3): acc[k] += c[k]
            row += bytes(int(v / (ss * ss) + 0.5) for v in acc)
        rows.append(bytes(row))
    return rows

def png(path, rows):
    n = len(rows)
    raw = b''.join(b'\x00' + r for r in rows)
    chunk = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', n, n, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)

out = os.path.join(os.path.dirname(__file__), '..', 'public', 'icons')
for n, name in ((512, 'icon-512.png'), (192, 'icon-192.png'), (180, 'apple-touch-icon.png'), (32, 'favicon-32.png')):
    png(os.path.join(out, name), render(n, 2 if n > 64 else 4))
    print('ok', name)
