"""向四、五部独立运行包增补拳击动作行。原图集其他各行的像素、锚点和动作标识全部保留。"""

import argparse
import base64
from copy import deepcopy
import io
import json
from pathlib import Path
import subprocess
import sys
from unittest.mock import patch

from PIL import Image

from stand_boxing import ROWS, body_pose, rig_pose


REPO = Path(__file__).resolve().parents[1]
P4 = {
    "crazyd": ("box_jab", "box_cross", "box_upper", "box_finish", "box_rush"),
    "thehand": ("box_jab", "box_cross", "box_rush"),
    "fin_thehand": ("box_jab", "box_cross", "box_rush"),
    "echoes3": ("box_jab", "box_cross"),
    "fin_echoes3": ("box_jab", "box_cross"),
    "killerqueen": ("box_jab", "box_cross"),
    "fin_kq": ("box_jab", "box_cross"),
    "rhcp": ("box_jab", "box_cross"),
}
P5 = {
    "goldexp": .98, "stickyfingers": 1.02, "moodyblues": .90,
    "purplehaze": 1.0, "spicegirl": .92, "requiem": 1.04, "kingcrimson": .97,
}
CRAZY_DIAMOND = {
    "#bab2ff": "#ffc4c4", "#8a80ec": "#f2909a", "#5242ae": "#c45a72", "#33257a": "#7c2c4a",
    "#5a56a0": "#9ae6f8", "#2c2852": "#4cacdc", "#17132e": "#225e90",
    "#ff8a78": "#a8eaff", "#ec3040": "#56b8e6", "#98182c": "#2c6ea2",
    "#fff6b4": "#f0fcff", "#ffd83c": "#9ee4f4", "#c08a18": "#3e92c0",
    "#b69ec6": "#f6c0c8", "#40f0e0": "#3a5ad0",
}


def part5_frames(cid):
    from cast5_stands import build
    from rig import OX, OY
    from stand5 import Stand

    original = Stand.sheet
    frames = {}

    def record(stand, *args, **kwargs):
        for name, (poses, _, _) in ROWS.items():
            frames[name] = []
            for i, pose in enumerate(poses):
                stand.poses[name] = body_pose(pose, P5[cid])
                pixels = stand.frame(name, i % 3, 0).a
                frames[name].append((Image.fromarray(pixels), (OX, OY)))
        return original(stand, *args, **kwargs)

    with patch.object(Stand, "sheet", record):
        build(cid)
    return frames


def part4_legacy(cid, source):
    sys.path.insert(0, str(source))
    from assets import sprites_stands as sp
    from engine import sprite
    import p4_chars as colors
    import p4_chars_ch2 as chapter2
    import p4_chars_final as final

    def look(image):
        if cid == "crazyd":
            return colors.recolor(image, CRAZY_DIAMOND)
        if cid == "thehand":
            return chapter2.thehand_frame(image)
        if cid == "fin_thehand":
            return colors.recolor(image, final.HAND_MAP)
        return final.shrink_frame(colors.recolor(image, final.ACT3_MAP), .62)

    frames = {}
    for name in P4[cid]:
        poses, fps, _ = ROWS[name]
        table = {f"frame{i}": body_pose(pose) for i, pose in enumerate(poses)}
        spec = dict(sp.SP_SPEC, poses=table)
        rows = [sp._brute_frame(spec, key, i % 3) for i, key in enumerate(table)]
        asset = f"boxing.{cid}.{name}"
        sp._register(asset, rows, pal=sp.SP_PAL, anchor=(20, 56), desc=name, fps=fps)
        registered = sprite.get(asset)
        result = []
        for frame in registered.frames:
            anchor = tuple(map(int, sprite._anchor_px(registered.anchor, *frame.size)))
            if cid == "fin_echoes3":
                # 终章小型图集的缩放原点跟随脚底，而非按裁切帧的中心重新计算。
                sw, sh = round(frame.width * .62), round(frame.height * .62)
                mini = frame.resize((sw, sh), Image.Resampling.NEAREST)
                result.append((colors.recolor(mini, final.ACT3_MAP), tuple(round(v * .62) for v in anchor)))
            else:
                result.append((look(frame), anchor))
        frames[name] = result
    return frames


def part4_native(cid):
    from rig import OX, OY, draw
    from stands_all import echoes3, killerqueen, rhcp

    builder = {"echoes3": echoes3, "killerqueen": killerqueen, "fin_kq": killerqueen, "rhcp": rhcp}[cid]
    body, _, _ = builder()
    return {name: [(Image.fromarray(draw(body, rig_pose(p, body.arm_len)).a), (OX, OY))
                   for p in ROWS[name][0]] for name in P4[cid]}


def load_js_data(content):
    return json.loads(content[content.index("{"):content.rindex("}") + 1])


def image_pack(text):
    start = text.index("Object.assign(D.img,") + len("Object.assign(D.img,")
    end = text.index(");D.packKeys", start)
    return text[:start], json.loads(text[start:end]), text[end:]


def append_rows(atlas, entry, frames):
    """逐格复制旧行。只在新增姿势越界时扩大格子，既有像素保持相对锚点。"""
    w, h = entry["cell"]
    px, py = entry["pivot"]
    original = {k: v for k, v in entry["animations"].items() if k not in ROWS}
    old_rows = min((v["row"] for k, v in entry["animations"].items() if k in ROWS), default=atlas.height // h)
    incoming = [pair for group in frames.values() for pair in group]
    extents = [(x0 - x, y0 - y, x1 - x, y1 - y) for f, (x, y) in incoming
               for x0, y0, x1, y1 in [f.getbbox()]]
    l = max(0, -px - min(e[0] for e in extents) + 1)
    t = max(0, -py - min(e[1] for e in extents) + 1)
    nw = max(w, px + max(e[2] for e in extents) + 1) + l
    nh = max(h, py + max(e[3] for e in extents) + 1) + t
    columns = max(atlas.width // w, max(map(len, frames.values())))
    out = Image.new("RGBA", (nw * columns, nh * (old_rows + len(frames))))
    for row in range(old_rows):
        for col in range(atlas.width // w):
            tile = atlas.crop((col * w, row * h, (col + 1) * w, (row + 1) * h))
            out.paste(tile, (col * nw + l, row * nh + t))
    extra = {}
    for row, (name, images) in enumerate(frames.items(), old_rows):
        _, fps, kind = ROWS[name]
        extra[name] = dict(row=row, frames=len(images), fps=fps, kind=kind)
        for i, (im, (ax, ay)) in enumerate(images):
            x0, y0, x1, y1 = im.getbbox()
            out.paste(im.crop((x0, y0, x1, y1)),
                      (i * nw + px + l + x0 - ax, row * nh + py + t + y0 - ay))
    return out, dict(cell=[nw, nh], pivot=[px + l, py + t], animations={**original, **extra}), extra


def fit_height(images, atlas, entry):
    w, h = entry["cell"]
    row = entry["animations"]["punch"]["row"]
    old = atlas.crop((w, row * h, 2 * w, (row + 1) * h)).getbbox()
    new = images["box_jab"][1][0].getbbox()
    scale = (old[3] - old[1]) / (new[3] - new[1])
    return {name: [(im.resize((round(im.width * scale), round(im.height * scale)), Image.Resampling.NEAREST),
                    (round(x * scale), round(y * scale))) for im, (x, y) in frames]
            for name, frames in images.items()}


def previous_file(path, baseline):
    return subprocess.check_output(("git", "show", f"{baseline}:{path.relative_to(REPO).as_posix()}"),
                                   cwd=REPO).decode("utf-8")


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("part", type=int, choices=[4, 5])
    cli.add_argument("--p3-art-source", type=Path, default=REPO.parent / "jojo-pixel-game" / "源码")
    cli.add_argument("--baseline", default="46bdd8f", help="重绘前的图集与锚点基线")
    cli.add_argument("--samples", type=Path)
    args = cli.parse_args()
    p4 = args.part == 4
    root = REPO / ("第四部" if p4 else "第五部")
    src = root / "assets"
    data = root / "游戏" / "data"
    sys.path.insert(0, str(root / "tools" / ("art2" if p4 else "art")))
    if p4:
        sys.path.append(str(root / "tools" / "art"))
    meta_path = data / "data_meta.js"
    meta = load_js_data(meta_path.read_text(encoding="utf-8"))
    baseline_meta = load_js_data(previous_file(meta_path, args.baseline))
    pack_path = data / "img_core.js"
    before, pack, after = image_pack(pack_path.read_text(encoding="utf-8"))
    _, baseline_pack, _ = image_pack(previous_file(pack_path, args.baseline))
    metadata = {file: json.loads(file.read_text(encoding="utf-8")) for file in sorted((src / "_meta").glob("chars*.json"))}
    changed_meta = set()
    unique = set()
    for cid in P4 if p4 else P5:
        entry = baseline_meta["chars"][cid]
        key = entry["image"]
        if key in unique:
            continue
        unique.add(key)
        if not p4:
            frames = part5_frames(cid)
        elif cid in {"crazyd", "thehand", "fin_thehand", "fin_echoes3"}:
            frames = part4_legacy(cid, args.p3_art_source)
        else:
            frames = part4_native(cid)
        image = Image.open(io.BytesIO(base64.b64decode(baseline_pack[key].split(",", 1)[-1]))).convert("RGBA")
        if p4:
            frames = fit_height(frames, image, entry)
        result, geometry, extra = append_rows(image, entry, frames)
        for e in meta["chars"].values():
            if e["image"] == key:
                e.update(cell=geometry["cell"], pivot=geometry["pivot"],
                         animations={**e["animations"], **extra})
        for file, value in metadata.items():
            for e in value.get("chars", {}).values():
                if e.get("image") == key:
                    e.update(cell=geometry["cell"], pivot=geometry["pivot"],
                             animations={**e["animations"], **extra})
                    changed_meta.add(file)
        output = src / f"{key}.png"
        result.save(output, optimize=True)
        pack[key] = "data:image/png;base64," + base64.b64encode(output.read_bytes()).decode("ascii")
        print(f"{args.part} {cid}: {list(extra)} {geometry['cell']}")
        if args.samples:
            args.samples.mkdir(parents=True, exist_ok=True)
            w, h = geometry["cell"]
            for name, row in extra.items():
                start = row["row"] * h
                result.crop((0, start, row["frames"] * w, start + h)).save(args.samples / f"p{args.part}_{cid}_{name}.png")
    for file in sorted(changed_meta):
        file.write_text(json.dumps(metadata[file], ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    meta_path.write_text("window.GAME_DATA = " + json.dumps(meta, ensure_ascii=False, separators=(",", ":")) + ";\n",
                         encoding="utf-8")
    pack_path.write_text(before + json.dumps(pack, ensure_ascii=False, separators=(",", ":")) + after,
                         encoding="utf-8")


if __name__ == "__main__":
    main()
