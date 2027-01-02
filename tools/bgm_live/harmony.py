"""查谱子：小节数对不对、旋律长音有没有和和弦音撞成半音。只读谱子，不渲染，几秒跑完。

python tools/bgm_live/harmony.py
"""
import os
import re
import sys
import types

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))


def load_song():
    """song.py 只有渲染才用得到 synth（要 numba），这里换成空壳，任何 Python 都能跑。"""
    with open(os.path.join(HERE, 'song.py'), encoding='utf-8') as f:
        src = f.read()
    m = types.ModuleType('song')
    exec(src.replace('import synth as S', 'S = type("S", (), {"SR": 44100})'), m.__dict__)
    return m


def main():
    bad = 0
    m = load_song()
    for file in ('tracks.py', 'tracks_more.py'):
        with open(os.path.join(HERE, file), encoding='utf-8') as f:
            text = f.read()
        for body in re.split(r'\n(?=def )', text)[1:]:
            name = re.match(r'def (\w+)', body)[1]
            head = re.search(r"Song\('\w+'.*?\n", body)
            if not head:
                continue
            m.BAR = 12 if 'beats=3' in head[0] else 16
            bars = int(re.search(r'bars=(\d+)', head[0])[1])
            ch = m.chords(re.search(r"chords\('''(.*?)'''", body, re.S)[1])
            got = (ch[-1][0] + ch[-1][1]) / m.BAR
            notes = []
            for var, mel in re.findall(r"\n    (\w+) = '''(.*?)'''", body, re.S):
                for at in sorted({int(x) for x in re.findall(rf'parse\({var}, (\d+)', body)}):
                    ev = m.parse(mel, at)
                    for st, d, n, v, k in ev:
                        c = next((q for q in ch if q[0] <= st < q[0] + q[1]), None)
                        if c and d >= 4 and n % 12 not in c[3] and any((n - p) % 12 == 1 for p in c[3]):
                            notes.append(f'{var} 第{st // m.BAR}小节第{st % m.BAR}格 {n} 长{d}')
                    if max(e[0] + e[1] for e in ev) > bars * m.BAR:
                        notes.append(f'{var} 超出曲长')
            bad += got != bars
            print(name.ljust(13), '小节', bars, '和弦', got, '撞音', notes or '无')
    return bad


if __name__ == '__main__':
    sys.exit(main())
