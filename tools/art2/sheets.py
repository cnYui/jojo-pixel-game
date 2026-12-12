# 对照图：python sheets.py compare 输出.png 标题 id…   （每格：左旧右新，脚底对齐）
#         python sheets.py lineup  输出.png 标题 id…   （只排新版，带身高参考线，换行）
import base64
import importlib
import io
import json
import os
import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

from rig import OX, OY

GAME = r'D:\CodeWorkSpace\jojo-pixel-game\游戏'
OUT = os.path.normpath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
MODS = ['cast3_heroes', 'cast3_villains', 'cast3_npcs', 'cast3_animals', 'cast3_stands']
BG, BG2, LINE = '#474b63', '#50546c', '#8a8ea8'
CURRENT = {'jotaro', 'starplat'}


def current_atlas(cid):
    """从同一份已打包资源取帧表与 PNG，避免 chars 步中间产物覆盖新版。"""
    data = Path(__file__).resolve().parents[2] / 'data'
    meta = (data / 'data_meta.js').read_text(encoding='utf-8')
    entry = json.JSONDecoder().raw_decode(meta.split('=', 1)[1].lstrip())[0]['chars'][cid]
    pack = (data / 'img_core.js').read_text(encoding='utf-8')
    images = json.JSONDecoder().raw_decode(pack.split('Object.assign(D.img,', 1)[1].lstrip())[0]
    png = base64.b64decode(images[entry['image']].split(',', 1)[1], validate=True)
    cw, ch = entry['cell']
    rows = entry['animations'].values()
    with Image.open(io.BytesIO(png)) as image:
        if image.width != cw * max(a['frames'] for a in rows) or image.height != ch * (1 + max(a['row'] for a in rows)):
            raise ValueError(f'{cid} 图集尺寸与当前帧表不符')
    return entry, png


def font(sz):
    return ImageFont.truetype(r'C:\Windows\Fonts\msyh.ttc', sz)


def registry():
    reg = {}
    for m in MODS:
        try:
            mod = importlib.import_module(m)
        except ModuleNotFoundError as e:
            if e.name != m:
                raise
            continue
        for cid in mod.CAST:
            reg[cid] = mod
    return reg


def new_frame(reg, cid, anim='idle'):
    """返回 (图, 脚底中点)：新版待机第 0 帧"""
    if cid in CURRENT:
        entry, png = current_atlas(cid)
        w, h = entry['cell']
        row = entry['animations'].get(anim, entry['animations']['idle'])['row']
        with Image.open(io.BytesIO(png)) as image:
            tile = image.crop((0, row * h, w, (row + 1) * h)).convert('RGBA')
        return tile, tuple(entry['pivot']), entry['name']
    sh = reg[cid].build(cid)
    row = next((r for r in sh.rows if r[0] == anim), sh.rows[0])
    return row[1][0].img(), (OX, OY + 2), sh.name   # 第三部的脚底锚点在最后一行描边的下一格


_old = None


def old_frame(cid, anim='idle'):
    global _old
    if cid in CURRENT:
        return None
    if _old is None:
        meta = json.load(open(os.path.join(OUT, 'old_meta.json'), encoding='utf-8'))
        idx = json.load(open(os.path.join(GAME, 'tools', '_meta', 'img_index.json'), encoding='utf-8'))
        _old = (meta, idx)
    meta, idx = _old
    e = meta['chars'].get(cid)
    if not e:
        return None
    fp = os.path.join(GAME, 'assets', idx[e['image']]['file'])
    if not os.path.exists(fp):
        fp = os.path.join(GAME, idx[e['image']]['file'])
    sheet = Image.open(fp).convert('RGBA')
    cw, ch = e['cell']
    an = e['animations'].get(anim) or next(iter(e['animations'].values()))
    return sheet.crop((0, an['row'] * ch, cw, (an['row'] + 1) * ch)), tuple(e['pivot']), e.get('name')


def paste(canvas, fr, foot, x, y, k, box):
    """box = (左, 上, 右)：相对脚底中点截取的范围（像素）"""
    l, t, r = box
    tile = Image.new('RGBA', (r - l, t + 3), (0, 0, 0, 0))
    ox, oy = -l - foot[0], t - foot[1]
    src = fr.crop((max(0, -ox), max(0, -oy), fr.width, fr.height))
    tile.alpha_composite(src, (max(0, ox), max(0, oy))) if max(0, ox) < tile.width and max(0, oy) < tile.height else None
    big = tile.resize((tile.width * k, tile.height * k), Image.NEAREST)
    canvas.paste(big, (x, y), big)


def compare(out, title, ids, per=4, k=6, half=(-17, 44, 19)):
    reg = registry()
    l, t, r = half
    hw, hh = (r - l) * k, (t + 3) * k
    cw, ch = hw * 2 + 10, hh + 26
    nrow = (len(ids) + per - 1) // per
    im = Image.new('RGB', (per * (cw + 8) + 8, nrow * (ch + 8) + 52), '#2e3044')
    d = ImageDraw.Draw(im)
    d.text((12, 8), title, fill='#ffe070', font=font(24))
    for n, cid in enumerate(ids):
        x, y = 8 + (n % per) * (cw + 8), 48 + (n // per) * (ch + 8)
        d.rectangle((x, y, x + cw - 1, y + ch - 1), fill=BG)
        d.rectangle((x + hw + 10, y, x + cw - 1, y + ch - 1), fill=BG2)
        gy = y + t * k
        d.line((x, gy, x + cw - 1, gy), fill=LINE)
        o = old_frame(cid)
        if o:
            paste(im, o[0], o[1], x, y, k, half)
        name = (o[2] if o else cid)
        if cid in reg:
            f, foot, nm = new_frame(reg, cid)
            paste(im, f, foot, x + hw + 10, y, k, half)
        d.text((x + 6, y + hh + 3), '%s  %s' % (name, cid), fill='#ffffff', font=font(15))
        d.text((x + 6, y + 4), '旧图已清理' if cid in CURRENT else '旧', fill='#a0a4c0', font=font(13))
        d.text((x + hw + 16, y + 4), '新', fill='#ffe070', font=font(13))
    im.save(out)
    print(out, im.size)


def lineup(out, title, ids, per=12, k=5, box=(-16, 46, 18)):
    reg = registry()
    l, t, r = box
    w, h = (r - l) * k, (t + 3) * k
    nrow = (len(ids) + per - 1) // per
    im = Image.new('RGB', (per * w + 70, nrow * (h + 24) + 52), '#2e3044')
    d = ImageDraw.Draw(im)
    d.text((12, 8), title, fill='#ffe070', font=font(24))
    for row in range(nrow):
        y = 48 + row * (h + 24)
        chunk = ids[row * per:(row + 1) * per]
        d.rectangle((0, y, im.width, y + h + 22), fill=BG)
        for ref, lab in ((34, '门 204'), (30, '180cm'), (15, '窗台 90')):
            yy = y + (t - ref) * k
            d.line((0, yy, im.width, yy), fill='#767a98')
            d.text((4, yy - 15), lab, fill='#b8bcd4', font=font(11))
        d.line((0, y + t * k, im.width, y + t * k), fill='#c8ccdc')
        for i, cid in enumerate(chunk):
            x = 62 + i * w
            f, foot, nm = new_frame(reg, cid)
            paste(im, f, foot, x, y, k, box)
            d.text((x + 6, y + h + 2), nm if len(nm) <= 9 else nm[:8] + '…', fill='#ffffff', font=font(13))
    im.save(out)
    print(out, im.size)


if __name__ == '__main__':
    mode, out, title = sys.argv[1], sys.argv[2], sys.argv[3]
    ids = sys.argv[4:]
    dict(compare=compare, lineup=lineup)[mode](out, title, ids)
