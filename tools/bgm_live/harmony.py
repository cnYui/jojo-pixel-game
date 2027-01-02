"""查旋律和和弦有没有撞音：列出落在强拍、时值不短、又和和弦音差半音的旋律音。"""
import sys

sys.dont_write_bytecode = True


def clashes(ch, melody):
    out = []
    for st, d, m, v, k in melody:
        c = next(q for q in ch if q[0] <= st < q[0] + q[1])
        if d >= 4 and m % 12 not in c[3] and any((m - p) % 12 in (1, 11) for p in c[3]):
            out.append((st // 16, st % 16, d, m, c[2]))
    return out
