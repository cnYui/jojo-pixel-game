"""只解码既有图片制作头像候选总览，避免凭文件名判断正面。"""
import base64
import io
import json
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tools/_playtest/fix35/faces'


def obj(path):
    return json.JSONDecoder().raw_decode(path.read_text('utf-8').split('=', 1)[1].lstrip())[0]


def images(game):
    result = {}
    for file in (game / 'data').glob('img_*.js'):
        text = file.read_text('utf-8')
        marker = 'Object.assign(D.img,'
        if marker in text:
            result.update(json.JSONDecoder().raw_decode(text.split(marker, 1)[1].lstrip())[0])
    return result


def decode(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')


def board(items, name, cols=8, size=112):
    OUT.mkdir(parents=True, exist_ok=True)
    im = Image.new('RGB', (cols * size, ((len(items)+cols-1)//cols)*148), '#e2dfe8')
    d = ImageDraw.Draw(im)
    font = ImageFont.truetype('C:/Windows/Fonts/msyh.ttc', 12)
    for n, (label, tile) in enumerate(items):
        x, y = n % cols * size, n // cols * 148
        tile = tile.crop(tile.getbbox()) if tile.getbbox() else tile
        scale = min(100/tile.width, 112/tile.height)
        tile = tile.resize((max(1,round(tile.width*scale)),max(1,round(tile.height*scale))), Image.Resampling.NEAREST)
        im.paste(tile, (x + (size-tile.width)//2, y), tile)
        d.text((x+2, y+114), label[:17], font=font, fill='black')
    im.save(OUT / name)


if __name__ == '__main__':
    for part, game in [('p3', ROOT), ('p5', ROOT / '第五部/游戏')]:
        meta, imgs = obj(game / 'data/data_meta.js'), images(game)
        items = []
        for cid, ch in meta['chars'].items():
            heads = ch.get('heads', {})
            key = (heads.get('normal') or next(iter(heads.values()), []))
            if key and key[0] in imgs:
                items.append((cid, decode(imgs[key[0]])))
        board(items, part+'-old-heads.png')
        bodies=[]
        bodyheads=[]
        for cid, ch in meta['chars'].items():
            if ch.get('image') not in imgs:
                continue
            sheet=decode(imgs[ch['image']]);w,h=ch['cell']
            for action in ['idle','pose','portrait']:
                anim=ch.get('animations',{}).get(action)
                if anim:
                    row=anim['row']
                    frame=sheet.crop((0,row*h,w,(row+1)*h))
                    bodies.append((cid+'/'+action,frame))
                    if ch.get('kind')=='stand' and action=='idle' and frame.getbbox():
                        left,top,right,bottom=frame.getbbox()
                        bodyheads.append((cid,frame.crop((left,top,right,top+round((bottom-top)*.4)))))
        board(bodies,part+'-bodies.png',cols=10,size=112)
        board(bodyheads,part+'-stand-heads.png')
        if part == 'p3':
            for role in ['dialogue0', 'cutin', 'versus']:
                board([(p.parent.name, Image.open(p).convert('RGBA')) for p in sorted((ROOT/'assets/ui/q_portraits').glob('*/'+role+'.png'))], part+'-'+role+'.png')
        else:
            board([(key.split('/')[1], decode(uri)) for key, uri in imgs.items() if key.startswith('p5-portraits/') and key.endswith('/dialogue')], part+'-dialogue.png')
            board([(p.stem, Image.open(p).convert('RGBA')) for p in sorted((ROOT/'第五部/assets/portraits-q').glob('*-ultimate.png'))], part+'-ultimate.png')
