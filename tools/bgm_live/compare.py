"""把旧曲和新曲拼成一个带报幕的试听视频：先放旧的十几秒，再放新的一大段。

python tools/bgm_live/compare.py          前三首的新旧对比
python tools/bgm_live/compare.py rest     其余十首，只放新版

两边先拉到同样响度再拼，不然谁响谁就显得好听。报幕用 Windows 自带的中文语音，不联网。
"""
import os
import shutil
import subprocess
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402

import synth as S  # noqa: E402
from render import ROOT, decode  # noqa: E402

OUT = os.path.join(ROOT, 'tools', '_playtest', 'bgm_live')
LIST = [('daily', '日常场景', 12, 44), ('battle', '普通战斗', 12, 51), ('boss', 'Boss 战', 12, 54)]
REST = [('tension', '紧张'), ('sad', '悲伤'), ('ominous', '不祥'), ('travel', '旅途'), ('title', '标题页'), ('battle_egypt', '埃及战斗'),
        ('victory', '胜利'), ('comedy', '滑稽'), ('dream', '梦境'), ('ending', '结局')]
LEVEL = -15.0


def say(text, path):
    ps = ("Add-Type -AssemblyName System.Speech; $s=New-Object System.Speech.Synthesis.SpeechSynthesizer; "
          "$s.SelectVoice('Microsoft Huihui Desktop'); $s.SetOutputToWaveFile($env:SAY_OUT); $s.Speak($env:SAY_TEXT); $s.Dispose()")
    subprocess.run(['powershell', '-NoProfile', '-Command', ps], check=True, env={**os.environ, 'SAY_OUT': path, 'SAY_TEXT': text})
    x = decode(path)
    return x * 10 ** ((LEVEL - S.lufs(np.r_[x, np.zeros((S.SR // 2, 2))])) / 20)


def card(big, small, color, path):
    """用 ffmpeg 画字幕卡，省得再装图像库。在输出目录里跑，滤镜参数就不用处理盘符里的冒号。"""
    with open(os.path.join(OUT, '_big.txt'), 'w', encoding='utf-8') as f:
        f.write(big)
    with open(os.path.join(OUT, '_small.txt'), 'w', encoding='utf-8') as f:
        f.write(small)
    shutil.copy('C:/Windows/Fonts/msyhbd.ttc', os.path.join(OUT, '_font.ttc'))
    vf = (f"drawbox=x=0:y=0:w=iw:h=14:color={color}:t=fill,"
          f"drawtext=fontfile=_font.ttc:textfile=_big.txt:fontsize=110:fontcolor=0xEBEBF0:x=(w-tw)/2:y=200,"
          f"drawtext=fontfile=_font.ttc:textfile=_small.txt:fontsize=150:fontcolor={color}:x=(w-tw)/2:y=390")
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'lavfi', '-i', 'color=c=0x121218:s=1280x720', '-vf', vf, '-frames:v', '1',
                    os.path.basename(path)], check=True, cwd=OUT)


def cut(x, sec):
    x = x[:int(sec * S.SR)].copy()
    n = int(1.2 * S.SR)
    x[-n:] *= np.linspace(1, 0, n)[:, None]
    return x * 10 ** ((LEVEL - S.lufs(x)) / 20)


def main():
    audio, cards = [], []
    gap = np.zeros((int(0.45 * S.SR), 2))
    rest = 'rest' in sys.argv[1:]
    for name, title, a, b in [(n, t, 0, 20) for n, t in REST] if rest else LIST:
        for kind, path, sec, color in (('旧版', os.path.join(ROOT, 'assets', 'audio', 'music', name + '.mp3'), a, '0x9696A0'),
                                       ('新版', os.path.join(OUT, name + '.mp3'), b, '0xFFC43C'))[rest:]:
            png = os.path.join(OUT, f'card_{name}_{"old" if kind == "旧版" else "new"}.png')
            card(title, kind, color, png)
            x = np.concatenate([say(title if rest else f'{title}，{kind}', os.path.join(OUT, '_say.wav')), gap, cut(decode(path), sec), gap])
            audio.append(x)
            cards.append((png, len(x) / S.SR))
    x = S.limit(np.concatenate(audio), 0.9)
    wav = os.path.join(OUT, '_compare.wav')
    sf.write(wav, x, S.SR)
    lst = os.path.join(OUT, '_cards.txt')
    with open(lst, 'w', encoding='utf-8') as f:
        for p, d in cards:
            f.write(f"file '{os.path.basename(p)}'\nduration {d:.3f}\n")
        f.write(f"file '{os.path.basename(cards[-1][0])}'\n")
    out = os.path.join(OUT, '其余十首新曲试听.mp4' if rest else '配乐新旧对比.mp4')
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'concat', '-i', lst, '-i', wav, '-r', '10', '-c:v', 'libx264', '-tune',
                    'stillimage', '-pix_fmt', 'yuv420p', '-threads', '2', '-c:a', 'aac', '-b:a', '192k', '-t', f'{len(x) / S.SR:.2f}', out], check=True)
    print(out, round(len(x) / S.SR, 1), '秒', os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()
