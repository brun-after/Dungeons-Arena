"""Rebuild the normalized silhouettes used by the equipped 3D models (Pillow)."""
from collections import defaultdict
from pathlib import Path
import json
import math
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SIZE = 96


def simplify(points, tolerance=0.78):
    a, b = points[0], points[-1]
    dx, dy = b[0] - a[0], b[1] - a[1]
    def distance(p):
        t = max(0, min(1, ((p[0]-a[0])*dx+(p[1]-a[1])*dy) / (dx*dx+dy*dy or 1)))
        return math.hypot(p[0]-a[0]-t*dx, p[1]-a[1]-t*dy)
    index = max(range(len(points)), key=lambda i: distance(points[i]))
    if distance(points[index]) <= tolerance:
        return [a, b]
    return simplify(points[:index+1])[:-1] + simplify(points[index:])


def contours(path):
    mask = Image.open(path).convert('RGBA').getchannel('A').resize((SIZE, SIZE), Image.Resampling.LANCZOS)
    inside = {(x, y) for y in range(SIZE) for x in range(SIZE) if mask.getpixel((x,y)) >= 60}
    edges = defaultdict(set)
    for x,y in inside:
        for neighbor,a,b in [((x,y-1),(x,y),(x+1,y)),((x+1,y),(x+1,y),(x+1,y+1)),
                             ((x,y+1),(x+1,y+1),(x,y+1)),((x-1,y),(x,y+1),(x,y))]:
            if neighbor not in inside:
                edges[a].add(b)
    loops = []
    while edges:
        start = min(edges)
        p = start
        loop = []
        while True:
            loop.append(p)
            q = min(edges[p])
            edges[p].remove(q)
            if not edges[p]:
                del edges[p]
            p = q
            if p == start:
                break
        area = sum(a[0]*b[1]-b[0]*a[1] for a,b in zip(loop,loop[1:]+loop[:1]))
        if abs(area) < 9:
            continue
        half = len(loop)//2
        reduced = simplify(loop[:half+1])[:-1] + simplify(loop[half:]+[start])[:-1]
        if len(reduced)>=3:
            loops.append((area, reduced))
    return [[n for p in loop for n in p] for _,loop in sorted(loops, key=lambda e:-abs(e[0]))]

if __name__ == '__main__':
    shapes = {src.stem:contours(src) for src in sorted((ROOT/'src/assets/inventario').glob('*.webp'))}
    assert len(shapes) and all(shapes.values())
    (ROOT/'src/data/contornos-inventario.json').write_text(json.dumps(shapes,separators=(',',':'))+'\n',encoding='utf8')
