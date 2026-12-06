"""第五部人形替身：由一张右向直立待机原画（96x80）自动切件、绑关节，烘出游戏用图集。

输入  stand_rigs/<id>/source.png   原画，像素对齐，Alpha 只有 0 / 255
      stand_rigs/<id>/rig.json     关节标注（与 art/s5/<id>/rig-notes.json 同格式）
动作  stand_rigs/melee-motion.json 取自第六部石之自由的近战关键帧（anime-pixel-story-game 的 melee-rig）
输出  <out>/atlas.png + <out>/atlas.json（行名与游戏现有替身图集一致，引擎不用改）

切件办法：每个不透明像素归给“离它最近的骨段”（按骨段粗细加权），骨段是
大腿 / 小腿 / 脚掌 / 上臂 / 前臂 / 手 / 躯干 / 头。分件各自往相邻件多伸 1 像素，转动时关节处不露缝。
这样不用逐只手写多边形；某只替身切得不好时，在 rig.json 里用 radius / pieces 覆盖。
关节取自第六部：后脚、前脚的落点由踝点反解膝盖，膝盖弯向和石之自由一致。
"""
import argparse
import json
import math
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = Path(__file__).resolve().parent
RIGS = HERE / 'stand_rigs'
MOTION = json.loads((RIGS / 'melee-motion.json').read_text('utf-8'))
CHAINS = ('farLeg', 'nearLeg', 'far', 'near')
LEGS = ('farLeg', 'nearLeg')

# 引擎里替身图集的行序和每行帧数。名字、帧数、fps 与第五部现有替身（goldexp）一致，data_meta 的 animations 照此生成。
ROWS = [
    ('idle', 4, 6, 'loop'), ('punch', 3, 12, 'oneshot'), ('rush', 2, 16, 'loop'), ('pose', 2, 4, 'loop'),
    ('block', 1, 1, 'static'), ('hurt', 1, 1, 'static'),
    ('box_jab', 4, 12, 'oneshot'), ('box_cross', 4, 12, 'oneshot'), ('box_upper', 4, 12, 'oneshot'),
    ('box_finish', 4, 12, 'oneshot'), ('box_rush', 6, 24, 'loop'),
    ('intro', 3, 8, 'oneshot'), ('dash', 2, 15, 'loop'),
]


# ---------------------------------------------------------------- 小数学
def add(a, b): return (a[0] + b[0], a[1] + b[1])
def sub(a, b): return (a[0] - b[0], a[1] - b[1])
def mul(a, k): return (a[0] * k, a[1] * k)
def mix(a, b, w): return add(a, mul(sub(b, a), w))
def ang(a, b): return math.atan2(b[1] - a[1], b[0] - a[0])
def turn(p, r): c, s = math.cos(r), math.sin(r); return (c * p[0] - s * p[1], s * p[0] + c * p[1])
def at(p, n, r): return add(p, (n * math.cos(r), n * math.sin(r)))


def knee_for(hip, ankle, lengths, traced):
    """两段骨反解膝盖，两个解里取离动作数据膝盖近的那个（向前屈）。"""
    l1, l2 = lengths
    d = max(.01, min(math.dist(hip, ankle), l1 + l2 - .05))
    axis = ang(hip, ankle)
    proj = (d * d + l1 * l1 - l2 * l2) / (2 * d)
    bend = math.sqrt(max(0, l1 * l1 - proj * proj))
    a = add(hip, turn((proj, bend), axis))
    b = add(hip, turn((proj, -bend), axis))
    # 膝盖一律向前（画面右）弯，和石之自由一致；动作数据里的膝盖只在两解都在同一侧时参考
    def front(c):
        ax = ang(hip, ankle)
        return -(c[0] - hip[0]) * math.sin(ax) + (c[1] - hip[1]) * math.cos(ax)
    return max((a, b), key=front) if abs(front(a) - front(b)) > 1e-6 else min((a, b), key=lambda c: math.dist(c, traced))


# ---------------------------------------------------------------- 分件
class Skin:
    def __init__(self, rig_dir):
        self.dir = Path(rig_dir)
        notes = json.loads((self.dir / 'rig.json').read_text('utf-8'))
        self.notes = notes
        self.rest = Image.open(self.dir / 'source.png').convert('RGBA')
        self.cell = (notes['cell']['width'], notes['cell']['height'])
        assert self.rest.size == self.cell, (self.rest.size, self.cell)
        j = notes['joints']
        self.joints = {c: [tuple(p) for p in j[c]] for c in CHAINS}
        self.hips = tuple(map(float, mix(self.joints['nearLeg'][0], self.joints['farLeg'][0], .5)))
        self.shoulders = tuple(map(float, mix(self.joints['near'][0], self.joints['far'][0], .5)))
        self.neck, self.head = (tuple(p) for p in notes['head'])
        self.k = float(notes.get('scale', 1))     # 原画比第六部石之自由（56 像素）小多少，位移和步幅同比缩
        self.pieces = self.segment()

    def segment(self):
        """每个不透明像素归给加权距离最近的骨段，返回 {(链, 序号): RGBA 图} 以及躯干 / 头。"""
        alpha = np.array(self.rest.getchannel('A')) > 127
        ys, xs = np.nonzero(alpha)
        radius = self.notes.get('radius', {})
        segs = []   # (名, 起点, 终点, 半径)
        for c in CHAINS:
            pts = self.joints[c]
            for i in range(3):
                default = (4.5, 3.5, 3.5)[i] if c in LEGS else (3.2, 3.0, 3.2)[i]
                segs.append(((c, i), pts[i], pts[i + 1], radius.get(f'{c}{i}', default)))
        segs.append((('torso', 0), self.hips, self.shoulders, radius.get('torso', 8)))
        segs.append((('head', 0), self.neck, self.head, radius.get('head', 8)))
        # 尾巴、披风等随躯干走的附属物：rig.json 里 extra 给折线，归到躯干件
        for line in self.notes.get('extra', []):
            for a, b in zip(line, line[1:]):
                segs.append((('torso', 0), a, b, radius.get('extra', 3)))
        px = np.stack([xs + .5, ys + .5], 1)
        score = np.empty((len(segs), len(px)))
        for k, (_, a, b, r) in enumerate(segs):
            a, b = np.array(a, float), np.array(b, float)
            ab = b - a
            t = np.clip(((px - a) @ ab) / max(1e-6, ab @ ab), 0, 1)
            near = a + t[:, None] * ab
            score[k] = np.linalg.norm(px - near, axis=1) / r
        owner = score.argmin(0)
        arr = np.array(self.rest)
        pieces = {}
        names = []
        for name, *_ in segs:
            if name not in names:
                names.append(name)
        for name in names:
            mask = np.zeros(alpha.shape, bool)
            sel = np.isin(owner, [k for k, seg in enumerate(segs) if seg[0] == name])
            mask[ys[sel], xs[sel]] = True
            # 往相邻件多伸 1 像素，转动时关节处不露缝。
            grown = ndimage.binary_dilation(mask, np.ones((3, 3))) & alpha
            out = np.zeros_like(arr)
            out[grown] = arr[grown]
            pieces[name] = Image.fromarray(out)
        return pieces

    def place(self, canvas, piece, src, dst, delta=0.0):
        c, s = math.cos(delta), math.sin(delta)
        tx, ty = dst
        canvas.alpha_composite(piece.transform(self.cell, Image.Transform.AFFINE, (
            c, s, src[0] - c * tx - s * ty,
            -s, c, src[1] + s * tx - c * ty), Image.Resampling.NEAREST))

    def draw(self, joints, root, tilt, load, leading=None, head_k=.36):
        """joints：动作数据里 4 条链各 3 点（只取方向）；root：髋部位移；tilt：躯干倾角。"""
        canvas = Image.new('RGBA', self.cell)
        hips = add(self.hips, root)
        starts, heads, rest_dir = {}, {}, {}
        ground = {c: self.joints[c][2][1] for c in LEGS}
        for c in CHAINS:
            src = self.joints[c]
            start = add(hips, turn(sub(src[0], self.hips), tilt))
            if c == leading:
                start = add(start, mul((4 if c == 'near' else 1, -1), self.k))
            heads[c] = [ang(joints[c][i], joints[c][i + 1]) for i in range(2)]
            lengths = [math.dist(src[i], src[i + 1]) for i in range(2)]
            mid = at(start, lengths[0], heads[c][0])
            end = at(mid, lengths[1], heads[c][1])
            if c in LEGS:
                # 踝点钉在地面线上，挥拳时脚不被拉起；膝盖弯向沿用动作数据。
                x = self.hips[0] + self.k * ((7 + load * 4) if c == 'farLeg' else (-11 - load * 2))
                end = (x, ground[c])
                mid = knee_for(start, end, lengths, mid)
                end = at(mid, lengths[1], ang(mid, end))      # 够不着时踝点贴着小腿末端，脚不脱离
                heads[c] = [ang(start, mid), ang(mid, end)]
            starts[c] = [start, mid, end]
            rest_dir[c] = [ang(src[i], src[i + 1]) for i in range(3)]

        def draw_chain(c):
            src = self.joints[c]
            pts = starts[c]
            for i in range(3):
                d = heads[c][min(i, 1)] - rest_dir[c][min(i, 1)]
                if c in LEGS and i == 2:
                    d = 0.0       # 脚掌保持平放
                self.place(canvas, self.pieces[(c, i)], src[i], pts[i], d)

        draw_chain('farLeg'); draw_chain('nearLeg'); draw_chain('far')
        self.place(canvas, self.pieces[('torso', 0)], self.hips, hips, tilt)
        neck = add(hips, turn(sub(self.neck, self.hips), tilt))
        self.place(canvas, self.pieces[('head', 0)], self.neck, neck, tilt * head_k)
        draw_chain('near')
        arr = np.array(canvas)
        lab, _ = ndimage.label(arr[..., 3], np.ones((3, 3)))
        cnt = np.bincount(lab.ravel()); cnt[0] = 0
        arr[(lab != 0) & (cnt[lab] < 3)] = 0
        hands = {c: at(starts[c][2], 4, heads[c][1]) for c in ('near', 'far')}
        return Image.fromarray(arr), hands


# ---------------------------------------------------------------- 动作表
def motion_frames():
    return {a['id']: a['frames'] for a in MOTION['actions']}


def recover(a, b, w):
    out = {}
    for c in CHAINS:
        o = mix(a[c][0], b[c][0], w)
        out[c] = [o] + [add(o, mix(sub(u, a[c][0]), sub(v, b[c][0]), w)) for u, v in zip(a[c][1:], b[c][1:])]
    return out


def build_spec(upper_style='hook'):
    """沿用第六部石之自由的动作：刺拳（远手）、直拳（近手）、上勾 / 重击、连打、终结、起势、前冲。
    每项：(关键帧骨架, 每帧身位前移 dx, 倾角 lean, 出拳帧下标, 出拳手)。"""
    ref = {k: [f['rig'] for f in v] for k, v in motion_frames().items()}
    left_strike = {**ref['j1'][1], 'near': [(0, 0), (-5, 7), (2, 4)]}
    left = [ref['j1'][0], left_strike, recover(left_strike, ref['j1'][0], .72)]
    right_strike = {**ref['j2'][1], 'near': [(0, 0), (8, 1), (17, 3)], 'far': [(0, 0), (-2, 7), (-4, 0)]}
    right = [ref['j2'][0], right_strike, recover(right_strike, ref['j2'][0], .72)]
    heavy = list(ref['j3'])
    if upper_style == 'hook':
        heavy[1] = {**heavy[1], 'near': [(0, 0), (6, -5), (10, -13)]}
        heavy[2] = {**heavy[2], 'near': [(0, 0), (2, -8), (4, -16)]}
    fin_strike = {**ref['fin'][1], 'near': [(0, 0), (9, 0), (19, 0)], 'far': right[1]['far']}
    fin = [right[0], fin_strike, right[2]]
    rush = [{**ref['rush'][0], 'near': left[1]['near'], 'far': left[1]['far']},
            {**ref['rush'][1], 'near': right[1]['near'], 'far': right[1]['far']}]
    return {
        'left': (left, [2, 7, 4], [-.06, .12, .03], 1, 'far'),
        'right': (right, [3, 8, 4], [-.10, .24, .08], 1, 'near'),
        'heavy': (heavy, [1, 10, 6], [-.25, .07, .04], 1, 'near'),
        'finisher': (fin, [3, 13, 5], [-.14, .28, .09], 1, 'near'),
        'rush': (rush, [8, 10], [.14, .22], None, None),
        'intro': (ref['uIntro'], [-1, 0, 2], [-.09, -.16, .02], None, None),
        'dash': (ref['uDash'], [4, 11], [.16, .29], None, None),
    }


def bake(rig_dir, out_dir, upper_style='hook', down=1, colours=56):
    skin = Skin(rig_dir)
    spec = build_spec(upper_style)
    cache = {}

    def frame(name, i):
        rigs, dx, lean, active, side = spec[name]
        leading = side if i == active else None
        key = (name, i)
        if key not in cache:
            cache[key] = skin.draw(rigs[i], mul((dx[i], 3.5 + abs(lean[i]) * 6), skin.k), lean[i], dx[i] / 8, leading)
        return cache[key]

    # idle：原画本身，上下轻浮 4 拍（引擎还会叠一层 sin 浮动）
    idle = []
    for k in range(4):
        im = Image.new('RGBA', skin.cell)
        im.alpha_composite(skin.rest, (0, (0, 0, 1, 0)[k]))
        idle.append(im)
    left = [frame('left', i)[0] for i in range(3)]
    right = [frame('right', i)[0] for i in range(3)]
    heavy = [frame('heavy', i)[0] for i in range(3)]
    fin = [frame('finisher', i)[0] for i in range(3)]
    rush = [frame('rush', i)[0] for i in range(2)]
    intro = [frame('intro', i)[0] for i in range(3)]
    dash = [frame('dash', i)[0] for i in range(2)]
    guard = left[0]
    hurt, _ = skin.draw(motion_frames()['uIntro'][0]['rig'], mul((-3, 4), skin.k), -.28, 0)

    def four(seq):  # 预备、出拳、收势、回位
        return [seq[0], seq[1], seq[2], idle[0]]

    rows = {
        'idle': idle, 'punch': left, 'rush': rush, 'pose': intro[:2], 'block': [guard], 'hurt': [hurt],
        'box_jab': four(left), 'box_cross': four(right), 'box_upper': four(heavy), 'box_finish': four(fin),
        # 连打：预备、左拳、收、预备、右拳、收，引擎每次命中把 poseT 跳到第 1 / 4 帧
        'box_rush': [guard, rush[0], left[2], guard, rush[1], right[2]],
        'intro': intro, 'dash': dash,
    }
    width, height = skin.cell
    columns = max(n for _, n, _, _ in ROWS)
    atlas = Image.new('RGBA', (width * columns, height * len(ROWS)))
    meta = {}
    for r, (name, n, fps, kind) in enumerate(ROWS):
        frames = rows[name]
        assert len(frames) == n, (name, len(frames), n)
        for c, im in enumerate(frames):
            box = im.getbbox()
            assert box and box[0] > 0 and box[2] < width and box[1] > 0 and box[3] < height, (name, c, box)
            assert set(im.getchannel('A').getdata()) <= {0, 255}
            atlas.alpha_composite(im, (c * width, r * height))
        meta[name] = {'row': r, 'frames': n, 'fps': fps, 'kind': kind}
    anchor = skin.notes['anchor']
    if down > 1:
        # 在 2 倍分辨率上烘好的整张图集，一次缩到游戏分辨率并统一限色
        from stand_fit import reduce
        atlas = reduce(atlas, down, colours)
        width, height = round(width / down), round(height / down)
        anchor = {'x': round(anchor['x'] / down), 'y': round(anchor['y'] / down)}
        rows = {name: [atlas.crop((c * width, r * height, (c + 1) * width, (r + 1) * height)) for c in range(n)]
                for r, (name, n, _, _) in enumerate(ROWS)}
    out = Path(out_dir)
    out.mkdir(parents=True, exist_ok=True)
    atlas.save(out / 'atlas.png')
    (out / 'atlas.json').write_text(json.dumps({
        'cell': [width, height], 'pivot': [anchor['x'], anchor['y']], 'animations': meta,
        'top': round((idle[0].getbbox()[3] - idle[0].getbbox()[1]) / down),
        'rigReference': 'jojo6-stone-ocean melee-rig (anime-pixel-story-game)',
    }, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    return atlas, rows, skin


# ---------------------------------------------------------------- 机关型 / 非人形替身
def bake_simple(rig_dir, out_dir, legacy, down=2, colours=56):
    """非人形或机关型替身（飞机、钓竿、电脑、鲨鱼、铁砂、子弹小人……）不套人形骨骼：
    直接用整张原画做位移 / 轻微旋转 / 伸缩，行名与帧数沿用旧图集（legacy：{名: {frames, fps, kind}}），画面和人形替身同一基准。"""
    rig = Path(rig_dir)
    notes = json.loads((rig / 'rig.json').read_text('utf-8'))
    src = Image.open(rig / 'source.png').convert('RGBA')
    k = float(notes.get('scale', 1))
    width, height = src.size
    spec = {
        'idle': [(0, 0, 0, 1), (0, -1, 0, 1), (0, -2, 0, 1), (0, -1, 0, 1)],
        'punch': [(-4, 0, 0, 1), (10, 0, .06, 1.04), (4, 0, 0, 1)],
        'rush': [(8, -1, .04, 1.03), (13, 1, -.04, 1.03)],
        'pose': [(0, -3, 0, 1), (0, -5, 0, 1)],
        'block': [(-4, 0, 0, .97)], 'hurt': [(-7, 1, -.2, 1)],
    }
    spec['attack'] = spec['punch']
    for alias in ('box_jab', 'box_cross', 'box_upper', 'box_finish'):
        spec[alias] = spec['punch'] + [spec['idle'][0]]
    spec['box_rush'] = [spec['idle'][0], spec['rush'][0], spec['punch'][2], spec['idle'][0], spec['rush'][1], spec['punch'][2]]
    names = [n for n in legacy if n in spec]
    columns = max(legacy[n]['frames'] for n in names)
    atlas = Image.new('RGBA', (width * columns, height * len(names)))
    meta = {}
    anchor = notes['anchor']
    for r, name in enumerate(names):
        n = legacy[name]['frames']
        for c in range(n):
            dx, dy, rot, sc = spec[name][c % len(spec[name])]
            im = src
            if sc != 1:
                im = im.resize((round(width * sc), round(height * sc)), Image.Resampling.NEAREST)
                canvas = Image.new('RGBA', src.size); canvas.alpha_composite(im, (anchor['x'] - round(anchor['x'] * sc), anchor['y'] - round(anchor['y'] * sc))); im = canvas
            if rot:
                im = im.rotate(math.degrees(-rot), resample=Image.Resampling.NEAREST, center=(anchor['x'], anchor['y']))
            frame = Image.new('RGBA', src.size)
            frame.alpha_composite(im, (round(dx * k), round(dy * k)))
            atlas.alpha_composite(frame, (c * width, r * height))
        meta[name] = {'row': r, 'frames': n, 'fps': legacy[name]['fps'], 'kind': legacy[name]['kind']}
    top = (src.getbbox()[3] - src.getbbox()[1]) // down
    if down > 1:
        from stand_fit import reduce
        atlas = reduce(atlas, down, colours)
        width, height = round(width / down), round(height / down)
        anchor = {'x': round(anchor['x'] / down), 'y': round(anchor['y'] / down)}
    out = Path(out_dir); out.mkdir(parents=True, exist_ok=True)
    atlas.save(out / 'atlas.png')
    (out / 'atlas.json').write_text(json.dumps({'cell': [width, height], 'pivot': [anchor['x'], anchor['y']],
        'animations': meta, 'top': top, 'rigReference': 'mechanism stand (no humanoid rig)'}, ensure_ascii=False, indent=1) + '\n', 'utf-8')
    return atlas


def contact_sheet(rows, path, scale=3, bg='#dcdde2'):
    width, height = next(iter(rows.values()))[0].size
    columns = max(len(v) for v in rows.values())
    sheet = Image.new('RGB', (width * columns * scale, height * len(rows) * scale), bg)
    for r, frames in enumerate(rows.values()):
        for c, im in enumerate(frames):
            b = Image.new('RGBA', im.size, bg); b.alpha_composite(im)
            sheet.paste(b.resize((width * scale, height * scale), Image.NEAREST).convert('RGB'),
                        (c * width * scale, r * height * scale))
    sheet.save(path)


def gif(rows, path, scale=5, bg='#dcdde2'):
    """自然站立 -> 三段普攻 -> 大招（起势、前冲、连打、终结），时序取第六部。"""
    order = [('idle', [0, 1, 2, 3], 120), ('box_jab', [0, 1, 2], 100), ('box_cross', [0, 1, 2], 100),
             ('box_upper', [0, 1, 2], 140), ('idle', [0], 360),
             ('intro', [0, 1, 2], 160), ('dash', [0, 1], 66), ('rush', [0, 1] * 5, 100),
             ('box_finish', [0, 1, 2], 120), ('idle', [0], 400)]
    frames, times = [], []
    for name, idx, ms in order:
        for i in idx:
            im = rows[name][i]
            b = Image.new('RGBA', im.size, bg); b.alpha_composite(im)
            frames.append(b.resize((im.width * scale, im.height * scale), Image.NEAREST).convert('P', palette=Image.ADAPTIVE))
            times.append(ms)
    frames[0].save(path, save_all=True, append_images=frames[1:], duration=times, loop=0, disposal=2)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    ap.add_argument('stand', help='stand_rigs 下的目录名')
    ap.add_argument('--out', help='输出目录，默认 stand_rigs/<id>/baked')
    ap.add_argument('--preview', help='预览（接触表 + 动图）输出目录')
    ap.add_argument('--down', type=float, default=1, help='原画是游戏分辨率的几倍，烘完整张缩回去')
    ap.add_argument('--upper', default='hook', choices=['hook', 'straight'], help='第三拳：上勾 / 沿用第六部原重击')
    a = ap.parse_args()
    src = Path(a.stand) if Path(a.stand).exists() else RIGS / a.stand
    _, rows, _ = bake(src, a.out or src / 'baked', a.upper, a.down)
    if a.preview:
        prev = Path(a.preview); prev.mkdir(parents=True, exist_ok=True)
        contact_sheet(rows, prev / f'{src.name}-frames.png')
        gif(rows, prev / f'{src.name}-combo-ult.gif')
    print('ok', src.name)
