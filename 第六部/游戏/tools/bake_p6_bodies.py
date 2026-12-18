"""从 80×64 第三部画风站姿原画自动切分六部件（头、躯干、近远手臂、近远双腿），
烘焙全套直立零前倾（lean=0）走路、待机、闪避、攻击、技能、受击、倒地动作图集。
"""
from __future__ import annotations

import json
import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
STILLS = ROOT / "art" / "p6-redesign" / "stills"
PARTY_OUT = ROOT / "assets" / "p6" / "generated" / "characters" / "party-motion"
JOLYNE_OUT = ROOT / "assets" / "p6" / "generated" / "characters" / "jolyne-motion"
ENEMY_OUT = ROOT / "assets" / "p6" / "generated" / "characters" / "enemy-motion"
PORTRAIT_DIR = ROOT / "assets" / "runtime-p6" / "portraits"
PROOF_DIR = Path(r"C:\Users\yui\.gemini\antigravity\brain\50d38ade-75a7-4d73-8c74-ce7565cd989b\scratch\p6_redesign\body_proofs")

CELL = (80, 64)
W, H = CELL
SOLE = 58
PIVOT_X = 38

PARTY_IDS = ["jolyne", "ermes", "ff", "weather", "anasui", "jotaro", "emporio"]
ENEMY_IDS = [
    "gwess", "johngalli", "mcqueen", "miraschon", "lang", "sports-maxx",
    "ff-wetland", "westwood", "kenzo", "dg-yo-yo-ma", "miu-miu", "rikiel",
    "versus", "bohemian-shadow", "green-baby", "pucci-whitesnake",
    "pucci-cmoon", "pucci-heaven", "pucci-heaven-sea",
]


def add(a, b): return (a[0] + b[0], a[1] + b[1])
def sub(a, b): return (a[0] - b[0], a[1] - b[1])
def ang(a, b): return math.atan2(b[1] - a[1], b[0] - a[0])


def auto_skeleton(still: Image.Image) -> dict:
    """根据角色身高与前景分布自动推算 80×64 站姿关节（肩/肘/腕、髋/膝/踝、颈、腰）。"""
    arr = np.array(still)
    alpha = arr[..., 3] > 0
    ys, xs = np.nonzero(alpha)
    y0, y1 = int(ys.min()), int(ys.max())
    fig_h = y1 - y0 + 1

    # Neck is roughly 36% down from top of figure (for 2.8-head chibi: head=19/53=0.36)
    neck_y = round(y0 + fig_h * 0.365)
    waist_y = round(y0 + fig_h * 0.66)
    hip_y = round(y0 + fig_h * 0.64)
    knee_y = round(y0 + fig_h * 0.82)
    ankle_y = y1 - 3

    def row_span(y):
        y = max(y0, min(y1, y))
        r = np.nonzero(alpha[y])[0]
        return (int(r.min()), int(r.max())) if r.size else (34, 42)

    cx_torso = sum(row_span(y)[0] + row_span(y)[1] for y in range(neck_y + 2, waist_y + 1)) / max(1, (waist_y - neck_y - 1) * 2)
    sx0, sx1 = row_span(neck_y + 3)
    wx0, wx1 = row_span(waist_y - 1)
    fx0, fx1 = row_span(ankle_y)

    # Near arm hangs on left side of torso, far arm protrudes slightly on right side
    near_sx = max(sx0 + 2, cx_torso - 6.0)
    far_sx = min(sx1 - 1, cx_torso + 5.5)
    sh_y = neck_y + 3
    el_y = round((sh_y + waist_y) * 0.52)
    wr_y = round(waist_y + fig_h * 0.05)

    # Legs
    near_hx = cx_torso - 2.5
    far_hx = cx_torso + 3.0
    near_ax = max(fx0 + 2, cx_torso - 3.5)
    far_ax = min(fx1 - 2, cx_torso + 4.0)

    return {
        "y0": y0,
        "fig_h": fig_h,
        "scale": fig_h / 53.0,
        "neck": (round(cx_torso), neck_y),
        "waist": (round(cx_torso), waist_y),
        "hips": (round(cx_torso), hip_y),
        "torso_xrange": (max(sx0 + 3, round(cx_torso - 4)), min(sx1 - 2, round(cx_torso + 5))),
        "nearArm": [(near_sx, sh_y), (near_sx - 1.5, el_y), (near_sx - 1.0, wr_y)],
        "farArm": [(far_sx, sh_y), (far_sx + 1.5, el_y), (far_sx + 1.5, wr_y)],
        "nearLeg": [(near_hx, hip_y), ((near_hx + near_ax) / 2 - 0.5, knee_y), (near_ax, ankle_y)],
        "farLeg": [(far_hx, hip_y), ((far_hx + far_ax) / 2 + 0.5, knee_y), (far_ax, ankle_y)],
    }


def segment_parts(still: Image.Image, skel: dict) -> dict[str, Image.Image]:
    """用带权重胶囊骨段距离 + 颈/腰高度把站姿无缝分成 head/torso/四肢（无丢像素）。"""
    arr = np.array(still)
    alpha = arr[..., 3] > 0
    ys, xs = np.nonzero(alpha)
    px = np.stack([xs + 0.5, ys + 0.5], axis=1)

    neck_x, neck_y = skel["neck"]
    hip_x, hip_y = skel["hips"]
    waist_y = skel["waist"][1]
    k = skel["scale"]

    # Partition strictly into head / upper-body / lower-body first so legs never steal torso or head
    head_mask = alpha & (np.arange(H)[:, None] < neck_y + 1)

    # For torso+arms band (y from neck_y to waist_y+2)
    # Build segments for nearArm, torso, farArm
    arm_segs = [
        ("nearArm0", skel["nearArm"][0], skel["nearArm"][1], 3.4 * k),
        ("nearArm1", skel["nearArm"][1], skel["nearArm"][2], 3.2 * k),
        ("farArm0", skel["farArm"][0], skel["farArm"][1], 3.0 * k),
        ("farArm1", skel["farArm"][1], skel["farArm"][2], 3.0 * k),
        ("torso", (neck_x, neck_y), (hip_x, waist_y + 1), 5.8 * k),
    ]
    # Include jacket tails / waist flaps in torso below arm wrist if near centerline
    leg_div_x = (skel["nearLeg"][2][0] + skel["farLeg"][2][0]) / 2.0 + 0.5
    leg_segs = [
        ("nearLeg0", skel["nearLeg"][0], skel["nearLeg"][1], 4.2 * k),
        ("nearLeg1", skel["nearLeg"][1], (skel["nearLeg"][2][0], SOLE + 1), 4.2 * k),
        ("farLeg0", skel["farLeg"][0], skel["farLeg"][1], 4.0 * k),
        ("farLeg1", skel["farLeg"][1], (skel["farLeg"][2][0], SOLE + 1), 4.0 * k),
    ]

    owner_name = np.full((H, W), "", dtype=object)
    owner_name[head_mask] = "head"

    # Upper zone: y >= neck_y - 1 and y <= waist_y + 2
    u_mask = alpha & ~head_mask & (np.arange(H)[:, None] <= waist_y + 2)
    uys, uxs = np.nonzero(u_mask)
    if len(uxs):
        upx = np.stack([uxs + 0.5, uys + 0.5], axis=1)
        scores = []
        for sname, a, b, rad in arm_segs:
            va, vb = np.array(a, float), np.array(b, float)
            ab = vb - va
            denom = max(1e-6, float(ab @ ab))
            t = np.clip(((upx - va) @ ab) / denom, 0.0, 1.0)
            near_p = va + t[:, None] * ab
            dist = np.linalg.norm(upx - near_p, axis=1) / max(1.0, rad)
            # Arms should stay on their own side of torso center
            if sname.startswith("nearArm"):
                dist = np.where(upx[:, 0] > neck_x + 1.0, dist + 3.0, dist)
            elif sname.startswith("farArm"):
                dist = np.where(upx[:, 0] < neck_x - 0.5, dist + 3.0, dist)
            scores.append(dist)
        best = np.argmin(np.stack(scores, axis=0), axis=0)
        for i, (sname, *_r) in enumerate(arm_segs):
            sel = best == i
            owner_name[uys[sel], uxs[sel]] = sname

    # Lower zone: remaining pixels (legs)
    l_mask = alpha & ~head_mask & (np.arange(H)[:, None] > waist_y + 2)
    lys, lxs = np.nonzero(l_mask)
    if len(lxs):
        lpx = np.stack([lxs + 0.5, lys + 0.5], axis=1)
        scores = []
        for sname, a, b, rad in leg_segs:
            va, vb = np.array(a, float), np.array(b, float)
            ab = vb - va
            denom = max(1e-6, float(ab @ ab))
            t = np.clip(((lpx - va) @ ab) / denom, 0.0, 1.0)
            near_p = va + t[:, None] * ab
            dist = np.linalg.norm(lpx - near_p, axis=1) / max(1.0, rad)
            if sname.startswith("nearLeg"):
                dist = np.where(lpx[:, 0] > leg_div_x + 1.0, dist + 2.5, dist)
            elif sname.startswith("farLeg"):
                dist = np.where(lpx[:, 0] < leg_div_x - 1.0, dist + 2.5, dist)
            scores.append(dist)
        best = np.argmin(np.stack(scores, axis=0), axis=0)
        for i, (sname, *_r) in enumerate(leg_segs):
            sel = best == i
            owner_name[lys[sel], lxs[sel]] = sname

    parts = {}
    all_names = ["head", "torso", "nearArm0", "nearArm1", "farArm0", "farArm1", "nearLeg0", "nearLeg1", "farLeg0", "farLeg1"]
    for pname in all_names:
        m = owner_name == pname
        # Dilate 1px within original opaque silhouette so joints don't tear when rotating
        if m.any():
            m = ndimage.binary_dilation(m, np.ones((3, 3))) & alpha
        out = np.zeros_like(arr)
        out[m] = arr[m]
        parts[pname] = Image.fromarray(out, "RGBA")
    return parts


def transform_part(part: Image.Image, src_pivot, dst_pivot, delta_rad: float, sx: float = 1.0, sy: float = 1.0) -> Image.Image:
    if not part.getbbox():
        return Image.new("RGBA", CELL)
    c, s = math.cos(delta_rad), math.sin(delta_rad)
    ox, oy = src_pivot
    dx, dy = dst_pivot
    a = c / sx
    b = s / sx
    d = -s / sy
    e = c / sy
    tx = ox - a * dx - b * dy
    ty = oy - d * dx - e * dy
    return part.transform(CELL, Image.Transform.AFFINE, (a, b, tx, d, e, ty), Image.Resampling.NEAREST)


def clean_and_lock(frame: Image.Image, still: Image.Image, ground_sole: bool = True) -> Image.Image:
    arr = np.array(frame)
    alpha = arr[..., 3] > 127
    lab, _ = ndimage.label(alpha, np.ones((3, 3)))
    sizes = np.bincount(lab.ravel())
    sizes[0] = 0
    keep = (lab == 0) | (sizes[lab] >= 3)
    arr[~keep] = 0
    arr[keep & (arr[..., 3] > 0), 3] = 255
    img = Image.fromarray(arr, "RGBA")
    if ground_sole:
        bb = img.getbbox()
        if bb:
            dy = (SOLE + 1) - bb[3]
            if dy != 0:
                g = Image.new("RGBA", CELL)
                g.alpha_composite(img, (0, dy))
                img = g
    return img


def compose_pose(still: Image.Image, parts: dict, skel: dict, pose: dict) -> Image.Image:
    if pose.get("still"):
        return still.copy()
    if pose.get("blink"):
        # Shift upper body 1px up or blink subtle breath
        bot_mask = np.zeros((H, W), dtype=bool)
        bot_mask[skel["waist"][1]:, :] = True
        top_mask = np.zeros((H, W), dtype=bool)
        top_mask[:skel["waist"][1] + 1, :] = True
        arr = np.array(still)
        top_arr = np.zeros_like(arr)
        top_arr[top_mask] = arr[top_mask]
        bot_arr = np.zeros_like(arr)
        bot_arr[bot_mask] = arr[bot_mask]
        out = Image.new("RGBA", CELL)
        out.alpha_composite(Image.fromarray(bot_arr, "RGBA"), (0, 0))
        out.alpha_composite(Image.fromarray(top_arr, "RGBA"), (0, pose.get("breath_dy", -1)))
        return clean_and_lock(out, still, ground_sole=True)

    if pose.get("lie"):
        # Rotate body cleanly into lying-down frame anchored at bottom y=58
        bb = still.getbbox()
        slab = still.crop(bb).transpose(Image.Transpose.ROTATE_90)
        if slab.width > W - 6:
            slab = slab.resize((W - 6, round(slab.height * (W - 6) / slab.width)), Image.Resampling.NEAREST)
        out = Image.new("RGBA", CELL)
        out.alpha_composite(slab, (max(2, round(PIVOT_X - slab.width / 2)), SOLE + 1 - slab.height))
        return clean_and_lock(out, still, ground_sole=True)

    k = skel["scale"]
    lean = math.radians(pose.get("lean", 0.0))
    drop = pose.get("drop", 0.0) * k
    bx = pose.get("bx", 0.0) * k
    hips = (skel["hips"][0] + bx, skel["hips"][1] + drop)
    neck_rel = sub(skel["neck"], skel["hips"])
    rot_neck = (
        hips[0] + neck_rel[0] * math.cos(lean) - neck_rel[1] * math.sin(lean),
        hips[1] + neck_rel[0] * math.sin(lean) + neck_rel[1] * math.cos(lean),
    )

    layers = {}
    layers["torso"] = transform_part(parts["torso"], skel["hips"], hips, lean)
    layers["head"] = transform_part(parts["head"], skel["neck"], rot_neck, lean * 0.5 + math.radians(pose.get("head_tilt", 0.0)))

    for arm in ("farArm", "nearArm"):
        angles = pose.get(arm, (0.0, 0.0))
        a0 = lean + math.radians(angles[0])
        a1 = a0 + math.radians(angles[1])
        sh_src, el_src, _wr_src = skel[arm]
        rel = sub(sh_src, skel["hips"])
        sh_dst = (
            hips[0] + rel[0] * math.cos(lean) - rel[1] * math.sin(lean),
            hips[1] + rel[0] * math.sin(lean) + rel[1] * math.cos(lean),
        )
        upper_vec = sub(el_src, sh_src)
        el_dst = (
            sh_dst[0] + upper_vec[0] * math.cos(a0) - upper_vec[1] * math.sin(a0),
            sh_dst[1] + upper_vec[0] * math.sin(a0) + upper_vec[1] * math.cos(a0),
        )
        layers[f"{arm}0"] = transform_part(parts[f"{arm}0"], sh_src, sh_dst, a0)
        layers[f"{arm}1"] = transform_part(parts[f"{arm}1"], el_src, el_dst, a1)

    for leg in ("farLeg", "nearLeg"):
        angles = pose.get(leg, (0.0, 0.0))
        l0 = math.radians(angles[0])
        l1 = l0 + math.radians(angles[1])
        hp_src, kn_src, _an_src = skel[leg]
        rel = sub(hp_src, skel["hips"])
        hp_dst = (hips[0] + rel[0], hips[1] + rel[1])
        thigh_vec = sub(kn_src, hp_src)
        kn_dst = (
            hp_dst[0] + thigh_vec[0] * math.cos(l0) - thigh_vec[1] * math.sin(l0),
            hp_dst[1] + thigh_vec[0] * math.sin(l0) + thigh_vec[1] * math.cos(l0),
        )
        layers[f"{leg}0"] = transform_part(parts[f"{leg}0"], hp_src, hp_dst, l0)
        layers[f"{leg}1"] = transform_part(parts[f"{leg}1"], kn_src, kn_dst, l1)

    order = ["farLeg0", "farLeg1", "farArm0", "farArm1", "torso", "nearLeg0", "nearLeg1", "head", "nearArm0", "nearArm1"]
    if pose.get("farArmFront"):
        order = ["farLeg0", "farLeg1", "torso", "farArm0", "farArm1", "nearLeg0", "nearLeg1", "head", "nearArm0", "nearArm1"]
    out = Image.new("RGBA", CELL)
    for lname in order:
        out.alpha_composite(layers[lname])
    return clean_and_lock(out, still, ground_sole=True)


# ------------------------------------------------------------ 动作定义
# 注意：走路行 (walk) 严格 lean=0（躯干和头部保持直立），彻底杜绝任何前倾奔跑姿势！
PARTY_POSES = {
    "idle": [
        {"still": True},
        {"blink": True, "breath_dy": -1},
        {"still": True},
        {"blink": True, "breath_dy": -1},
    ],
    "walk": [
        # 8帧严格直立 4 相位对称步态（lean=0，双臂微摆，两腿交替前迈后蹬）
        {"lean": 0, "drop": 0,  "nearLeg": (-18, 12), "farLeg": (18, 6),  "nearArm": (14, -8),  "farArm": (-14, -4)},
        {"lean": 0, "drop": -1, "nearLeg": (-10, 18), "farLeg": (10, 4),  "nearArm": (8, -6),   "farArm": (-8, -4)},
        {"lean": 0, "drop": -1, "nearLeg": (4, 8),    "farLeg": (-2, 2),  "nearArm": (0, -4),   "farArm": (0, -2)},
        {"lean": 0, "drop": 0,  "nearLeg": (14, 4),   "farLeg": (-14, 10),"nearArm": (-10, -4), "farArm": (10, -6)},
        {"lean": 0, "drop": 0,  "nearLeg": (18, 6),   "farLeg": (-18, 12),"nearArm": (-14, -4), "farArm": (14, -8)},
        {"lean": 0, "drop": -1, "nearLeg": (10, 4),   "farLeg": (-10, 18),"nearArm": (-8, -4),  "farArm": (8, -6)},
        {"lean": 0, "drop": -1, "nearLeg": (-2, 2),   "farLeg": (4, 8),   "nearArm": (0, -2),   "farArm": (0, -4)},
        {"lean": 0, "drop": 0,  "nearLeg": (-14, 10), "farLeg": (14, 4),  "nearArm": (10, -6),  "farArm": (-10, -4)},
    ],
    "dodge": [
        {"still": True},
        {"lean": 6, "drop": 4, "nearLeg": (-24, 34), "farLeg": (20, 26), "nearArm": (28, -28), "farArm": (-18, -20)},
        {"lean": 10, "drop": 5, "nearLeg": (-32, 38), "farLeg": (28, 18), "nearArm": (42, -24), "farArm": (-32, -22)},
        {"lean": 10, "drop": 5, "nearLeg": (-30, 34), "farLeg": (24, 20), "nearArm": (40, -22), "farArm": (-28, -20)},
        {"lean": 4, "drop": 2, "nearLeg": (-14, 18), "farLeg": (12, 12), "nearArm": (18, -14), "farArm": (-12, -10)},
        {"still": True},
    ],
    "attack": [
        {"lean": -4, "drop": 1, "nearLeg": (-14, 12), "farLeg": (12, 6), "nearArm": (24, -40), "farArm": (-16, -24)},
        {"lean": 6,  "drop": 2, "nearLeg": (-18, 14), "farLeg": (18, 12), "nearArm": (-74, -8), "farArm": (18, -28)},
        {"lean": 7,  "drop": 2, "nearLeg": (-18, 14), "farLeg": (20, 12), "nearArm": (-82, -2), "farArm": (-62, -10), "farArmFront": True},
        {"lean": 4,  "drop": 1, "nearLeg": (-12, 10), "farLeg": (14, 8),  "nearArm": (-42, -20), "farArm": (-26, -18)},
        {"lean": -2, "drop": 1, "nearLeg": (-10, 8),  "farLeg": (12, 8),  "nearArm": (-20, -34), "farArm": (-78, -4), "farArmFront": True},
        {"lean": 6,  "drop": 2, "nearLeg": (-16, 12), "farLeg": (16, 10), "nearArm": (-78, -6), "farArm": (10, -20)},
        {"lean": 3,  "drop": 1, "nearLeg": (-8, 6),   "farLeg": (8, 4),   "nearArm": (-30, -14), "farArm": (-12, -10)},
        {"still": True},
    ],
    "skill": [
        {"lean": -3, "drop": 1, "nearLeg": (-10, 10), "farLeg": (10, 6), "nearArm": (-24, -42), "farArm": (12, -18)},
        {"lean": 4,  "drop": 0, "nearLeg": (-12, 10), "farLeg": (14, 6), "nearArm": (-86, -4),  "farArm": (-24, -20)},
        {"lean": 5,  "drop": 0, "nearLeg": (-12, 10), "farLeg": (14, 6), "nearArm": (-90, 0),   "farArm": (-30, -18)},
        {"lean": 5,  "drop": 0, "nearLeg": (-12, 10), "farLeg": (14, 6), "nearArm": (-88, 0),   "farArm": (-28, -18)},
        {"lean": 4,  "drop": 0, "nearLeg": (-10, 8),  "farLeg": (12, 6), "nearArm": (-76, -6),  "farArm": (-20, -16)},
        {"lean": 2,  "drop": 0, "nearLeg": (-6, 6),   "farLeg": (8, 4),  "nearArm": (-48, -12), "farArm": (-10, -12)},
        {"lean": 1,  "drop": 0, "nearLeg": (-4, 4),   "farLeg": (4, 2),  "nearArm": (-22, -8),  "farArm": (0, -6)},
        {"still": True},
    ],
    "hurt": [
        {"lean": -9,  "drop": 1, "bx": -2, "nearLeg": (-12, 10), "farLeg": (8, 8),  "nearArm": (26, -24), "farArm": (-24, -20), "head_tilt": -8},
        {"lean": -14, "drop": 2, "bx": -3, "nearLeg": (-16, 14), "farLeg": (12, 10), "nearArm": (36, -30), "farArm": (-34, -26), "head_tilt": -12},
        {"lean": -6,  "drop": 1, "bx": -1, "nearLeg": (-8, 8),   "farLeg": (6, 6),  "nearArm": (14, -14), "farArm": (-12, -12), "head_tilt": -5},
    ],
    "down": [
        {"lean": -16, "drop": 3, "bx": -3, "nearLeg": (-18, 16), "farLeg": (14, 14), "nearArm": (40, -28), "farArm": (-38, -24), "head_tilt": -12},
        {"lean": -36, "drop": 8, "bx": -5, "nearLeg": (-26, 20), "farLeg": (18, 18), "nearArm": (58, -16), "farArm": (-48, -16), "head_tilt": -22},
        {"lie": True},
    ],
}

ENEMY_POSES = {
    "idle": [
        {"still": True},
        {"blink": True, "breath_dy": -1},
        {"still": True},
    ],
    "walk": [
        {"lean": 0, "drop": 0,  "nearLeg": (-17, 12), "farLeg": (17, 6),  "nearArm": (14, -8),  "farArm": (-14, -4)},
        {"lean": 0, "drop": -1, "nearLeg": (4, 8),    "farLeg": (-2, 2),  "nearArm": (0, -4),   "farArm": (0, -2)},
        {"lean": 0, "drop": 0,  "nearLeg": (17, 6),   "farLeg": (-17, 12),"nearArm": (-14, -4), "farArm": (14, -8)},
        {"lean": 0, "drop": -1, "nearLeg": (-2, 2),   "farLeg": (4, 8),   "nearArm": (0, -2),   "farArm": (0, -4)},
    ],
    "windup": [
        {"lean": -3, "drop": 1, "nearLeg": (-10, 10), "farLeg": (10, 6), "nearArm": (18, -32), "farArm": (-14, -18)},
        {"lean": -6, "drop": 2, "nearLeg": (-14, 14), "farLeg": (14, 8), "nearArm": (28, -48), "farArm": (-22, -26)},
        {"lean": -7, "drop": 2, "nearLeg": (-16, 16), "farLeg": (16, 10),"nearArm": (32, -56), "farArm": (-26, -30)},
    ],
    "attack": [
        {"lean": 5, "drop": 2, "nearLeg": (-16, 14), "farLeg": (18, 10), "nearArm": (-64, -14), "farArm": (-28, -18)},
        {"lean": 8, "drop": 2, "nearLeg": (-20, 16), "farLeg": (22, 12), "nearArm": (-84, -4),  "farArm": (-42, -16)},
        {"lean": 2, "drop": 1, "nearLeg": (-10, 8),  "farLeg": (10, 6),  "nearArm": (-32, -12), "farArm": (-14, -10)},
    ],
    "hurt": [
        {"lean": -10, "drop": 1, "bx": -2, "nearLeg": (-12, 10), "farLeg": (10, 8), "nearArm": (24, -22), "farArm": (-22, -18), "head_tilt": -8},
        {"lean": -18, "drop": 3, "bx": -4, "nearLeg": (-18, 14), "farLeg": (14, 10),"nearArm": (34, -28), "farArm": (-32, -24), "head_tilt": -14},
        {"lie": True},
    ],
}


def bake_actor(still_path: Path, pose_table: dict, cols: int) -> tuple[Image.Image, dict]:
    still = Image.open(still_path).convert("RGBA")
    skel = auto_skeleton(still)
    parts = segment_parts(still, skel)
    rows = list(pose_table.keys())
    atlas = Image.new("RGBA", (cols * W, len(rows) * H), (0, 0, 0, 0))
    for r, rname in enumerate(rows):
        for c, pose in enumerate(pose_table[rname]):
            frame = compose_pose(still, parts, skel, pose)
            atlas.alpha_composite(frame, (c * W, r * H))
    return atlas, skel


def make_portraits_from_still(actor: str) -> None:
    still = Image.open(STILLS / f"{actor}.png").convert("RGBA")
    bb = still.getbbox()
    # Crop head + upper torso square centered cleanly
    cx = (bb[0] + bb[2]) // 2
    size = max(24, min(32, round((bb[3] - bb[1]) * 0.52)))
    top = max(0, bb[1] - 2)
    left = max(0, min(W - size, cx - size // 2))
    bust = still.crop((left, top, left + size, top + size))
    hud = bust.resize((32, 32), Image.Resampling.NEAREST)
    dlg = bust.resize((96, 96), Image.Resampling.NEAREST)
    (PORTRAIT_DIR / "hud").mkdir(parents=True, exist_ok=True)
    (PORTRAIT_DIR / "dialogue").mkdir(parents=True, exist_ok=True)
    hud.save(PORTRAIT_DIR / "hud" / f"{actor}.png", optimize=True)
    dlg.save(PORTRAIT_DIR / "dialogue" / f"{actor}.png", optimize=True)


def main() -> None:
    PARTY_OUT.mkdir(parents=True, exist_ok=True)
    JOLYNE_OUT.mkdir(parents=True, exist_ok=True)
    ENEMY_OUT.mkdir(parents=True, exist_ok=True)
    PROOF_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Party heroes (7 rows x 8 cols = 640x448)
    for cid in PARTY_IDS:
        atlas, _ = bake_actor(STILLS / f"{cid}.png", PARTY_POSES, 8)
        atlas.save(PARTY_OUT / f"{cid}.png", optimize=True)
        if cid == "jolyne":
            atlas.save(JOLYNE_OUT / "body.png", optimize=True)
            # Save Jolyne full proof sheet (walk row highlighted)
            proof = atlas.resize((atlas.width * 2, atlas.height * 2), Image.Resampling.NEAREST)
            proof.save(PROOF_DIR / "jolyne_7rows_2x.png")
        print(f"Baked party {cid}: {atlas.size}")

    # 2. All party walk rows together for visual check
    walk_check = Image.new("RGBA", (8 * W * 2, len(PARTY_IDS) * H * 2), (44, 48, 60, 255))
    for r, cid in enumerate(PARTY_IDS):
        im = Image.open(PARTY_OUT / f"{cid}.png").convert("RGBA")
        row1 = im.crop((0, H, 8 * W, 2 * H)).resize((8 * W * 2, H * 2), Image.Resampling.NEAREST)
        walk_check.alpha_composite(row1, (0, r * H * 2))
    walk_check.save(PROOF_DIR / "party_walk_rows_2x.png")

    # 3. Enemies (5 rows x 4 cols = 320x320)
    for eid in ENEMY_IDS:
        atlas, _ = bake_actor(STILLS / f"{eid}.png", ENEMY_POSES, 4)
        atlas.save(ENEMY_OUT / f"{eid}.png", optimize=True)
        print(f"Baked enemy {eid}: {atlas.size}")

    # 4. Update missing / mismatched HUD & dialogue portraits
    for pid in ("bohemian-shadow", "green-baby", "ff-wetland"):
        make_portraits_from_still(pid)
        print(f"Updated HUD + dialogue portrait for {pid}")


if __name__ == "__main__":
    main()
