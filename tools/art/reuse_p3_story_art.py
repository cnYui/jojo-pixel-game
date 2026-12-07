"""复用现有 Q 图集和头像，保留独立人物图的原尺寸、帧数与脚点。"""
import base64
import io
import json
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
BODY = {
    's01_dio_lit': ('dio', 'pose'), 's04_kaksit': ('kakyoin', 'seated'),
    's05_avdol_kneel': ('avdol', 'kneel'), 's05_joseph_kneel': ('joseph', 'kneel'),
    's05_joseph_reach': ('joseph', 'grab'), 's07_pol_flick': ('polnareff', 'point'),
    's07_pol_kneel': ('polnareff', 'kneel'), 's12_fake_jotaro': ('fake_jotaro', 'pose'),
    's13_pol_kick': ('polnareff', 'kick'), 's13_pol_kneel': ('polnareff', 'kneel'),
    's13_van_hurt': ('vanilla', 'hurt'), 's19_holly_sit': ('holly', 'seated'),
    's19_jot_fist': ('jotaro', 'point'), 's20_joseph_wave': ('joseph', 'wave'),
}
HEAD = {
    's04_kak_face': 'kakyoin', 's05_avdol_grave': 'avdol',
    's05_joseph_grave': 'joseph', 's05_jotaro_talk': 'jotaro',
    's12_darby_upper': 'darby', 's15_kak_look': 'kakyoin', 's20_jotaro_smile': 'jotaro',
}


def parse(path):
    return json.JSONDecoder().raw_decode(path.read_text('utf-8').split('=', 1)[1].lstrip())[0]


def decode(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',', 1)[1]))).convert('RGBA')


def fit(frame, size):
    bounds = frame.getbbox()
    if not bounds:
        raise ValueError('复用帧为空')
    frame = frame.crop(bounds)
    scale = min(size[0]/frame.width, size[1]/frame.height)
    return frame.resize((max(1,round(frame.width*scale)), max(1,round(frame.height*scale))), Image.Resampling.NEAREST)


def build():
    scene = json.loads((ROOT/'tools/_meta/props.json').read_text('utf-8'))['scene']
    combat = parse(ROOT/'data/body-combat-poses.js')
    out = ROOT/'assets/props/scene_q'
    out.mkdir(parents=True, exist_ok=True)
    records = []
    manifest = ROOT/'art/p3-approved-1207.json'
    selected = None
    old_records = {}
    if manifest.exists():
        selected = {item['id'] for item in json.loads(manifest.read_text('utf-8'))['items']
                    if any(file['stage'] == 'pixel' for file in item['files'])}
        old_records = {row['id']: row for row in json.loads((out/'reuse.json').read_text('utf-8'))['reused']}
    for key in sorted(BODY.keys() | HEAD.keys()):
        cid = BODY[key][0] if key in BODY else HEAD[key]
        # 独立接入批次只重烘所选人物；其余剧情图保留主线验收版本。
        if selected is not None and cid not in selected and (out/(key+'.png')).exists():
            records.append(old_records[key])
            continue
        meta = scene[key]
        w,h = meta['size']
        frames = []
        if key in BODY:
            cid,pose = BODY[key]
            sheet = decode(combat['images'][cid])
            indices = combat['poses'][pose]
            for i in range(meta['frames']):
                n = indices[min(len(indices)-1, i*len(indices)//meta['frames'])]
                frames.append(sheet.crop((n%8*80,n//8*64,n%8*80+80,n//8*64+64)))
            source = f'data/body-combat-poses.js:{cid}/{pose}'
        else:
            cid = HEAD[key]
            path = ROOT/'assets/ui/q_portraits'/cid/'cutin.png'
            frames = [Image.open(path).convert('RGBA')] * meta['frames']
            source = path.relative_to(ROOT).as_posix()
        strip = Image.new('RGBA',(w*meta['frames'],h))
        for i, frame in enumerate(frames):
            frame = fit(frame, (w,h))
            strip.paste(frame,(i*w+(w-frame.width)//2,h-frame.height),frame)
        strip.save(out/(key+'.png'), optimize=True)
        records.append({'id':key,'source':source,'size':[w,h],'frames':meta['frames'],'pivot':meta['pivot']})
    unresolved = []
    for key, meta in scene.items():
        if meta.get('category') not in {'npc','pose','portrait','part'} or key in BODY or key in HEAD:
            continue
        unresolved.append({'id':key,'category':meta['category'],
            'reason':'独立背影、变装、特殊表情、伤病姿势、肢体特写、替身或其他人物；现有 Q 图不能保持该构图与剧情用途'})
    (out/'reuse.json').write_text(json.dumps({'reused':records,'unresolved':unresolved},ensure_ascii=False,indent=2)+'\n','utf-8')
    print(f'第三部剧情图片：复用{len(records)}项，保留独立素材缺口{len(unresolved)}项。')


if __name__ == '__main__':
    build()
