"""按角色名打包本地 MP3 选段。用户音频仅保留在本地，章节在缺少音源时回退。"""
from argparse import ArgumentParser
from base64 import b64encode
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
        ready = []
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
            ready.append(key)
            print(part or '第三部', key, len(data))
        # 复用原入口和存档。列出已打包的角色，部分音源缺失时也不会请求不存在的文件。
        target = 'index.html?themes=' + ','.join(ready)
        (game / '本地配乐版.html').write_text(
            '<!doctype html><meta charset="utf-8"><title>本地配乐版</title>'
            f'<script>location.replace("{target}")</script>\n', encoding='utf-8')



if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--clips', type=Path, default=ROOT/'assets/audio/user/themes')
    pack(parser.parse_args().clips)
