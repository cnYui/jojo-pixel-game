"""把 measure.py 存下的两次结果（重画前、重画后）拼成对比视频：同一条运河夜路，左边原来，右边这次。

用法：python tools/dev/p5/gait/film.py 原来的目录 这次的目录 输出.mp4
人物像素来自游戏实际绘制，背景是同一张底图；每组先正常速度，再放慢 4 倍。
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[4]
old, new, out = Path(sys.argv[1]), Path(sys.argv[2]), sys.argv[3]
NAMES = dict(giorno='乔鲁诺', bucciarati='布加拉提', abbacchio='阿帕基', mista='米斯达', narancia='纳兰迦', fugo='福葛', trish='特莉休',
             doppio='多比欧', koichi='康一', diavolo='迪亚波罗', risotto='里苏特', formaggio='霍尔马吉欧', illuso='伊鲁索',
             prosciutto='普罗修特', pesci='贝西', melone='梅洛尼', ghiaccio='加丘', squalo='斯夸罗', tiziano='提查诺',
             cioccolata='乔可拉特', secco='塞可', zucchero='兹凯罗', sale='沙雷', luca='卢卡', police='警官', passer_m='路人（男）',
             passer_f='路人（女）', jotaro4='承太郎')
GROUPS = [('可操控的九个人', list(NAMES)[:9], 3), ('十四个 Boss 和敌人', list(NAMES)[9:23], 5), ('剧情人物和路人', list(NAMES)[23:], 3)]
W, H, FPS = 1920, 1080, 60
bg = Image.open(ROOT / '第五部/assets/bg/p5_canal_walk/base.png').convert('RGBA')
font = lambda n: ImageFont.truetype('C:/Windows/Fonts/msyhbd.ttc', n)
ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                       '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
                      stdin=subprocess.PIPE)


def load(d, cid):
    z = np.load(d / f'{cid}.npz')
    return z['px'], json.loads(str(z['log']))


for title, ids, cols in GROUPS:
    rows = -(-len(ids) // cols)
    cw, chh = W // cols, (H - 60) // rows
    z = min((cw - 12) // 2 // 44, (chh - 34) // 40)                      # 每个世界像素放大几倍
    vw, vh = min(80, (cw - 12) // 2 // z), min(58, (chh - 34) // z)
    page = Image.new('RGB', (W, H), '#12101c')
    d = ImageDraw.Draw(page)
    d.text((24, 12), title, font=font(30), fill='#f4ead0')
    cells = []
    for n, cid in enumerate(ids):
        x, y = n % cols * cw, 60 + n // cols * chh
        ox = x + (cw - vw * z * 2 - 8) // 2
        d.text((ox, y), NAMES[cid], font=font(20), fill='#ffffff')
        d.text((ox + vw * z - 50, y), '原来', font=font(20), fill='#f0a080')
        d.text((ox + vw * z * 2 - 42, y), '这次', font=font(20), fill='#8ce0a0')
        cells += [(load(old, cid), ox, y + 30), (load(new, cid), ox + vw * z + 8, y + 30)]

    def frame(i):
        im = page.copy()
        for (px, log), x, y in cells:
            wx = log[i]['ox'] + 48                                       # 人物在地图里的整数位置
            view = bg.crop((wx - vw // 2, 166 - vh, wx - vw // 2 + vw, 166))
            view.alpha_composite(Image.fromarray(px[i], 'RGBA'), (vw // 2 - 48, vh - 6 - 62)) if vh >= 68 else \
                view.alpha_composite(Image.fromarray(px[i][68 - vh:], 'RGBA').crop((48 - vw // 2, 0, 48 - vw // 2 + vw, 72 - 68 + vh)), (0, 0))
            im.paste(view.convert('RGB').resize((vw * z, vh * z), Image.NEAREST), (x, y))
        return im

    for speed, a, b in (('正常速度', 20, 200), ('放慢 4 倍', 60, 130)):
        for i in range(a, b):
            im = frame(i)
            ImageDraw.Draw(im).text((W - 200, 14), speed, font=font(26), fill='#c8c0e0')
            raw = im.tobytes()
            for _ in range(1 if speed == '正常速度' else 4):
                ff.stdin.write(raw)
ff.stdin.close()
assert ff.wait() == 0
print(out, Path(out).stat().st_size // 1024, 'KB')
