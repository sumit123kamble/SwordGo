#!/usr/bin/env python3
"""
sprites.py - turn AI-generated images into game-ready PNGs.

Setup (once):   pip install pillow numpy

Commands
  strip     one animation -> one PNG strip (frames side by side, feet aligned)
  grid      slice a sheet into equal cells -> one PNG per cell (tiles, icons, pickups)
  seamless  make a background layer wrap horizontally, then resize it

Examples
  python tools/sprites.py strip art/raw/player_run.png -o public/assets/player_run.png --frames 4 --size 96x64 --height 48
  python tools/sprites.py strip f1.png f2.png f3.png -o public/assets/player_run.png --size 96x64 --height 48
  python tools/sprites.py grid art/raw/grass_tiles.png -o public/assets/tiles --cols 4 --rows 3 --size 32x32 --no-key
  python tools/sprites.py grid art/raw/icons.png -o public/assets/icons --cols 4 --rows 2 --size 48x48 --names sword1,sword2,sword3,potion,armor1,armor2,armor3
  python tools/sprites.py seamless art/raw/bg_far.png -o public/assets/bg_far.png --blend 160 --size 1024x576

Common options
  --key auto|#RRGGBB   background colour to remove (auto = colour of the top-left pixel)
  --tol 70             how close to the key colour counts as background (raise if a pink fringe remains)
  --height 48          (strip) tallest frame becomes this many px tall = the in-game hitbox height
  --colors 32          reduce to a shared palette (0 = off)
  --resample box|nearest   box (default) keeps detail when shrinking a big AI image
"""
import argparse
import sys
from pathlib import Path

import numpy as np
from PIL import Image


# ------------------------------------------------------------------ helpers --

def parse_size(text):
    w, h = text.lower().split('x')
    return int(w), int(h)


def resolve_key(text, img):
    if text == 'auto':
        return tuple(int(v) for v in np.array(img.convert('RGB'))[0, 0])
    text = text.lstrip('#')
    return tuple(int(text[i:i + 2], 16) for i in (0, 2, 4))


def key_out(img, key, tol):
    """Make the background colour transparent, then eat the 1-2px pink halo around the artwork."""
    rgba = np.array(img.convert('RGBA'))
    dist = np.sqrt(((rgba[:, :, :3].astype(np.int32) - np.array(key)) ** 2).sum(axis=2))
    clear = dist < tol
    near = dist < tol * 1.7
    for _ in range(2):  # remove halo pixels that touch transparency
        touching = (np.roll(clear, 1, 0) | np.roll(clear, -1, 0) | np.roll(clear, 1, 1) | np.roll(clear, -1, 1))
        clear = clear | (near & touching)
    rgba[:, :, 3] = np.where(clear, 0, 255)
    return Image.fromarray(rgba, 'RGBA')


def trim(img):
    """Crop to the opaque pixels. Returns None if the image is empty."""
    box = img.getchannel('A').point(lambda a: 255 if a > 0 else 0).getbbox()
    return img.crop(box) if box else None


def resize(img, size, method):
    """Resize with premultiplied alpha (no pink bleeding), then make alpha strictly on/off."""
    resample = Image.BOX if method == 'box' else Image.NEAREST
    out = img.convert('RGBa').resize(size, resample).convert('RGBA')
    alpha = out.getchannel('A').point(lambda a: 255 if a >= 128 else 0)
    out.putalpha(alpha)
    return out


def reduce_palette(img, colors):
    """Quantize to one shared palette; transparent pixels are ignored."""
    if colors <= 0:
        return img
    arr = np.array(img)
    opaque = arr[:, :, 3] > 0
    if not opaque.any():
        return img
    rgb = arr[:, :, :3].copy()
    rgb[~opaque] = rgb[opaque].mean(axis=0).astype(np.uint8)  # neutral fill so it doesn't skew the palette
    q = Image.fromarray(rgb, 'RGB').quantize(colors=colors, method=Image.MEDIANCUT).convert('RGB')
    out = np.array(q)
    result = np.dstack([out, arr[:, :, 3]])
    return Image.fromarray(result, 'RGBA')


def feet_x(img):
    """Horizontal position of the feet: mean x of the opaque pixels in the bottom ~12% of the sprite."""
    a = np.array(img.getchannel('A')) > 0
    rows = max(1, int(a.shape[0] * 0.12))
    xs = np.nonzero(a[-rows:])[1]
    return float(xs.mean()) if len(xs) else img.width / 2


def split_frames(img, count):
    """Cut a keyed strip into `count` frames at its widest empty gaps."""
    occupied = np.array(img.getchannel('A')).max(axis=0) > 0
    idx = np.nonzero(occupied)[0]
    if len(idx) == 0:
        sys.exit('Nothing left after removing the background. Check --key / --tol.')
    first, last = idx[0], idx[-1]

    gaps, start = [], None
    for x in range(first, last + 1):
        if not occupied[x] and start is None:
            start = x
        elif occupied[x] and start is not None:
            gaps.append((x - start, start, x))
            start = None
    if len(gaps) < count - 1:
        print(f'  warning: found only {len(gaps) + 1} separate figures, expected {count}; using equal slices')
        edges = np.linspace(first, last + 1, count + 1).astype(int)
    else:
        widest = sorted(sorted(gaps, reverse=True)[:count - 1], key=lambda g: g[1])
        edges = [first] + [(g[1] + g[2]) // 2 for g in widest] + [last + 1]
    return [img.crop((int(edges[i]), 0, int(edges[i + 1]), img.height)) for i in range(count)]


# ----------------------------------------------------------------- commands --

def cmd_strip(args):
    fw, fh = parse_size(args.size)
    pad = args.pad

    if len(args.inputs) == 1:
        src = Image.open(args.inputs[0]).convert('RGBA')
        key = resolve_key(args.key, src)
        keyed = key_out(src, key, args.tol)
        frames = split_frames(keyed, args.frames)
    else:  # one image per frame, in order
        frames = []
        for path in args.inputs:
            src = Image.open(path).convert('RGBA')
            frames.append(key_out(src, resolve_key(args.key, src), args.tol))

    frames = [trim(f) for f in frames]
    if any(f is None for f in frames):
        sys.exit('A frame came out empty. Check --key / --tol.')

    # One scale for ALL frames so the character keeps the same size between poses.
    max_h = max(f.height for f in frames)
    max_w = max(f.width for f in frames)
    fit = min((fh - 2 * pad) / max_h, (fw - 2 * pad) / max_w)
    scale = args.height / max_h if args.height else fit   # --height: tallest frame becomes exactly N px
    print(f'  {len(frames)} frames, scale {scale:.3f} (tallest frame {max_h}px -> {round(max_h * scale)}px)')
    if scale > fit + 1e-6:
        print('  warning: at this --height the frames do not fit the cell and will be clipped; use a bigger --size')

    sheet = Image.new('RGBA', (fw * len(frames), fh), (0, 0, 0, 0))
    for i, f in enumerate(frames):
        small = resize(f, (max(1, round(f.width * scale)), max(1, round(f.height * scale))), args.resample)
        x = round(fw / 2 - feet_x(small))        # feet on the cell's centre line
        y = fh - pad - small.height               # feet on the cell's bottom line
        cell = Image.new('RGBA', (fw, fh), (0, 0, 0, 0))
        cell.paste(small, (x, y), small)   # paste clips anything outside the cell
        sheet.paste(cell, (i * fw, 0))

    sheet = reduce_palette(sheet, args.colors)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out)
    print(f'  saved {out}  ({sheet.width}x{sheet.height})')

    if args.preview:  # 4x enlarged on a dark background, to inspect alignment
        bg = Image.new('RGBA', sheet.size, (40, 40, 48, 255))
        bg.alpha_composite(sheet)
        big = bg.resize((sheet.width * 4, sheet.height * 4), Image.NEAREST)
        # draw cell borders and the feet line
        px = big.load()
        for i in range(len(frames) + 1):
            for y in range(big.height):
                if i * fw * 4 < big.width:
                    px[i * fw * 4, y] = (90, 90, 110, 255)
        for x in range(big.width):
            px[x, (fh - pad) * 4 - 1] = (200, 80, 80, 255)
        prev = out.with_name(out.stem + '_preview.png')
        big.save(prev)
        print(f'  preview {prev}')


def cmd_grid(args):
    cw_out, ch_out = parse_size(args.size)
    src = Image.open(args.inputs[0]).convert('RGBA')
    names = args.names.split(',') if args.names else None
    cell_w, cell_h = src.width / args.cols, src.height / args.rows
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    n = 0
    for r in range(args.rows):
        for c in range(args.cols):
            box = (round(c * cell_w) + args.inset, round(r * cell_h) + args.inset,
                   round((c + 1) * cell_w) - args.inset, round((r + 1) * cell_h) - args.inset)
            cell = src.crop(box)
            name = names[n] if names and n < len(names) else f'cell_{r}{c}'
            n += 1

            if args.no_key:               # tiles: keep the whole cell, just resize
                result = resize(cell.convert('RGBA'), (cw_out, ch_out), args.resample)
                result.putalpha(255)
            else:                         # icons / pickups: remove background, fit and centre
                keyed = key_out(cell, resolve_key(args.key, cell), args.tol)
                t = trim(keyed)
                if t is None:
                    print(f'  skipped empty cell {name}')
                    continue
                s = min((cw_out - 2 * args.pad) / t.width, (ch_out - 2 * args.pad) / t.height)
                small = resize(t, (max(1, round(t.width * s)), max(1, round(t.height * s))), args.resample)
                result = Image.new('RGBA', (cw_out, ch_out), (0, 0, 0, 0))
                result.alpha_composite(small, ((cw_out - small.width) // 2, (ch_out - small.height) // 2))

            result = reduce_palette(result, args.colors)
            result.save(out_dir / f'{name}.png')
            print(f'  saved {out_dir / name}.png')


def cmd_seamless(args):
    src = Image.open(args.inputs[0]).convert('RGBA')
    img = src
    if args.blend > 0:
        w, h = src.size
        b = min(args.blend, w // 2)
        a = np.array(src.convert('RGBa')).astype(np.float32)   # premultiplied: no halos on transparent edges
        out_w = w - b
        out = a[:, :out_w].copy()
        ramp = np.linspace(0, 1, b, dtype=np.float32)[None, :, None]
        # Left edge becomes a mix that starts as "what follows the right edge" and fades into the picture,
        # so when the image repeats, the right edge flows straight into the left edge.
        out[:, :b] = a[:, out_w:] * (1 - ramp) + out[:, :b] * ramp
        img = Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBa').convert('RGBA')
    if args.size:
        img = img.resize(parse_size(args.size), Image.BOX if args.resample == 'box' else Image.NEAREST)
    img = reduce_palette(img, args.colors) if args.colors else img
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    img.save(out)
    print(f'  saved {out}  ({img.width}x{img.height})')


# --------------------------------------------------------------------- main --

def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest='cmd', required=True)

    def common(sp):
        sp.add_argument('inputs', nargs='+')
        sp.add_argument('-o', '--out', required=True)
        sp.add_argument('--key', default='auto')
        sp.add_argument('--tol', type=int, default=70)
        sp.add_argument('--colors', type=int, default=32)
        sp.add_argument('--resample', choices=['box', 'nearest'], default='box')
        sp.add_argument('--pad', type=int, default=2)

    s = sub.add_parser('strip'); common(s)
    s.add_argument('--frames', type=int, default=1)
    s.add_argument('--size', required=True)
    s.add_argument('--height', type=int, default=0,
                   help='tallest frame becomes exactly this many px tall (use the in-game hitbox height)')
    s.add_argument('--preview', action='store_true')
    s.set_defaults(fn=cmd_strip)

    g = sub.add_parser('grid'); common(g)
    g.add_argument('--cols', type=int, required=True)
    g.add_argument('--rows', type=int, required=True)
    g.add_argument('--size', required=True)
    g.add_argument('--names')
    g.add_argument('--inset', type=int, default=0, help='pixels to shave off every cell edge (removes borders)')
    g.add_argument('--no-key', action='store_true', help='tiles: keep the background, do not make it transparent')
    g.set_defaults(fn=cmd_grid)

    w = sub.add_parser('seamless'); common(w)
    w.add_argument('--blend', type=int, default=160)
    w.add_argument('--size')
    w.set_defaults(fn=cmd_seamless, colors=0)

    args = p.parse_args()
    if args.cmd == 'seamless' and '--colors' not in sys.argv:
        args.colors = 0
    args.fn(args)


if __name__ == '__main__':
    main()