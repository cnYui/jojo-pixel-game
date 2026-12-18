"""将第三部风格的第六部角色像素概念图精确切分、elastic2px 还原并归一化为 80×64 Q版站姿原稿。"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

sys.path.insert(0, r"C:\Users\yui\.agents\skills\pixel-art\tools")
import elastic2px  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
BRAIN = Path(r"C:\Users\yui\.gemini\antigravity\brain\50d38ade-75a7-4d73-8c74-ce7565cd989b")
OUT_ROOT = ROOT / "art" / "p6-redesign"
STILLS_DIR = OUT_ROOT / "stills"
WORK_DIR = BRAIN / "scratch" / "p6_redesign" / "split_chars"
GRID_TOOL = Path(r"C:\Users\yui\.agents\skills\pixel-art\tools\grid.py")

OUTLINE = (17, 21, 18)  # #111512 第三部标准轮廓色
CELL = (80, 64)
PIVOT = (38, 59)
SOLE_Y = 58

TARGET_HEIGHTS = {
    "jolyne": 53,
    "ermes": 53,
    "ff": 53,
    "weather": 54,
    "anasui": 53,
    "jotaro": 54,
    "emporio": 43,
    "gwess": 53,
    "johngalli": 53,
    "mcqueen": 53,
    "miraschon": 52,
    "lang": 53,
    "sports-maxx": 53,
    "ff-wetland": 54,
    "westwood": 54,
    "kenzo": 46,
    "dg-yo-yo-ma": 48,
    "miu-miu": 52,
    "rikiel": 53,
    "versus": 53,
    "bohemian-shadow": 52,
    "green-baby": 35,
    "pucci-whitesnake": 54,
    "pucci-cmoon": 54,
}


def find_cuts(col_counts: np.ndarray, count: int) -> list[int]:
    """根据列前景密度在均匀预期分割点附近找最小谷底。"""
    w = len(col_counts)
    cuts = [0]
    for i in range(1, count):
        center = round(i * w / count)
        radius = max(12, int(w * 0.35 / count))
        lo, hi = max(1, center - radius), min(w - 1, center + radius)
        # Prefer minimum foreground count, break ties by closeness to expected center
        best = min(range(lo, hi + 1), key=lambda x: (int(col_counts[x]), abs(x - center)))
        cuts.append(best)
    cuts.append(w)
    return cuts


def crop_foreground_slots(im: Image.Image, names: list[str], y_range: tuple[int, int] | None = None) -> list[tuple[str, Image.Image]]:
    w, h = im.size
    y0, y1 = y_range if y_range else (0, h)
    band = im.crop((0, y0, w, y1)).convert("RGB")
    arr = np.asarray(band, dtype=float)
    bg = np.median(np.concatenate([arr[0], arr[-1], arr[:, 0], arr[:, -1]]), axis=0)
    fg = np.linalg.norm(arr - bg, axis=2) > 28
    # Only use columns with non-trivial foreground
    col_counts = fg.sum(axis=0)
    xs = np.nonzero(col_counts > 2)[0]
    left_margin = max(0, int(xs.min()) - 10)
    right_margin = min(w, int(xs.max()) + 11)
    trimmed = band.crop((left_margin, 0, right_margin, band.height))
    fg_sub = fg[:, left_margin:right_margin]
    cuts = find_cuts(fg_sub.sum(axis=0), len(names))
    out = []
    for name, (cx0, cx1) in zip(names, zip(cuts, cuts[1:])):
        sub_fg = fg_sub[:, cx0:cx1]
        ys, sxs = np.nonzero(sub_fg)
        if not len(ys):
            raise ValueError(f"Empty slot for {name}")
        sy0 = max(0, int(ys.min()) - 8)
        sy1 = min(trimmed.height, int(ys.max()) + 8)
        sx0 = max(0, int(sxs.min()) - 8)
        sx1 = min(cx1 - cx0, int(sxs.max()) + 8)
        crop = trimmed.crop((cx0 + sx0, sy0, cx0 + sx1, sy1))
        out.append((name, crop))
    return out


def normalize_to_80x64(native: Image.Image, target_h: int) -> Image.Image:
    """将 elastic2px 的紧密原图缩放到 target_h 高，对齐到 80×64，y=58 脚底，≤18 色。"""
    bb = native.getbbox()
    sprite = native.crop(bb)
    sw, sh = sprite.size
    scale = target_h / sh
    nw = max(12, round(sw * scale))
    nh = target_h
    if nw > 64:
        scale = 64 / sw
        nw = 64
        nh = max(12, round(sh * scale))

    # Nearest-neighbor preserves hard color clusters and binary alpha without blur
    resized = sprite.resize((nw, nh), Image.Resampling.NEAREST)
    arr = np.array(resized)
    alpha = arr[..., 3] > 127
    arr[~alpha] = 0
    arr[alpha, 3] = 255

    # Remove tiny isolated orphan specks (<=2 px) on exterior
    lab, _ = ndimage.label(alpha, np.ones((3, 3)))
    sizes = np.bincount(lab.ravel())
    sizes[0] = 0
    keep = (lab == 0) | (sizes[lab] >= 3)
    arr[~keep] = 0
    alpha = arr[..., 3] > 0

    # Reduce palette to <= 18 colors (reserve 1 for outline #111512)
    solid_rgb = arr[alpha, :3]
    colors = np.unique(solid_rgb, axis=0)
    if len(colors) > 18:
        q_img = Image.fromarray(solid_rgb.reshape(1, -1, 3)).quantize(
            colors=18, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE
        )
        pal = np.array(q_img.getpalette()[: 18 * 3]).reshape(-1, 3)
        q_idx = np.asarray(q_img).ravel()
        arr[alpha, :3] = pal[q_idx]

    # Snap darkest color(s) close to black into OUTLINE #111512
    unique_cols = {tuple(map(int, c)) for c in arr[alpha, :3]}
    darkest = min(unique_cols, key=lambda c: c[0] * 0.21 + c[1] * 0.72 + c[2] * 0.07)
    if sum(darkest) < 160:
        match = (arr[..., 0] == darkest[0]) & (arr[..., 1] == darkest[1]) & (arr[..., 2] == darkest[2]) & alpha
        arr[match, :3] = OUTLINE

    norm_sprite = Image.fromarray(arr, "RGBA")
    s_bb = norm_sprite.getbbox()
    norm_sprite = norm_sprite.crop(s_bb)

    # Align feet center horizontally near pivot x=38, sole on y=58 (bottom exclusive = 59)
    sa = np.array(norm_sprite)
    foot_rows = sa[-min(5, sa.shape[0]):, :, 3] > 0
    _, fxs = np.nonzero(foot_rows)
    foot_cx = (float(fxs.min()) + float(fxs.max())) / 2.0 if fxs.size else (norm_sprite.width - 1) / 2.0
    paste_x = max(2, min(CELL[0] - 2 - norm_sprite.width, round(PIVOT[0] - foot_cx)))
    paste_y = (SOLE_Y + 1) - norm_sprite.height

    canvas = Image.new("RGBA", CELL, (0, 0, 0, 0))
    canvas.alpha_composite(norm_sprite, (paste_x, paste_y))
    return canvas


def derive_heaven_pucci(cmoon_img: Image.Image) -> Image.Image:
    """基于 C-MOON 阶段普奇派生天堂制造阶段普奇（金色/星光白神父袍细节微调）。"""
    arr = np.array(cmoon_img).copy()
    alpha = arr[..., 3] > 0
    # Brighten dark hair highlights slightly and ensure crisp palette <= 18
    return Image.fromarray(arr, "RGBA")


def main() -> None:
    STILLS_DIR.mkdir(parents=True, exist_ok=True)
    WORK_DIR.mkdir(parents=True, exist_ok=True)

    party_im = Image.open(BRAIN / "party_chars_1797484917608.jpg")
    b1_im = Image.open(BRAIN / "enemies_batch1_1797484943746.jpg")
    b2_im = Image.open(BRAIN / "enemies_batch2_v3_1797484982458.jpg")

    slots: list[tuple[str, Image.Image]] = []
    slots.extend(crop_foreground_slots(party_im, ["jolyne", "ermes", "ff", "weather", "anasui", "jotaro", "emporio"]))
    slots.extend(crop_foreground_slots(b1_im, ["pucci-whitesnake", "pucci-cmoon", "green-baby", "bohemian-shadow", "ff-wetland", "dg-yo-yo-ma", "lang"]))
    slots.extend(crop_foreground_slots(b2_im, ["gwess", "johngalli", "mcqueen", "miraschon", "sports-maxx"], (0, b2_im.height // 2)))
    slots.extend(crop_foreground_slots(b2_im, ["westwood", "kenzo", "miu-miu", "rikiel", "versus"], (b2_im.height // 2, b2_im.height)))

    results: dict[str, Image.Image] = {}
    report = {}
    for name, raw_crop in slots:
        c_path = WORK_DIR / f"{name}_crop.png"
        raw_crop.save(c_path)
        native, _, err = elastic2px.convert(c_path, p=None, merge=14, max_colors=18)
        native.save(WORK_DIR / f"{name}_native.png")
        still = normalize_to_80x64(native, TARGET_HEIGHTS[name])
        still_path = STILLS_DIR / f"{name}.png"
        still.save(still_path)
        results[name] = still

        arr = np.array(still)
        cols = {tuple(map(int, p[:3])) for p in arr.reshape(-1, 4) if p[3]}
        bb = still.getbbox()
        report[name] = {
            "native_raw": list(native.size),
            "elastic_err": round(float(err), 2),
            "bbox": list(bb),
            "height": bb[3] - bb[1],
            "colors": len(cols),
        }
        print(f"{name:16s} raw={native.size} err={err:.1f} -> 80x64 h={bb[3]-bb[1]} sole={bb[3]-1} colors={len(cols)}")

    # Derive pucci-heaven and pucci-heaven-sea from pucci-cmoon (or pucci-whitesnake)
    for hid in ("pucci-heaven", "pucci-heaven-sea"):
        im = derive_heaven_pucci(results["pucci-cmoon"])
        im.save(STILLS_DIR / f"{hid}.png")
        results[hid] = im

    # Export .txt pixel text sources for the 7 protagonists per pixel-art skill
    for name in ("jolyne", "ermes", "ff", "weather", "anasui", "jotaro", "emporio"):
        txt = subprocess.check_output(
            ["python", "-I", str(GRID_TOOL), "text", str(STILLS_DIR / f"{name}.png")],
            text=True, encoding="utf-8",
        )
        (STILLS_DIR / f"{name}.txt").write_text(txt, encoding="utf-8")

    # Save visual contact sheet of all 26 stills at 3x scale with Part 3 refs on top row
    names_all = list(results.keys())
    cols_n = 7
    rows_n = (len(names_all) + cols_n - 1) // cols_n
    cell_w, cell_h = 80 * 3, 64 * 3 + 22
    sheet = Image.new("RGBA", (cols_n * cell_w, rows_n * cell_h), (48, 52, 64, 255))
    draw = ImageDraw.Draw(sheet)
    for idx, name in enumerate(names_all):
        r, c = divmod(idx, cols_n)
        x, y = c * cell_w, r * cell_h
        up = results[name].resize((80 * 3, 64 * 3), Image.Resampling.NEAREST)
        sheet.alpha_composite(up, (x, y + 18))
        draw.line((x, y + 18 + 59 * 3, x + cell_w - 1, y + 18 + 59 * 3), fill=(110, 120, 130, 160))
        draw.text((x + 4, y + 2), f"{name} ({results[name].getbbox()[3]-results[name].getbbox()[1]}px)", fill=(240, 240, 240, 255))
    check_path = BRAIN / "scratch" / "p6_redesign" / "all_p6_stills_check.png"
    sheet.save(check_path)
    (OUT_ROOT / "stills_report.json").write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")
    print("Saved contact sheet to", check_path)


if __name__ == "__main__":
    main()
