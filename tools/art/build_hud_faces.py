"""从已人工核对的现有正面图裁切 HUD 头像，并保留缺图清单和来源。"""
import argparse
import base64
import io
import json
import re
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / 'tools'))
from missing_art import filter_images
# 这些旧头像均已逐张看图；侧脸不进入正面集合。
OLD_FRONT = {'death13', 'judgement', 'mannish',
             'npc_nurse', 'npc_stewardess', 'npc_student_f_a', 'npc_student_f_b'}
# 没有独立头像但旧待机帧确为正面的对象；仍使用旧图，不启用新版替身。
BODY_FRONT = {3: {'cream', 'devo_doll'},
              5: {'purplehaze', 'whitealbum', 'kraftwork', 'blacksabbath'}}


def parse(path):
    return json.JSONDecoder().raw_decode(path.read_text('utf-8').split('=', 1)[1].lstrip())[0]


def decode(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')


def crop(image):
    image = image.convert('RGBA')
    bounds = image.getbbox()
    if not bounds:
        raise ValueError('头像源图为空')
    image = image.crop(bounds)
    # 完整保留帽顶、下巴和肩部；只做等比缩放，不镜像拼脸或截断长脸。
    scale = min(32 / image.width, 32 / image.height)
    image = image.resize((max(1, round(image.width*scale)), max(1, round(image.height*scale))), Image.Resampling.NEAREST)
    result = Image.new('RGBA', (32, 32))
    result.paste(image, ((32-image.width)//2, (32-image.height)//2), image)
    return result


def uri(image):
    buffer = io.BytesIO()
    image.save(buffer, 'PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(buffer.getvalue()).decode('ascii')


def build(part):
    game = ROOT if part == 3 else ROOT/'第五部/游戏'
    previous = (game/'data/hud_faces.js').read_text('utf-8') if (game/'data/hud_faces.js').exists() else ''
    meta = parse(game/'data/data_meta.js')
    faces, records = {}, {}
    if part == 3:
        index = json.loads((ROOT/'tools/_meta/img_index.json').read_text('utf-8'))
        for cid, ch in meta['chars'].items():
            source = ROOT/'assets/ui/q_portraits'/cid/'cutin.png'
            # 替身一律旧图，不能从保留的新替身立绘取头像。
            if ch.get('kind') != 'stand' and source.is_file():
                faces[cid] = crop(Image.open(source))
                records[cid] = {'source': source.relative_to(ROOT).as_posix(), 'front': True}
            elif cid in OLD_FRONT:
                key = ch['heads']['normal'][0]
                source = ROOT/'assets'/index[key]['file']
                if not source.is_file():
                    continue
                faces[cid] = crop(Image.open(source))
                records[cid] = {'source': source.relative_to(ROOT).as_posix(), 'front': True}
        for alias, cid in {'fake_jotaro':'jotaro', 'polnareff_possessed':'polnareff'}.items():
            faces[alias] = faces[cid]
            records[alias] = {'source': records[cid]['source'], 'sameIdentity': cid, 'front': True}
    else:
        for source in sorted((ROOT/'第五部/assets/portraits-q').glob('*-dialogue.png')):
            cid = source.stem.removesuffix('-dialogue')
            # 梅洛尼现有头像仍偏侧面，不能仅因叫 dialogue 就认定为正面。
            if cid in {'jotaro4', 'melone'}:
                continue
            faces[cid] = crop(Image.open(source))
            records[cid] = {'source': source.relative_to(ROOT).as_posix(), 'front': True}
        source = ROOT/'第五部/assets/hud_faces/jotaro4.png'
        if source.is_file():
            faces['jotaro4'] = crop(Image.open(source))
            records['jotaro4'] = {'source': source.relative_to(ROOT).as_posix(),
                'origin': '第四部/游戏/data/img_portrait_jotaro4.js:portraits_remaster/jotaro4/cutin', 'front': True}
    # 2026-12-06 补画的正面头像（32×32），优先于缺图框；替身一律不用。
    flare = (ROOT/'assets/ui/hud_front_flare') if part == 3 else (ROOT/'第五部/assets/hud_front_flare')
    for source in sorted(flare.glob('*.png')):
        cid = source.stem
        faces[cid] = Image.open(source).convert('RGBA')
        records[cid] = {'source': source.relative_to(ROOT).as_posix(), 'front': True}
    packed = {}
    for path in sorted((game/'data').glob('img_*.js')):
        text = path.read_text('utf-8')
        if 'Object.assign(D.img,' in text:
            packed.update(json.JSONDecoder().raw_decode(text.split('Object.assign(D.img,',1)[1].lstrip())[0])
    for cid in sorted(BODY_FRONT[part]):
        ch=meta['chars'][cid]
        w,h=ch['cell']; row=ch['animations']['idle']['row']
        if ch['image'] not in packed:
            continue
        frame=decode(packed[ch['image']]).crop((0,row*h,w,(row+1)*h))
        left,top,right,bottom=frame.getbbox()
        # 只裁既有头肩区域，不拼接、镜像或绘制面部细节。
        rectangle=[left,top,right,top+round((bottom-top)*.4)]
        faces[cid]=crop(frame.crop(rectangle))
        records[cid]={'source':f'{ch["image"]}:idle/0','crop':rectangle,'front':True,'oldBody':True}
    for cid, ch in meta['chars'].items():
        if cid not in records:
            records[cid] = {'front': False, 'name': ch.get('name', cid),
                            'reason': '现有图为侧脸、背影或完整替身动作，尚无可核验的正面头像'}
    images = {f'ui/hud_front/{cid}': uri(image) for cid, image in faces.items()}
    for cid in faces:
        records[cid]['image'] = f'ui/hud_front/{cid}'
    if part == 3 and previous:
        # 已合入的头像可能由独立批次登记；重建不得用旧兜底覆盖未在本轮选中的人物。
        old_images = json.JSONDecoder().raw_decode(previous.split('Object.assign(D.img,', 1)[1].lstrip())[0]
        old_records = json.JSONDecoder().raw_decode(previous.split('D.hudFaces=', 1)[1].lstrip())[0]
        images = {**images, **old_images}
        records = {**records, **old_records}
    missing = filter_images(part, images)
    # 缺图仍保留 HUD 的取图入口，让运行时展示统一棋盘格，而非旧缓存或空框。
    for key, entry in missing.items():
        if key.startswith('ui/hud_front/'):
            records[entry['id']] = {'image': key, 'front': True, 'source': entry['oldPath'], 'missing': True}
    manifest = ROOT/'art/p3-approved-1207.json'
    if part == 3 and manifest.exists():
        for item in json.loads(manifest.read_text('utf-8'))['items']:
            hud = next((f for f in item['files'] if f['stage'] == 'hud'), None)
            if not hud:
                continue
            path = ROOT/hud['targets'][0]
            assert Image.open(path).size == (32, 32), path
            cid = item['id']
            key = f'ui/hud_front/{cid}'
            images[key] = 'data:image/png;base64,' + base64.b64encode(path.read_bytes()).decode('ascii')
            records[cid] = {'source': path.relative_to(ROOT).as_posix(), 'front': True, 'image': key, 'qPortrait': True}
    dump = lambda value: json.dumps(value, ensure_ascii=False, separators=(',', ':'))
    text = ('// 从既有正面素材裁切；缺图对象留空框，清单见 D.hudFaces。\n'
            '(function(){const D=window.GAME_DATA;\n'
            f'Object.assign(D.img,{dump(images)});D.hudFaces={dump(records)};\n'
            f'D.packKeys.core.push(...{dump(list(images))});\n'
            + ''.join(match.group(0) + '\n' for match in re.finditer(r'Object.assign\(D.packs,.*?\);', previous))
            + '})();\n')
    (game/'data/hud_faces.js').write_text(text, 'utf-8', newline='\n')
    print(f'第{part}部：{len(faces)}张现有正面头像，{sum(not r["front"] for r in records.values())}项缺少正面素材。')
    return records


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--part', type=int, choices=[3, 5], required=True)
    build(parser.parse_args().part)
