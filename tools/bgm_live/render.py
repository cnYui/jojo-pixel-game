"""渲染新配乐：python tools/bgm_live/render.py [曲名…] [--out 目录]

写出 wav 和 128 kbps mp3，并打印接缝、响度、峰值、体积，旧曲同名时一并量出来对比。
"""
import argparse
import json
import os
import subprocess
import sys
import time

sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)

import numpy as np  # noqa: E402
import soundfile as sf  # noqa: E402

import song  # noqa: E402
import synth as S  # noqa: E402
import tracks  # noqa: E402
import tracks_more  # noqa: E402,F401  登记其余十首

ROOT = os.path.dirname(os.path.dirname(HERE))


def decode(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ar', str(S.SR), '-ac', '2', '-'],
                         capture_output=True, check=True).stdout
    return np.frombuffer(raw, np.float32).reshape(-1, 2).astype(float)


def report(x):
    mono = x.mean(1)
    spec = np.abs(np.fft.rfft(mono * np.hanning(len(mono)))) ** 2
    f = np.fft.rfftfreq(len(mono), 1 / S.SR)
    tot = spec.sum()
    jump = np.abs(x[0] - x[-1]).max()
    typical = np.percentile(np.abs(np.diff(x, axis=0)).max(1), 99)
    return {'秒': round(len(x) / S.SR, 2), 'LUFS': round(S.lufs(x), 1), '峰值': round(float(np.abs(x).max()), 3),
            '接缝跳变': round(float(jump), 4), '相邻样本差99分位': round(float(typical), 4),
            '低频<150': round(float(spec[f < 150].sum() / tot), 3), '中频': round(float(spec[(f >= 150) & (f < 2000)].sum() / tot), 3),
            '高频>2k': round(float(spec[f >= 2000].sum() / tot), 3),
            '左右相关': round(float(np.corrcoef(x[:, 0], x[:, 1])[0, 1]), 2)}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('names', nargs='*')
    ap.add_argument('--out', default=os.path.join(ROOT, 'tools', '_playtest', 'bgm_live'))
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    for name in a.names or list(tracks.TRACKS):
        t0 = time.time()
        x = tracks.TRACKS[name]()
        k, full = song.Song.last
        gap = np.sqrt(np.mean((full[k - 2000:k] - full[-2000:]) ** 2) / np.mean(full[-2000:] ** 2))
        wav = os.path.join(a.out, name + '.wav')
        mp3 = os.path.join(a.out, name + '.mp3')
        sf.write(wav, x, S.SR, subtype='PCM_16')
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', wav, '-c:a', 'libmp3lame', '-b:a', '128k', '-map_metadata', '-1',
                        '-id3v2_version', '0', mp3], check=True)
        r = report(x.astype(float))
        r['两遍结尾之差'] = round(float(gap), 4)      # 0 = 循环回去和接着演奏完全一样
        r['mp3_KB'] = os.path.getsize(mp3) // 1024
        try:
            import psutil
            r['内存峰值MB'] = psutil.Process().memory_info().peak_pagefile >> 20
        except (ImportError, AttributeError):
            pass
        r['渲染秒'] = round(time.time() - t0, 1)
        print(name, '新', json.dumps(r, ensure_ascii=False))
        old = os.path.join(ROOT, 'assets', 'audio', 'music', name + '.mp3')
        if os.path.exists(old):
            r = report(decode(old))
            r['mp3_KB'] = os.path.getsize(old) // 1024
            print(name, '旧', json.dumps(r, ensure_ascii=False))


if __name__ == '__main__':
    main()
