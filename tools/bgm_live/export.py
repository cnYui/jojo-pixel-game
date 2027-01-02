"""把 render.py 出的 wav 装进游戏：mp3、数据包、元数据一次换齐。

python tools/bgm_live/export.py [曲名…] [--wav 目录]

第三部在仓库根目录；第四、五部各带一份音乐副本；第六部（还有第一、二、七部）读第五部那份。
只替换各部 data_meta.js 里对应曲目的那一小段，不重新生成整个文件，免得带进无关改动。
"""
import argparse
import json
import os
import re
import sys

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
TOOLS = os.path.dirname(HERE)
ROOT = os.path.dirname(TOOLS)
sys.path[:0] = [HERE, TOOLS]

import soundfile as sf  # noqa: E402

import build_audio as B  # noqa: E402

# 第六部剧情里用了 ominous，但第五部那份元数据一直没有它，切过去时只会接着放上一首，这次补上
PARTS = {
    '': None,                                                                    # None：有什么换什么，十三首全有
    '第四部/游戏': ['battle', 'daily', 'sad', 'tension', 'title', 'victory'],
    '第五部/游戏': ['battle', 'daily', 'sad', 'tension', 'title', 'victory', 'ominous'],
}


def tempo():
    """从谱子里读速度和拍数：音乐里按小节对齐的演出要用。"""
    out = {}
    for f in ('tracks.py', 'tracks_more.py'):
        with open(os.path.join(HERE, f), encoding='utf-8') as h:
            for m in re.finditer(r"Song\('(\w+)', bpm=(\d+), bars=(\d+)(.*?)\)", h.read()):
                out[m[1]] = (int(m[2]), int(m[3]), 3 if 'beats=3' in m[4] else 4)
    return out


def patch_meta(path, name, m):
    with open(path, encoding='utf-8', newline='') as f:
        text = f.read()
    new = json.dumps(name) + ':' + json.dumps(m, ensure_ascii=False, separators=(',', ':'))
    pat = re.compile(re.escape(json.dumps(name)) + r':\{"file":"data/music/' + re.escape(name) + r'\.js"[^{}]*\}')
    if pat.search(text):
        text, n = pat.subn(lambda _: new, text)
    else:
        text, n = re.subn(r'("audio":\{"music":\{)', lambda k: k[1] + new + ',', text, count=1)
    if n != 1:
        raise SystemExit(f'{path} 里 {name} 的登记位置不唯一（{n}）')
    with open(path, 'w', encoding='utf-8', newline='') as f:
        f.write(text)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('names', nargs='*')
    ap.add_argument('--wav', default=os.path.join(TOOLS, '_playtest', 'bgm_live'))
    a = ap.parse_args()
    speed = tempo()
    ff = B.ffmpeg_bin()
    with open(B.META, encoding='utf-8') as f:
        meta = json.load(f)
    with open(B.CACHE, encoding='utf-8') as f:
        cache = json.load(f)
    for name in a.names or sorted(speed):
        x, sr = sf.read(os.path.join(a.wav, name + '.wav'), dtype='float32')
        bpm, bars, beats = speed[name]
        want = round(bars * beats * 60 / bpm * B.SR)
        if sr != B.SR or abs(len(x) - want) > 1:
            raise SystemExit(f'{name}.wav 长度 {len(x)} 和谱子算出的 {want} 对不上，先重新渲染')
        mp3 = os.path.join(B.OUT_MUSIC, name + '.mp3')
        B.encode_mp3(x, B.MUSIC_KBPS, mp3, ff)
        li = B.lame_info(mp3) or {}
        if li.get('samples') != len(x):
            raise SystemExit(f'{name}.mp3 头里的样本数 {li.get("samples")} 不等于 {len(x)}，循环点会错')
        sec = round(len(x) / B.SR, 6)
        m = {'file': f'data/music/{name}.js', 'sec': sec, 'samples': len(x), 'encDelay': li['encDelay'], 'loopStart': 0,
             'loopEnd': sec, 'bpm': float(bpm), 'beatSec': round(60 / bpm, 6), 'barSec': round(beats * 60 / bpm, 6)}
        meta['music'][name] = m
        cache[name] = {'key': 'bgm_live', 'meta': m}
        js = B.JS_HEAD + 'JOJO_AUDIO.music[' + json.dumps(name) + ']="' + B.b64_of(mp3) + '";\n'
        where = [p for p, only in PARTS.items() if only is None or name in only]
        for p in where:
            B.write_text(os.path.join(ROOT, p, 'data', 'music', name + '.js'), js)
            patch_meta(os.path.join(ROOT, p, 'data', 'data_meta.js'), name, m)
        print(name.ljust(13), f'{sec:7.2f} 秒  mp3 {os.path.getsize(mp3) // 1024} KB  写入', '、'.join(p or '第三部' for p in where))
    B.write_text(B.META, json.dumps(meta, ensure_ascii=False, indent=1) + '\n')
    B.write_text(B.CACHE, json.dumps(cache, ensure_ascii=False, indent=0, sort_keys=True))


if __name__ == '__main__':
    main()
