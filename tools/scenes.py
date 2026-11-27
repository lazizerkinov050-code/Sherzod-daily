# Paints the four original nature backgrounds into assets/: python3 tools/scenes.py
import numpy as np, sys, os
from PIL import Image, ImageFilter
W, H = 2560, 1600
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'assets')
rng = np.random.default_rng(7)
x = np.linspace(0, 1, W, dtype=np.float32)[None, :].repeat(H, 0)
y = np.linspace(0, 1, H, dtype=np.float32)[:, None].repeat(W, 1)
C = lambda s: np.array([int(s[i:i+2], 16) for i in (1, 3, 5)], np.float32) / 255

def noise(w, h, cx, cy, seed):
    g = np.random.default_rng(seed).random((cy + 2, cx + 2), dtype=np.float32)
    return np.asarray(Image.fromarray(g, 'F').resize((int(w * (cx + 1) / cx) + 1, int(h * (cy + 1) / cy) + 1), Image.BICUBIC))[:h, :w]
def fbm(w, h, cx, cy, seed, octaves=6, gain=.52):
    out, amp, tot = np.zeros((h, w), np.float32), 1.0, 0.0
    for o in range(octaves):
        a, b = min(cx << o, w), min(cy << o, h)
        out += amp * noise(w, h, a, b, seed + o * 31); tot += amp; amp *= gain
    return out / tot
def mix(img, color, a):
    a = np.clip(a, 0, 1)[..., None]; return img * (1 - a) + color * a
def grad(stops):
    pos = [p for p, _ in stops]
    return np.stack([np.interp(y, pos, [C(c)[i] for _, c in stops]) for i in range(3)], -1).astype(np.float32)
def smooth(a, b, v):
    t = np.clip((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def glow(img, cx, cy, r, color, strength):
    d = np.hypot((x - cx) * W / H, y - cy); return img + color * (np.exp(-(d / r) ** 2) * strength)[..., None]
def disc(img, cx, cy, r, color, soft=.0025):
    d = np.hypot((x - cx) * W / H, y - cy); return mix(img, color, smooth(r + soft, r - soft, d))
def clouds(img, seed, color, shade, lo, hi, cover, strength, stretch=(5, 16)):
    n = fbm(W, H, stretch[0], stretch[1], seed, 7, .58)
    band = smooth(lo - .08, lo + .06, y) * smooth(hi + .08, hi - .06, y)
    a = smooth(cover, cover + .28, n) * band * strength
    under = np.clip((n - np.roll(n, -22, 0)) * 5 + .5, 0, 1)[..., None]
    return mix(img, shade * (1 - under) + color * under, a)
def ridge(seed, base, amp, cells, rough=.55, sharp=1.0):
    n = np.zeros(W, np.float32); a = 1.0; t = 0
    for o in range(9):
        k = cells << o
        if k > W: break
        layer = noise(W, 1, k, 1, seed + o * 17)[0]
        if o < 4: layer = 1 - np.abs(layer * 2 - 1) * sharp
        n += a * layer; t += a; a *= rough
    n /= t; n = (n - n.min()) / (np.ptp(n) + 1e-6)
    return base - n * amp
def mountain(img, line, top, bottom, haze, haze_amt, seed, snow=None, light=None, side=1):
    L = line[None, :]; m = smooth(-1.2 / H, 1.2 / H, y - L)
    depth = np.clip((y - L) / .30, 0, 1)
    col = top * (1 - depth[..., None]) + bottom * depth[..., None]
    tex = fbm(W, H, 70, 90, seed, 5, .6) - .5
    col = col + tex[..., None] * .09
    if light is not None:
        # gullies running down the slopes give the faces light and shadow
        warp = (fbm(W, H, 9, 7, seed + 5, 5) - .5) * 260
        base = noise(W, 1, 90, 1, seed + 9)[0]
        cols = np.clip((np.arange(W)[None, :] + (y - L) * H * .55 * side + warp).astype(int), 0, W - 1)
        g = base[cols]; face = np.clip((g - np.roll(g, 9, 1)) * 5, -1, 1)
        col = col + (light * (np.clip(face, 0, 1) * .55 * (1 - depth * .7))[..., None]) - (np.clip(-face, 0, 1) * .10 * (1 - depth))[..., None]
    if snow is not None:
        n = fbm(W, H, 38, 55, seed + 3, 6, .62)
        peak = np.clip((np.percentile(line, 62) - L) / .12, 0, 1)
        s = smooth(.0, .03, peak * .085 + (n - .5) * .15 - (y - L) * .9)
        col = mix(col, snow, s * smooth(0, .12, peak))
    col = mix(col, haze, haze_amt * smooth(0, .22, y - L))
    return img * (1 - m[..., None]) + np.clip(col, 0, 1) * m[..., None]
def pines(img, seed, ground, n, hmin, hmax, color, x0=0, x1=1):
    r = np.random.default_rng(seed); mask = np.zeros((H, W), np.float32)
    for cx in r.uniform(x0, x1, n):
        px = int(cx * (W - 1)); gh = ground[px] * H; h = r.uniform(hmin, hmax) * H; w = h * r.uniform(.17, .25)
        top = int(max(0, gh - h)); bot = int(min(H, gh + 14))
        if bot <= top: continue
        L, R = int(max(0, px - w)), int(min(W, px + w + 1))
        yy, xx = np.mgrid[top:bot, L:R]
        t = np.clip((yy - (gh - h)) / h, 0, 1)
        half = w * t * (.62 + .38 * ((t * r.uniform(9, 14)) % 1)) + 1.1
        jag = (r.random(yy.shape) - .5) * 3
        mask[top:bot, L:R] = np.maximum(mask[top:bot, L:R], np.clip(half - np.abs(xx - px) + jag, 0, 1))
    mask = np.maximum(mask, smooth(-1 / H, 1 / H, y - ground[None, :]))
    return mix(img, color, mask)
def water(img, horizon, tint, tint_amt, ripple, seed, sheen=None):
    hz = int(horizon * H); rows = H - hz
    src_y = np.clip(hz - 1 - (np.arange(rows) * 1.12).astype(int), 0, hz - 1)
    d = np.linspace(0, 1, rows, dtype=np.float32)[:, None]
    n1 = fbm(W, rows, 22, 150, seed, 4, .6) - .5; n2 = fbm(W, rows, 60, 260, seed + 40, 3, .6) - .5
    dx = (n1 * ripple * (2 + 60 * d)).astype(int); dy = (n2 * ripple * (1 + 50 * d)).astype(int)
    yy = np.clip(src_y[:, None] + dy, 0, hz - 1); xx = np.clip(np.arange(W)[None, :] + dx, 0, W - 1)
    refl = img[yy, xx]
    refl = refl * (1 - (tint_amt * (.55 + .45 * d))[..., None]) + tint * (tint_amt * (.55 + .45 * d))[..., None]
    lines = np.clip((n2 + n1 * .6) * 3.2, 0, 1) * np.clip(d * 4, 0, 1)
    if sheen is not None: refl = mix(refl, sheen, lines * .20)
    img = img.copy(); img[hz:] = refl
    return img
def glitter(img, cx, horizon, color, seed, width=.03, strength=1.0):
    hz = int(horizon * H); rows = H - hz
    d = np.linspace(0, 1, rows, dtype=np.float32)[:, None]
    n = noise(W, rows, 300, max(2, rows // 5), seed) * .65 + noise(W, rows, 900, max(2, rows // 3), seed + 1) * .35
    spread = width + d * width * 4.5
    band = np.exp(-((x[hz:] - cx) / spread) ** 2)
    a = np.clip(smooth(.58, .82, n * (.55 + .45 * band)) * band * 1.6 + band ** 3 * .16 * (1 - d), 0, 1) * strength
    img = img.copy(); img[hz:] = mix(img[hz:], color, a)
    return img
def stars(img, count, until, seed, bright=1.0):
    r = np.random.default_rng(seed); layer = np.zeros((H, W), np.float32)
    px = r.integers(0, W, count); py = (r.random(count) ** 1.25 * until * H).astype(int)
    layer[py, px] = r.random(count) ** 3 * bright
    big = np.zeros_like(layer); k = count // 45; layer_i = r.choice(count, k, replace=False); big[py[layer_i], px[layer_i]] = 1
    soft = np.asarray(Image.fromarray((layer * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.6)), np.float32) / 255 * 2.2
    halo = np.asarray(Image.fromarray((big * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(2.4)), np.float32) / 255 * 22
    fade = smooth(until, until * .55, y)
    return img + (np.clip(soft + halo, 0, 1) * fade)[..., None] * C('#eaf0ff')
def finish(img, name, grain=.018, vignette=.22):
    d = np.hypot(x - .5, (y - .5) * .9)
    img = img * (1 - vignette * smooth(.35, .8, d))[..., None]
    img = img + ((rng.random((H, W), dtype=np.float32) - .5) * grain)[..., None]
    im = Image.fromarray((np.clip(img, 0, 1) * 255).astype(np.uint8)).resize((2048, 1280), Image.LANCZOS)
    im.save(f'{OUT}/bg-{name}.jpg', quality=80, optimize=True, progressive=True)
    print(name, os.path.getsize(f'{OUT}/bg-{name}.jpg') // 1024, 'KB')

def lake():
    h = .66
    img = grad([(0, '#3f78bd'), (.28, '#82b2e0'), (.47, '#d9e6ee'), (.56, '#ffe6c9'), (1, '#ffe6c9')])
    img = glow(img, .68, .30, .16, C('#fff1cf'), .42)
    img = clouds(img, 11, C('#ffffff'), C('#b7c9e0'), .06, .34, .50, .85)
    img = mountain(img, ridge(21, .60, .33, 3), C('#6d83a6'), C('#aabdd2'), C('#d8e3ec'), .75, 22, C('#f7fbff'), C('#ffd9b0') * .35, -1)
    img = mountain(img, ridge(46, .635, .22, 4), C('#3c5876'), C('#6f8ca1'), C('#bdd0da'), .55, 47, C('#eef6fb'), C('#ffd2a0') * .28, 1)
    left = ridge(63, .68, .20, 3, .5, .6) + smooth(.15, .75, x[0]) * .09
    img = mountain(img, left, C('#1f4545'), C('#35625c'), C('#8fb4b2'), .28, 64)
    img = pines(img, 5, np.minimum(left + .012, .668), 700, .012, .045, C('#173a38'), 0, .55)
    right = .675 - smooth(.52, 1, x[0]) * .12 + (noise(W, 1, 14, 1, 8)[0] - .5) * .025
    img = pines(img, 6, np.minimum(right, .668), 420, .025, .085, C('#12302f'), .62, 1)
    img = water(img, h, C('#1d5a6e'), .34, .75, 90, C('#e8f4f8'))
    img = mix(img, C('#e6f0f3'), np.exp(-((y - h) / .006) ** 2) * .5)
    shore = .975 - smooth(.62, 0, x[0]) * .12 + (noise(W, 1, 30, 1, 3)[0] - .5) * .02
    img = pines(img, 9, shore, 55, .06, .24, C('#08191a'), 0, .22)
    img = pines(img, 10, shore, 30, .05, .19, C('#08191a'), .86, 1)
    finish(img, 'mountain', .016, .16)

def sea():
    h = .58
    img = grad([(0, '#1668bd'), (.25, '#3f95dd'), (.46, '#93cdf0'), (.58, '#e4f4f8'), (1, '#e4f4f8')])
    img = glow(img, .64, .10, .10, C('#fffbe8'), .65); img = disc(img, .64, .10, .028, C('#fffdf4'), .006)
    img = clouds(img, 101, C('#ffffff'), C('#a9c9e6'), .20, .50, .49, .95, (4, 11))
    img = clouds(img, 131, C('#ffffff'), C('#cfe4f4'), .44, .56, .52, .75, (10, 40))
    img = mountain(img, h - .001 - np.clip(ridge(33, 0, .05, 5) * -1, 0, 1) * smooth(.30, .02, x[0]), C('#4d7d98'), C('#6f9fb4'), C('#cfe6ee'), .4, 34)
    sand_top = .80 + .075 * np.sin(x[0] * 2.4 + .5) + (noise(W, 1, 26, 1, 4)[0] - .5) * .018
    sea_col = grad([(0, '#0b5c8e'), (h, '#0f6495'), (.66, '#0d83a6'), (.76, '#25b4b8'), (.86, '#8fe0cd'), (1, '#b8ecd8')])
    wave = fbm(W, H, 40, 330, 55, 4, .6) - .5
    sea_col = sea_col + (wave * .30 * smooth(h, h + .06, y) * (1.1 - y * .6))[..., None]
    m = smooth(h - 1 / H, h + 1 / H, y); img = img * (1 - m[..., None]) + sea_col * m[..., None]
    img = glitter(img, .64, h, C('#f4fdff'), 61, .035, .8)
    for off, a, s in [(-.012, .95, 71), (-.055, .55, 72), (-.115, .38, 73)]:
        line = sand_top + off + (noise(W, 1, 55, 1, s)[0] - .5) * .016
        foam = np.exp(-((y - line[None, :]) / (.0035 + .006 * fbm(W, H, 90, 60, s, 4))) ** 2)
        img = mix(img, C('#fbfffd'), foam * smooth(.30, .72, fbm(W, H, 130, 120, s + 5, 4, .65)) * a * 1.35)
    sm = smooth(-.004, .006, y - sand_top[None, :])
    sand = grad([(0, '#e9cf9f'), (.78, '#d9b983'), (.86, '#ecd3a4'), (1, '#f4e2bb')]) + ((fbm(W, H, 500, 340, 80, 3, .7) - .5) * .13)[..., None]
    sand = mix(sand, C('#b39468'), np.exp(-((y - sand_top[None, :] - .012) / .014) ** 2) * .6)
    img = img * (1 - sm[..., None]) + sand * sm[..., None]
    finish(img, 'sea', .018, .13)

def beach():
    h = .60; sx = .56
    img = grad([(0, '#1d1a4e'), (.18, '#4a2a6e'), (.33, '#9c3f76'), (.45, '#e4605c'), (.54, '#ff9a4a'), (.60, '#ffd27a'), (1, '#ffd27a')])
    img = glow(img, sx, .545, .20, C('#ffb257'), .45); img = glow(img, sx, .545, .06, C('#ffe6a8'), .65)
    img = stars(img, 700, .24, 3, .7)
    img = clouds(img, 201, C('#ff8f6b'), C('#4b2763'), .10, .40, .50, .92, (4, 17))
    img = clouds(img, 231, C('#ffc27a'), C('#8d3562'), .38, .55, .53, .90, (6, 38))
    cape = h - np.clip(-ridge(33, 0, .075, 4), 0, 1) * smooth(.36, .02, x[0])
    img = mountain(img, np.minimum(cape, h), C('#3a1c48'), C('#4d2250'), C('#a4486a'), .2, 35)
    img = water(img, h, C('#2a1448'), .34, 1.7, 95, C('#ffb46e'))
    img = disc(img, sx, .548, .043, C('#fff6cf'), .003)
    img = glitter(img, sx, h, C('#ffdc90'), 62, .028, 1.0)
    sand_top = .87 + .05 * np.sin(x[0] * 3.1 + 2.2) + (noise(W, 1, 26, 1, 44)[0] - .5) * .016
    for off, a, s in [(-.008, .9, 91), (-.05, .45, 92)]:
        line = sand_top + off + (noise(W, 1, 60, 1, s)[0] - .5) * .014
        foam = np.exp(-((y - line[None, :]) / (.003 + .005 * fbm(W, H, 90, 60, s, 4))) ** 2)
        img = mix(img, C('#ffd9c2'), foam * smooth(.34, .74, fbm(W, H, 130, 120, s + 5, 4, .65)) * a * 1.2)
    sm = smooth(-.003, .005, y - sand_top[None, :])
    wet = grad([(0, '#7a3d52'), (.84, '#6a3248'), (.93, '#3c1c33'), (1, '#1e0f22')])
    wet = wet + ((fbm(W, H, 460, 300, 81, 3, .7) - .5) * .09)[..., None]
    wet = mix(wet, C('#ff9d66'), np.exp(-((x - sx) / .11) ** 2) * smooth(.99, .86, y) * .35)
    img = img * (1 - sm[..., None]) + wet * sm[..., None]
    # two leaning palm trees
    from PIL import ImageDraw
    S = 2; mask = Image.new('L', (W * S, H * S), 0); d = ImageDraw.Draw(mask); r = np.random.default_rng(12)
    for bx, by, tx, ty, size in [(.035, 1.02, .165, .36, 1.0), (.012, 1.02, .062, .55, .72)]:
        pts = []
        for i in range(41):
            t = i / 40; pts.append(((bx + (tx - bx) * t ** 1.6) * W * S, (by + (ty - by) * t) * H * S, (22 - 13 * t) * size * S))
        for (ax, ay, aw), (cx, cy, cw) in zip(pts, pts[1:]):
            d.line([(ax, ay), (cx, cy)], fill=255, width=int(aw * 2))
            d.ellipse([cx - cw, cy - cw, cx + cw, cy + cw], fill=255)
        ox, oy = pts[-1][0], pts[-1][1]
        for ang in [-175, -140, -108, -72, -38, -6, 28, 150]:
            a = np.radians(ang + r.uniform(-8, 8)); length = r.uniform(190, 285) * size * S
            prev = (ox, oy)
            for i in range(1, 33):
                t = i / 32
                p = (ox + np.cos(a) * length * t, oy + np.sin(a) * length * t + length * .62 * t * t)
                d.line([prev, p], fill=255, width=max(2, int(7 * size * S * (1 - t))))
                dirx, diry = p[0] - prev[0], p[1] - prev[1]; n = np.hypot(dirx, diry) + 1e-6; dirx, diry = dirx / n, diry / n
                leaf = length * .27 * np.sin(np.pi * min(.95, t * .9 + .06))
                for sg in (-1, 1):
                    ex = p[0] + (-diry * sg * .75 + dirx * .65) * leaf; ey = p[1] + (dirx * sg * .75 + diry * .65) * leaf + leaf * .45
                    d.polygon([prev, p, (ex, ey)], fill=255)
                prev = p
        for k in range(4):
            cx, cy = ox + r.uniform(-16, 16) * S, oy + r.uniform(2, 24) * S; q = 12 * size * S
            d.ellipse([cx - q, cy - q, cx + q, cy + q], fill=255)
    palm = np.asarray(mask.resize((W, H), Image.LANCZOS), np.float32) / 255
    img = mix(img, C('#170a1f'), palm)
    finish(img, 'beach', .02, .24)

def night():
    h = .69; mx, my = .60, .20
    img = grad([(0, '#050a1f'), (.30, '#0c1a42'), (.52, '#1d3566'), (.66, '#40598a'), (1, '#40598a')])
    band = np.exp(-(((y - .06) - (x - .15) * .55) / .13) ** 2)
    milk = fbm(W, H, 13, 10, 301, 7, .62)
    img = img + (band * smooth(.40, .80, milk) * .20 * smooth(.62, .3, y))[..., None] * C('#9fb4ff')
    img = stars(img, 5200, .62, 21, 1.0); img = stars(img + 0, 2600, .5, 22, .55)
    img = glow(img, mx, my, .17, C('#8fa8e0'), .30); img = glow(img, mx, my, .065, C('#fff0cc'), .38)
    d = np.hypot((x - mx) * W / H, y - my); R = .056
    tex = fbm(W, H, 55, 36, 311, 6, .62); mare = smooth(.46, .66, fbm(W, H, 26, 17, 312, 5, .6))
    limb = np.sqrt(np.clip(1 - (d / R) ** 2, 0, 1))
    moon = C('#fff6dc')[None, None, :] * (.80 + .20 * limb + (tex - .5) * .30 - mare * .20)[..., None]
    mm = smooth(R + .0015, R - .0015, d); img = img * (1 - mm[..., None]) + np.clip(moon, 0, 1) * mm[..., None]
    img = clouds(img, 321, C('#7d93c4'), C('#16254c'), .27, .45, .55, .62, (5, 30))
    img = mountain(img, ridge(121, .63, .30, 3), C('#2b416b'), C('#34507c'), C('#587099'), .65, 122, C('#c7d6f2'), C('#8fa6d8') * .30, 1)
    img = mountain(img, ridge(146, .665, .19, 4), C('#17274a'), C('#203559'), C('#3d5580'), .45, 147, C('#93a9d2'), C('#7d93c4') * .20, -1)
    left = ridge(163, .70, .14, 3, .5, .5) + smooth(.1, .6, x[0]) * .08
    img = mountain(img, left, C('#0a1530'), C('#0e1c3a'), C('#233a63'), .2, 164)
    img = pines(img, 25, np.minimum(left + .012, .70), 620, .012, .042, C('#070f24'), 0, .5)
    right = .705 - smooth(.55, 1, x[0]) * .10 + (noise(W, 1, 14, 1, 28)[0] - .5) * .022
    img = pines(img, 26, np.minimum(right, .70), 430, .022, .08, C('#060d20'), .66, 1)
    img = water(img, h, C('#071231'), .42, .85, 190, C('#8ea6d6'))
    img = glitter(img, mx, h, C('#fff0c8'), 63, .014, .9)
    shore = .985 - smooth(.55, 0, x[0]) * .11 + (noise(W, 1, 30, 1, 33)[0] - .5) * .018
    img = pines(img, 29, shore, 48, .07, .25, C('#02050f'), 0, .2)
    img = pines(img, 30, shore, 28, .06, .21, C('#02050f'), .85, 1)
    # a few warm cabin lights by the water
    for cx, cy in [(.725, .686), (.742, .688), (.31, .683)]:
        img = glow(img, cx, cy, .006, C('#ffae4a'), .9); img = glow(img, cx, cy + .028, .004, C('#ffae4a'), .35)
    finish(img, 'night', .022, .22)

for f in ([globals()[n] for n in sys.argv[1:]] or [lake, sea, beach, night]): f()
