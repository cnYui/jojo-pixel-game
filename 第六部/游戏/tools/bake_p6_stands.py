"""修正替身骨骼关节细节并使用 stand_bake.py 烘焙全部第六部替身 13+ 行动作图集、放线行与 9×7 立体装甲拳头。"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

P5_ART = Path(r"d:\GameWorkSpace\jojo\projects\jojo-pixel-game\第五部\tools\art")
sys.path.insert(0, str(P5_ART))
import stand_bake  # noqa: E402
import stand_fit  # noqa: E402
import stand_guess  # noqa: E402

ROOT = Path(__file__).resolve().parents[1]
RIGS = ROOT / "art" / "p6-redesign" / "stand_rigs"
STANDS_OUT = ROOT / "assets" / "p6" / "generated" / "characters" / "stands"
ENEMY_OUT = ROOT / "assets" / "p6" / "generated" / "characters" / "enemy-motion"
PROOF_DIR = Path(r"C:\Users\yui\.gemini\antigravity\brain\50d38ade-75a7-4d73-8c74-ce7565cd989b\scratch\p6_redesign\stand_proofs")

# 第三/四/五部 stand-remaster 同款 9×7 立体装甲拳头模板（指节 + 拇指 + 护腕 + 深描边）
# o=outline, d=dark shadow, m=mid main, h=highlight, k=knuckle/acc bright, c=cuff accent
FIST_9X7 = [
    "mmd....ch",
    "mhdooddmm",
    "mhdooddmm",
    "mhkbddmdo",
    "mhdkddkd.",
    "mhdkddkd.",
    ".dkbooooo",
]

FIST_PALETTES = {
    "stone_free": {
        "o": (16, 30, 52, 255), "d": (36, 126, 168, 255), "m": (76, 198, 232, 255),
        "h": (168, 242, 255, 255), "k": (232, 254, 255, 255), "b": (212, 118, 178, 255), "c": (236, 148, 204, 255),
    },
    "kiss": {
        "o": (36, 14, 28, 255), "d": (146, 48, 92, 255), "m": (216, 86, 138, 255),
        "h": (255, 196, 112, 255), "k": (255, 236, 164, 255), "b": (58, 164, 72, 255), "c": (94, 214, 108, 255),
    },
    "ff_stand": {
        "o": (22, 18, 24, 255), "d": (58, 48, 46, 255), "m": (142, 146, 158, 255),
        "h": (228, 210, 120, 255), "k": (255, 244, 180, 255), "b": (54, 168, 194, 255), "c": (108, 216, 236, 255),
    },
    "weather_report": {
        "o": (24, 34, 56, 255), "d": (118, 152, 196, 255), "m": (182, 212, 238, 255),
        "h": (236, 248, 255, 255), "k": (255, 255, 255, 255), "b": (108, 186, 234, 255), "c": (218, 242, 255, 255),
    },
    "diver_down": {
        "o": (24, 22, 42, 255), "d": (52, 142, 148, 255), "m": (152, 128, 206, 255),
        "h": (206, 186, 244, 255), "k": (248, 152, 214, 255), "b": (220, 74, 146, 255), "c": (246, 224, 96, 255),
    },
    "whitesnake": {
        "o": (20, 18, 30, 255), "d": (74, 72, 92, 255), "m": (188, 190, 206, 255),
        "h": (236, 238, 248, 255), "k": (234, 192, 82, 255), "b": (44, 38, 56, 255), "c": (250, 222, 128, 255),
    },
    "cmoon": {
        "o": (18, 28, 24, 255), "d": (76, 128, 64, 255), "m": (138, 192, 102, 255),
        "h": (212, 236, 186, 255), "k": (242, 250, 224, 255), "b": (166, 172, 118, 255), "c": (220, 232, 142, 255),
    },
    "made_in_heaven": {
        "o": (26, 22, 44, 255), "d": (146, 152, 178, 255), "m": (226, 230, 244, 255),
        "h": (255, 250, 226, 255), "k": (255, 236, 124, 255), "b": (218, 162, 68, 255), "c": (240, 176, 222, 255),
    },
}


def make_fist_9x7(sid: str) -> Image.Image:
    pal = FIST_PALETTES[sid]
    im = Image.new("RGBA", (9, 7), (0, 0, 0, 0))
    for y, row in enumerate(FIST_9X7):
        for x, ch in enumerate(row):
            if ch in pal:
                im.putpixel((x, y), pal[ch])
    return im


def refine_rig(sid: str, rig: dict) -> dict:
    """微调特定替身的关节和权重，避免肩甲/氧气瓶/长冠被误切。"""
    rad = rig.setdefault("radius", {})
    if sid == "diver_down":
        # Keep twin purple oxygen tanks behind neck attached to torso
        rig["extra"] = [[[65, 50], [72, 54], [66, 62]]]
        rad["torso"] = 9.5
        rad["extra"] = 5.5
    elif sid == "weather_report":
        # Keep spiked crown head whole and shoulder cloud plumes cleanly on torso/shoulder
        rad["head"] = 10.5
        rad["torso"] = 9.0
    elif sid == "kiss":
        # Tall vertical crests on head + shoulder pads
        rad["head"] = 10.0
        rig["head"][1][1] = 35.0
    elif sid == "ff_stand":
        # Tall cone crest + sleek waist
        rad["head"] = 10.0
        rig["head"][1][1] = 36.0
        rad["torso"] = 7.5
    elif sid == "whitesnake":
        rad["head"] = 10.0
        rig["head"][1][1] = 36.0
        rad["torso"] = 9.0
    elif sid == "cmoon":
        rad["head"] = 9.5
        rad["torso"] = 8.8
    return rig


def build_humanoid_stand(sid: str, out_file: str, include_thread: bool = False) -> dict:
    d = RIGS / sid
    src = Image.open(d / "source.png").convert("RGBA")
    rig = json.loads((d / "rig.json").read_text("utf-8"))
    rig = refine_rig(sid, rig)
    (d / "rig.json").write_text(json.dumps(rig, indent=1) + "\n", encoding="utf-8")
    stand_guess.overlay(src, rig, d / "overlay.png")

    atlas_13, rows_13, skin = stand_bake.bake(d, d / "baked", upper_style="hook", down=stand_fit.FACTOR)
    meta = json.loads((d / "baked" / "atlas.json").read_text("utf-8"))
    cw, ch = meta["cell"]  # (80, 70)
    px, py = meta["pivot"]

    # Add optional extra rows: thread (for stone_free) + fist (for all)
    extra_rows = []
    if include_thread:
        # 8-frame arm-forward string extension pose
        ref = {k: [f["rig"] for f in v] for k, v in stand_bake.motion_frames().items()}
        t_frames_hi = []
        for i in range(8):
            u = min(1.0, i / 2.5) if i < 6 else max(0.0, (7 - i) / 2.0)
            pose_rig = {
                **ref["j1"][0],
                "near": [(0, 0), (5 * u, -2 * u), (15 * u, -3 * u)],
                "far": [(0, 0), (9 * u, 0), (19 * u, -1 * u)],
            }
            im_hi, _ = skin.draw(pose_rig, stand_bake.mul((3 * u, 3.5), skin.k), 0.14 * u, u, "far")
            t_frames_hi.append(im_hi)
        thread_strip_hi = Image.new("RGBA", (skin.cell[0] * 8, skin.cell[1]))
        for c_i, im_hi in enumerate(t_frames_hi):
            thread_strip_hi.alpha_composite(im_hi, (c_i * skin.cell[0], 0))
        thread_strip = stand_fit.reduce(thread_strip_hi, stand_fit.FACTOR, 56)
        extra_rows.append(("thread", {"row": len(meta["animations"]), "frames": 8, "fps": 18, "kind": "oneshot"}, thread_strip))

    # Build final atlas with extra rows + fist row
    total_rows = len(meta["animations"]) + len(extra_rows) + 1
    final_atlas = Image.new("RGBA", (atlas_13.width, ch * total_rows), (0, 0, 0, 0))
    final_atlas.alpha_composite(atlas_13, (0, 0))
    for name, anim_spec, strip in extra_rows:
        final_atlas.alpha_composite(strip, (0, anim_spec["row"] * ch))
        meta["animations"][name] = anim_spec

    fist_row = len(meta["animations"])
    fist_im = make_fist_9x7(sid)
    # Place 9x7 fist centered near cell center so cropOpaque finds exact (9, 7)
    final_atlas.alpha_composite(fist_im, (cw // 2 - 4, fist_row * ch + ch // 2 - 3))
    meta["animations"]["fist"] = {"row": fist_row, "frames": 1, "fps": 1, "kind": "static"}

    out_path = STANDS_OUT / out_file
    out_path.parent.mkdir(parents=True, exist_ok=True)
    final_atlas.save(out_path, optimize=True)
    (d / "baked" / "atlas_full.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False), encoding="utf-8")

    # Contact sheet preview for verification
    proof_rows = dict(rows_13)
    if include_thread:
        proof_rows["thread"] = [thread_strip.crop((c * cw, 0, (c + 1) * cw, ch)) for c in range(8)]
    stand_bake.contact_sheet(proof_rows, PROOF_DIR / f"{sid}_frames.png", scale=2)
    print(f"Baked humanoid stand {sid:15s} -> {out_file} size={final_atlas.size} cell={(cw, ch)} pivot={(px, py)}")
    return meta


def build_made_in_heaven() -> dict:
    """天国制造半人马：分离马身下半部（随着挥斩与前冲整体纵倾跃动）+ 人形近臂/头部，烘出 80×70 全套图集 + 9×7 拳头。"""
    sid = "made_in_heaven"
    d = RIGS / sid
    src = Image.open(d / "source.png").convert("RGBA")
    arr = np.array(src)
    alpha = arr[..., 3] > 127

    # Segment Made in Heaven:
    # - upper_arm (near humanoid right/left arm on x=62..78, y=54..80)
    # - fore_hooves (raised right horse front leg x=104..132, y=104..150)
    # - body (main centaur body + head + tail)
    ys, xs = np.nonzero(alpha)
    arm_mask = np.zeros_like(alpha)
    # Humanoid near arm polygon on upper-left of centaur torso (y 54..82, x 58..78)
    m_im = Image.new("L", src.size, 0)
    ImageDraw.Draw(m_im).polygon([(64, 54), (77, 54), (78, 79), (58, 82), (56, 68)], fill=255)
    arm_mask = (np.array(m_im) > 0) & alpha

    hoof_im = Image.new("L", src.size, 0)
    ImageDraw.Draw(hoof_im).polygon([(98, 102), (132, 102), (132, 154), (96, 154)], fill=255)
    hoof_mask = (np.array(hoof_im) > 0) & alpha & ~arm_mask

    body_mask = alpha & ~arm_mask & ~hoof_mask

    def to_part(m):
        dil = ndimage.binary_dilation(m, np.ones((3, 3))) & alpha
        o = np.zeros_like(arr)
        o[dil] = arr[dil]
        return Image.fromarray(o, "RGBA")

    arm_p = to_part(arm_mask)
    hoof_p = to_part(hoof_mask)
    body_p = to_part(body_mask)
    sh = (72, 59)
    kn = (103, 106)
    hip = (86, 118)

    def place_rot(canvas, part, piv, dst, deg):
        rad = math.radians(deg)
        c, s = math.cos(rad), math.sin(rad)
        canvas.alpha_composite(part.transform(src.size, Image.Transform.AFFINE, (
            c, s, piv[0] - c * dst[0] - s * dst[1],
            -s, c, piv[1] + s * dst[0] - c * dst[1],
        ), Image.Resampling.NEAREST))

    def pose_frame(dx=0, dy=0, body_deg=0, arm_deg=0, hoof_deg=0):
        canvas = Image.new("RGBA", src.size)
        rad = math.radians(body_deg)
        b_dst = (hip[0] + dx, hip[1] + dy)
        # Rotate shoulder & hoof hip with body
        rx_sh = b_dst[0] + (sh[0] - hip[0]) * math.cos(rad) - (sh[1] - hip[1]) * math.sin(rad)
        ry_sh = b_dst[1] + (sh[0] - hip[0]) * math.sin(rad) + (sh[1] - hip[1]) * math.cos(rad)
        rx_kn = b_dst[0] + (kn[0] - hip[0]) * math.cos(rad) - (kn[1] - hip[1]) * math.sin(rad)
        ry_kn = b_dst[1] + (kn[0] - hip[0]) * math.sin(rad) + (kn[1] - hip[1]) * math.cos(rad)
        place_rot(canvas, hoof_p, kn, (rx_kn, ry_kn), body_deg + hoof_deg)
        place_rot(canvas, body_p, hip, b_dst, body_deg)
        place_rot(canvas, arm_p, sh, (rx_sh, ry_sh), body_deg + arm_deg)
        return canvas

    idle = [pose_frame(0, y) for y in (0, -2, -3, -1)]
    windup = pose_frame(-4, -2, -8, 35, 10)
    strike = pose_frame(14, -4, 12, -82, -16)
    strike2 = pose_frame(18, -6, 15, -92, -20)
    rec = pose_frame(4, -2, 4, -28, -5)
    hurt = pose_frame(-10, -2, -14, 24, 15)

    row_map = {
        "idle": idle,
        "punch": [windup, strike, rec],
        "rush": [strike, strike2],
        "pose": [pose_frame(0, -4, -5, -45, -10), pose_frame(2, -6, -3, -52, -12)],
        "block": [windup],
        "hurt": [hurt],
        "box_jab": [windup, strike, rec, idle[0]],
        "box_cross": [windup, strike2, rec, idle[0]],
        "box_upper": [pose_frame(-4, -2, -10, 42, 12), pose_frame(14, -8, 10, -105, -24), rec, idle[0]],
        "box_finish": [windup, strike2, rec, idle[0]],
        "box_rush": [windup, strike, rec, windup, strike2, rec],
        "intro": [idle[0], windup, pose_frame(4, -5, -6, -42, -8)],
        "dash": [pose_frame(8, -4, 14, -40, -18), pose_frame(16, -5, 18, -75, -22)],
    }

    cols = 6
    hi_w, hi_h = src.size
    hi_atlas = Image.new("RGBA", (hi_w * cols, hi_h * len(stand_bake.ROWS)))
    anims = {}
    for r, (rname, cnt, fps, kind) in enumerate(stand_bake.ROWS):
        frames = row_map[rname]
        for c_i, im in enumerate(frames):
            hi_atlas.alpha_composite(im, (c_i * hi_w, r * hi_h))
        anims[rname] = {"row": r, "frames": cnt, "fps": fps, "kind": kind}

    atlas = stand_fit.reduce(hi_atlas, stand_fit.FACTOR, 56)
    cw, ch = round(hi_w / stand_fit.FACTOR), round(hi_h / stand_fit.FACTOR)  # 80, 70
    # Append fist row
    final = Image.new("RGBA", (atlas.width, ch * (len(stand_bake.ROWS) + 1)), (0, 0, 0, 0))
    final.alpha_composite(atlas, (0, 0))
    fist_row = len(stand_bake.ROWS)
    final.alpha_composite(make_fist_9x7(sid), (cw // 2 - 4, fist_row * ch + ch // 2 - 3))
    anims["fist"] = {"row": fist_row, "frames": 1, "fps": 1, "kind": "static"}

    out_path = STANDS_OUT / "made-in-heaven.png"
    final.save(out_path, optimize=True)
    px = round(86 / stand_fit.FACTOR)
    py = round(150 / stand_fit.FACTOR)
    top = round((idle[0].getbbox()[3] - idle[0].getbbox()[1]) / stand_fit.FACTOR)
    meta = {"cell": [cw, ch], "pivot": [px, py], "animations": anims, "top": top}
    (d / "baked").mkdir(parents=True, exist_ok=True)
    (d / "baked" / "atlas_full.json").write_text(json.dumps(meta, indent=1, ensure_ascii=False), encoding="utf-8")
    rows_lo = {n: [atlas.crop((c * cw, r * ch, (c + 1) * cw, (r + 1) * ch)) for c in range(cnt)]
               for r, (n, cnt, _, _) in enumerate(stand_bake.ROWS)}
    stand_bake.contact_sheet(rows_lo, PROOF_DIR / f"{sid}_frames.png", scale=2)
    print(f"Baked centaur stand {sid:15s} -> made-in-heaven.png size={final.size} cell={(cw, ch)} pivot={(px, py)}")
    return meta


def build_burning_down_house() -> dict:
    """火烧房子：幽灵手枪+幽灵电脑非人形道具替身图集（bake_simple 悬浮+后坐力演出）。"""
    sid = "burning_down_house"
    d = RIGS / sid
    legacy = {
        "idle": {"frames": 4, "fps": 5, "kind": "loop"},
        "punch": {"frames": 3, "fps": 12, "kind": "oneshot"},
        "rush": {"frames": 2, "fps": 16, "kind": "loop"},
        "pose": {"frames": 2, "fps": 4, "kind": "loop"},
        "block": {"frames": 1, "fps": 1, "kind": "static"},
        "hurt": {"frames": 1, "fps": 1, "kind": "static"},
    }
    atlas = stand_bake.bake_simple(d, d / "baked", legacy, down=stand_fit.FACTOR, colours=36)
    meta = json.loads((d / "baked" / "atlas.json").read_text("utf-8"))
    out_path = STANDS_OUT / "burning-down-house.png"
    atlas.save(out_path, optimize=True)
    cw, ch = meta["cell"]
    rows_lo = {n: [atlas.crop((c * cw, a["row"] * ch, (c + 1) * cw, (a["row"] + 1) * ch)) for c in range(a["frames"])]
               for n, a in meta["animations"].items()}
    stand_bake.contact_sheet(rows_lo, PROOF_DIR / f"{sid}_frames.png", scale=2)
    print(f"Baked prop stand {sid:15s} -> burning-down-house.png size={atlas.size} cell={(cw, ch)} pivot={meta['pivot']}")
    return meta


def sync_whitesnake_enemy_from_stand() -> None:
    """第 8 章独立敌人 whitesnake 也使用新骨骼重绘版白蛇（80×64 敌人格）。"""
    d = RIGS / "whitesnake"
    atlas = Image.open(STANDS_OUT / "whitesnake.png").convert("RGBA")
    meta = json.loads((d / "baked" / "atlas_full.json").read_text("utf-8"))
    cw, ch = meta["cell"]  # 80, 70
    ew, eh = 80, 64
    epivot_x, esole = 38, 58

    def to_enemy_cell(src_cell: Image.Image) -> Image.Image:
        bb = src_cell.getbbox()
        sp = src_cell.crop(bb)
        # Keep height ~ 54px in 80x64
        if sp.height > 54:
            k = 54 / sp.height
            sp = sp.resize((max(1, round(sp.width * k)), 54), Image.Resampling.NEAREST)
        out = Image.new("RGBA", (ew, eh))
        out.alpha_composite(sp, (max(2, min(ew - 2 - sp.width, epivot_x - sp.width // 2)), esole + 1 - sp.height))
        return out

    def grab(rname, c_idx):
        r = meta["animations"][rname]["row"]
        return to_enemy_cell(atlas.crop((c_idx * cw, r * ch, (c_idx + 1) * cw, (r + 1) * ch)))

    enemy_sheet = Image.new("RGBA", (ew * 4, eh * 5))
    mapping = [
        [("idle", 0), ("idle", 1), ("idle", 2)],
        [("dash", 0), ("idle", 1), ("dash", 1), ("idle", 3)],
        [("intro", 0), ("intro", 1), ("intro", 2)],
        [("box_jab", 0), ("box_jab", 1), ("box_jab", 2)],
        [("hurt", 0), ("hurt", 0), ("hurt", 0)],
    ]
    for er, cols in enumerate(mapping):
        for ec, (rn, ci) in enumerate(cols):
            enemy_sheet.alpha_composite(grab(rn, ci), (ec * ew, er * eh))
    enemy_sheet.save(ENEMY_OUT / "whitesnake.png", optimize=True)
    # Also update HUD portrait for whitesnake from the new source head
    src = Image.open(d / "source.png").convert("RGBA")
    bb = src.getbbox()
    cx = (bb[0] + bb[2]) // 2
    head_crop = src.crop((max(0, cx - 24), max(0, bb[1] - 2), min(src.width, cx + 24), max(1, bb[1] + 46)))
    pdir = ROOT / "assets" / "runtime-p6" / "portraits"
    head_crop.resize((32, 32), Image.Resampling.NEAREST).save(pdir / "hud" / "whitesnake.png", optimize=True)
    head_crop.resize((96, 96), Image.Resampling.NEAREST).save(pdir / "dialogue" / "whitesnake.png", optimize=True)
    print("Synced enemy whitesnake + portraits from baked Stand atlas.")


def main() -> None:
    STANDS_OUT.mkdir(parents=True, exist_ok=True)
    PROOF_DIR.mkdir(parents=True, exist_ok=True)

    metas = {}
    metas["stone_free"] = build_humanoid_stand("stone_free", "stone-free.png", include_thread=True)
    metas["kiss"] = build_humanoid_stand("kiss", "kiss.png")
    metas["ff_stand"] = build_humanoid_stand("ff_stand", "ff-stand.png")
    metas["weather_report"] = build_humanoid_stand("weather_report", "weather-report.png")
    metas["diver_down"] = build_humanoid_stand("diver_down", "diver-down.png")
    metas["whitesnake"] = build_humanoid_stand("whitesnake", "whitesnake.png")
    metas["cmoon"] = build_humanoid_stand("cmoon", "cmoon.png")
    metas["made_in_heaven"] = build_made_in_heaven()
    metas["burning_down_house"] = build_burning_down_house()

    sync_whitesnake_enemy_from_stand()

    (ROOT / "art" / "p6-redesign" / "stands_meta.json").write_text(
        json.dumps(metas, indent=1, ensure_ascii=False), encoding="utf-8"
    )
    print("All 9 Part 6 Stands skeletally rigged & baked!")


if __name__ == "__main__":
    main()
