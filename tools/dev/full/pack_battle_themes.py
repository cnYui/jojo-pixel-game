"""按角色名打包 MP3 选段，也可从仓库的离线数据中提取原始音频。"""
from argparse import ArgumentParser
from base64 import b64encode, b64decode
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CAST = {
    '第一部': 'jonathan',
    '第二部': 'joseph',
    '': 'jotaro joseph kakyoin avdol polnareff iggy',
    '第四部': 'josuke jotaro joseph koichi rohan okuyasu hayato yuya mikitaka',
    '第五部': 'giorno bucciarati abbacchio mista narancia fugo trish koichi jotaro',
    '第六部': 'jolyne ermes ff weather anasui jotaro emporio',
    '第七部': 'johnny',
}


def pack(src):
    for part, ids in CAST.items():
        game = ROOT / part / '游戏' if part else ROOT
        for key in [*ids.split(), 'continued']:
            clip = src / (key + '.mp3')
            if not clip.is_file():
                print('跳过缺失音源', clip)
                continue
            data = b64encode(clip.read_bytes()).decode('ascii')
            js = ('window.JOJO_AUDIO=window.JOJO_AUDIO||{music:{},sfx:{}};'
                  f'JOJO_AUDIO.music["theme_{key}"]="{data}";\n')
            path = game / 'data/themes' / (key + '.js')
            path.parent.mkdir(parents=True, exist_ok=True)
            if not path.exists() or path.read_text(encoding='utf8').strip() != js.strip():
                path.write_bytes(js.encode('ascii'))
            print(part or '第三部', key, len(data))

def extract(dest):
    """各部共用曲子应逐字节相等。避免静默覆盖已有的剪辑。"""
    dest.mkdir(parents=True, exist_ok=True)
    for part, ids in CAST.items():
        game = ROOT / part / '游戏' if part else ROOT
        for key in [*ids.split(), 'continued']:
            source = game / 'data/themes' / (key + '.js')
            prefix = f'JOJO_AUDIO.music["theme_{key}"]="'
            js = source.read_text(encoding='ascii').strip()
            if prefix not in js or not js.endswith('";'):
                raise ValueError(f'配乐键或格式错误 {source}')
            clip = b64decode(js.split(prefix, 1)[1][:-2], validate=True)
            path = dest / (key + '.mp3')
            if path.exists():
                if path.read_bytes() != clip:
                    raise ValueError(f'同名音源内容不一致 {path}')
            else:
                path.write_bytes(clip)
                print(path, len(clip))


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--clips', type=Path, default=ROOT/'assets/audio/user/themes')
    parser.add_argument('--extract', type=Path, metavar='DIR', help='提取仓库内的 MP3 至指定目录')
    args = parser.parse_args()
    if args.extract:
        extract(args.extract)
    else:
        pack(args.clips)
