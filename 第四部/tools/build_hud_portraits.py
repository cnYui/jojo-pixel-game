"""从现有正面人像裁切 HUD；缺正面素材只登记并保留原头像，不伪造正面。"""
import base64
import io
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / '游戏/data'
FRONTS = ['josuke', 'jotaro4', 'koichi', 'okuyasu', 'rohan', 'joseph_old',
          'yuya', 'mikitaka', 'keicho', 'kira', 'kawajiri', 'yukako']
ALIASES = {
    'fin_okuyasu': 'okuyasu', 'ph7_okuyasu': 'okuyasu', 'ph11_okuyasu': 'okuyasu',
    'fin_keicho': 'keicho', 'fin_rohan': 'rohan', 'ph8_rohan': 'rohan', 'ph11_rohan': 'rohan',
    'ph8_joseph': 'joseph_old', 'tmp6_joseph': 'joseph_old', 'fin_joseph': 'joseph_old',
    'yuya_tmp': 'yuya', 'mikitaka_tmp': 'mikitaka', 'ph7_kira': 'kira',
    'ph8_kosaku': 'kawajiri', 'ph11_kosaku': 'kawajiri', 'fin_kira': 'kawajiri',
    'ph7_yukako': 'yukako', 'surface': 'josuke', 'surface_cut': 'josuke',
}
# 旧头像中这几张本来就朝向镜头，逐个保留原始像素。
OLD_FRONTS = {
    'angelo', 'aya', 'fan_a', 'fan_b', 'hazamada', 'kid', 'kinoto',
    'otoishi', 'oyanagi', 'terunosuke', 'toyohiro', 'tamami', 'shigechi',
    'harvest', 'cheaptrick', 'yoshihiro',
}


def parse(path):
    return json.JSONDecoder().raw_decode(path.read_text('utf-8').split('=', 1)[1].lstrip())[0]


def build():
    meta = parse(DATA / 'data_meta.js')
    text = (DATA / 'img_core.js').read_text('utf-8')
    original = json.JSONDecoder().raw_decode(text.split('Object.assign(D.img,', 1)[1])[0]
    side_art = DATA / 'side-remaster.js'
    if side_art.is_file():
        text = side_art.read_text('utf-8')
        original.update(json.JSONDecoder().raw_decode(text.split('Object.assign(D.img,', 1)[1])[0])
    images, actors = {}, {}
    flare = ROOT / 'assets/hud_front_flare'
    flare_ids = {p.stem for p in flare.glob('*.png')}
    for cid, actor in meta['chars'].items():
        front = ALIASES.get(cid, cid)
        if front == 'highway_tmp':
            front = 'highway'
        if front in flare_ids:
            # 2026-12-06 补画的正面头像（32×32）。
            image = Image.open(flare / f'{front}.png').convert('RGBA')
            origin = f'assets/hud_front_flare/{front}.png'
            confirmed = True
        elif front in FRONTS:
            source = ROOT / 'assets/portraits_remaster' / front / 'dialogue.png'
            image = Image.open(source).convert('RGBA')
            origin = source.relative_to(ROOT).as_posix()
            confirmed = True
        else:
            heads = actor.get('heads', {})
            keys = heads.get('normal') or next(iter(heads.values()), [])
            key = keys[0] if keys else actor['image']
            uri = original[key]
            image = Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')
            if not keys:
                w, h = actor['cell']
                image = image.crop((0, 0, w, h))
                bbox = image.getbbox()
                if bbox:
                    image = image.crop(bbox)
            image.thumbnail((32, 32), Image.Resampling.NEAREST)
            tile = Image.new('RGBA', (32, 32))
            tile.alpha_composite(image, ((32 - image.width) // 2, (32 - image.height) // 2))
            image, origin, confirmed = tile, key, cid in OLD_FRONTS
        assert image.size == (32, 32), cid
        output = io.BytesIO()
        image.save(output, 'PNG', optimize=True)
        key = 'hud/portrait/' + cid
        images[key] = 'data:image/png;base64,' + base64.b64encode(output.getvalue()).decode('ascii')
        actors[cid] = {'image': key, 'front': confirmed, 'source': origin}
    dump = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    content = ('// HUD 独立读取已核对的现有正面素材，缺素材记录 front=false。\n'
               '(function(){const D=window.GAME_DATA;\n'
               f'Object.assign(D.img,{dump(images)});\n'
               f'D.hudPortraits={dump(actors)};\n'
               f'D.packKeys.core.push(...{dump(list(images))});\n'
               '})();\n')
    (DATA / 'hud-portraits.js').write_text(content, 'utf-8')
    print(f'HUD：{len(actors)} 个角色，{sum(v["front"] for v in actors.values())} 个有现有正面素材')


if __name__ == '__main__':
    build()
    # 同源剧情别名优先采用本次明确交接的独立正脸及内嵌头像键。
    import sys
    sys.path.insert(0, str(Path(__file__).with_name('art2')))
    import accepted_p4
    accepted_p4.restore_portraits()
