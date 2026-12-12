"""把第六部原始图层、Q 版图集、替身逐行图集与像素切入图统一生成到共用引擎的逻辑像素尺寸。"""

from collections import deque
import json
from pathlib import Path
import re
import shutil
import subprocess

import numpy as np
from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
REPO = ROOT.parents[1]
ASSETS = ROOT / "assets" / "runtime-p6"
GENERATED = ROOT / "assets" / "p6" / "generated"
P6_STANDALONE_ART = Path(r"D:\CodeWorkSpace\jojo6-stone-ocean\art")
OFFICIAL_P6_STANDS = Path(r"D:\CodeWorkSpace\JOJO官网角色与替身图_20261206\06 石之海\替身")


def save_scaled(source: Path, destination: Path, factor: float = 0.5) -> None:
    image = Image.open(source).convert("RGBA")
    size = (round(image.width * factor), round(image.height * factor))
    image.resize(size, Image.Resampling.NEAREST).save(destination, optimize=True)


def build_backgrounds() -> None:
    for chapter in range(1, 16):
        name = f"ch{chapter:02d}"
        output = GENERATED / "backgrounds" / name
        output.mkdir(parents=True, exist_ok=True)
        source = ASSETS / "backgrounds-v2" / name
        for layer in ("sky", "far", "mid", "ground", "foreground"):
            save_scaled(source / f"{layer}.png", output / f"{layer}.png")


def build_body_atlas(actor: str) -> None:
    if actor == "jolyne":
        # 徐伦使用独立侧视稿，原图按动作连续排列，不能按整行从队伍旧图集截取。
        subprocess.run(["node", str(ROOT / "tools" / "build_jolyne_atlas.mjs")], check=True)
        return
    source = ASSETS / "characters" / "party-motion"
    output = GENERATED / "characters" / "party-motion"
    output.mkdir(parents=True, exist_ok=True)
    cell = (40, 32)
    width, height = 80, 64
    actions = ["idle", "walk", "dodge", "attack", "skill", "hurt", "down"]
    atlas = Image.new("RGBA", (cell[0] * 8, cell[1] * len(actions)))
    sheets = [
        (source / f"{actor}-atlas.png", (0, 1, 2), (0, 1, 2)),
        (source / f"{actor}-combat.png", (0, 1), (3, 4)),
    ]
    for path, source_rows, destination_rows in sheets:
        sheet = Image.open(path).convert("RGBA")
        for source_row, destination_row in zip(source_rows, destination_rows):
            source_y = source_row * height
            frame_row = sheet.crop((0, source_y, width * 8, source_y + height))
            atlas.paste(frame_row.resize((cell[0] * 8, cell[1]), Image.Resampling.NEAREST), (0, destination_row * cell[1]))
    combat = Image.open(source / f"{actor}-combat.png").convert("RGBA")
    for destination_row, source_row in ((5, 1), (6, 2)):
        frame = combat.crop((source_row * width, 0, source_row * width + width, height))
        atlas.paste(frame.resize(cell, Image.Resampling.NEAREST), (0, destination_row * cell[1]))
    atlas.save(output / f"{actor}.png", optimize=True)


def build_enemy_atlas(actor: str) -> None:
    source = ASSETS / "characters" / "enemy-motion" / f"{actor}-atlas.png"
    output = GENERATED / "characters" / "enemy-motion"
    output.mkdir(parents=True, exist_ok=True)
    image = Image.open(source).convert("RGBA")
    image.resize((image.width // 2, image.height // 2), Image.Resampling.NEAREST).save(output / f"{actor}.png", optimize=True)


def make_fist_5x4(main_hi, main_mid, knuckle, outline) -> Image.Image:
    """1:1 对应第三、四、五部世界尺寸（5x4 逻辑像素）的独立拳头贴图。"""
    # o = outline, m = mid armor, h = highlight, k = knuckle stud
    grid = [
        "hmokh",
        "hkooh",
        "hkmko",
        ".ooko",
    ]
    pal = {"o": outline, "m": main_mid, "h": main_hi, "k": knuckle}
    im = Image.new("RGBA", (5, 4), (0, 0, 0, 0))
    for y, row in enumerate(grid):
        for x, ch in enumerate(row):
            if ch in pal:
                im.putpixel((x, y), pal[ch])
    return im


def build_stone_free() -> None:
    """按 stone-free-motion.js 帧索引拆成标准 G.Atlas 一行一动作图集，并附带第 11 行独立 5x4 拳头贴图。"""
    source = ASSETS / "characters" / "jolyne-motion" / "stand" / "stone-free-attack.png"
    output = GENERATED / "characters" / "stands"
    output.mkdir(parents=True, exist_ok=True)
    sheet = Image.open(source).convert("RGBA")
    src_w, src_h, cols = 96, 80, 8
    dst_w, dst_h = 48, 40

    def get_frame(idx: int) -> Image.Image:
        cx = (idx % cols) * src_w
        cy = (idx // cols) * src_h
        return sheet.crop((cx, cy, cx + src_w, cy + src_h)).resize((dst_w, dst_h), Image.Resampling.NEAREST)

    rows_plan = [
        [0, 1, 2, 3],                    # row 0: idle (4)
        [4, 5, 6, 0],                    # row 1: box_jab / punch (4)
        [7, 8, 9, 0],                    # row 2: box_cross / punch2 (4)
        [10, 11, 12, 0],                 # row 3: box_upper / upper (4)
        [13, 14],                        # row 4: box_rush / rush (2)
        [15, 16, 17, 0],                 # row 5: box_finish / fin (4)
        [18, 19, 20],                    # row 6: u_intro / intro (3)
        [21, 22],                        # row 7: u_dash / dash (2)
        [23, 24],                        # row 8: u_rush (2)
        [25, 26],                        # row 9: u_fin (2)
        [27, 28, 29, 30, 31, 32, 33, 34],# row 10: thread (8)
    ]
    atlas = Image.new("RGBA", (dst_w * 8, dst_h * (len(rows_plan) + 1)), (0, 0, 0, 0))
    for r, indices in enumerate(rows_plan):
        for c, idx in enumerate(indices):
            atlas.alpha_composite(get_frame(idx), (c * dst_w, r * dst_h))
    # row 11: fist (5x4 Stone Free cyan-blue fist)
    sf_fist = make_fist_5x4(
        main_hi=(180, 246, 255, 255),
        main_mid=(78, 192, 232, 255),
        knuckle=(232, 252, 255, 255),
        outline=(12, 34, 54, 255),
    )
    atlas.alpha_composite(sf_fist, (21, len(rows_plan) * dst_h + 18))
    atlas.save(output / "stone-free.png", optimize=True)


def extract_stand_fg(raw_path: Path) -> Image.Image:
    im = Image.open(raw_path).convert("RGBA")
    arr = np.array(im)
    if (arr[:, :, 3] < 255).any():
        arr[arr[:, :, 3] < 128, 3] = 0
    else:
        bg = (arr[:, :, 0] > 236) & (arr[:, :, 1] > 236) & (arr[:, :, 2] > 236)
        h, w = bg.shape
        vis = np.zeros((h, w), bool)
        q = deque()
        for x in range(w):
            if bg[0, x]: vis[0, x] = True; q.append((0, x))
            if bg[h - 1, x]: vis[h - 1, x] = True; q.append((h - 1, x))
        for y in range(h):
            if bg[y, 0]: vis[y, 0] = True; q.append((y, 0))
            if bg[y, w - 1]: vis[y, w - 1] = True; q.append((y, w - 1))
        while q:
            cy, cx = q.popleft()
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                ny, nx = cy + dy, cx + dx
                if 0 <= ny < h and 0 <= nx < w and not vis[ny, nx] and bg[ny, nx]:
                    vis[ny, nx] = True
                    q.append((ny, nx))
        arr[vis, 3] = 0
    ys, xs = np.nonzero(arr[:, :, 3] >= 128)
    return Image.fromarray(arr[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1], "RGBA")


def pixelize_party_stand(raw_path: Path, fist_colors: tuple, target_h: int = 33, flip_x: bool = False) -> Image.Image:
    """从第六部官方替身立绘生成 48x40 逻辑格替身图集（idle/punch/rush/pose/fist 五行）。"""
    fg = extract_stand_fg(raw_path)
    if flip_x:
        fg = fg.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    tw = max(1, min(38, round(fg.width * target_h / fg.height * 1.06)))
    small = fg.resize((tw, target_h), Image.Resampling.LANCZOS)
    sa = np.array(small)
    mask = sa[:, :, 3] >= 96
    ys, xs = np.nonzero(mask)
    sa = sa[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
    mask = mask[int(ys.min()):int(ys.max()) + 1, int(xs.min()):int(xs.max()) + 1]
    mh, mw = mask.shape
    fg_rgb = sa.copy()
    fg_rgb[~mask] = [0, 0, 0, 0]
    qa = np.array(Image.fromarray(fg_rgb[:, :, :3]).quantize(colors=16, method=Image.Quantize.MEDIANCUT).convert("RGB"))

    base = np.zeros((40, 48, 4), np.uint8)
    ox = 20 - mw // 2
    oy = 36 - mh
    for y in range(mh):
        for x in range(mw):
            if mask[y, x] and 0 <= oy + y < 39 and 0 <= ox + x < 47:
                r, g, b = qa[y, x]
                base[oy + y, ox + x] = (r, g, b, 255)
    alpha = base[:, :, 3] > 0
    outlined = base.copy()
    for y in range(40):
        for x in range(48):
            if alpha[y, x]:
                continue
            for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
                yy, xx = y + dy, x + dx
                if 0 <= yy < 40 and 0 <= xx < 48 and alpha[yy, xx]:
                    outlined[y, x] = (18, 12, 28, 255)
                    break
    sprite = Image.fromarray(outlined, "RGBA")

    def shifted(dx: int, dy: int) -> Image.Image:
        cell = Image.new("RGBA", (48, 40), (0, 0, 0, 0))
        cell.alpha_composite(sprite, (dx, dy))
        return cell

    atlas = Image.new("RGBA", (48 * 4, 40 * 5), (0, 0, 0, 0))
    for i, dy in enumerate((0, -1, -2, -1)):
        atlas.alpha_composite(shifted(0, dy), (i * 48, 0))
    for i, (dx, dy) in enumerate(((1, 0), (4, -1), (2, 0))):
        atlas.alpha_composite(shifted(dx, dy), (i * 48, 40))
    for i, (dx, dy) in enumerate(((3, -1), (5, 1))):
        atlas.alpha_composite(shifted(dx, dy), (i * 48, 80))
    for i, (dx, dy) in enumerate(((0, -1), (1, -2))):
        atlas.alpha_composite(shifted(dx, dy), (i * 48, 120))
    fist = make_fist_5x4(*fist_colors)
    atlas.alpha_composite(fist, (21, 160 + 18))
    return atlas


def build_party_stands() -> None:
    output = GENERATED / "characters" / "stands"
    output.mkdir(parents=True, exist_ok=True)
    specs = [
        ("kiss.png", OFFICIAL_P6_STANDS / "02 エルメェス・コステロ" / "img_stand_0201.png",
         ((255, 184, 216, 255), (228, 92, 152, 255), (255, 226, 110, 255), (42, 14, 30, 255)), True),
        ("ff-stand.png", OFFICIAL_P6_STANDS / "03 フー・ファイターズ" / "img_stand_0301.png",
         ((182, 246, 198, 255), (88, 184, 124, 255), (236, 255, 198, 255), (16, 40, 28, 255)), True),
        ("weather-report.png", OFFICIAL_P6_STANDS / "05 ウェザー・リポート" / "img_stand_0501.png",
         ((240, 252, 255, 255), (154, 212, 238, 255), (255, 236, 142, 255), (20, 36, 52, 255)), False),
        ("diver-down.png", OFFICIAL_P6_STANDS / "06 ナルシソ・アナスイ" / "img_stand_0601.png",
         ((246, 164, 224, 255), (112, 206, 234, 255), (255, 234, 248, 255), (36, 16, 44, 255)), False),
    ]
    for out_name, src, fcols, flip in specs:
        if src.exists():
            pixelize_party_stand(src, fcols, flip_x=flip).save(output / out_name, optimize=True)


def build_pixel_cutins() -> None:
    src_dir = P6_STANDALONE_ART / "pixel-cutins"
    if not src_dir.exists():
        return
    out_dir = GENERATED / "pixel-cutins"
    out_dir.mkdir(parents=True, exist_ok=True)
    for png in sorted(src_dir.glob("*.png")):
        if png.name.endswith("@vs119.png"):
            dst_name = png.name.replace("@vs119.png", "@vs128.png")
        else:
            dst_name = png.name
        shutil.copy2(png, out_dir / dst_name)


def main() -> None:
    build_backgrounds()
    for actor in ("jolyne", "ermes", "ff", "weather", "anasui", "jotaro", "emporio"):
        build_body_atlas(actor)
    enemy_motion = ASSETS / "characters" / "enemy-motion" / "motion.js"
    text = enemy_motion.read_text(encoding="utf-8")
    match = re.search(r"window\.P6_ENEMY_MOTION\s*=\s*(\{.*\});", text)
    if not match:
        raise ValueError("第六部敌人动作表格式不匹配")
    json.loads(match.group(1))
    source_dir = ASSETS / "characters" / "enemy-motion"
    for atlas in source_dir.glob("*-atlas.png"):
        actor = atlas.stem.removesuffix("-atlas")
        if actor.endswith("-left"):
            continue
        build_enemy_atlas(actor)
    build_stone_free()
    build_party_stands()
    build_pixel_cutins()
    print("第六部 1:1 运行时素材构建完成：", GENERATED)


if __name__ == "__main__":
    main()
