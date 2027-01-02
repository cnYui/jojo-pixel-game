"""日常（daily）、普通战斗（battle）、Boss 战（boss）；其余十首在 tracks_more.py。

旋律全部原创，不引用动画原声和任何现成歌曲。
"""
import sys

sys.dont_write_bytecode = True

import numpy as np  # noqa: E402

import song  # noqa: E402
import synth as S  # noqa: E402
from song import Song, chords, near, parse, voicing  # noqa: E402


def span(ev, b0, b1):
    return [e for e in ev if b0 * song.BAR <= e[0] < b1 * song.BAR]


def hits(ch, pattern, bars, fn, lo, hi, vel=0.8, count=None, length=None):
    """按节奏型弹和弦。pattern 是一小节的格子，x / X / o 是力度；fn(和弦) → 音高列表，None 用默认排列。"""
    out, n = [], len(pattern)
    for b in range(*bars):
        for i, c in enumerate(pattern):
            if c == '.':
                continue
            st = b * n + i
            k = next((q for q in ch if q[0] <= st < q[0] + q[1]), None)
            if not k:
                continue
            nx = next((j for j in range(i + 1, n) if pattern[j] != '.'), n) - i
            d = min(length or nx, k[0] + k[1] - st)
            v = vel * {'X': 1.2, 'x': 1.0, 'o': 0.65}[c]
            for m in (fn(k) if fn else voicing(k[3], lo, hi, count)):
                out.append((st, d, m, min(1, v), ''))
    return out


def battle():
    """E 小调，152 拍，摇滚 + 放克：双轨失真吉他、风琴、铜管主题、弦乐副歌、吉他独奏。"""
    s = Song('battle', bpm=152, bars=40, seed=11, lufs=-12.5)
    ch = chords('''Em:16 | Em:8 G:4 A:4 | Em:16 | C:8 D:8 |
        Em:16 | C:16 | D:16 | Em:16 | Em:16 | C:16 | Am:16 | B7:16 |
        Em:16 | C:16 | D:16 | Em:16 | Em:16 | C:16 | Am:16 | B7:16 |
        C:16 | D:16 | Em:16 | G/B:16 | C:16 | D:16 | B7:16 | B7:16 |
        Em:16 | Em:8 G:4 A:4 | Em:16 | C:8 D:8 |
        Em:16 | C:16 | G:16 | D:16 | Em:16 | C:16 | Am:16 | B7:16 |''')
    A = '''r:2 E4:2 G4:2 A4:2 B4:6> A4:2 | G4:3 A4:3 B4:2 E5:8>v | D5:3 C5:3 B4:2 A4:4 F#4:4 | G4:6 F#4:2 E4:8v |
           r:2 E4:2 G4:2 A4:2 B4:4> D5:4 | E5:6> D5:2 C5:4 E5:4 | C5:3 B4:3 A4:2 C5:4 E5:4 | D#5:6> F#5:2 B4:8v |'''
    B = '''G5:8 E5:4 G5:4 | A5:6 G5:2 F#5:8 | B5:8 G5:4 E5:4 | D5:4 G5:4 B5:8 |
           C6:8 B5:4 G5:4 | A5:6 B5:2 A5:4 F#5:4 | B5:12 A5:4 | F#5:4 D#5:4 B4:8 |'''
    solo = '''B4:2~ G4:2 E4:2 G4:2 A4:2 G4:2 E4:2 D4:2 | E4:4~ G4:2 C5:2 B4:6v G4:2 |
              D5:4~v B4:2 G4:2 B4:4 D4:2 G4:2 | A4:6~v F#4:2 A4:2 B4:2 D5:4v |
              E5:6~v D5:2 B4:4v G4:4 | E5:2~ D5:2 C5:2 G4:2 E4:4 G4:4 |
              A4:2 C5:2 E5:4~v C5:2 A4:2 E4:4 | D#4:2 F#4:2 A4:2 B4:2 D#5:2 F#5:2 B4:4v |'''
    # 节奏吉他：同一份谱弹两遍（种子不同），左右各一把，宽度来自两次演奏的差别
    riff = '''E2:2> E2:1. E2:1. G2:2> E2:1. E2:1. A2:2> G2:2 E2:2. D2:2 | E2:2> E2:1. E2:1. G2:2> E2:2. G2:2> G2:2 A2:2> A2:2 |
              E2:2> E2:1. E2:1. G2:2> E2:1. E2:1. Bb2:2> A2:2 G2:2. E2:2 | C3:4> C3:2. C3:2 D3:4> D3:2 D3:2 |'''
    rf = parse(riff, 0) + parse(riff, 28)
    chug = lambda pat, b: hits(ch, pat, b, lambda k: [near(k[2], 40)], 0, 0, 0.85)  # noqa: E731
    gb = (chug('X.ooX.oox.ooX.x.', (4, 20)) + chug('X.....X...X.X...', (20, 28)) + chug('X.ooX.oox.ooX.x.', (32, 40)))
    for side, seed in (('gL', 1), ('gR', 2)):
        s._r = np.random.default_rng(100 + seed)
        open_ = [e for e in rf + gb if e[3] > 0.7 and '.' not in e[4]]
        mute = [e for e in rf + gb if not (e[3] > 0.7 and '.' not in e[4])]
        di = np.zeros(s.n)
        for iv, g in ((0, 1.0), (7, 0.8), (12, 0.55)):
            di += g * s.play([(a, b, m + iv, v, k) for a, b, m, v, k in open_], lambda *a, seed=0, sd=seed, iv=iv, **q:
                             S.gtr(*a, seed=seed + sd * 31 + iv), mono=True, gate=0.9)
        di += 0.9 * s.play(mute, lambda *a, seed=0, sd=seed, **q: S.gtr(*a, seed=seed + sd * 31, mute=True), mono=True)
        g = S.amp(di, 13 if side == 'gL' else 11, 105, 4600 if side == 'gL' else 4000)
        pan = (1.0, 0.12) if side == 'gL' else (0.12, 1.0)
        s.stem(side, np.stack([g * pan[0], g * pan[1]], 1), -23.5, room=0.1)
    s._r = np.random.default_rng(5)
    # 贝斯：跟鼓锁在一起，八度往上勾一下是放克的味道
    def bl(pat, b, lo=28):
        out = []
        for bar in range(*b):
            for i, c in enumerate(pat):
                if c == '.':
                    continue
                st = bar * 16 + i
                k = next(q for q in ch if q[0] <= st < q[0] + q[1])
                r = near(k[4], lo)
                m = {'R': r, 'O': r + 12, 'F': r + 7, 'L': r - 2 if (k[2] + 10) % 12 in (2, 7, 9, 11) else r}[c]
                out.append((st, 2 if c != 'O' else 1, m, 0.9 if c == 'R' else 0.8, ''))
        return out
    bass = (parse(riff, 0, tr=-12, vel=0.9) + bl('R..RR.O.R.R.O.FL', (4, 20)) + bl('R...R.O.R..RR.F.', (20, 28))
            + parse(riff, 28, tr=-12, vel=0.9) + bl('R..RR.O.R.R.O.FL', (32, 40)))
    x = s.play(bass, S.ebass, mono=True, gate=0.85, pick=True)
    x = np.tanh(x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.5)
    s.stem('bass', S.peak(S.filt(x, 'lowpass', 3200), 750, 3, 0.9), -20.0)
    # 铜管主题：第一遍长号小号齐奏，第二遍上面叠弦乐
    th = parse(A, 4, vel=0.85) + parse(A, 12, vel=0.9)
    br = s.play(th, S.brass, gate=0.88) + 0.6 * s.play([(a, b, m - 12, v, k) for a, b, m, v, k in th], S.brass, gate=0.88)
    stab = hits(ch, '......X...X.....', (28, 32), None, 55, 72, 0.9, length=1) + hits(
        ch, 'X.....X.........', (20, 28), None, 53, 70, 0.7, length=2) + hits(ch, 'X..X..X.........', (36, 40), None, 55, 72, 0.8, length=1)
    br = br + 0.55 * s.play(stab, S.brass)
    s.stem('brass', S.brass_body(br), -18.5, room=0.12, hall=0.13)
    st = parse(B, 20, vel=0.85)
    hi = s.play(st, S.strings, gate=1.02) + 0.7 * s.play([(a, b, m - 12, v, k) for a, b, m, v, k in st], S.strings, gate=1.02)
    pad = hits(ch, 'X...............', (12, 20), None, 59, 76, 0.55, 3) + hits(ch, 'X...............', (32, 40), None, 55, 72, 0.5, 3)
    hi = hi + 0.5 * s.play(pad, S.strings, gate=1.0)
    s.stem('strings', S.string_body(hi), -19.5, hall=0.2)
    # 独奏吉他：副歌里低八度垫一层，最后八小节站到前面
    sl = parse(solo, 32, tr=12, vel=0.95)
    ld = s.play(sl, S.gtr, mono=True, gate=1.0, vib=None) + 0.5 * s.play(parse(B, 20, tr=-12, vel=0.8), S.gtr, mono=True, gate=1.0, vib=None)
    s.stem('lead', S.amp(ld, 20, 180, 4200, 4.0), -18.8, room=0.06, hall=0.1, dly=0.2)
    org = hits(ch, 'X...............', (4, 12), None, 57, 74, 0.7, 3) + hits(ch, 'x..x..x.x..x..x.', (28, 32), None, 57, 74, 0.9, 3, 1) + hits(
        ch, 'X.......x.......', (20, 28), None, 57, 74, 0.7, 3)
    s.stem('organ', S.leslie(s.play(org, S.organ, mono=True)), -26.5, room=0.12)
    cl = hits(ch, 'x.oxo.x.oxo.x.o.', (12, 20), None, 55, 70, 0.8, 3, 1) + hits(ch, 'x.oxo.x.oxo.x.o.', (28, 32), None, 55, 70, 0.9, 3, 1)
    s.stem('clav', S.chorus(S.peak(s.play(cl, S.clav, mono=True), 1500, 5, 1.0), 0.9, 0.0015, 0.4), -27.0, room=0.1)
    e = '................'
    k1, k2 = 'X..o..x.x.X.....', 'X..o..x.x.X...x.'
    sn, sg = '....X.......X...', '.......-.-.....-'
    fill = '....X.......XxXX'
    s.stem('drums', S.compress(s.drums({
        'kick': 'X.....x.X.....x.' * 3 + 'X...x...X...X.X.' + (k1 + k2) * 8 + 'X.....X...X.....' * 7 + 'X...X...X.X.X.X.'
                + 'X.....x.X.....x.' * 3 + 'X...x...X...X.X.' + (k1 + k2) * 4,
        'snare': sn * 3 + fill + (sn * 7 + fill) * 2 + sn * 7 + 'X.X.X.X.XXXXXXXX' + sn * 3 + fill + sn * 7 + 'X..X..X.X.XXXXXX',
        'ghost': sg * 20 + e * 8 + sg * 12,
        'hat': 'x.o.x.o.x.o.x.o.' * 4 + 'X.o.x.o.X.o.x.o.' * 16 + e * 8 + 'xoxoxoxoxoxoxoxo' * 4 + e * 8,
        'hato': e * 7 + '..............x.' + e * 3 + '..............x.' + e * 7 + '..............x.' + e * 20,
        'ride': e * 20 + 'X.x.X.x.X.x.X.x.' * 8 + e * 4 + 'X.x.X.x.X.x.X.x.' * 8,
        'crash': ('X' + e[1:] + e * 3) + ('X' + e[1:] + e * 7) * 3 + ('X' + e[1:] + e * 3) + ('X' + e[1:] + e * 7),
        'crash2': e * 8 + 'X' + e[1:] + e * 7 + 'X' + e[1:] + e * 7 + 'X' + e[1:] + e * 11 + 'X' + e[1:] + e * 3,
        'tom1': (e * 3 + '............x...') + e * 7 + '........xx......' + e * 28,
        'tom2': (e * 3 + '.............x..') + e * 7 + '..........xx....' + e * 28,
        'tom3': (e * 3 + '..............xx') + e * 7 + '............xxxx' + e * 28,
    }), -20, 3, 0.02, 0.12), -17.5, room=0.16)
    return s.mix(room=0.7, hall=1.9, delay_steps=3)


def boss():
    """D 小调，138 拍：管风琴 + 合唱 + 低音弦乐固定音型，重吉他和大鼓压底，铜管报主题。"""
    s = Song('boss', bpm=138, bars=40, seed=23, lufs=-12.5)
    ch = chords('''Dm:16 | Dm:16 | Bb:16 | A:16 |
        Dm:16 | Bb:16 | Gm:16 | A:16 | Dm:16 | F:16 | Eb:16 | A:16 |
        Dm:16 | Bb:16 | Gm:16 | A:16 | Dm:16 | F:16 | Eb:16 | A:16 |
        Bb:16 | C:16 | Am:16 | Dm:16 | Gm:16 | C#dim7:16 | A:16 | A7:16 |
        Dm:16 | Dm/C:16 | Bb:16 | A:16 |
        Bb:16 | C:16 | Am:16 | Dm:16 | Gm:16 | C#dim7:16 | A:16 | A7b9:16 |''')
    A = '''D4:6> E4:2 F4:8v | D4:4 F4:4 Bb4:8>v | A4:6 G4:2 G4:4 Bb4:4 | A4:10> G4:2 F4:2 E4:2 |
           D4:6> E4:2 F4:4 A4:4 | C5:10>v A4:2 F4:4 | Bb4:6> G4:2 Eb4:4 G4:4 | A4:8 C#5:8>v |'''
    B = '''D5:6> F5:2 D5:8 | E5:6 G5:2 E5:8 | C5:4 E5:4 A5:8> | A5:6 G5:2 F5:8 |
           Bb5:6> A5:2 G5:4 F5:4 | E5:6 F5:2 G5:4 Bb5:4 | A5:16> | C#5:4 E5:4 A5:8 |'''
    # 低音弦乐固定音型：八分音符咬着根音；D、A 两个和弦用半音邻音制造压迫，其余用音阶内的邻音免得和旋律打架
    scale = (2, 4, 5, 7, 9, 10, 0)
    ost = []
    for a, d, r, pcs, b in ch:
        lo = near(b, 38)
        third = near(pcs[1], lo + 1)
        fifth = near(pcs[2], lo + 1)
        dim = (pcs[2] - pcs[0]) % 12 == 6
        up = fifth + 3 if dim else next(m for m in range(fifth + 1, fifth + 4) if m % 12 in scale)
        nb = lo + 1 if b in (2, 9) else next(m for m in range(lo + 1, lo + 4) if m % 12 in scale)
        bar = (lo, lo, third, lo, fifth, lo, up, fifth) if (a // 16) % 2 == 0 else (lo, lo, third, lo, fifth, third, nb, lo)
        ost += [(a + i * 2, 2, m, 0.95 if i % 4 == 0 else 0.72, '') for i, m in enumerate(bar)]
    low = s.play(span(ost, 0, 28) + span(ost, 32, 40), S.strings, short=True)
    low = low + 0.6 * s.play([(a, b, m + 12, v, k) for a, b, m, v, k in span(ost, 4, 28) + span(ost, 32, 40)], S.strings, short=True)
    s.stem('ostinato', S.string_body(low), -21.0, room=0.1, hall=0.1)
    for side, seed in (('gL', 1), ('gR', 2)):
        s._r = np.random.default_rng(200 + seed)
        root = lambda k: [near(k[2], 38)]  # noqa: E731
        dim = {a + i for a, d, r, p, b in ch if (p[2] - p[0]) % 12 == 6 for i in range(d)}   # 减和弦没有纯五度
        op = hits(ch, 'X...............', (4, 12), root, 0, 0, 0.9) + hits(ch, 'X.....X...X.....', (12, 20), root, 0, 0, 0.9) + hits(
            ch, 'X.......X.....X.', (20, 28), root, 0, 0, 0.9) + hits(ch, 'X.......X.....X.', (32, 40), root, 0, 0, 0.95)
        mu = hits(ch, '..xoxo..xo..xoxo', (12, 20), root, 0, 0, 0.8, length=1)
        di = np.zeros(s.n)
        for iv, g in ((0, 1.0), (7, 0.75), (12, 0.5)):
            di += g * s.play([(a, b, m + (6 if iv == 7 and a in dim else iv), v, k) for a, b, m, v, k in op], lambda *a, seed=0, sd=seed, iv=iv, **q:
                             S.gtr(*a, seed=seed + sd * 31 + iv), mono=True, gate=0.95)
        di += 0.9 * s.play(mu, lambda *a, seed=0, sd=seed, **q: S.gtr(*a, seed=seed + sd * 31, mute=True), mono=True)
        g = S.amp(di, 16, 95, 4200 if side == 'gL' else 3700, 2.0)
        pan = (1.0, 0.1) if side == 'gL' else (0.1, 1.0)
        s.stem(side, np.stack([g * pan[0], g * pan[1]], 1), -23.5, room=0.1)
    s._r = np.random.default_rng(6)
    bs = [(a + i * 2, 2, near(b, 26), 0.95 if i % 4 == 0 else 0.75, '') for a, d, r, p, b in ch if not 448 <= a < 512 for i in range(8)]
    bs += [(a, 16, near(b, 26), 0.9, '') for a, d, r, p, b in ch if 448 <= a < 512]
    x = s.play(bs, S.ebass, mono=True, gate=0.85, pick=True)
    x = np.tanh(x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.6)
    s.stem('bass', S.filt(x, 'lowpass', 2600), -20.5)
    th = parse(A, 4, vel=0.9) + parse(A, 12, vel=0.95)
    br = s.play(th, S.brass, gate=0.94) + 0.8 * s.play([(a, b, m - 12, v, k) for a, b, m, v, k in th], S.brass, gate=0.94)
    th2 = parse(B, 32, tr=-12, vel=0.9)
    br = br + 0.8 * s.play(th2, S.brass, gate=0.95)
    br = br + 0.6 * s.play(hits(ch, 'X.....X.........', (0, 4), None, 50, 67, 0.95, length=2), S.brass)
    s.stem('brass', S.brass_body(br), -18.3, room=0.1, hall=0.2)
    # 合唱：前奏短促地喊，副歌长音唱和弦，旋律由高音声部带
    cho = hits(ch, 'X.....X.........', (0, 4), None, 57, 74, 0.95, 3, 3) + hits(ch, 'X...............', (12, 20), None, 57, 74, 0.6, 3)
    c = s.play(cho, S.choir, gate=1.0) + s.play(parse(B, 20, vel=0.95) + parse(B, 32, vel=0.95), S.choir, gate=1.05)
    c = c + 0.7 * s.play(hits(ch, 'X...............', (20, 28), None, 55, 70, 0.7, 3) + hits(ch, 'X...............', (32, 40), None, 55, 70, 0.7, 3),
                         S.choir, gate=1.0)
    s.stem('choir', S.choir_body(c), -19.0, hall=0.3)
    hi = s.play(parse(B, 20, vel=0.8) + parse(B, 32, vel=0.85), S.strings, gate=1.02)
    s.stem('strings', S.string_body(hi), -23.0, hall=0.22)
    # 管风琴：中段独占四小节的十六分跑动，其余时候垫和弦
    run = []
    for a, d, r, pcs, b in ch[28:32]:
        t = sorted({near(p, 62) for p in pcs[:3]})
        seq = [t[0], t[1], t[2], t[0] + 12, t[2], t[1], t[2], t[1]]
        run += [(a + i, 1, seq[i % 8] + (12 if (i // 8) else 0), 0.95 if i % 4 == 0 else 0.8, '') for i in range(16)]
    full = (8, 4, 8, 8, 5, 8, 3, 4, 6)
    pad = hits(ch, 'X...............', (4, 12), None, 53, 70, 0.75) + hits(ch, 'X...............', (20, 40), None, 53, 70, 0.7)
    og = s.play(run, S.organ, mono=True, gate=1.0, bars=full) * 1.5 + s.play(pad, S.organ, mono=True, gate=1.0, bars=full)
    s.stem('organ', S.chorus(og, 0.35, 0.0009, 0.4), -23.5, hall=0.3)
    pn = [(a, 16, near(b, 26) + o, 1.0, '') for a, d, r, p, b in ch[:4] + ch[28:32] for o in (0, 12)]
    pn += [(a + i * 4, 4, near(p[2 - i % 2], 74), 0.6, '') for a, d, r, p, b in ch[4:12] for i in range(4)]
    s.stem('piano', s.play(pn, S.piano), -26.0, hall=0.25)
    e = '................'
    bar1 = 'X' + e[1:]
    sn = '....X.......X...'
    s.stem('drums', S.compress(s.drums({
        'kick': e * 4 + 'X.....x.X.......' * 8 + 'X.xx..x.X.xx..x.' * 8 + 'X...x...X...x.x.' * 8 + e * 4 + 'X.x.x.x.X.x.x.x.' * 8,
        'snare': e * 4 + '........X.......' * 7 + '........X...XXXX' + sn * 7 + '....X...X.X.XXXX' + (sn * 7 + 'X.XXX.XXX.XXXXXX')
                 + e * 3 + 'o.o.x.x.xxxxXXXX' + sn * 7 + 'X.X.X.X.XXXXXXXX',
        'hat': e * 4 + 'x.o.x.o.x.o.x.o.' * 8 + 'X.x.X.x.X.x.X.x.' * 8 + e * 20,
        'ride': e * 20 + 'X...x...X...x...' * 8 + e * 4 + 'X.x.X.x.X.x.X.x.' * 8,
        'crash': bar1 + e * 3 + (bar1 + e * 7) * 3 + bar1 + e * 3 + bar1 + e * 3 + bar1 + e * 3,
        'crash2': e * 8 + bar1 + e * 7 + bar1 + e * 7 + bar1 + e * 9 + bar1 + e * 5,
    }), -20, 3, 0.02, 0.12), -18.5, room=0.18)
    s.stem('taiko', s.drums({
        'taiko': 'X.....X.........' * 3 + 'X.....X.x.x.xxXX' + 'X.........x.x...' * 16 + 'X.....x.X.....x.' * 8 + 'X.......X.......' * 3
                 + 'X...X...X.X.XXXX' + 'X.....x.X.....x.' * 8,
        'timp': (bar1 * 4) + (e * 3 + '........x.x.xxxx') * 4 + e * 8 + bar1 * 4 + (e * 3 + '........x.x.xxxx') * 2,
        'gong': bar1 + e * 27 + bar1 + e * 11,
    }), -22.0, room=0.1, hall=0.28)
    return s.mix(room=0.8, hall=2.8, delay_steps=4, comp=(-18, 2.4))


def daily():
    """F 大调，92 拍，十六分轻摇：尼龙弦吉他和颤音琴轮流唱，电钢琴、低音提琴、鼓刷垫着，适合在镇上走动。"""
    s = Song('daily', bpm=92, bars=24, swing=0.57, seed=31, lufs=-14.0)
    ch = chords('''Fmaj9:16 | Em7b5:8 A7:8 | Dm9:16 | Cm7:8 F7:8 | Bbmaj7:16 | Am7:8 D7:8 | Gm9:16 | C9sus:16 |
        Bbmaj7:16 | Am7:16 | Gm7:8 C7:8 | Fmaj9:16 | Bbmaj7:16 | Bm7b5:8 E7:8 | Am7:8 D7:8 | Gm7:8 C7:8 |
        Fmaj9:16 | Em7b5:8 A7:8 | Dm9:16 | Cm7:8 F7:8 | Bbmaj7:16 | Am7:8 D7:8 | Gm9:16 | C9sus:16 |''')
    A = '''r:2 A4:2 C5:2 E5:4 D5:2 C5:4 | D5:3 Bb4:1 G4:4 C#5:4 E5:4 | F5:6 E5:2 D5:2 C5:2 A4:4 | Bb4:2 C5:2 Eb5:4 D5:2 C5:2 A4:4 |
           D5:6 F5:2 A5:6 F5:2 | G5:4 E5:4 F#5:2 E5:2 C5:4 | D5:4 Bb4:4 A4:2 Bb4:2 D5:4 | C5:10 r:6 |'''
    B = '''r:4 D5:2 F5:2 A5:6 G5:2 | E5:8 G5:4 E5:4 | F5:4 D5:4 E5:4 Bb4:4 | A4:12 C5:4 |
           D5:2 F5:2 A5:4 C6:4 A5:4 | D6:4 B5:4 G#5:4 E5:4 | C6:4 A5:4 F#5:4 A5:4 | Bb5:4 G5:4 E5:4 r:4 |'''
    A2 = '''r:2 A4:2 C5:2 E5:2 G5:2 E5:2 C5:4 | D5:2 E5:2 G5:4 E5:2 C#5:2 A4:4 | F5:4 A5:4 E5:2 D5:2 C5:4 | Bb4:2 D5:2 Eb5:4 C5:2 Eb5:2 F5:4 |
            A5:6 G5:2 F5:4 D5:4 | E5:4 G5:4 F#5:4 D5:4 | F5:3 D5:1 Bb4:4 A4:4 D5:4 | G4:4 C5:6 r:6 |'''
    gt = parse(A, 0, vel=0.8) + parse(A2, 16, vel=0.82)
    s.stem('nylon', s.play(gt, S.nylon, pan=-0.12, gate=1.05, human=0.007), -19.5, room=0.16, hall=0.1)
    # 吉他休息的时候用分解和弦托着颤音琴
    arp = []
    for a, d, r, p, b in ch[13 - 1:]:
        if not 128 <= a < 256:
            continue
        v = voicing(p, 52, 67)
        arp += [(a + i * 2, 3, v[(0, 2, 1, 3, 2, 1, 3, 2)[i % 8] % len(v)], 0.5, '') for i in range(d // 2)]
    s.stem('arp', s.play(arp, S.nylon, pan=-0.4, gate=1.1, human=0.007), -28.0, room=0.15, hall=0.08)
    vb = parse(B, 8, vel=0.75) + [(a, d, m, v * 0.7, k) for a, d, m, v, k in parse(A2, 16, tr=0) if d >= 4]
    s.stem('vibes', s.play(vb, S.vibes, pan=0.3, gate=1.1, human=0.006), -23.0, room=0.08, hall=0.2, dly=0.08)
    comp = hits(ch, 'X.....x...o.....', (0, 8), None, 53, 69, 0.62, 4, 5) + hits(ch, 'X.........x.....', (8, 16), None, 53, 69, 0.55, 4) + hits(
        ch, 'X.....x..ox.....', (16, 24), None, 53, 69, 0.65, 4, 5)
    ep = s.play(comp, S.rhodes, mono=True, gate=0.95, human=0.006)
    s.stem('rhodes', S.chorus(S.filt(ep, 'lowpass', 4800), 0.7, 0.0016, 0.45), -24.0, room=0.1, hall=0.08)
    bs = []
    for i, (a, d, r, p, b) in enumerate(ch):
        lo = near(b, 29)
        nx = near(ch[(i + 1) % len(ch)][4], 29)
        ap = nx - 1 if nx > lo else nx + 1              # 换和弦前半音走进去
        fifth = near(p[2], lo)
        bs += ([(a, 6, lo, 0.9, ''), (a + 6, 2, lo, 0.6, ''), (a + 8, 4, fifth, 0.8, ''), (a + 12, 2, lo + 12, 0.6, ''), (a + 14, 2, ap, 0.65, '')]
               if d == 16 else [(a, 5, lo, 0.9, ''), (a + 6, 2, ap if nx != lo else fifth, 0.65, '')])
    s.stem('bass', s.play(bs, S.ubass, mono=True, gate=0.92, human=0.005), -21.5, room=0.04)
    st = hits(ch, 'X...............', (8, 24), None, 60, 76, 0.5, 3)
    s.stem('strings', S.filt(S.string_body(s.play(st, S.strings, gate=1.03)), 'lowpass', 3400), -30.0, hall=0.3)
    e = '................'
    s.stem('drums', s.drums({
        'kick': ('o.....-.o.-.....' * 7 + 'o.....-.o.....o.') * 3,
        'rim': e * 8 + '....x.......x...' * 7 + '....x.......x.o.' + '....x.......x...' * 8,
        'brush': '....x.......x...' * 7 + '....x.......x-o.' + e * 8 + '....o.......o...' * 8,
        'shaker': 'x-o-x-o-x-o-x-o-' * 24,
        'pedal': '....o.......o...' * 24,
        'ride': e * 8 + 'o...-.-.o...-.-.' * 8 + e * 8,
        'conga': e * 8 + '......o...o.....' * 8 + '..-...o...o...-.' * 8,
        'congal': e * 8 + '.............o.o' * 8 + '.......-.....o..' * 8,
        'crash2': e * 8 + '-' + e[1:] + e * 7 + '-' + e[1:] + e * 7,
    }), -24.0, room=0.16, hall=0.03)
    return s.mix(room=0.55, hall=1.8, delay_steps=3, comp=(-20, 1.6), air=3.5)


TRACKS = {'daily': daily, 'battle': battle, 'boss': boss}
