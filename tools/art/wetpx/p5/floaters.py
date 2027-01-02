"""不迈步的敌人（黑色安息日漂浮、娃娃脸拖着电脑飘、冲突游动）：把原来的待机动画按画面实际大小重新缩一遍。

原来是每帧直接按 0.78 倍抽行抽列，整体上下浮 1 像素就会取到另一批像素行，所以一直闪。
这里先把各帧的上下浮动对齐，再按面积取多数色缩小，最后用整像素补回浮动：没动的地方每张完全相同。
"""
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[4]
K = 0.78
SPECS = dict(blacksabbath=((80, 70), (32, 62), 6), babyface=((73, 55), (22, 54), 6), clash=((73, 53), (29, 52), 8))


def bob(a, b):
    """b 相对 a 整体上下移了几像素，只看上半截：下摆和鱼尾自己会动。"""
    half = a.shape[0] // 2
    diff = lambda d: (np.roll(b, d, 0)[:half] != a[:half]).any(-1).sum()
    return min((-3, -2, -1, 0, 1, 2, 3), key=lambda d: (diff(d), abs(d)))


def shrink(im, pivot):
    h, w = im.shape[:2]
    W, H = int(np.ceil(w * K)) + 2, int(np.ceil(h * K)) + 2
    px, py = round(pivot[0] * K) + 1, round(pivot[1] * K) + 1
    out = np.zeros((H, W, 4), np.uint8)
    for y in range(H):
        for x in range(W):
            ya, xa = pivot[1] + (y - py) / K, pivot[0] + (x - px) / K
            votes = Counter()
            for v in range(int(np.floor(ya)), int(np.ceil(ya + 1 / K))):
                for u in range(int(np.floor(xa)), int(np.ceil(xa + 1 / K))):
                    if 0 <= v < h and 0 <= u < w:
                        area = (min(v + 1, ya + 1 / K) - max(v, ya)) * (min(u + 1, xa + 1 / K) - max(u, xa))
                        c = im[v, u]
                        if area > 1e-6:
                            # 眼睛、高光这类亮的小点和墨线都容易在缩小时丢，亮点略加权
                            votes[tuple(int(q) for q in c) if c[3] > 40 else None] += area * (1.25 if c[3] > 40 and c[:3].max() > 200 else 1)
            best = votes.most_common(1)
            if best and best[0][0]:
                out[y, x] = best[0][0]
    return out, (px, py)


def frames(cid):
    (w, h), pivot, fps = SPECS[cid]
    sheet = np.array(Image.open(ROOT / f'第五部/assets/chars/{cid}.png').convert('RGBA'))
    sheet[sheet[..., 3] <= 40] = 0
    src = [sheet[:h, i * w:(i + 1) * w] for i in range(4)]
    move = [bob(src[0], s) for s in src]
    if cid == 'blacksabbath':                   # 原来第三张是整个人重新抽过样的同一姿势，没有新动作，直接用第一张
        src, move = [src[0], src[0], np.roll(src[0], 1, 0), src[0]], [0, 0, -1, 0]
    small = [shrink(np.roll(s, d, 0), pivot) for s, d in zip(src, move)]
    # 移回去：原来往下浮的帧整像素往下挪
    return [np.roll(im, -d, 0) for (im, _), d in zip(small, move)], small[0][1], fps, move


def packed():
    """写成 data/gait.js 里的一项：只有 float 一行，没有站立和走路。"""
    import base64
    import io
    res = {}
    for cid in SPECS:
        fs, pivot, fps, _ = frames(cid)
        h, w = fs[0].shape[:2]
        sheet = Image.fromarray(np.concatenate(fs, 1))
        buf = io.BytesIO()
        sheet.save(buf, 'PNG', optimize=True)
        res[cid] = {'image': 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode(), 'cell': [w, h], 'pivot': list(pivot),
                    'top': pivot[1] - int(np.flatnonzero(fs[0][..., 3].any(1))[0]), 'float': {'fps': fps}, 'scale': K,
                    'clips': {'float': {'row': 0, 'frames': len(fs)}}}
    return res


if __name__ == '__main__':
    import sys
    rows = []
    for cid in SPECS:
        fs, pivot, fps, move = frames(cid)
        print(cid, fs[0].shape, pivot, fps, '浮动', move, '和第一张不同的像素', [int((np.roll(f, d, 0) != fs[0]).any(-1).sum()) for f, d in zip(fs, move)])
        (w, h), p, _ = SPECS[cid]
        old = Image.open(ROOT / f'第五部/assets/chars/{cid}.png').convert('RGBA').crop((0, 0, w, h)).resize((round(w * K), round(h * K)), Image.NEAREST)
        rows.append([old] + [Image.fromarray(f) for f in fs])
    S = Image.new('RGB', (5 * 66 * 5, 3 * 58 * 5), '#5a6078')
    for j, r in enumerate(rows):
        for i, im in enumerate(r):
            b = im.resize((im.width * 5, im.height * 5), Image.NEAREST)
            S.paste(b, (i * 330, j * 290), b)
    S.save(sys.argv[1])
