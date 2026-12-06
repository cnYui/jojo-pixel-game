"""生图原稿 -> 替身原画 / 图集缩到游戏分辨率。

两步：
  prep()   抠底、取主体，缩到 2 倍游戏分辨率（默认高 120，格 192x168（缩 2.4 倍成 80x70））。动作姿势在这一层烘，肢体粗、切件不碎。
  reduce() 把烘好的整张图集面积平均缩一半，鲜艳度拉回、统一限色、去孤立杂点，成为游戏分辨率（约 50 像素高）。
接口给透明底就直接用 Alpha；给纯色底就按四角取色并只抠与边缘连通的部分。
"""
import io
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

OUTLINE = (28, 20, 40)
HI = dict(height=120, cell=(192, 168), anchor=(76, 148))
FACTOR = 2.4   # 烘完整张图集缩回游戏分辨率的倍数：192x168 -> 80x70，主体约 50 像素高


def key_background(image, tolerance=70):
    image = image.convert('RGBA')
    arr = np.array(image).astype(int)
    if arr[2, 2, 3] < 128:
        return image      # 接口已给透明底，不再按颜色抠（否则会连黑描边一起抠掉）
    corners = [arr[2, 2], arr[2, -3], arr[-3, 2], arr[-3, -3]]
    bg = np.median(np.array(corners), axis=0)[:3]
    mask = np.abs(arr[..., :3] - bg).sum(-1) < tolerance
    lab, _ = ndimage.label(mask)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    mask = np.isin(lab, list(edge))
    out = np.array(image)
    out[mask, 3] = 0
    return Image.fromarray(out)


def _bleed(arr):
    """透明处的颜色换成最近的主体色，缩小时边缘不混进底色。"""
    solid = arr[..., 3] > 127
    idx = ndimage.distance_transform_edt(~solid, return_distances=False, return_indices=True)
    filled = arr[idx[0], idx[1]].copy()
    filled[..., 3] = 255
    return filled


def prep(raw_bytes, height=HI['height'], cell=HI['cell'], anchor=HI['anchor'], max_width=None):
    image = key_background(Image.open(io.BytesIO(raw_bytes)))
    image = image.crop(image.getchannel('A').point(lambda p: 255 if p > 127 else 0).getbbox())
    k = height / image.height
    if max_width and image.width * k > max_width:
        k = max_width / image.width
    w, h = max(1, round(image.width * k)), max(1, round(image.height * k))
    rgb = Image.fromarray(_bleed(np.array(image))).convert('RGB').resize((w, h), Image.Resampling.LANCZOS)
    alpha = image.getchannel('A').resize((w, h), Image.Resampling.LANCZOS).point(lambda p: 255 if p >= 128 else 0)
    sprite = Image.merge('RGBA', (*rgb.split(), alpha))
    sprite = sprite.crop(sprite.getchannel('A').getbbox())
    cx = float(np.nonzero(np.array(sprite.getchannel('A')))[1].mean())
    canvas = Image.new('RGBA', cell)
    canvas.alpha_composite(sprite, (round(anchor[0] - cx), anchor[1] - sprite.height + 2))
    return canvas


def reduce(image, factor=2, colours=56, sat=1.12):
    """整张图（可为图集）缩小 factor 倍，统一限色。"""
    w, h = round(image.width / factor), round(image.height / factor)
    arr = np.array(image)
    rgb = Image.fromarray(_bleed(arr)).convert('RGB').resize((w, h), Image.Resampling.LANCZOS)
    hsv = np.array(rgb.convert('HSV')).astype(float)
    hsv[..., 1] = np.clip(hsv[..., 1] * sat, 0, 255)
    rgb = Image.fromarray(hsv.astype(np.uint8), 'HSV').convert('RGB')
    a = np.array(image.getchannel('A').resize((w, h), Image.Resampling.LANCZOS)) >= 128
    # 只用主体像素建调色板，不让透明处的填色占名额
    solid = np.array(rgb)[a]
    pal = Image.fromarray(solid.reshape(-1, 1, 3)).quantize(colours, Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    px = np.array(rgb.quantize(palette=pal, dither=Image.Dither.NONE).convert('RGB'))
    lab, _ = ndimage.label(a, np.ones((3, 3)))
    cnt = np.bincount(lab.ravel()); cnt[0] = 0
    a &= cnt[lab] >= 4
    # 贴着透明的偏亮像素压暗一点，补回缩小时丢的细描边
    pad = np.pad(a, 1)
    edge = a & ~(pad[:-2, 1:-1] & pad[2:, 1:-1] & pad[1:-1, :-2] & pad[1:-1, 2:])
    lum = px.astype(int).sum(-1)
    shade = (px * .7 + np.array(OUTLINE) * .3).astype(np.uint8)
    sel = edge & (lum > 260)
    px[sel] = shade[sel]
    out = np.dstack([px, (a * 255).astype(np.uint8)])
    out[~a, :3] = 0
    return Image.fromarray(out)


if __name__ == '__main__':
    src, dst = sys.argv[1:3]
    prep(Path(src).read_bytes()).save(dst)
