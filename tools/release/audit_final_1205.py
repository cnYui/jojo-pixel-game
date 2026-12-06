"""复核源资源与交付清单，并导出当前第四部每个角色的可读逐帧总览。"""
import base64
import hashlib
import io
import json
from pathlib import Path
import shutil
import subprocess
import re
import zipfile
from runtime_parts import script_parts, script_text

from PIL import Image, ImageDraw, ImageFont

ROOT=Path(__file__).resolve().parents[2]
# 与本克隆的构建输出一致，避免把历史目录里的旧包当成本轮产物。
DEST=ROOT/'发布/final1205'


def parse(path):
    return json.loads(path.read_text('utf-8').split('=',1)[1].strip().removesuffix(';'))


def decode(uri):
    return Image.open(io.BytesIO(base64.b64decode(uri.split(',',1)[1]))).convert('RGBA')


def source_contract():
    rows=[]
    for part,folder in [('p3',ROOT),('p4',ROOT/'第四部/游戏'),('p5',ROOT/'第五部/游戏')]:
        meta=parse(folder/'data/data_meta.js')
        images={}
        for pack in meta['packs'].values():
            if not pack.get('file'):
                continue
            text=(folder/pack['file']).read_text('utf-8')
            marker='Object.assign(D.img,'
            if marker in text:
                images.update(json.JSONDecoder().raw_decode(text.split(marker,1)[1])[0])
        errors=[]
        sfx_text=(folder/'data/sfx.js').read_text('utf-8')
        sfx=json.JSONDecoder().raw_decode(sfx_text.split('Object.assign(JOJO_AUDIO.sfx,',1)[1])[0]
        absent=sorted(set(meta['audio']['sfx'])-set(sfx))
        if absent:
            errors.append(['音效数据缺项',absent])
        for cid,char in meta['chars'].items():
            keys=[char['image'],*[k for value in char.get('heads',{}).values() for k in value]]
            for key in keys:
                if key not in images:
                    errors.append([cid,'缺图片',key])
            image=decode(images[char['image']])
            w,h=char['cell']
            for name,anim in char['animations'].items():
                if anim['frames']*w>image.width or (anim['row']+1)*h>image.height:
                    errors.append([cid,'动作越格',name])
        for name,track in meta['audio']['music'].items():
            if not (folder/track['file']).is_file():
                errors.append(['配乐',name,track['file']])
        rel=(folder/'data/data_meta.js').relative_to(ROOT).as_posix()
        prior=json.loads(subprocess.check_output(['git','show','HEAD:'+rel],cwd=ROOT).decode('utf-8').split('=',1)[1].strip().removesuffix(';'))
        lost={size:sorted(set(prior['font'][size]['glyphs'])-set(meta['font'][size]['glyphs'])) for size in ['12','16']}
        assert not errors and not any(lost.values()),(part,errors,lost)
        rows.append(dict(part=part,characters=len(meta['chars']),images=len(images),
                         music=len(meta['audio']['music']),sfx=len(sfx),missing=[],removed_glyphs=lost))
    (DEST/'audit/p345/source-contract.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf-8')
    print(json.dumps(rows,ensure_ascii=False))


def portraits():
    target=DEST/'q-overview'
    target.mkdir(exist_ok=True)
    (target/'characters').mkdir(exist_ok=True)
    data=ROOT/'第四部/游戏/data'
    art=parse(data/'body-action-remaster.js')
    meta=parse(data/'data_meta.js')['chars']
    folder=ROOT/'第四部/tools/dev/_out/final1205/q-frames'
    for image in folder.glob('*-frames.png'):
        shutil.copy2(image,target/'characters'/image.name)
    shutil.copy2(ROOT/'第四部/tools/dev/_out/final1205/q-contract/asset-contract.json',target/'asset-contract.json')
    sources=sorted(path.parent.name for path in (ROOT/'第四部/tools/art2/q_chars').glob('*/source.png'))
    font=ImageFont.truetype('C:/Windows/Fonts/msyh.ttc',18)
    board=Image.new('RGB',(5*232,45+((len(sources)+4)//5)*232),'#f1efe9')
    draw=ImageDraw.Draw(board)
    draw.text((14,8),'第四部 Q 版当前运行图 · 含独立剧情造型',font=font,fill='#272727')
    reviews=[]
    for i,cid in enumerate(sources):
        spec=art[cid]
        if 'source' in spec:
            spec=art[spec['source']]
        sheet=decode(spec['image'])
        idle=meta[cid]['animations']['idle']
        frame=sheet.crop((0,idle['row']*64,80,(idle['row']+1)*64)).resize((240,192),Image.Resampling.NEAREST)
        x,y=(i%5)*232,45+(i//5)*232
        draw.text((x+12,y+4),cid,font=font,fill='#272727')
        board.paste(frame,(x-4,y+30),frame)
        # 每个独立源画稿查看全部动作首尾与镜像，避免只用待机证明肢体完整。
        entries=[]
        for action,anim in meta[cid]['animations'].items():
            if action not in spec['poses']:
                continue
            for index in sorted({0,anim['frames']-1}):
                tile=sheet.crop((index*80,anim['row']*64,(index+1)*80,(anim['row']+1)*64))
                entries.append((action+':'+str(index),tile))
        review=Image.new('RGB',(4*340,30+((len(entries)+3)//4)*166),'#dcdfe5')
        painter=ImageDraw.Draw(review)
        painter.text((10,3),cid,font=font,fill='black')
        for j,(label,tile) in enumerate(entries):
            px,py=j%4*340,30+j//4*166
            painter.text((px+3,py),label,font=font,fill='black')
            for side,pic in enumerate([tile,tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)]):
                pic=pic.resize((160,128),Image.Resampling.NEAREST)
                review.paste(pic,(px+side*166,py+25),pic)
        review.save(target/'characters'/(cid+'-summary.png'))
        reviews.append(dict(id=cid,summary=str(target/'characters'/(cid+'-summary.png')),declarations=len(entries)))
    board.save(target/'第四部Q版总览.png')
    (target/'index.json').write_text(json.dumps(dict(sources=reviews,runtime_ids=len(art),
        frames=json.loads((folder/'report.json').read_text('utf-8'))['results']),ensure_ascii=False,indent=2),'utf-8')
    print('总览',len(sources),'个独立源画稿，',len(art),'个运行时角色')


def packages():
    rows=[]
    for part in ['p3','p4','p5']:
        for platform in ['233','xhs']:
            name=part+'-'+platform
            archive=DEST/'out'/(name+'.zip')
            proof=json.loads((DEST/'audit/p345'/(name+'-build.json')).read_text('utf-8'))
            with zipfile.ZipFile(archive) as package:
                assert package.testzip() is None
                names=package.namelist()
                assert len(set(names))==len(names) and len(names)<=200
                assert 'data/music/title_song.js' not in names
                assert all(not Path(n).is_absolute() and '..' not in Path(n).parts for n in names)
                assert {'data/jp_words.js','engine/jp_battle_fx.js'}<=set(names)
                html=package.read('index.html').decode('utf-8')
                for ref in re.findall(r'<script[^>]+src="([^"]+)"',html):
                    assert ref in names or platform=='233' and ref=='https://cdn.233xyx.com/h5ad/metah5ad_v1.min.js',ref
                assert all('src="'+required+'"' in html for required in ['data/jp_words.js','engine/jp_battle_fx.js'])
                assert not re.search(r'<script(?![^>]*\bsrc=)[^>]*>',html)
                runtime = {n:package.read(n) for n in names if n.startswith('engine/') or n=='index.html'}
                for rel in ['engine/core.js', 'engine/audio.js', 'engine/combat.js']:
                    script_parts(runtime, rel)
                assert 'force-landscape-v1' in script_text(runtime, 'engine/core.js')
                if platform=='xhs':
                    assert archive.stat().st_size<10*1024*1024
            digest=hashlib.sha256(archive.read_bytes()).hexdigest()
            assert digest==proof['sha256'] and archive.stat().st_size==proof['bytes']
            rows.append(dict(name=archive.name,path=str(archive),bytes=archive.stat().st_size,
                             mib=round(archive.stat().st_size/1048576,3),entries=len(names),sha256=digest,
                             landscape=True,jp_modules=True))
    (DEST/'release-manifest-p345.json').write_text(json.dumps(rows,ensure_ascii=False,indent=2),'utf-8')
    print(json.dumps(rows,ensure_ascii=False))


if __name__=='__main__':
    source_contract()
    portraits()
    if all((DEST/'out'/(part+'-'+platform+'.zip')).is_file()
           for part in ['p3','p4','p5'] for platform in ['233','xhs']):
        packages()
