"""把游戏里用的（已缩小的）替身图集导出成三段动画 GIF 和总览图，给人工验收用。
用法：python qa_gif.py <输出目录> <id> [id ...]"""
import json, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[3]
BG = (200, 201, 206, 255)


def load(sid):
    text = (ROOT / 'data/data_meta.js').read_bytes().decode('utf-8')
    meta = json.loads(text.split('=', 1)[1].strip().rstrip(';'))['chars'][sid]
    sheet = Image.open(ROOT / 'assets/chars' / f'{sid}.png').convert('RGBA')
    return meta, sheet


def frame(meta, sheet, name, i):
    cw, ch = meta['cell']
    a = meta['animations'][name]
    return sheet.crop((i * cw, a['row'] * ch, (i + 1) * cw, (a['row'] + 1) * ch))


def seq(meta, sheet, plan):
    return [(frame(meta, sheet, n, i), ms) for n, i, ms in plan if n in meta['animations']]


def gif(path, frames, scale=5):
    imgs = []
    for im, _ in frames:
        bg = Image.new('RGBA', im.size, BG); bg.alpha_composite(im)
        imgs.append(bg.resize((im.width * scale, im.height * scale), 0).convert('RGB'))
    imgs[0].save(path, save_all=True, append_images=imgs[1:], duration=[ms for _, ms in frames], loop=0, disposal=2)


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    for sid in sys.argv[2:]:
        meta, sheet = load(sid)
        first = 'idle' if 'idle' in meta['animations'] else 'swim'
        idle = [(first, i, 160) for i in range(4)] * 2
        combo = ([('idle', 0, 300)] + [('punch', 0, 100), ('punch', 1, 70), ('punch', 2, 170), ('punch2', 0, 100), ('punch2', 1, 70),
                 ('punch2', 2, 170), ('upper', 0, 150), ('upper', 1, 130), ('upper', 2, 200), ('idle', 0, 400)])
        # 没有 punch2 / intro 等行的替身（旧图集的招式表）：普攻行依次播一遍
        hit = [n for n in ('punch', 'attack', 'thrust', 'whip', 'slash', 'heavy', 'claw', 'slam', 'bite') if n in meta['animations']]
        if hit and 'punch2' not in meta['animations']:
            combo = [(first, 0, 300)] + [(n, i, 110) for n in hit for i in range(meta['animations'][n]['frames'])] + [(first, 0, 400)]
        ult = ([('idle', 0, 300), ('intro', 0, 130), ('intro', 1, 170), ('intro', 2, 200), ('dash', 0, 70), ('dash', 1, 70)]
               + [('rush', i % 2, 100) for i in range(10)] + [('fin', 0, 100), ('fin', 1, 140), ('fin', 2, 260), ('idle', 0, 400)])
        for tag, plan in (('idle', idle), ('combo', combo), ('ultimate', ult)):
            frames = seq(meta, sheet, plan)
            if frames:
                gif(out / f'{sid}-{tag}.gif', frames)
        rows = [(n, a['frames']) for n, a in meta['animations'].items()]
        cw, ch = meta['cell']
        W = max(f for _, f in rows)
        font = ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc', 14)
        sh = Image.new('RGB', (80 + W * cw * 3, len(rows) * ch * 3), BG[:3])
        pen = ImageDraw.Draw(sh)
        for r, (n, f) in enumerate(rows):
            pen.text((4, r * ch * 3 + 8), n, fill='#222', font=font)
            for i in range(f):
                im = frame(meta, sheet, n, i); b = Image.new('RGBA', im.size, BG); b.alpha_composite(im)
                sh.paste(b.resize((cw * 3, ch * 3), 0).convert('RGB'), (80 + i * cw * 3, r * ch * 3))
        sh.save(out / f'{sid}-frames.png')
        print('ok', sid)


main()
