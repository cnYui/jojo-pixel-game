"""第六部夜景灯光和雨水的前后对比：上面原来、下面现在。用法：night.py 输出.mp4 [--bench 只测每帧耗时] [--still 目录 只存截图]"""
import argparse
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from measure import open_page, png

SCENES = [('p6_ch05', 'jolyne', '第 5 章　雷雨夜的中庭'), ('p6_ch06', 'ermes', '第 6 章　月夜的积水牢房'), ('p6_ch13', 'weather', '第 13 章　暴雨的街道')]
BENCH = '''(n)=>{const t=[];for(let i=0;i<n;i++){G.dbg.tick(1,1/60,false);const a=performance.now();G.render();G.sctx.getImageData(0,0,1,1);t.push(performance.now()-a)}
t.sort((a,b)=>a-b);return [+t[n>>1].toFixed(2),+t[Math.floor(n*.95)].toFixed(2)]}'''


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument('out', type=Path)
    ap.add_argument('--bench', action='store_true')
    ap.add_argument('--still', action='store_true')
    ap.add_argument('--frames', type=int, default=150)
    a = ap.parse_args()
    got, errors = {}, []
    for q in ('wet=0', 'wet=1'):
        with open_page(q, errors) as pg:
            for stage, cid, _ in SCENES:
                pg.evaluate('(o)=>P6Walk.init(o)', {'cid': cid, 'stage': stage, 'x': 60})
                if a.bench:
                    pg.evaluate('P6Walk.film(0, 30)')
                    print(stage, q, '每帧毫秒（中位、95%）', pg.evaluate(BENCH, 150))
                    continue
                n = 40 if a.still else a.frames
                shots = pg.evaluate('([a,b])=>P6Walk.film(a,b)', [n // 6, n - n // 6])
                got[stage, q] = [png(s['png']).convert('RGB') for s in (shots[-1:] if a.still else shots)]
    print('errors', errors[:5])
    if a.bench:
        return
    if a.still:
        a.out.mkdir(parents=True, exist_ok=True)
        for (stage, q), v in got.items():
            v[0].resize((960, 540), 0).save(a.out / f'{stage}_{q[-1]}.png')
        return
    W, H, bar = 1280, 720, 52
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 30)
    enc = subprocess.Popen(['ffmpeg', '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{(H + bar) * 2}', '-r', '30', '-i', '-',
                            '-c:v', 'libx264', '-crf', '17', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(a.out)], stdin=subprocess.PIPE)
    for stage, _, name in SCENES:
        for old, new in zip(got[stage, 'wet=0'], got[stage, 'wet=1']):
            im = Image.new('RGB', (W, (H + bar) * 2), (12, 14, 24))
            d = ImageDraw.Draw(im)
            for k, (pic, tag, col) in enumerate(((old, '原来', '#f0a070'), (new, '现在', '#8fe0a8'))):
                y = k * (H + bar)
                d.text((W // 2, y + bar // 2), f'{name}　{tag}', fill=col, font=font, anchor='mm')
                im.paste(pic.resize((W, H), 0), (0, y + bar))
            enc.stdin.write(im.tobytes())
    enc.stdin.close()
    enc.wait()
    print(a.out, a.out.stat().st_size, '字节')


if __name__ == '__main__':
    main()
