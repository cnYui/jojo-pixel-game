"""编曲和混音：把谱子排到时间线上，逐轨渲染，再合成一段首尾能无缝接上的循环。

循环前面先垫一段“上一遍的结尾”（预滚），最后切掉：混响尾巴、失真和压缩器的状态在接缝处自然连续，不用做交叉淡化。
各轨按响度（LUFS）配平，因为写的人听不到成品，只能靠量出来的数定比例。
"""
import re
import sys

sys.dont_write_bytecode = True

import numpy as np  # noqa: E402

import synth as S  # noqa: E402

SR = S.SR
BAR = 16                     # 每小节几个十六分音符；三拍子的曲子由 Song(beats=3) 改成 12
_PC = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}
_Q = {'': (0, 4, 7), 'm': (0, 3, 7), '5': (0, 7), '7': (0, 4, 7, 10), 'm7': (0, 3, 7, 10), 'maj7': (0, 4, 7, 11),
      'm9': (0, 3, 7, 10, 14), 'maj9': (0, 4, 7, 11, 14), '9': (0, 4, 7, 10, 14), 'm7b5': (0, 3, 6, 10),
      'dim': (0, 3, 6), 'dim7': (0, 3, 6, 9), 'sus4': (0, 5, 7), '9sus': (0, 5, 7, 10, 14), '7b9': (0, 4, 7, 10, 13),
      '13': (0, 4, 10, 14, 21), '6': (0, 4, 7, 9), 'add9': (0, 4, 7, 14)}


def midi(s):
    m = re.fullmatch(r'([A-G])([#b]*)(-?\d)', s)
    return _PC[m[1]] + m[2].count('#') - m[2].count('b') + 12 * (int(m[3]) + 1)


def parse(text, bar0=0, tr=0, vel=0.8):
    """`E4:2 r:4 | …` → [(起点, 时值, 音高, 力度, 记号)]；单位是十六分音符。

    记号：> 重音，. 跳音，~ 从下方推上来，v 揉弦，o 弱。小节不满直接报错，免得后面整体错位。"""
    out, pos = [], bar0 * BAR
    for i, bar in enumerate(b for b in text.split('|') if b.strip()):
        p = pos
        for tok in bar.split():
            m = re.fullmatch(r'([A-G][#b]*-?\d|r)(?:\+(\S+?))?:(\d+)([>.~vo]*)', tok)
            if not m:
                raise ValueError(tok)
            d = int(m[3])
            if m[1] != 'r':
                v = vel * (1.2 if '>' in m[4] else 0.7 if 'o' in m[4] else 1)
                out.append((p, d, midi(m[1]) + tr, min(1, v), m[4]))
            p += d
        if p - pos != BAR:
            raise ValueError(f'第 {bar0 + i} 小节时值是 {p - pos}：{bar}')
        pos = p
    return out


def chords(text, bar0=0):
    """`Em:16 | C:8 D/F#:8` → [(起点, 时值, 根音音级, 和弦音级, 低音音级)]"""
    out, pos = [], bar0 * BAR
    for bar in (b for b in text.split('|') if b.strip()):
        p = pos
        for tok in bar.split():
            m = re.fullmatch(r'([A-G][#b]?)([^:/]*)(?:/([A-G][#b]?))?:(\d+)', tok)
            r = (midi(m[1] + '0')) % 12
            b = midi(m[3] + '0') % 12 if m[3] else r
            out.append((p, int(m[4]), r, tuple((r + q) % 12 for q in _Q[m[2]]), b))
            p += int(m[4])
        if p - pos != BAR:
            raise ValueError('和弦小节不满：' + bar)
        pos = p
    return out


def near(pc, lo):
    """音级 pc 在 lo 以上的第一个音。"""
    return lo + (pc - lo) % 12


def voicing(pcs, lo, hi, count=None):
    """把和弦音收进 lo–hi，优先去掉根音、五音（低音乐器已经弹了）。"""
    pcs = list(pcs)
    if count and len(pcs) > count:
        for drop in (0, 2):
            if len(pcs) > count:
                pcs[drop] = None
        pcs = [p for p in pcs if p is not None]
    v = sorted(near(p, lo) for p in pcs)
    return [m if m <= hi else m - 12 for m in v]


class Song:
    last = None
    keep = False                 # 自检时才把每一轨单独留下；平时边做边并进总线，内存少一半以上

    def __init__(self, name, bpm, bars, swing=0.5, seed=1, lufs=-16.0, beats=4):
        global BAR
        BAR = beats * 4
        self.name, self.bpm, self.bars, self.swing, self.seed, self.target = name, bpm, bars, swing, seed, lufs
        self.step = 60 / bpm / 4
        self.len = int(round(bars * BAR * self.step * SR))
        self.pre = 8 * SR                            # 预滚 8 秒，比最长的锣尾巴加混响还长
        self.n = self.pre + self.len
        S.LOOP = self.len / SR
        self.stems = {}
        self.bus = [np.zeros((self.n, 2), np.float32) for _ in range(4)]      # 干声、房间、大厅、延迟
        self._r = np.random.default_rng(seed)

    def at(self, st):
        k = int(st)
        off = (self.swing - 0.5) * 2 * self.step if k % 2 else 0.0
        return st * self.step + off

    def _put(self, buf, pos, y, pan=None):
        """同一个音放进循环里，也放进预滚里（等于上一遍的结尾）。y 单声道按 pan（-1…1）摆位，立体声直接加。"""
        if y.ndim == 1 and buf.ndim == 2:
            a = (pan or 0) * np.pi / 4 + np.pi / 4
            y = np.stack([y * np.cos(a), y * np.sin(a)], 1) * 1.2
        for k in (self.pre, self.pre - self.len):
            p = pos + k
            a = max(0, -p)
            m = min(len(y), self.n - p)
            if m > a:
                buf[p + a:p + m] += y[a:m]

    def play(self, notes, fn, pan=0.0, mono=False, gate=0.95, human=0.004, strum=0.0, legato=False, **kw):
        buf = np.zeros(self.n if mono else (self.n, 2), np.float32)
        for i, ev in enumerate(notes):
            st, d, m, v, mark = ev
            g = 0.35 if '.' in mark else gate
            t = self.at(st) + self._r.normal(0, human) + (strum * (i % 4) if strum else 0)
            k = dict(kw)
            if fn is S.gtr:
                if '~' in mark:
                    k['bend'] = (-2, 0.11)
                if 'v' in mark or (d >= 4 and k.get('vib') is None):
                    k['vib'] = 0.28
                k.setdefault('vib', 0.0)
                k['vib'] = k['vib'] or 0.0
            y = fn(m, max(0.04, d * self.step * g), float(np.clip(v + self._r.normal(0, 0.03), 0.08, 1)),
                   seed=i % 7, **k)
            self._put(buf, int(round(max(0, t) * SR)), y, pan)
        return buf

    def drums(self, lanes, kit_pan=None):
        """lanes: {'kick': '每小节 16 格的字符串…'}；x 平常，X 重，o 轻，- 更轻。"""
        pans = {'hat': 0.3, 'hato': 0.3, 'pedal': 0.3, 'ride': -0.35, 'crash': -0.45, 'crash2': 0.5, 'tom1': -0.3,
                'tom2': 0.1, 'tom3': 0.4, 'shaker': -0.45, 'conga': 0.45, 'congal': 0.3, 'slap': 0.45, 'rim': -0.1,
                'brush': -0.1, 'snare': -0.05, 'ghost': -0.05, **(kit_pan or {})}
        bal = {'kick': 1.0, 'snare': 0.8, 'ghost': 0.8, 'rim': 0.5, 'brush': 0.5, 'hat': 0.42, 'hato': 0.36, 'pedal': 0.35,
               'ride': 0.3, 'crash': 0.5, 'crash2': 0.45, 'tom1': 0.75, 'tom2': 0.8, 'tom3': 0.9, 'taiko': 1.0,
               'shaker': 0.3, 'conga': 0.5, 'congal': 0.5, 'slap': 0.4, 'timp': 0.9, 'gong': 0.6}
        buf = np.zeros((self.n, 2), np.float32)
        cache = {}
        for name, pat in lanes.items():
            pat = pat.replace(' ', '').replace('|', '')
            if len(pat) != self.bars * BAR:
                raise ValueError(f'{name} 的鼓谱是 {len(pat)} 格，应为 {self.bars * BAR}')
            for i, ch in enumerate(pat):
                if ch == '.':
                    continue
                v = {'X': 1.0, 'x': 0.78, 'o': 0.5, '-': 0.28}[ch]
                v = round(float(np.clip(v * (1 + self._r.normal(0, 0.05)), 0.1, 1)) * 12) / 12
                rr = i % 5
                key = (name, v, rr)
                if key not in cache:
                    cache[key] = S.drum(name, v, rr) * bal[name]
                t = self.at(i) + self._r.normal(0, 0.0018 if name in ('kick', 'snare') else 0.0035)
                self._put(buf, int(round(max(0, t) * SR)), cache[key], pans.get(name, 0))
        return buf

    def stem(self, name, x, lufs, room=0.0, hall=0.0, dly=0.0):
        """登记一轨：先配到目标响度，再定送混响 / 延迟的比例。"""
        if x.ndim == 1:
            x = np.stack([x, x], 1)
        x = x * 10 ** ((lufs - S.lufs(x[self.pre:])) / 20)
        for bus, g in zip(self.bus, (1, room, hall, dly)):
            if g:
                bus += x * g
        if Song.keep:
            self.stems[name] = x.astype(np.float32)

    def mix(self, room=0.5, hall=2.2, delay_steps=3, comp=(-17, 2.2), air=1.5):
        dry, sr, sh, sd = self.bus
        wet = np.zeros((self.n, 2))
        if sr.any():
            wet += S.convolve(sr, S.make_ir(room, 1, 0.004, 8000, 3000)) * 1.0
        if sd.any():
            e = S.echo(sd, delay_steps * self.step)
            wet += e
            sh = sh + e * 0.3
        if sh.any():
            wet += S.convolve(sh, S.make_ir(hall, 2, 0.022))
        x = S.filt(dry + wet, 'highpass', 32)
        x = S.compress(x, comp[0], comp[1])
        x = S.shelf(x, 6000, air)
        x = x * 10 ** ((self.target - S.lufs(x[self.pre:])) / 20)
        Song.last = (self.pre, x)                    # 自检要比较预滚结尾和循环结尾
        return S.limit(x[self.pre:]).astype(np.float32)
