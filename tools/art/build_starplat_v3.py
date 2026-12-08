"""只从用户选定的白金之星原稿和同源像素稿离线分件、烘焙、接入三至六部。"""
import argparse
import base64
import hashlib
import importlib.util
import json
import shutil
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
CELL = (192, 144)
PIVOT = (86, 110)
NEAREST = Image.Resampling.NEAREST


def jsave(path, data):
    path.write_text(json.dumps(data, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


def sha(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def load_module(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def rows():
    pick = lambda clip, *keys: [dict(clip=clip, key=k) for k in keys]
    guard = [dict(clip='idle', readiness=1)]
    trace = json.loads((ROOT / '第四部/tools/art2/stand_rig/vendor/gold-combo.json').read_text('utf-8'))
    combos = [[dict(clip='idle', readiness=1, combo=dict(frame=f, guard=trace['guard'], id=c['id'], index=i))
               for i, f in enumerate(c['frames'])] for c in trace['clips']]
    idle = [dict(clip='idle', readiness=0, dy=y, hover=0) for y in (0, -1, -2, -1)]
    jab, cross, upper = combos
    rush = [jab[1], cross[0], cross[1], jab[0]]
    return [
        ('idle', idle, 4, 'loop'), ('punch', jab[:3], 12, 'oneshot'),
        ('rush', rush, 24, 'loop'), ('block', guard, 1, 'static'),
        ('pose', pick('uIntro', 1, 2), 4, 'loop'),
        ('hurt', [dict(clip='idle', readiness=1, rot=-12)], 1, 'static'),
        ('finger', pick('j2', 1), 1, 'static'), ('fist', pick('j1', 1), 1, 'static'),
        ('reach', pick('fin', 1), 1, 'static'), ('upper', upper[:3], 12, 'oneshot'),
        ('punch2', cross[:3], 12, 'oneshot'), ('fin', pick('fin', 0, 1, 2), 12, 'oneshot'),
        ('intro', pick('uIntro', 0, 1, 2), 6, 'oneshot'), ('dash', pick('uDash', 0, 1), 15, 'oneshot'),
        ('portrait', idle[:2], 4, 'loop'), ('walk', idle, 6, 'loop'),
        ('box_jab', jab, 12, 'oneshot'), ('box_cross', cross, 12, 'oneshot'),
        ('box_upper', upper, 12, 'oneshot'), ('box_finish', pick('fin', 0, 1, 2)+guard, 12, 'oneshot'),
        ('box_rush', rush, 24, 'loop'), ('u_intro', pick('uIntro', 0, 1, 2), 6, 'oneshot'),
        ('u_dash', pick('uDash', 0, 1), 15, 'oneshot'), ('u_rush', rush, 24, 'loop'),
        ('u_fin', [dict(clip='uFin', key=1), dict(clip='uFin', key=1, flash=True)], 60, 'oneshot'),
        ('run', pick('uDash', 0, 1), 12, 'loop'), ('dodge', pick('uDash', 0, 1), 12, 'oneshot'),
        ('down', [dict(clip='idle', readiness=0, rot=85)], 1, 'static'),
    ]


def render(parts, commands):
    frame = Image.new('RGBA', CELL)
    for op in commands['draws']:
        a,b,c,d,e,f = op['matrix']
        sx,sy,w,h = op['rect']
        tile = parts.crop((sx,sy,sx+w,sy+h))
        det = a*d-b*c
        inv = (d/det,-c/det,(c*f-d*e)/det-sx,-b/det,a/det,(b*e-a*f)/det-sy)
        frame.alpha_composite(tile.transform(CELL,Image.Transform.AFFINE,inv,NEAREST))
    return frame


def repair_joints(frame):
    # 最近邻转动可能在颈部或肩部留下少量裂口；只连接距离不超过4格的同源分件。
    pixels=np.asarray(frame).copy()
    labels,n=ndimage.label(pixels[:,:,3]>0,np.ones((3,3)))
    sizes=np.bincount(labels.ravel());sizes[0]=0
    core=labels==sizes.argmax()
    for label in range(1,n+1):
        if sizes[label]<=2:
            pixels[labels==label]=0
        elif not np.any(core & (labels==label)):
            distance,indices=ndimage.distance_transform_edt(~core,return_indices=True)
            candidates=np.where(labels==label,distance,np.inf);y,x=np.unravel_index(candidates.argmin(),candidates.shape)
            if distance[y,x]<=4:
                yy,xx=indices[:,y,x];patch=Image.fromarray(pixels);pen=ImageDraw.Draw(patch)
                pen.line((int(x),int(y),int(xx),int(yy)),fill=tuple(map(int,pixels[y,x])),width=1)
                pixels=np.asarray(patch).copy();core|=labels==label
            else:raise AssertionError(('分件脱离',sizes[label],distance[y,x]))
    return Image.fromarray(pixels)


def previews(out, atlas, meta):
    font = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 16)
    # 检查图固定同一格和同一锚点，避免逐帧裁边掩盖跳位。
    selected = ['idle','punch','punch2','upper','rush','block','pose','hurt','finger','fist','dash','u_fin']
    sheet = Image.new('RGBA', (4*CELL[0]*4, len(selected)*(4*CELL[1]+28)), '#dfe1e7')
    pen = ImageDraw.Draw(sheet)
    def frame(name,i):
        row=meta['animations'][name]['row']
        return atlas.crop((i*CELL[0],row*CELL[1],(i+1)*CELL[0],(row+1)*CELL[1]))
    for y,name in enumerate(selected):
        top=y*(4*CELL[1]+28)
        pen.text((8,top+3),name,font=font,fill='#1c142e')
        for i in range(min(4,meta['animations'][name]['frames'])):
            sheet.alpha_composite(frame(name,i).resize((CELL[0]*4,CELL[1]*4),NEAREST),(i*CELL[0]*4,top+28))
    sheet.convert('RGB').save(out/'inspection-4x.png')
    actions=out/'actions';actions.mkdir(exist_ok=True)
    for name,anim in meta['animations'].items():
        strip=atlas.crop((0,anim['row']*144,anim['frames']*192,(anim['row']+1)*144))
        strip.save(actions/(name+'.png'))
    for name,seq,ms in [('idle',['idle']*2,250),('punch',['punch','punch2','upper'],83),('ora',['rush']*4,42)]:
        frames=[]
        for action in seq:
            for i in range(meta['animations'][action]['frames']):
                bg=Image.new('RGBA',CELL,'#dfe1e7');bg.alpha_composite(frame(action,i))
                frames.append(bg.resize((768,576),NEAREST).convert('RGB'))
        frames[0].save(out/(name+'.gif'),save_all=True,append_images=frames[1:],duration=ms,loop=0,disposal=2)


def main():
    ap=argparse.ArgumentParser(description=__doc__)
    ap.add_argument('--raw',type=Path,required=True)
    ap.add_argument('--pixel',type=Path,required=True)
    ap.add_argument('--out',type=Path,required=True)
    ap.add_argument('--refresh',action='store_true',help='只允许更新本脚本本次创建且原稿哈希一致的目录')
    args=ap.parse_args()
    if args.out.exists():
        if not args.refresh or not (args.out/'binding-contract.json').is_file():
            raise SystemExit('输出目录已经存在；禁止覆盖既有烘焙。')
        assert json.loads((args.out/'cleanup.json').read_text('utf-8'))['raw_sha256']==sha(args.raw)
    args.out.mkdir(parents=True,exist_ok=True)
    source=Image.open(args.pixel).convert('RGBA')
    assert source.size==(96,80) and source.getbbox()==(27,6,49,70)
    assert set(source.getchannel('A').getdata())=={0,255}
    # 使用用户选图同目录现成的清理稿，避免二次缩放损失已经确认的像素颗粒。
    pixels=np.asarray(source).copy();pixels[pixels[:,:,3]==0]=0;source=Image.fromarray(pixels)
    shutil.copyfile(args.raw,args.out/'raw.png')
    source.save(args.out/'source.png')
    jsave(args.out/'cleanup.json',dict(raw=str(args.raw.resolve()),raw_sha256=sha(args.raw),
        approved_pixel=str(args.pixel.resolve()),approved_pixel_sha256=sha(args.pixel),
        source_sha256=sha(args.out/'source.png'),binary_alpha=True,resampling='无；沿用同源清理稿',
        bbox=list(source.getbbox()),height_px=64,design='用户唯一认可的蓝底紫色成人白金之星'))
    rig=dict(ids=['starplat'],cell=[96,80],anchor=[38,70],humanoid=True,rig_type='melee',
        source_sha256=sha(args.out/'source.png'),overlap=.45,
        torso=[[38,35],[38,23]],head=[[41,20],[41,14]],
        completeChainsFrom=dict(far='near'),
        joints=dict(near=[[32,24],[30,31],[29,38],[29,42]],far=[[44,24],[45,31],[46,38],[47,42]],
                    nearLeg=[[36,36],[35,48],[32,59],[34,68]],farLeg=[[41,36],[41,48],[38,58],[41,66]]),
        radius=dict(torso=4.5,head=6,near=2.3,far=1.9,leg=2.5),
        maskPolygons=[dict(chain='near',bone=0,polygon=[[29,24],[33,24],[32,29],[29,32],[28,31]]),
                      dict(chain='near',bone=1,polygon=[[28,30],[31,30],[30,38],[27,38],[27,34]]),
                      dict(chain='near',bone=2,polygon=[[27,38],[31,38],[32,42],[30,44],[27,43]]),
                      dict(chain='head',polygon=[[26,4],[49,4],[49,18],[26,18]]),
                      dict(chain='torso',polygon=[[33,18],[44,18],[44,22],[33,22]]),
                      dict(chain='torso',polygon=[[38,33],[43,33],[44,42],[39,43]])],
        measurement_note='关节按本只64px同源像素稿量取；保留成人比例和红围巾、黄金肩甲、白腰布。')
    jsave(args.out/'rig.json',rig)
    split=load_module('starplat_split',ROOT/'第四部/tools/art2/stand_rig/split_parts.py')
    parts,layers,counts=split.split(source,rig)
    assert all(counts)
    # 握拳沿用本只紫色皮肤，避免通用分件器把白腰布的亮色误取为拳面。
    for layer in layers:
        if layer.get('fist')!='closed':continue
        x,y=map(round,rig['joints'][layer['chain']][2]);tile=Image.new('RGBA',(96,80));pen=ImageDraw.Draw(tile)
        palette=[c for n,c in source.getcolors(7680) if c[3] and c[2]>c[0] and c[0]>c[1]*1.15]
        dark=min(palette,key=lambda c:sum(c[:3]));light=max(palette,key=lambda c:sum(c[:3]))
        mid=min(palette,key=lambda c:sum((c[i]-(143,96,183)[i])**2 for i in range(3)))
        pen.rectangle((x-1,y,x+2,y+3),fill=dark);pen.rectangle((x,y,x+1,y+2),fill=mid);pen.point((x,y),fill=light)
        col,row=layer['frame'];parts.paste(tile,(col*96,row*80))
    parts.save(args.out/'parts.png');jsave(args.out/'layers.json',dict(layers=layers,counts=counts))
    planned=rows();flat=[s for _,specs,_,_ in planned for s in specs]
    payload=json.dumps(dict(rig=rig,layers=layers,frames=flat))
    result=subprocess.run(['node',str(ROOT/'tools/art/starplat_bake_pose.cjs')],input=payload,text=True,capture_output=True,check=True)
    commands=json.loads(result.stdout)
    atlas=Image.new('RGBA',(192*8,144*len(planned)));animations={};at=0
    for row,(name,specs,fps,kind) in enumerate(planned):
        animations[name]=dict(row=row,frames=len(specs),fps=fps,kind=kind)
        for col,s in enumerate(specs):
            cmd=commands[at];at+=1
            frame=render(parts,cmd)
            if name in ('idle','portrait','walk'):
                frame=Image.new('RGBA',CELL);frame.alpha_composite(source,(48,40+s.get('dy',0)))
            if name=='fist':
                # ORA 的拳影调用会裁取此行，必须只含拳和护腕。
                frame=Image.new('RGBA',CELL)
                hand=source.crop((27,33,32,41)).resize((7,9),NEAREST).rotate(90,expand=True)
                frame.alpha_composite(hand,(91,78))
            if name=='finger':
                # 延伸的是同源手部像素，保留 Star Finger 的长指语义。
                x,y=map(round,cmd['tip']);strip=source.crop((29,40,30,42)).resize((14,2),NEAREST)
                # 从现有伸拳轮廓接出，不能让长指悬空在拳尖之外。
                bbox=frame.getbbox();edge=np.asarray(frame)[:,:,3]
                candidates=[(xx,yy) for yy in range(max(0,y-7),min(144,y+8)) for xx in range(86,192) if edge[yy,xx]]
                if candidates:x,y=max(candidates,key=lambda p:p[0])
                frame.alpha_composite(strip,(x,y))
            if s.get('rot'):frame=frame.rotate(s['rot'],resample=NEAREST,center=PIVOT)
            frame=repair_joints(frame)
            if s.get('flash'):
                x,y=map(round,cmd['tip']);pen=ImageDraw.Draw(frame)
                for dx,dy in [(0,0),(-2,0),(2,0),(0,-2),(0,2)]:pen.point((x+dx,y+dy),fill='#ffe9a2')
            a=np.asarray(frame).copy();a[a[:,:,3]==0]=0;frame=Image.fromarray(a)
            bbox=frame.getbbox();assert bbox and bbox[0]>0 and bbox[1]>0 and bbox[2]<192 and bbox[3]<144,(name,col,bbox)
            assert set(frame.getchannel('A').getdata())<={0,255}
            atlas.alpha_composite(frame,(col*192,row*144))
    meta=dict(cell=list(CELL),pivot=list(PIVOT),heightPx=64,animations=animations,ids=['starplat'])
    atlas.save(args.out/'atlas.png',optimize=True);jsave(args.out/'atlas.json',meta)
    previews(args.out,atlas,meta)
    jsave(args.out/'binding-contract.json',dict(source_sha256=sha(args.out/'source.png'),
        rig_sha256=sha(args.out/'rig.json'),atlas_sha256=sha(args.out/'atlas.png'),
        source_design_unchanged=True,binary_alpha=True,clipping=False,renderer='Node 原骨架 + PIL 最近邻仿射',
        browser_verified=False,frames=sum(a['frames'] for a in animations.values())))
    runtime=ROOT/'assets/stands/starplat-v3';runtime.mkdir(parents=True,exist_ok=True)
    shutil.copyfile(args.out/'atlas.png',runtime/'atlas.png');jsave(runtime/'atlas.json',meta)
    image='data:image/png;base64,'+base64.b64encode((runtime/'atlas.png').read_bytes()).decode('ascii')
    for game,height in [(ROOT,38),(ROOT/'第四部/游戏',37),(ROOT/'第五部/游戏',37)]:
        path=game/'data/stand-remaster.js';text=path.read_text('utf-8')
        data=json.loads(text.split('=',1)[1].strip().removesuffix(';'))
        data['stands']['starplat']={**meta,'fixedRatio':height/meta['heightPx'],'image':image}
        data['aliases']['starplat']='starplat'
        path.write_text('window.JOJO_STAND_REMASTER='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n',encoding='utf-8')
    print(json.dumps(dict(out=str(args.out),size=atlas.size,rows=list(animations)),ensure_ascii=False))


if __name__=='__main__':
    sys.dont_write_bytecode=True
    main()
