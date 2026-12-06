"""用原画 + 关节标注自动蒙皮：不需要手画多边形，就能给其余第三部人形替身套用同一套骨骼烘焙。

输入：s3/<id>/source.png（96×80，脚点 (38,70)）和 rig-notes.json（torso / head / 四条肢体各 4 个关节点）。
做法：每个不透明像素归到最近的骨段（上臂、前臂、手、大腿、小腿、脚、躯干、头），肢体蒙版再外扩 1 像素盖住关节缝；
之后走 combo.StandSkin.draw 同一套旋转烘焙，动作关键帧和白金之星、世界完全一致。
"""
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

import combo
from combo import CELL, PIVOT, StandSkin

HERE = Path(__file__).resolve().parent
ANCHOR = (38, 70)
RADIUS = {'arm': (3.2, 3.0, 3.0), 'leg': (4.2, 3.6, 3.6)}


def seg_distance(px, py, a, b):
    ax, ay = a
    bx, by = b
    dx, dy = bx - ax, by - ay
    length = dx * dx + dy * dy or 1
    t = np.clip(((px - ax) * dx + (py - ay) * dy) / length, 0, 1)
    return np.hypot(px - (ax + t * dx), py - (ay + t * dy))


class AutoSkin(StandSkin):
    keep_hand = True
    follow = 0.8

    def __init__(self, source_png, notes_json):
        rest = Image.open(source_png).convert('RGBA')
        notes = json.loads(Path(notes_json).read_text('utf-8'))
        self.rest = rest
        self.original_idle = None
        joints = {k: [tuple(p) for p in v] for k, v in notes['joints'].items()}
        self.bones = {k: v[:3] for k, v in joints.items()}
        hips = combo.midpoint(joints['nearLeg'][0], joints['farLeg'][0])
        shoulders = combo.midpoint(joints['near'][0], joints['far'][0])
        self.hips = hips
        self.shoulders = shoulders
        head = [tuple(p) for p in notes['head']]
        torso = [tuple(p) for p in notes['torso']]
        self.neck = (head[1][0], head[1][1] + 1)
        self.offset = combo.sub(PIVOT, ANCHOR)
        # 站距：脚踝取原画里的位置，保证抬手出拳时脚不离地
        self.stance = (joints['farLeg'][2][0] + self.offset[0], joints['nearLeg'][2][0] + self.offset[0],
                       max(joints['farLeg'][2][1], joints['nearLeg'][2][1]) + self.offset[1])
        arr = np.array(rest)
        alpha = arr[..., 3] > 0
        h, w = alpha.shape
        ys, xs = np.mgrid[0:h, 0:w]
        names, scores = [], []

        def add(name, dist, radius, bias=0.0):
            names.append(name)
            scores.append(dist - radius + bias)

        for chain in ('farLeg', 'nearLeg', 'far', 'near'):
            kind = 'leg' if chain.endswith('Leg') else 'arm'
            pts = joints[chain]
            for i in range(3):
                add((chain, i), seg_distance(xs, ys, pts[i], pts[i + 1]), RADIUS[kind][i], .6 if i == 2 else 0)
        add(('torso', 0), seg_distance(xs, ys, torso[1], torso[0]), 7.5, -1.2)
        add(('head', 0), seg_distance(xs, ys, head[0], head[1]), 6.5, -1.2)
        pick = np.argmin(np.stack(scores), axis=0)
        self.layers = {}
        for index, name in enumerate(names):
            mask = alpha & (pick == index)
            if name[0] not in ('torso', 'head'):
                mask = ndimage.binary_dilation(mask, np.ones((3, 3))) & alpha
            part = np.zeros_like(arr)
            part[mask] = arr[mask]
            self.layers.setdefault(name[0], [None] * (3 if name[0] not in ('torso', 'head') else 1))[name[1]] = Image.fromarray(part)
        empty = Image.new('RGBA', rest.size)
        self.layers['nearPad'] = [empty]
        self.layers['farPad'] = [empty]
        # 拳影用的五色：按亮度从暗到亮取原画调色
        colors = sorted({tuple(int(v) for v in p[:3]) for p in arr[alpha]}, key=lambda c: .3 * c[0] + .59 * c[1] + .11 * c[2])
        picks = [colors[min(len(colors) - 1, int(len(colors) * f))] for f in (0, .25, .5, .75, .97)]
        self.config = {'fist': tuple('#%02x%02x%02x' % c for c in picks)}

    def idle(self, bob=(0, -1, -2, -1)):
        """自然站立：手垂着不动，整个身子慢慢浮动一格。"""
        rest = {k: [(0, 0)] + [combo.sub(b, v[0]) for b in v[1:]] for k, v in self.bones.items()}
        frames = []
        for dy in bob:
            image, _ = self.draw(rest, (0, dy), 0, 0)
            frames.append(image)
        return frames
