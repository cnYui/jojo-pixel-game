"""听不到成品时的客观检查：乐器音准、各轨频段分布、逐段响度（接缝由 render.py 报）。

python tools/bgm_live/check.py tune          每件乐器的音准（音分）
python tools/bgm_live/check.py mix 曲名…      频段 / 响度
"""
import sys

sys.dont_write_bytecode = True
import os  # noqa: E402

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np  # noqa: E402

import synth as S  # noqa: E402

BANDS = [31, 62, 125, 250, 500, 1000, 2000, 4000, 8000, 16000]


def cents_off(y, f):
    """找 1–4 次谐波附近的谱峰，按能量加权平均偏差。"""
    y = y.mean(1) if y.ndim == 2 else y
    y = y[int(0.06 * S.SR):int(0.9 * S.SR)]
    n = 2 ** 18
    sp = np.abs(np.fft.rfft(y * np.hanning(len(y)), n))
    out, w = [], []
    for h in (1, 2, 3, 4):
        lo, hi = (int(f * h * 2 ** (c / 1200) * n / S.SR) for c in (-80, 80))
        if hi >= len(sp) - 2 or hi - lo < 3:
            continue
        k = lo + int(np.argmax(sp[lo:hi]))
        a, b, c = np.log(sp[k - 1:k + 2] + 1e-12)
        k2 = k + 0.5 * (a - c) / (a - 2 * b + c)
        out.append(1200 * np.log2(k2 * S.SR / n / (f * h)))
        w.append(sp[k])
    return float(np.average(out, weights=w))


def tune():
    test = {'nylon': (S.nylon, (45, 57, 69, 77)), 'ebass': (S.ebass, (28, 33, 40, 47)), 'ubass': (S.ubass, (29, 36, 43)),
            'gtr': (S.gtr, (40, 52, 64, 76, 88)), 'clav': (S.clav, (55, 64, 70)), 'rhodes': (S.rhodes, (48, 60, 72)),
            'piano': (S.piano, (26, 50, 74, 86)), 'vibes': (S.vibes, (65, 77, 86)), 'organ': (S.organ, (53, 65, 74)),
            'strings': (S.strings, (43, 60, 72, 84)), 'brass': (S.brass, (50, 62, 74)), 'choir': (S.choir, (55, 67, 79))}
    for name, (fn, notes) in test.items():
        r = []
        for m in notes:
            y = fn(m, 1.0, 0.8)
            r.append(f'{m}:{cents_off(y, float(S.mtof(m))):+.1f}')
        print(name.ljust(8), ' '.join(r), '音分')


def bands(x):
    m = x.mean(1)
    sp = np.abs(np.fft.rfft(m)) ** 2
    f = np.fft.rfftfreq(len(m), 1 / S.SR)
    e = np.array([sp[(f >= b / 1.414) & (f < b * 1.414)].sum() for b in BANDS]) + 1e-12
    return 10 * np.log10(e / e.sum())


def mix(names):
    import song
    import tracks
    import tracks_more  # noqa: F401
    keep = {}
    old = song.Song.mix

    def spy(self, **k):
        keep['s'] = self
        return old(self, **k)
    song.Song.mix = spy
    song.Song.keep = True
    print(' ' * 10, ' '.join(f'{b:>6}' for b in BANDS), '  LUFS')
    for n in names:
        x = tracks.TRACKS[n]()
        s = keep['s']
        for k, v in s.stems.items():
            v = v[s.pre:]
            print(k.ljust(10), ' '.join(f'{b:6.1f}' for b in bands(v)), f'{S.lufs(v):6.1f}')
        print((n + '*').ljust(10), ' '.join(f'{b:6.1f}' for b in bands(x.astype(float))), f'{S.lufs(x):6.1f}')
        four = int(64 * s.step * S.SR)
        print('每 4 小节响度', ' '.join(f'{S.lufs(x[i:i + four].astype(float)):.1f}' for i in range(0, s.len - 100, four)))


if __name__ == '__main__':
    tune() if sys.argv[1] == 'tune' else mix(sys.argv[2:])
