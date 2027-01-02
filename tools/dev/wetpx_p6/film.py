"""前后对比视频：每个人物先站一会儿再走一段，左边原来、右边现在。

用法：python tools/dev/wetpx_p6/film.py 输出.mp4 --ids jolyne,ermes [--stage p6_ch02] [--grid 1]
--grid 2 时一屏放两个人物（上下两行），人多时省时间。
"""
import argparse
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from measure import open_page, png

NAMES = {'jolyne': '徐伦', 'ermes': '艾梅斯', 'ff': 'F·F', 'weather': '天气预报', 'anasui': '安娜苏', 'emporio': '安波里欧', 'jotaro': '承太郎',
         'gwess': '奎丝', 'johngalli': '约翰格里·A', 'mcqueen': '麦昆', 'miraschon': '米拉休', 'lang': '朗格勒', 'sports-maxx': '运动极限',
         'ff-wetland': '斗魂骇客（湿地）', 'westwood': '威斯伍德', 'kenzo': '健藏', 'dg-yo-yo-ma': 'Yo-Yo Ma', 'miu-miu': '缪缪',
         'rikiel': '里奇艾尔', 'versus': '凡苏斯', 'bohemian-shadow': '翁加洛', 'green-baby': '绿色婴儿',
         'pucci-whitesnake': '普奇', 'pucci-cmoon': '普奇（C-MOON）', 'pucci-heaven': '普奇（天堂制造）', 'whitesnake': '白蛇'}


def shoot(ids, stage, query, idle, walk):
    """每个人物 idle+walk 帧（每帧 2 个逻辑步），裁成以人物为中心的 112x72。"""
    got = {}
    with open_page(query) as pg:
        for cid in ids:
            pg.evaluate('(o)=>P6Walk.init(o)', {'cid': cid, 'stage': stage, 'x': 60})
            frames = pg.evaluate('([a,b])=>P6Walk.film(a,b)', [idle, walk])
            cut = []
            for f in frames:
                x = max(0, min(320 - 112, f['sx'] - 56))
                cut.append(png(f['png']).convert('RGB').crop((x, 78, x + 112, 150)))
            got[cid] = cut
    return got


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('out', type=Path)
    ap.add_argument('--ids', required=True)
    ap.add_argument('--stage', default='p6_ch02')
    ap.add_argument('--grid', type=int, default=1)
    ap.add_argument('--idle', type=int, default=36)
    ap.add_argument('--walk', type=int, default=84)
    a = ap.parse_args()
    ids = a.ids.split(',')
    old, new = (shoot(ids, a.stage, q, a.idle, a.walk) for q in ('gait=0', ''))
    rows, z = a.grid, 8 if a.grid == 1 else 6
    pw, ph = 112 * z, 72 * z
    W, H = pw * 2 + 12, (ph + 56) * rows
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 30)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', '30', '-i', '-',
                            '-c:v', 'libx264', '-crf', '16', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(a.out)], stdin=subprocess.PIPE)
    for k in range(0, len(ids), rows):
        batch = ids[k:k + rows]
        for i in range(a.idle + a.walk):
            im = Image.new('RGB', (W, H), (12, 14, 24))
            d = ImageDraw.Draw(im)
            for r, cid in enumerate(batch):
                y = r * (ph + 56)
                name = {'p6_ff': '斗魂骇客'}.get(cid) or NAMES.get(cid.removeprefix('p6_'), cid)
                d.text((pw // 2, y + 28), f'{name}　原来', fill='#f0a070', font=font, anchor='mm')
                d.text((pw + 12 + pw // 2, y + 28), f'{name}　现在', fill='#8fe0a8', font=font, anchor='mm')
                im.paste(old[cid][i].resize((pw, ph), 0), (0, y + 56))
                im.paste(new[cid][i].resize((pw, ph), 0), (pw + 12, y + 56))
            enc.stdin.write(im.tobytes())
    enc.stdin.close()
    enc.wait()
    print(a.out, a.out.stat().st_size, '字节')


if __name__ == '__main__':
    main()
