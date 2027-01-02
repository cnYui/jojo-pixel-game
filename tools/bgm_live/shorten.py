"""给体积吃紧的包（小红书第三部，平台上限 10 MB）把配乐剪短，仍然能无缝循环。

做法：按小节取几段接起来。段和段之间选在和声本来就能接上的地方，用 30 毫秒交叉淡化；
最后一段的结尾必须正好是第一段的开头，这样循环回去就是原曲接着演奏，接缝不用处理。
"""
import base64
import os
import re
import sys
import tempfile

sys.dont_write_bytecode = True
TOOLS = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if TOOLS not in sys.path:
    sys.path.insert(0, TOOLS)

import subprocess  # noqa: E402

import numpy as np  # noqa: E402

SR = 44100
# 曲名 → [(起始小节, 结束小节)…]；没列的（sad、victory、comedy）本来就短或没有合适的剪点，用原长
CUTS = {
    'battle': [(28, 29), (1, 12), (20, 28)], 'boss': [(28, 32), (4, 12), (20, 28)], 'battle_egypt': [(20, 24), (4, 20)],
    'tension': [(16, 24), (8, 16)], 'daily': [(16, 24), (8, 16)], 'ominous': [(8, 16), (4, 8)], 'travel': [(16, 24), (8, 16)],
    'title': [(28, 32), (4, 12), (20, 28)], 'ending': [(16, 24), (8, 16)], 'dream': [(16, 24), (8, 16)],
}


def cut(x, bar, segs):
    """x 是整首循环（样本 × 声道），bar 是一小节的样本数（可带小数）。"""
    if segs[-1][1] != segs[0][0]:
        raise ValueError('最后一段的结尾要等于第一段的开头，否则循环回去会跳')
    at = lambda b: int(round(b * bar))  # noqa: E731
    fade = int(0.03 * SR)
    up = np.sqrt(np.linspace(0, 1, fade))[:, None]
    out = [x[at(a):at(b)].copy() for a, b in segs]
    for i in range(1, len(out)):
        # 上一段本该继续往下演奏的 30 毫秒，叠着淡出，压在下一段开头上
        end = at(segs[i - 1][1])
        tail = np.take(x, np.arange(end, end + fade), axis=0, mode='wrap')
        out[i][:fade] = out[i][:fade] * up + tail * up[::-1]
    return np.concatenate(out)


def apply(source, meta):
    """改写打包用的临时源码目录里的 data/music/*.js 和传进来的元数据。返回 {曲名: 新秒数}。"""
    import build_audio as B
    done = {}
    for name, segs in CUTS.items():
        m = meta['audio']['music'].get(name)
        path = os.path.join(str(source), 'data', 'music', name + '.js')
        if not m or not os.path.isfile(path):
            continue
        with open(path, encoding='utf-8') as f:
            raw = base64.b64decode(re.search(r'\]="([^"]+)"', f.read())[1])
        with tempfile.TemporaryDirectory() as tmp:
            src, dst = os.path.join(tmp, 'in.mp3'), os.path.join(tmp, 'out.mp3')
            with open(src, 'wb') as f:
                f.write(raw)
            pcm = subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-f', 'f32le', '-ar', str(SR), '-ac', '2', '-'],
                                 capture_output=True, check=True).stdout
            x = np.frombuffer(pcm, np.float32).reshape(-1, 2)
            if len(x) != m['samples']:
                raise ValueError(f'{name} 解码出 {len(x)} 个样本，登记的是 {m["samples"]}')
            y = cut(x, m['barSec'] * SR, segs)
            B.encode_mp3(y, 192, dst, B.ffmpeg_bin())          # 后面还要再压一次，这里先留足质量
            B.write_text(path, B.JS_HEAD + f'JOJO_AUDIO.music["{name}"]="{B.b64_of(dst)}";\n')
        sec = round(len(y) / SR, 6)
        m.update(samples=len(y), sec=sec, loopStart=0, loopEnd=sec)
        done[name] = sec
    return done


if __name__ == '__main__':
    # 自检：剪口是否对齐、循环首尾是否就是原曲里相邻的两个样本
    t = np.arange(16 * 5000)[:, None].astype(np.float32)
    y = cut(t, 5000, [(8, 16), (4, 8)])
    assert len(y) == 60000 and y[0, 0] == 40000 and y[-1, 0] == 39999 and y[45000, 0] == 25000
    print('剪辑自检通过')
