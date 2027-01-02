"""其余十首：紧张、悲伤、不祥、旅途、标题、胜利、结局、埃及战斗、滑稽、梦境。旋律全部原创。

每首换一组主奏乐器，免得剧情里切来切去像同一首；响度都比旧曲低约 1 dB，给音效和对话声让位。
"""
import sys

sys.dont_write_bytecode = True

import numpy as np  # noqa: E402

import synth as S  # noqa: E402
from song import Song, chords, near, parse, voicing  # noqa: E402
from tracks import TRACKS, hits, span  # noqa: E402

E = '................'
ONE = 'X' + E[1:]


def octave(ev, k, g=1.0):
    return [(a, d, m + k, v * g, q) for a, d, m, v, q in ev]


def guitars(s, op, mu=(), lufs=-23.5, drive=(13, 11), low=105, tone=(4600, 4000), dim=()):
    """双轨节奏吉他：同一份谱弹两遍，左右各一把。dim 里的起点是减和弦，五度要改成减五度。"""
    for side, seed in ((0, 1), (1, 2)):
        s._r = np.random.default_rng(s.seed * 10 + seed)
        di = np.zeros(s.n, np.float32)
        for iv, g in ((0, 1.0), (7, 0.78), (12, 0.52)):
            di += g * s.play([(a, b, m + (6 if iv == 7 and a in dim else iv), v, k) for a, b, m, v, k in op],
                             lambda *a, seed=0, sd=seed, iv=iv, **q: S.gtr(*a, seed=seed + sd * 31 + iv), mono=True, gate=0.92)
        if mu:
            di += 0.9 * s.play(mu, lambda *a, seed=0, sd=seed, **q: S.gtr(*a, seed=seed + sd * 31, mute=True), mono=True)
        g = S.amp(di, drive[side], low, tone[side])
        pan = (1.0, 0.12) if side == 0 else (0.12, 1.0)
        s.stem('g' + 'LR'[side], np.stack([g * pan[0], g * pan[1]], 1), lufs, room=0.1)
    s._r = np.random.default_rng(s.seed + 5)


def rockbass(s, notes, lufs=-20.0):
    x = s.play(notes, S.ebass, mono=True, gate=0.85, pick=True)
    x = np.tanh(x / (np.sqrt(np.mean(x ** 2)) + 1e-9) * 0.5)
    s.stem('bass', S.peak(S.filt(x, 'lowpass', 3000), 750, 2.5, 0.9), lufs)


def bassline(ch, pat, bars, lo=28, vel=0.88):
    """R 根音、O 高八度、F 五度、T 三度；时值到下一个音为止。"""
    out = []
    n = len(pat)
    for b in range(*bars):
        for i, c in enumerate(pat):
            if c == '.':
                continue
            st = b * n + i
            k = next(q for q in ch if q[0] <= st < q[0] + q[1])
            r = near(k[4], lo)
            m = {'R': r, 'O': r + 12, 'F': near(k[3][2], r), 'T': near(k[3][1], r)}[c]
            d = next((j for j in range(i + 1, n) if pat[j] != '.'), n) - i
            out.append((st, d, m, vel if c == 'R' else vel * 0.85, ''))
    return out


def tension():
    """C 小调，100 拍：低音提琴半音蹑步、颤音琴和钢琴探头探脑，弦乐在背后慢慢收紧。查线索、对峙时用得最多。"""
    s = Song('tension', bpm=100, bars=24, seed=41, lufs=-13.8)
    ch = chords('''Cm:16 | Cm:16 | Fm7:16 | Cm:16 | Ab:16 | Fm7:16 | Dm7b5:16 | G7b9:16 |
        Fm7:16 | G7b9:16 | Cm:16 | Ab:16 | Dm7b5:16 | G7b9:16 | Cm:16 | G7b9:16 |
        Cm:16 | Cm:16 | Fm7:16 | Cm:16 | Ab:16 | Fm7:16 | Dm7b5:16 | G7b9:16 |''')
    A = '''r:4 G4:2 C5:2 Eb5:6 D5:2 | B4:2 C5:6 G4:8 | r:4 Ab4:2 C5:2 F5:6 Eb5:2 | D5:2 Eb5:6 C5:8 |
           r:2 Eb5:2 C5:2 Ab4:2 Eb5:4 F5:4 | Ab5:6 G5:2 F5:4 C5:4 | F5:4 D5:4 Ab4:4 C5:4 | B4:6 D5:2 F5:4 Ab4:4 |'''
    B = '''C5:8 Ab5:8 | G5:6 F5:2 D5:8 | Eb5:8 G5:8 | Ab5:6 G5:2 Eb5:8 | F5:8 C6:8 | B5:6 Ab5:2 F5:8 | G5:4 Eb5:4 C5:8 | D5:4 F5:4 B4:8 |'''
    C = '''r:8 Eb5:2. C5:2. G4:2. r:2 | r:8 G5:2. Eb5:2. C5:2. r:2 | r:8 Ab5:2. F5:2. C5:2. r:2 | r:8 Eb5:2. D5:2. C5:2. r:2 |
           r:8 C6:2. Ab5:2. Eb5:2. r:2 | r:8 Ab5:2. F5:2. C5:2. r:2 | r:8 F5:2. D5:2. Ab4:2. r:2 | r:8 B4:2. D5:2. F5:2. Ab5:2. |'''
    vb = parse(A, 0, vel=0.75) + parse(A, 16, vel=0.8)
    s.stem('vibes', s.play(vb, S.vibes, pan=0.25, gate=1.05, human=0.006), -21.0, room=0.08, hall=0.22, dly=0.1)
    s.stem('piano', s.play(octave(vb, -12, 0.8) + parse(C, 16, tr=-12, vel=0.7), S.piano, pan=-0.2, human=0.006), -25.5, hall=0.2)
    st = parse(B, 8, vel=0.8)
    x = s.play(st, S.strings, gate=1.03) + 0.8 * s.play(octave(st, -12), S.strings, gate=1.03)
    pad = hits(ch, 'x...............', (4, 8), None, 55, 70, 0.5, 3) + hits(ch, 'x...............', (16, 24), None, 55, 70, 0.55, 3)
    s.stem('strings', S.string_body(x + 0.6 * s.play(pad, S.strings, gate=1.03)), -20.8, hall=0.24)
    pz = hits(ch, '....x.....x.....', (0, 24), None, 60, 75, 0.7, 3, 1)
    s.stem('pizz', s.play(pz, S.pizz), -26.0, room=0.1, hall=0.1)
    bs = []
    for i, (a, d, r, p, b) in enumerate(ch):
        lo, nx = near(b, 28), near(ch[(i + 1) % len(ch)][4], 28)
        up = near(p[2], lo)
        bs += [(a, 3, lo, 0.95, ''), (a + 3, 1, lo, 0.5, ''), (a + 4, 2, near(p[1], lo), 0.75, ''), (a + 6, 2, lo, 0.7, ''),
               (a + 8, 2, up - 1, 0.8, ''), (a + 10, 2, up, 0.8, ''), (a + 12, 2, nx + 2 if nx + 2 != lo else nx - 2, 0.75, ''),
               (a + 14, 2, nx + 1 if nx + 1 != lo else nx - 1, 0.8, '')]
    s.stem('bass', s.play(bs, S.ubass, mono=True, gate=0.9), -21.2, room=0.05)
    br = hits(ch, '........x.......', (14, 16), None, 48, 63, 0.7, 3) + hits(ch, '..........X.....', (22, 24), None, 48, 63, 0.8, 3, 3)
    s.stem('brass', S.filt(S.brass_body(s.play(br, S.brass)), 'lowpass', 2400), -27.0, hall=0.2)
    s.stem('drums', s.drums({
        'kick': 'x.....o.........' * 8 + 'x.....o...x.....' * 8 + 'x.....o...x...o.' * 8,
        'rim': E * 4 + '....x.......x...' * 4 + '....x.......x..o' * 16,
        'hat': ('x.o.x.oox.o.x.o.' * 8) + 'x.ooxoo.x.ooxoo.' * 16,
        'shaker': E * 8 + 'o-x-o-x-o-x-o-x-' * 16,
        'conga': E * 16 + '..o...x..o......' * 8,
        'congal': E * 16 + '...........x.o..' * 8,
        'tom3': (E * 7 + '............x.x.') * 3,
        'crash2': E * 8 + '-' + E[1:] + E * 7 + '-' + E[1:] + E * 7,
    }), -22.5, room=0.18, hall=0.04)
    return s.mix(room=0.6, hall=2.2, comp=(-19, 1.8), air=2.5)


def sad():
    """A 小调，70 拍：钢琴独白，后半段弦乐接过旋律。"""
    s = Song('sad', bpm=70, bars=16, seed=43, lufs=-14.8)
    ch = chords('''Am:16 | F:16 | C:16 | G/B:16 | Am:16 | Dm:16 | Esus4:16 | E7:16 |
        F:16 | G:16 | Em7:16 | Am:16 | Dm7:16 | G7:16 | Cmaj7:8 F:8 | Bm7b5:8 E7:8 |''')
    A = '''E5:6 D5:2 C5:4 B4:4 | C5:6 A4:2 A4:8 | G4:4 C5:4 E5:6 D5:2 | D5:12 B4:4 |
           C5:6 B4:2 A4:4 E5:4 | F5:6 E5:2 D5:8 | E5:6 D5:2 B4:4 A4:4 | G#4:12 r:4 |'''
    B = '''A5:6 G5:2 F5:4 C5:4 | B5:6 A5:2 G5:4 D5:4 | G5:4 E5:4 B4:4 D5:4 | C5:10 B4:2 A4:4 |
           D5:4 F5:4 A5:4 C6:4 | B5:6 A5:2 G5:4 F5:4 | E5:4 G5:4 A5:4 F5:4 | D5:4 F5:4 E5:4 G#4:4 |'''
    left = []
    for a, d, r, p, b in ch:
        lo = near(b, 38)
        up = [near(q, lo + 5) for q in p[:3]]
        seq = [lo, up[2], up[0], up[1], up[2], up[1], up[0], up[1]]
        left += [(a + i * 2, 4, seq[i], 0.5 if i else 0.62, '') for i in range(d // 2)]
    pn = s.play(parse(A, 0, vel=0.72), S.piano, pan=0.1, gate=1.2, human=0.008) + s.play(left, S.piano, pan=-0.15, gate=1.3, human=0.008)
    pn = pn + 0.5 * s.play(octave(parse(B, 8, vel=0.5), 0), S.piano, pan=0.15, gate=1.2, human=0.01)
    s.stem('piano', pn, -17.5, room=0.06, hall=0.26)
    m = parse(B, 8, vel=0.8)
    x = s.play(m, S.strings, gate=1.05) + 0.7 * s.play(octave(m, -12), S.strings, gate=1.05)
    pad = hits(ch, 'x...............', (4, 16), None, 50, 67, 0.5, 3)
    s.stem('strings', S.filt(S.string_body(x + 0.55 * s.play(pad, S.strings, gate=1.06)), 'lowpass', 5200), -19.0, hall=0.32)
    s.stem('bass', s.play([(a, d, near(b, 28), 0.6, '') for a, d, r, p, b in ch if a >= 64], S.ubass, mono=True, gate=1.0), -25.0, hall=0.05)
    s.stem('choir', S.choir_body(s.play(hits(ch, 'x...............', (12, 16), None, 60, 75, 0.5, 3), S.choir, gate=1.0)), -28.0, hall=0.4)
    return s.mix(room=0.7, hall=2.9, comp=(-21, 1.5), air=2.0)


def ominous():
    """D 小调，72 拍：低音弦乐压着一个长音，远处的合唱、心跳一样的大鼓、零星的高音。敌人现身、洋馆、幻觉。"""
    s = Song('ominous', bpm=72, bars=16, seed=47, lufs=-14.5)
    ch = chords('''Dm:16 | Dm:16 | Bbm:16 | Bbm:16 | F#m:16 | F#m:16 | A7b9:16 | A7b9:16 |
        Dm:16 | Bbm:16 | C#dim7:16 | C#dim7:16 | Gm:16 | Eb:16 | A7b9:16 | A7b9:16 |''')
    A = '''r:8 A4:4 D5:4 | F5:10 E5:2 D5:4 | Db5:8 F5:8 | Bb4:16 | r:8 A4:4 C#5:4 | F#5:8 E5:4 C#5:4 | Bb4:8 C#5:8 | E5:8 G5:8 |
           A5:8 F5:4 D5:4 | Db5:6 F5:2 Bb5:8 | G5:8 E5:8 | C#5:8 Bb4:8 | D5:8 G5:8 | Bb5:8 G5:8 | E5:8 Bb4:8 | A4:8 r:8 |'''
    drone = [(a, d, near(b, 26) + o, 0.8, '') for a, d, r, p, b in ch for o in (0, 12)]
    low = s.play(drone, S.strings, gate=1.06)
    mid = s.play(hits(ch, 'x...............', (0, 16), None, 45, 60, 0.55, 3), S.strings, gate=1.06)
    s.stem('strings', S.filt(S.string_body(low + 0.7 * mid), 'lowpass', 2200), -18.5, hall=0.2)
    # 半音颤动：和弦五度上下蹭，像有东西在墙后面动
    tr = []
    for a, d, r, p, b in ch[4:8] + ch[10:16]:
        f = near(p[2], 62)
        tr += [(a + i, 1, f + (i % 2), 0.28 + 0.3 * i / 16, '') for i in range(16)]
    s.stem('tremolo', S.string_body(s.play(tr, S.strings, gate=1.3)), -27.0, hall=0.3)
    mel = parse(A, 0, vel=0.7)
    s.stem('bell', s.play(mel, S.musicbox, pan=0.3) + 0.8 * s.play(octave(mel, -12), S.vibes, pan=0.1, gate=1.1), -22.5, hall=0.35, dly=0.18)
    c = s.play(hits(ch, 'x...............', (2, 16), None, 53, 69, 0.6, 3), S.choir, gate=1.02) + s.play(octave(span(mel, 8, 16), 0), S.choir, gate=1.05)
    s.stem('choir', S.choir_body(c), -21.5, hall=0.4)
    s.stem('piano', s.play([(a, 16, near(b, 26) + o, 0.9, '') for a, d, r, p, b in ch[::2] for o in (0, 12)], S.piano, gate=1.0), -23.5, hall=0.3)
    bar1 = ONE
    s.stem('taiko', s.drums({
        'taiko': ('X.x.............' + 'x.o.............') * 7 + 'X.x.......x.x...' + 'x.x.x.x.x.xxxxXX',
        'timp': (E * 7 + '........o.o.xxxx') * 2,
        'gong': bar1 + E * 7 + 'o' + E[1:] + E * 7,
        'shaker': E * 4 + 'o...-...o...-...' * 12,
        'rim': E * 8 + '......o.......-.' * 8,
    }), -20.5, room=0.1, hall=0.32)
    return s.mix(room=0.9, hall=3.4, delay_steps=6, comp=(-20, 1.8), air=2.5)


def travel():
    """D 大调，118 拍：木吉他扫弦、手鼓和铜管，往前赶路的劲头。"""
    s = Song('travel', bpm=118, bars=32, seed=53, lufs=-13.2)
    ch = chords('''D:16 | D:16 | G:16 | A:16 | Bm:16 | G:16 | Em7:16 | A:16 |
        G:16 | A:16 | F#m:16 | Bm:16 | Em7:16 | A:16 | D:16 | D7:16 |
        D:16 | D:16 | G:16 | A:16 | Bm:16 | G:16 | Em7:16 | A:16 |
        Bb:16 | C:16 | D:16 | D:16 | Bb:16 | C:16 | A:16 | A:16 |''')
    A = '''A4:4 D5:4 F#5:6 E5:2 | D5:6 E5:2 A4:8 | B4:4 D5:4 G5:6 F#5:2 | E5:12 C#5:4 | D5:4 F#5:4 B5:6 A5:2 | G5:6 F#5:2 D5:8 |
           E5:4 G5:4 B5:4 G5:4 | A5:12 r:4 |'''
    B = '''B5:6 A5:2 G5:4 D5:4 | C#6:6 B5:2 A5:4 E5:4 | A5:6 F#5:2 C#5:8 | D5:4 F#5:4 B5:8 | G5:4 B5:4 D6:4 B5:4 | C#6:4 B5:4 A5:4 E5:4 |
           F#5:6 E5:2 D5:8 | F#5:4 A5:4 C6:8 |'''
    C = '''D5:4 F5:4 Bb5:6 A5:2 | G5:4 E5:4 C5:4 E5:4 | F#5:12 D5:4 | A5:8 F#5:4 D5:4 | Bb5:6 A5:2 F5:4 D5:4 | E5:4 G5:4 C6:6 B5:2 |
           C#6:12 A5:4 | E5:4 C#5:4 A4:8 |'''
    strum = lambda p, b, v=0.7: hits(ch, p, b, None, 50, 69, v, 4)  # noqa: E731
    for side, seed in ((-0.75, 3), (0.75, 8)):
        s._r = np.random.default_rng(530 + seed)
        g = s.play(strum('X...x.ox..x.x.ox', (0, 32)), lambda *a, seed=0, sd=seed, **q: S.steel(*a, seed=seed + sd), pan=side, strum=0.009, gate=1.0)
        s.stem('steel' + str(seed), S.filt(g, 'highpass', 150), -24.5, room=0.12)
    s._r = np.random.default_rng(54)
    th = parse(A, 0, vel=0.8)
    s.stem('nylon', s.play(th, S.nylon, pan=0.1, gate=1.05) + 0.5 * s.play(octave(th, -12), S.nylon, pan=-0.1, gate=1.05), -19.8, room=0.12, hall=0.12)
    hb = parse(B, 8, vel=0.8) + parse(A, 16, vel=0.85) + parse(C, 24, vel=0.9)
    br = s.play(span(hb, 16, 32), S.brass, gate=0.92) + 0.6 * s.play(octave(span(hb, 16, 32), -12), S.brass, gate=0.92)
    br = br + 0.5 * s.play(hits(ch, '......x...x.....', (8, 16), None, 55, 71, 0.7, 3, 2), S.brass)
    s.stem('brass', S.brass_body(br), -19.6, room=0.1, hall=0.16)
    x = s.play(span(hb, 8, 16) + octave(span(hb, 24, 32), 0), S.strings, gate=1.03)
    x = x + 0.6 * s.play(hits(ch, 'x...............', (16, 32), None, 57, 73, 0.6, 3), S.strings, gate=1.03)
    s.stem('strings', S.string_body(x), -20.5, hall=0.2)
    s.stem('bass', s.play(bassline(ch, 'R..R..F.R...F.O.', (0, 32)), S.ebass, mono=True, gate=0.88), -20.5)
    s.stem('drums', S.compress(s.drums({
        'kick': 'X.....x.X.......' * 8 + 'X.....x.X.x.....' * 24,
        'snare': E * 7 + '........x.x.xxxx' + ('....X.......X...' * 7 + '....X.......X.xx') * 2 + '....X.......X...' * 7 + 'X..X..X.X.XXXXXX',
        'rim': '....x.......x...' * 7 + '....x...........' + E * 24,
        'hat': 'x.o.x.o.x.o.x.o.' * 32,
        'shaker': 'xo-oxo-oxo-oxo-o' * 32,
        'conga': 'x..x..o.x..x....' * 8 + 'x..x..o.x..x....' * 24,
        'congal': '..........x..xx.' * 32,
        'crash': ONE + E * 7 + ONE + E * 7 + ONE + E * 7 + ONE + E * 7,
        'tom2': (E * 15 + '........x.......') * 2,
    }), -20, 2.5, 0.02, 0.12), -19.0, room=0.16)
    return s.mix(room=0.6, hall=1.9, comp=(-18, 2.0), air=2.0)


def title():
    """G 小调，132 拍：铜管报出主题，重吉他、合唱和定音鼓撑场面。"""
    s = Song('title', bpm=132, bars=32, seed=59, lufs=-12.8)
    ch = chords('''Gm:16 | Gm:16 | Eb:16 | F:16 |
        Gm:16 | Eb:16 | F:16 | Bb:16 | Gm:16 | Cm:16 | D:16 | D7:16 |
        Gm:16 | Eb:16 | F:16 | Bb:16 | Gm:16 | Cm:16 | D:16 | D7:16 |
        Eb:16 | F:16 | Dm:16 | Gm:16 | Cm:16 | F:16 | D7:16 | D7:16 |
        Gm:16 | Eb:16 | Cm:16 | D:16 |''')
    A = '''G4:4> Bb4:4 D5:6 C5:2 | Bb4:4 G4:4 Eb5:8>v | C5:4> A4:4 F5:6 Eb5:2 | D5:12 F5:4 | G5:6> F5:2 D5:4 Bb4:4 | C5:4 Eb5:4 G5:8>v |
           F#5:6> G5:2 A5:8 | D5:4 F#5:4 A5:4 C6:4 |'''
    B = '''Bb5:8 G5:4 Eb5:4 | A5:6 G5:2 F5:8 | F5:4 A5:4 D6:8 | Bb5:6 A5:2 G5:8 | G5:4 Eb5:4 C6:8 | A5:4 C6:4 F5:8 | F#5:8 A5:8 | C6:8 D6:8 |'''
    riff = 'G2:2> G2:1. G2:1. Bb2:2> G2:1. G2:1. C3:2> Bb2:2 G2:2. F2:2 |'
    op = [e for b in (0, 1) for e in parse(riff, b)] + parse('Eb3:6> Eb3:2. Eb3:4> Eb3:4 | F3:6> F3:2. F3:4> F3:4 |', 2)
    op += [e for b in (28,) for e in parse(riff, b)] + parse('Eb3:6> Eb3:2. Eb3:4> Eb3:4 | C3:6> C3:2. C3:4> C3:4 | D3:4> D3:4> D3:2 D3:2 D3:4> |', 29)
    root = lambda k: [near(k[2], 41)]  # noqa: E731
    op += hits(ch, 'X.....X...X.X...', (4, 20), root, 0, 0, 0.88) + hits(ch, 'X.......X.....X.', (20, 28), root, 0, 0, 0.9)
    mute = [e for e in op if '.' in e[4]] + hits(ch, '..ooo...o.....oo', (4, 20), root, 0, 0, 0.8, length=1)
    guitars(s, [e for e in op if '.' not in e[4]], mute, -23.0, (14, 12), 100)
    rb = [e for b in (0, 1, 28) for e in parse(riff, b, tr=-12)] + bassline(ch, 'R.R.R.R.R.R.R.R.', (2, 28), 27) + bassline(ch, 'R.R.R.R.R.R.R.R.', (29, 32), 27)
    rockbass(s, rb, -20.3)
    th = parse(A, 4, vel=0.9) + parse(A, 12, vel=0.95)
    br = s.play(th, S.brass, gate=0.92) + 0.7 * s.play(octave(th, -12), S.brass, gate=0.92)
    br = br + 0.6 * s.play(octave(parse(B, 20, vel=0.85), -12), S.brass, gate=0.95)
    br = br + 0.6 * s.play(hits(ch, 'X..X..X.........', (28, 32), None, 55, 71, 0.9, 3, 2), S.brass)
    s.stem('brass', S.brass_body(br), -18.3, room=0.1, hall=0.18)
    hi = parse(B, 20, vel=0.9) + octave(parse(A, 12, vel=0.7), 12)
    x = s.play(hi, S.strings, gate=1.02) + 0.6 * s.play(hits(ch, 'x...............', (4, 12), None, 58, 74, 0.6, 3), S.strings, gate=1.02)
    s.stem('strings', S.string_body(x), -20.3, hall=0.2)
    c = s.play(hits(ch, 'X...............', (12, 28), None, 57, 74, 0.75, 3), S.choir, gate=1.0) + s.play(parse(B, 20, vel=0.8), S.choir, gate=1.02)
    s.stem('choir', S.choir_body(c), -21.5, hall=0.32)
    ld = s.play(octave(parse(B, 20, vel=0.85), -12), S.gtr, mono=True, gate=1.0, vib=None)
    s.stem('lead', S.amp(ld, 18, 180, 4000, 3.5), -23.5, hall=0.12, dly=0.15)
    sn = '....X.......X...'
    s.stem('drums', S.compress(s.drums({
        'kick': 'X.....x.X...x.x.' * 4 + 'X..x..x.X.x.....' * 16 + 'X...x...X...x.x.' * 8 + 'X.....x.X...x.x.' * 3 + 'X...X...X.X.X...',
        'snare': sn * 3 + 'X..X..X.X.XXXXXX' + (sn * 7 + '....X...X.X.XXXX') * 2 + sn * 7 + 'X.X.X.X.XXXXXXXX' + sn * 3 + 'X...X...X.X.XXXX',
        'hat': 'X.o.x.o.X.o.x.o.' * 20 + E * 12,
        'ride': E * 20 + 'X.x.X.x.X.x.X.x.' * 12,
        'crash': ONE + E * 3 + ONE + E * 7 + ONE + E * 7 + ONE + E * 7 + ONE + E * 3,
        'crash2': E * 8 + ONE + E * 7 + ONE + E * 7 + ONE + E * 7,
    }), -20, 3, 0.02, 0.12), -18.0, room=0.18)
    s.stem('timp', s.drums({'timp': ('X.....X.X.......' * 4) + (ONE + E) * 12 + 'X.....X.X.......' * 3 + 'X...X...X.X.XXXX',
                            'taiko': 'X.....x.X.......' * 4 + E * 16 + 'X.......X.......' * 8 + 'X.....x.X.......' * 4}), -23.5, hall=0.25)
    return s.mix(room=0.7, hall=2.3, comp=(-18, 2.3))


def victory():
    """C 大调，124 拍：铜管齐奏加风琴放克，打赢了的得意劲。"""
    s = Song('victory', bpm=124, bars=16, seed=61, lufs=-12.8)
    ch = chords('''C:16 | Bb:8 F:8 | C:16 | Bb:8 F:8 | Am:16 | F:16 | Dm7:16 | G:16 |
        C:16 | Bb:8 F:8 | C:16 | Bb:8 F:8 | F:16 | G:16 | C:16 | Bb:8 G:8 |''')
    A = '''G4:2 C5:2 E5:2 G5:4> E5:2 G5:4 | F5:4 D5:4 C5:4 A4:4 | G4:2 C5:2 E5:2 G5:4> A5:2 G5:4 | Bb5:4> F5:4 A5:4 C6:4 |
           C6:6> B5:2 A5:4 E5:4 | A5:6 G5:2 F5:4 C5:4 | D5:4 F5:4 A5:4 C6:4 | B5:8> G5:4 D5:4 |
           G4:2 C5:2 E5:2 G5:4> E5:2 C6:4 | Bb5:4 F5:4 C5:4 F5:4 | G4:2 C5:2 E5:2 G5:4> A5:2 G5:4 | D6:4> Bb5:4 C6:4 A5:4 |
           A5:4 C6:4 F5:4 A5:4 | B5:4 D6:4 G5:4 B5:4 | C6:10>v G5:2 E5:4 | D5:4 F5:4 G5:4 B4:4 |'''
    th = parse(A, 0, vel=0.88)
    br = s.play(th, S.brass, gate=0.85) + 0.75 * s.play(octave(th, -12), S.brass, gate=0.85)
    br = br + 0.5 * s.play(hits(ch, '..x..x....x..x..', (4, 8), None, 55, 71, 0.8, 3, 1), S.brass)
    s.stem('brass', S.brass_body(br), -18.0, room=0.12, hall=0.12)
    og = hits(ch, 'x..x..x...x.x...', (0, 16), None, 57, 74, 0.85, 3, 2)
    s.stem('organ', S.leslie(s.play(og, S.organ, mono=True)), -23.5, room=0.12)
    cl = hits(ch, 'x.oxo.x.oxo.x.ox', (0, 16), None, 55, 70, 0.85, 3, 1)
    s.stem('clav', S.chorus(S.peak(s.play(cl, S.clav, mono=True), 1500, 5, 1.0), 0.9, 0.0015, 0.4), -25.0, room=0.1)
    rockbass(s, bassline(ch, 'R..RO.R...R.O.F.', (0, 16)), -19.6)
    root = lambda k: [near(k[2], 43)]  # noqa: E731
    guitars(s, hits(ch, 'X.....X...X.....', (4, 8), root, 0, 0, 0.85) + hits(ch, 'X.....X...X.....', (12, 16), root, 0, 0, 0.9),
            hits(ch, 'o.o.o.o.o.o.o.o.', (0, 4), root, 0, 0, 0.8, length=1) + hits(ch, 'o.o.o.o.o.o.o.o.', (8, 12), root, 0, 0, 0.8, length=1), -24.5, (9, 8))
    s.stem('strings', S.string_body(s.play(octave(span(th, 8, 16), 12, 0.7), S.strings, gate=1.0)), -23.5, hall=0.2)
    s.stem('drums', S.compress(s.drums({
        'kick': 'X..x..x.X..x....' * 16,
        'snare': ('....X.......X...' * 3 + '....X.......X.XX') * 3 + '....X.......X...' * 3 + 'X..X..X.X.XXXXXX',
        'ghost': '.......-.-.....-' * 16,
        'hat': 'X.o.x.oxX.o.x.o.' * 16,
        'hato': (E * 3 + '..............x.') * 4,
        'crash': ONE + E * 7 + ONE + E * 7,
        'conga': '..x..x....x.x...' * 16,
        'shaker': 'x-o-x-o-x-o-x-o-' * 16,
    }), -20, 2.6, 0.02, 0.12), -17.8, room=0.14)
    return s.mix(room=0.55, hall=1.6)


def ending():
    """G 大调，80 拍：钢琴和木吉他起头，弦乐、合唱慢慢加进来，告别的曲子。"""
    s = Song('ending', bpm=80, bars=24, seed=67, lufs=-13.8)
    ch = chords('''G:16 | D/F#:16 | Em7:16 | Bm7:16 | C:16 | G/B:16 | Am7:16 | D9sus:16 |
        C:16 | D:16 | Bm7:16 | Em7:16 | Am7:16 | D7:16 | G:16 | G7:16 |
        C:16 | D:16 | Bm7:16 | Em7:16 | Am7:16 | Cm:16 | G:16 | D9sus:16 |''')
    A = '''B4:4 D5:4 G5:6 F#5:2 | E5:2 F#5:2 D5:4 A4:8 | G4:4 B4:4 E5:6 D5:2 | D5:8 F#5:4 A5:4 | G5:6 E5:2 C5:4 E5:4 | D5:6 B4:2 G4:8 |
           C5:4 E5:4 A5:4 G5:4 | G5:6 E5:2 D5:8 |'''
    B = '''E5:4 G5:4 C6:6 B5:2 | A5:6 F#5:2 D5:8 | F#5:4 A5:4 D6:6 B5:2 | B5:6 A5:2 G5:8 | C6:6 B5:2 A5:4 E5:4 | F#5:4 A5:4 C6:4 A5:4 |
           B5:10 A5:2 G5:4 | F5:4 G5:4 B5:8 |'''
    C = '''C6:6 B5:2 G5:4 E5:4 | D6:6 C6:2 A5:4 F#5:4 | D6:4 B5:4 F#5:8 | G5:4 B5:4 E6:8 | E6:4 C6:4 A5:4 G5:4 | Eb5:4 G5:4 C6:8 |
           B5:12 D5:4 | E5:4 G5:4 A5:8 |'''
    arp = []
    for a, d, r, p, b in ch:
        lo = near(b, 40)
        v = [near(q, lo + 5) for q in p[:3]]
        seq = [lo, v[0], v[1], v[2], v[1], v[2], v[0], v[1]]
        arp += [(a + i * 2, 4, seq[i], 0.5 if i else 0.65, '') for i in range(8)]
    s.stem('piano', s.play(parse(A, 0, vel=0.75), S.piano, pan=0.1, gate=1.2, human=0.007)
           + 0.8 * s.play(span(arp, 0, 24), S.piano, pan=-0.1, gate=1.2, human=0.007)
           + 0.5 * s.play(parse(C, 16, vel=0.7), S.piano, pan=0.15, gate=1.1), -19.0, hall=0.22)
    s.stem('nylon', s.play(span(octave(arp, 12, 0.9), 8, 24), S.nylon, pan=-0.45, gate=1.1, human=0.007), -26.0, room=0.1, hall=0.12)
    m = parse(B, 8, vel=0.82) + parse(C, 16, vel=0.9)
    x = s.play(m, S.strings, gate=1.04) + 0.65 * s.play(octave(m, -12), S.strings, gate=1.04)
    x = x + 0.5 * s.play(hits(ch, 'x...............', (4, 24), None, 55, 71, 0.55, 3), S.strings, gate=1.04)
    s.stem('strings', S.string_body(x), -18.6, hall=0.26)
    s.stem('choir', S.choir_body(s.play(hits(ch, 'x...............', (16, 24), None, 59, 76, 0.7, 3), S.choir, gate=1.0)), -23.0, hall=0.35)
    s.stem('brass', S.filt(S.brass_body(s.play(hits(ch, 'x...............', (16, 24), None, 48, 64, 0.5, 3), S.brass, gate=0.98)), 'lowpass', 2600), -25.0, hall=0.25)
    s.stem('bass', s.play(bassline(ch, 'R.......R...F...', (4, 24)), S.ebass, mono=True, gate=0.95), -21.5)
    s.stem('drums', s.drums({
        'kick': E * 8 + 'x.......x.x.....' * 15 + 'x.......x.x.x...',
        'rim': E * 8 + '....x.......x...' * 8 + E * 8,
        'snare': E * 15 + '............x.xx' + '....x.......x...' * 7 + '....x.......x.oo',
        'hat': E * 8 + 'x.o.x.o.x.o.x.o.' * 8 + E * 8,
        'ride': E * 16 + 'x.o.x.o.x.o.x.o.' * 8,
        'shaker': E * 4 + 'o-o-o-o-o-o-o-o-' * 20,
        'crash': E * 8 + 'o' + E[1:] + E * 7 + 'x' + E[1:] + E * 7,
        'timp': E * 15 + '........o.o.xxxx' + E * 8,
    }), -21.5, room=0.14, hall=0.08)
    return s.mix(room=0.7, hall=2.6, comp=(-20, 1.7), air=2.0)


def battle_egypt():
    """E 弗里几亚属调式，150 拍：乌德琴和手鼓领头，重吉他压阵，弦乐齐奏长线条。第 8–10 章的九荣神。"""
    s = Song('battle_egypt', bpm=150, bars=32, seed=71, lufs=-12.8)
    ch = chords('''E:16 | E:16 | F:16 | E:16 |
        E:16 | F:16 | E:16 | Dm:16 | E:16 | F:16 | Dm:16 | E:16 |
        Am:16 | G:16 | F:16 | E:16 | Am:16 | G:16 | F:16 | E:16 |
        E:16 | F:16 | E:16 | Dm:8 E:8 |
        E:16 | F:16 | E:16 | Dm:16 | E:16 | F:16 | Dm:16 | E:16 |''')
    A = '''B4:4> E5:2 F5:2 G#5:6 F5:2 | A5:4> G#5:2 F5:2 C5:8 | E5:2 F5:2 E5:2 D5:2 B4:4 G#4:4 | A4:4 D5:4 F5:6 E5:2 |
           B5:6> A5:2 G#5:4 E5:4 | C6:4> A5:2 G#5:2 F5:4 A5:4 | D5:2 F5:2 A5:4 F5:2 E5:2 D5:4 | E5:10> r:2 B4:4 |'''
    B = '''A5:6 B5:2 C6:4 A5:4 | B5:6 A5:2 G5:4 D5:4 | A5:4 C6:4 F5:4 A5:4 | G#5:8 B5:8 | C6:4 E6:4 A5:4 C6:4 | D6:6 B5:2 G5:8 |
           F5:4 A5:4 C6:4 D6:4 | B5:8 G#5:4 E5:4 |'''
    C = '''E5:1 F5:1 E5:1 D5:1 E5:2 B4:2 G#4:1 A4:1 B4:1 C5:1 B4:4 | F5:1 G#5:1 A5:1 G#5:1 F5:2 C5:2 A4:1 C5:1 F5:1 A5:1 F5:4 |
           B5:1 C6:1 B5:1 A5:1 G#5:2 F5:2 E5:1 F5:1 G#5:1 A5:1 B5:4 | D5:1 F5:1 A5:1 F5:1 D5:4 E5:2 G#5:2 B5:4 |'''
    riff = '''E3:2> E3:1 E3:1 F3:2 E3:2 G#3:2> F3:2 E3:2 D3:2 | E3:2> E3:1 E3:1 F3:2 E3:2 B3:2> A3:2 G#3:2 F3:2 |
              F3:2> F3:1 F3:1 A3:2 F3:2 C4:2> A3:2 G#3:2 F3:2 | E3:2> E3:1 E3:1 F3:2 G#3:2 B3:4> G#3:2 E3:2 |'''
    od = s.play(parse(riff, 0, vel=0.85) + parse(riff, 4, vel=0.65) + parse(riff, 24, vel=0.7), S.oud, pan=-0.35, gate=1.0)
    od = od + 1.3 * s.play(parse(C, 20, vel=0.95), S.oud, pan=-0.05, gate=1.1) + 0.9 * s.play(parse(A, 4, vel=0.85), S.oud, pan=0.05, gate=1.1)
    s.stem('oud', od, -19.5, room=0.14, hall=0.1, dly=0.08)
    m = parse(A, 4, vel=0.75) + parse(B, 12, vel=0.9) + parse(A, 24, vel=0.95)
    x = s.play(m, S.strings, gate=1.0) + 0.8 * s.play(octave(m, -12), S.strings, gate=1.0)
    s.stem('strings', S.string_body(x), -19.0, hall=0.18)
    br = s.play(octave(span(m, 24, 32), -12), S.brass, gate=0.9) + 0.6 * s.play(hits(ch, 'X.....X.........', (12, 20), None, 52, 69, 0.85, 3, 3), S.brass)
    s.stem('brass', S.brass_body(br), -20.5, room=0.1, hall=0.14)
    root = lambda k: [near(k[2], 40)]  # noqa: E731
    guitars(s, hits(ch, 'X.....X...X.....', (4, 12), root, 0, 0, 0.85) + hits(ch, 'X..X..X...X.X...', (12, 20), root, 0, 0, 0.9)
            + hits(ch, 'X.....X...X.X...', (24, 32), root, 0, 0, 0.92),
            hits(ch, '..oo..o.oo..o.oo', (4, 12), root, 0, 0, 0.8, length=1) + hits(ch, '..oo..o.oo..o.oo', (24, 32), root, 0, 0, 0.8, length=1), -23.0, (14, 12))
    rockbass(s, parse(riff, 0, tr=-12, vel=0.9) + bassline(ch, 'R..RR.R.R..RR.F.', (4, 20)) + bassline(ch, 'R.....R.R.......', (20, 24))
             + bassline(ch, 'R..RR.R.R..RR.F.', (24, 32)), -20.3)
    rk = '....X.......X...'
    s.stem('drums', S.compress(s.drums({
        'kick': E * 4 + 'X.....x.X..x....' * 16 + E * 4 + 'X.....x.X..x..x.' * 8,
        'snare': E * 3 + '........X.X.XXXX' + (rk * 7 + '....X...X.X.XXXX') * 2 + E * 3 + 'X.X.X.X.XXXXXXXX' + rk * 7 + 'X..X..X.X.XXXXXX',
        'hat': E * 4 + 'x.o.x.o.x.o.x.o.' * 16 + E * 4 + 'X.o.x.o.X.o.x.o.' * 8,
        'crash': E * 4 + ONE + E * 7 + ONE + E * 7 + E * 4 + ONE + E * 7,
    }), -20, 3, 0.02, 0.12), -18.6, room=0.16)
    # 手鼓：低音 D 和边击 T 交替，是这首的“埃及味”来源之一
    s.stem('darbuka', s.drums({
        'tom3': 'X.....X.X.......' * 32, 'slap': '..x.x.....x.x.xx' * 32, 'conga': '...o.o.x.o.o.o..' * 32, 'shaker': 'x.xxx.xxx.xxx.xx' * 32,
    }, {'tom3': 0.0, 'slap': 0.25, 'conga': -0.3}), -21.5, room=0.18)
    return s.mix(room=0.6, hall=2.0, comp=(-18, 2.3), air=2.0)


def comedy():
    """F 大调，114 拍摇摆：拨奏弦乐、木琴和大号一样的低音铜管，一本正经地出洋相。"""
    s = Song('comedy', bpm=114, bars=16, swing=0.6, seed=73, lufs=-14.3)
    ch = chords('''F:16 | D7:16 | Gm7:16 | C7:16 | F:16 | D7:16 | G7:16 | C7:16 |
        Bb:16 | Bdim7:16 | F/C:16 | D7:16 | Gm7:16 | C7:16 | F:16 | C7:16 |''')
    A = '''C5:2. F5:2. A5:2. F5:2. C5:2 D5:2 C5:4 | F#5:2. A5:2. C6:2. A5:2. F#5:4 D5:4 | D5:2. G5:2. Bb5:2. G5:2. F5:2 D5:2 Bb4:4 |
           E5:2 G5:2 Bb5:2 G5:2 E5:4 C5:4 | C5:2. F5:2. A5:2. F5:2. C5:2 D5:2 C5:4 | F#5:2. F#5:2. A5:2 C6:2 D6:6 r:2 |
           B5:2. D6:2. B5:2. G5:2. F5:4 D5:4 | C5:2 E5:2 G5:2 Bb5:2 C6:4 r:4 |'''
    B = '''D6:4 Bb5:2. F5:2. D5:2. F5:2. Bb5:4 | D6:4 B5:2. F5:2. D5:2. F5:2. Ab5:4 | C6:4 A5:2. F5:2. C5:2. F5:2. A5:4 |
           C6:2 A5:2 F#5:2 D5:2 A5:8 | Bb5:2. A5:2. G5:2. F5:2. D5:4 G5:4 | E5:2. F5:2. G5:2. Bb5:2. C6:4 G5:4 |
           F5:2 A5:2 C6:4 A5:2. F5:2. r:4 | r:4 C5:2. E5:2. G5:2. Bb5:2. C6:2. r:2 |'''
    mel = parse(A, 0, vel=0.85) + parse(B, 8, vel=0.88)
    s.stem('xylo', s.play(mel, S.xylo, pan=0.2), -19.5, room=0.16, hall=0.06)
    s.stem('pizz', s.play(octave(mel, -12), S.pizz) + 0.55 * s.play(hits(ch, '....x.......x...', (0, 16), None, 57, 72, 0.7, 3, 1), S.pizz), -19.8, room=0.16)
    s.stem('clav', S.chorus(s.play(hits(ch, '....x..o....x..o', (0, 16), None, 53, 68, 0.7, 3, 1), S.piano, mono=True), 0.8, 0.002, 0.5), -24.5, room=0.12)
    tuba = [(a + i, 2, m, 0.85, '') for a, d, r, p, b in ch for i, m in ((0, near(b, 29)), (8, near(p[2], 24)))]
    s.stem('tuba', S.filt(S.brass_body(s.play(tuba, S.brass, gate=0.9)), 'lowpass', 1100), -20.5, room=0.1)
    s.stem('bass', s.play(tuba, S.ubass, mono=True, gate=0.8), -23.5)
    ans = hits(ch, '............x.x.', (3, 4), None, 60, 76, 0.8, 3, 1) + hits(ch, '............X...', (7, 8), None, 60, 76, 0.9, 3, 2) + hits(
        ch, '............X...', (14, 15), None, 60, 76, 0.9, 3, 2)
    s.stem('brass', S.brass_body(s.play(ans, S.brass)), -29.0, room=0.15)
    s.stem('drums', s.drums({
        'kick': 'x.......x.......' * 16, 'brush': '....x.......x..o' * 16, 'rim': 'x..x..x...x.x...' * 7 + 'x..x..x.x.x.x.x.' + 'x..x..x...x.x...' * 7 + 'x.x.x.x.x.x.x.x.',
        'pedal': '....x.......x...' * 16, 'shaker': E * 8 + 'o.-.o.-.o.-.o.-.' * 8, 'crash2': E * 7 + '............o...' + E * 8,
    }), -22.5, room=0.18)
    return s.mix(room=0.5, hall=1.4, comp=(-20, 1.7), air=2.5)


def dream():
    """C 大调三拍子，92 拍：走音的八音盒、旋转木马风琴、远处的合唱，和弦往旁边滑半音。死神 13 的梦。"""
    s = Song('dream', bpm=92, bars=24, seed=79, lufs=-14.0, beats=3)
    e = '............'
    ch = chords('''Cmaj7:12 | Am7:12 | Dm7:12 | G7:12 | Em7:12 | Am7:12 | Abmaj7:12 | G7:12 |
        Fmaj7:12 | Fm:12 | Em7:12 | Ebm:12 | Dm7:12 | Dbmaj7:12 | Cmaj7:12 | G7:12 |
        Cmaj7:12 | C#dim7:12 | Dm7:12 | G7:12 | Em7:12 | Ebmaj7:12 | Dm7:12 | Dbmaj7:12 |''')
    A = '''E5:4 G5:4 C6:4 | B5:2 A5:2 G5:4 E5:4 | F5:4 A5:4 D6:4 | C6:2 B5:2 G5:4 F5:4 | E5:4 G5:4 B5:4 | C6:6 B5:2 A5:4 |
           Ab5:4 C6:4 Eb6:4 | D6:6 B5:2 G5:4 |'''
    B = '''A5:4 C6:4 E6:4 | Ab5:4 C6:4 F5:4 | G5:4 B5:4 D6:4 | Gb5:4 Bb5:4 Eb5:4 | F5:4 A5:4 C6:4 | F5:4 Ab5:4 C6:4 | B5:4 G5:4 E5:4 | D5:4 F5:4 B5:4 |'''
    C = '''E5:2 G5:2 C6:4 G5:4 | E5:2 G5:2 Bb5:4 C#6:4 | D6:2 C6:2 A5:4 F5:4 | B5:2 D6:2 G5:4 B5:4 | G5:2 B5:2 E6:4 D6:4 | D6:2 Bb5:2 G5:4 Eb5:4 |
           F5:2 A5:2 D6:4 C6:4 | C6:2 Ab5:2 F5:4 Db5:4 |'''
    mel = parse(A, 0, vel=0.8) + parse(B, 8, vel=0.75) + parse(C, 16, vel=0.85)
    s.stem('box', s.play(octave(mel, 12), S.musicbox, pan=-0.15) + 0.5 * s.play(mel, S.musicbox, pan=0.3), -19.0, hall=0.3, dly=0.1)
    wz = hits(ch, '....x...x...', (0, 24), None, 57, 72, 0.7, 3, 3)
    s.stem('organ', S.leslie(s.play(wz, lambda *a, **k: S.organ(*a, **k, bars=(0, 3, 8, 6, 0, 4, 0, 0, 3)), mono=True), 5.4, 0.9), -24.0, room=0.1, hall=0.14)
    s.stem('pizz', s.play([(a, 3, near(b, 36), 0.85, '') for a, d, r, p, b in ch] + wz, S.pizz), -21.5, room=0.12, hall=0.12)
    s.stem('bass', s.play([(a, 4, near(b, 28), 0.7, '') for a, d, r, p, b in ch], S.ubass, mono=True), -23.5)
    st = hits(ch, 'x...........', (8, 24), None, 60, 76, 0.5, 3)
    s.stem('strings', S.filt(S.string_body(s.play(st, S.strings, gate=1.05)), 'lowpass', 3600), -25.5, hall=0.35)
    s.stem('choir', S.choir_body(s.play(span(mel, 16, 24), S.choir, gate=1.05) + 0.6 * s.play(hits(ch, 'x...........', (6, 16), None, 60, 75, 0.5, 3), S.choir)),
           -24.5, hall=0.45)
    s.stem('drums', s.drums({
        'kick': 'o...........' * 24, 'brush': '....o...o...' * 24, 'rim': 'o...-...-...' * 24, 'crash2': (e * 7 + '........-...') * 3,
        'timp': (e * 7 + '........o.oo') * 3,
    }), -26.0, room=0.1, hall=0.15)
    return s.mix(room=0.7, hall=2.9, delay_steps=4, comp=(-21, 1.6), air=2.0)


TRACKS.update(tension=tension, sad=sad, ominous=ominous, travel=travel, title=title, victory=victory, ending=ending,
              battle_egypt=battle_egypt, comedy=comedy, dream=dream)
