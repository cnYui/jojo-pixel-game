"""把 p4_walk_capture.py 拍的新旧两套画面拼成对比视频：每格左边原来、右边这次。

python -B 第四部/tools/dev/p4_walk_video.py 旧目录 新目录 输出.mp4 [--ids a,b] [--title 第一批]
先站着、走一段（正常速度），再把走路放慢 4 倍。需要 ffmpeg。
"""
import argparse
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'art' / 'gait'))
from critters import CRITTERS  # noqa: E402
from people import P  # noqa: E402

P = {**P, **CRITTERS}

CW, CH, COLS, IDLE = 80, 60, 20, 30
CROP = (18, 14, 62, 54)                       # 人附近 44x40
FONT = 'C:/Windows/Fonts/msyh.ttc'


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('old', type=Path)
    ap.add_argument('new', type=Path)
    ap.add_argument('out', type=Path)
    ap.add_argument('--ids', default='')
    ap.add_argument('--title', default='')
    ap.add_argument('--slow', type=int, default=90, help='放慢那段用多少原始帧')
    a = ap.parse_args()
    ids = a.ids.split(',') if a.ids else list(P)
    n = len(ids)
    cols = 3 if n <= 9 else 4 if n <= 16 else 6
    rows = -(-n // cols)
    z = min(1920 // cols // 2 // 44, (1080 - 60) // rows // 48)
    gw, gh = 44 * z, 40 * z
    cw, ch = 1920 // cols, (1080 - 56) // rows
    sheets = [(Image.open(a.old / f'{c}.png').convert('RGB'), Image.open(a.new / f'{c}.png').convert('RGB')) for c in ids]
    total = min(s.height // CH * COLS for pair in sheets for s in pair)
    names, head = ImageFont.truetype(FONT, max(16, ch - gh - 8 if ch - gh < 34 else 24)), ImageFont.truetype(FONT, 30)
    base = Image.new('RGB', (1920, 1080), (14, 14, 26))
    d = ImageDraw.Draw(base)
    for i, c in enumerate(ids):
        x, y = i % cols * cw + (cw - 2 * gw - 4) // 2, 56 + i // cols * ch
        d.text((x + gw, y - 2), P[c].get('name', c), font=names, fill=(240, 240, 240), anchor='ma')
        d.text((x, y - 2), '原来', font=names, fill=(255, 190, 130))
        d.text((x + 2 * gw + 4, y - 2), '这次', font=names, fill=(150, 235, 160), anchor='ra')
    seq = [(i, '正常速度') for i in range(total)] + [(IDLE + 40 + i // 4, '放慢 4 倍') for i in range(a.slow * 4)]
    ff = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', '1920x1080', '-r', '60', '-i', '-',
                           '-c:v', 'libx264', '-preset', 'veryfast', '-threads', '2', '-crf', '20', '-pix_fmt', 'yuv420p', str(a.out)], stdin=subprocess.PIPE)
    last = None
    for i, label in seq:
        if (i, label) != last:
            fr = base.copy()
            ImageDraw.Draw(fr).text((960, 10), f'{a.title}　{label}'.strip(), font=head, fill=(255, 255, 255), anchor='ma')
            for k, pair in enumerate(sheets):
                x, y = k % cols * cw + (cw - 2 * gw - 4) // 2, 56 + k // cols * ch + ch - gh - 4
                for j, s in enumerate(pair):
                    cx, cy = i % COLS * CW, i // COLS * CH
                    fr.paste(s.crop((cx + CROP[0], cy + CROP[1], cx + CROP[2], cy + CROP[3])).resize((gw, gh), 0), (x + j * (gw + 4), y))
            last = (i, label)
        ff.stdin.write(fr.tobytes())
    ff.stdin.close()
    print(a.out, '返回', ff.wait(), round(len(seq) / 60, 1), '秒')


if __name__ == '__main__':
    main()
