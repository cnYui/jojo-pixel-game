"""切分第六部替身概念图 -> 192×168 骨骼绑定原画 (source.png) + rig.json 初稿 + overlay.png 检查图。"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, r"C:\Users\yui\.agents\skills\pixel-art\tools")
import elastic2px  # noqa: E402

P5_ART = Path(r"d:\GameWorkSpace\jojo\projects\jojo-pixel-game\第五部\tools\art")
sys.path.insert(0, str(P5_ART))
import stand_fit  # noqa: E402
import stand_guess  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
RIGS = ROOT / "art" / "p6-redesign" / "stand_rigs"
BRAIN = Path(r"C:\Users\yui\.gemini\antigravity\brain\50d38ade-75a7-4d73-8c74-ce7565cd989b")


def split_row(img: Image.Image, names: list[str]) -> list[tuple[str, Image.Image]]:
    arr = np.asarray(img.convert("RGB"), dtype=float)
    bg = np.median(np.concatenate([arr[0], arr[-1], arr[:, 0], arr[:, -1]]), axis=0)
    fg = np.linalg.norm(arr - bg, axis=2) > 26
    col_counts = fg.sum(axis=0)
    xs = np.nonzero(col_counts > 2)[0]
    lm, rm = max(0, int(xs.min()) - 10), min(img.width, int(xs.max()) + 11)
    fg_sub = fg[:, lm:rm]
    counts = fg_sub.sum(axis=0)
    w = len(counts)
    cuts = [0]
    for i in range(1, len(names)):
        center = round(i * w / len(names))
        rad = max(12, int(w * 0.35 / len(names)))
        lo, hi = max(1, center - rad), min(w - 1, center + rad)
        cuts.append(min(range(lo, hi + 1), key=lambda x: (int(counts[x]), abs(x - center))))
    cuts.append(w)
    out = []
    for name, (cx0, cx1) in zip(names, zip(cuts, cuts[1:])):
        sub = fg_sub[:, cx0:cx1]
        ys, sxs = np.nonzero(sub)
        crop = img.crop((
            lm + cx0 + max(0, int(sxs.min()) - 10),
            max(0, int(ys.min()) - 10),
            lm + cx0 + min(cx1 - cx0, int(sxs.max()) + 10),
            min(img.height, int(ys.max()) + 10),
        ))
        out.append((name, crop))
    return out


def to_clean_192x168(crop: Image.Image, tmp_prefix: Path, height: int = 120, anchor=(76, 148), cell=(192, 168), max_colors: int = 44) -> Image.Image:
    tmp_prefix.parent.mkdir(parents=True, exist_ok=True)
    cpath = tmp_prefix.with_suffix(".crop.png")
    crop.save(cpath)
    native, _, err = elastic2px.convert(cpath, p=None, merge=18, max_colors=min(max_colors, 28))
    # Fit onto 192x168 at height (2.4x of game 50px stand) with crisp NEAREST + hard binary alpha
    bb = native.getbbox()
    sp = native.crop(bb)
    k = height / sp.height
    nw, nh = max(1, round(sp.width * k)), height
    if nw > cell[0] - 24:
        k = (cell[0] - 24) / sp.width
        nw, nh = cell[0] - 24, max(1, round(sp.height * k))
    rs = sp.resize((nw, nh), Image.Resampling.NEAREST)
    arr = np.array(rs)
    alpha = arr[..., 3] > 127
    arr[~alpha] = 0
    arr[alpha, 3] = 255
    # Unify near-black outline pixels to (28, 20, 40) matching Part 5 stand outline
    solid = arr[alpha, :3]
    lum = solid.sum(axis=-1)
    dark_mask = alpha.copy()
    dark_mask[alpha] = lum < 110
    arr[dark_mask, :3] = (28, 20, 40)
    rs = Image.fromarray(arr, "RGBA")
    cx = float(np.nonzero(alpha)[1].mean())
    canvas = Image.new("RGBA", cell, (0, 0, 0, 0))
    canvas.alpha_composite(rs, (round(anchor[0] - cx), anchor[1] - rs.height + 2))
    print(f"  {tmp_prefix.name:18s} native={native.size} err={err:.1f} -> {cell} sprite={nw}x{nh}")
    return canvas


def main() -> None:
    RIGS.mkdir(parents=True, exist_ok=True)
    party_stands = Image.open(BRAIN / "party_stands_1797484955585.jpg")
    enemy_stands = Image.open(BRAIN / "enemy_stands_1797484923221.jpg")

    items = []
    items.extend(split_row(party_stands, ["stone_free", "kiss", "ff_stand", "weather_report", "diver_down"]))
    items.extend(split_row(enemy_stands, ["whitesnake", "cmoon", "made_in_heaven", "burning_down_house"]))

    for name, crop in items:
        d = RIGS / name
        d.mkdir(parents=True, exist_ok=True)
        if name == "burning_down_house":
            src = to_clean_192x168(crop, d / name, height=62, anchor=(76, 128), cell=(192, 168), max_colors=32)
            src.save(d / "source.png")
            bb = src.getbbox()
            rig = {
                "cell": {"width": 192, "height": 168},
                "anchor": {"x": round((bb[0] + bb[2]) / 2), "y": bb[3] + 10},
                "scale": round((bb[3] - bb[1]) / 56, 3),
                "humanoid": False,
            }
            (d / "rig.json").write_text(json.dumps(rig, indent=1) + "\n", encoding="utf-8")
        elif name == "made_in_heaven":
            # Centaur is wider; use height 124 and custom wider cell or centered anchor
            src = to_clean_192x168(crop, d / name, height=122, anchor=(86, 150), cell=(192, 168), max_colors=44)
            src.save(d / "source.png")
            rig = stand_guess.guess(src)
            # Mark centaur horse hind/fore legs adjustment for Made in Heaven
            rig["centaur"] = True
            (d / "rig.json").write_text(json.dumps(rig, indent=1) + "\n", encoding="utf-8")
            stand_guess.overlay(src, rig, d / "overlay.png")
        else:
            src = to_clean_192x168(crop, d / name, height=120, anchor=(76, 148), cell=(192, 168), max_colors=44)
            src.save(d / "source.png")
            rig = stand_guess.guess(src)
            (d / "rig.json").write_text(json.dumps(rig, indent=1) + "\n", encoding="utf-8")
            stand_guess.overlay(src, rig, d / "overlay.png")


if __name__ == "__main__":
    main()
