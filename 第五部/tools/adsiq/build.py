"""一条命令从只读源码生成爱奇艺激励复活包，全部中间结果留在临时副本。"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

import overlay

HERE = Path(__file__).resolve().parent


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--revision')
    parser.add_argument('--no-title-song', action='store_true')
    parser.add_argument('--base-builder', type=Path, default=Path(r'D:\CodeWorkSpace\jojo4_release\tools\build_minitool_p4.py'))
    parser.add_argument('--title-source', type=Path, default=Path(r'D:\CodeWorkSpace\jojo5_release_e93dd3a\第五部\游戏'))
    args = parser.parse_args()
    args.revision = args.revision or ('ad-nosong-20261130' if args.no_title_song else 'ad-20261130')
    out = args.out.resolve()
    if out == overlay.SOURCE.resolve() or overlay.SOURCE.resolve() in out.parents:
        parser.error('--out 不能在游戏源码目录内')
    out.mkdir(parents=True, exist_ok=True)
    env = dict(os.environ, PYTHONUTF8='1', PYTHONDONTWRITEBYTECODE='1')
    with tempfile.TemporaryDirectory(prefix='p5-iq-', dir=out) as tmp:
        work = Path(tmp); game = work / 'game'
        shutil.copytree(overlay.SOURCE, game, ignore=shutil.ignore_patterns('title_song.js', 'user', '__pycache__'))
        overlay.apply(game)
        overlay.ensure_font(game)
        meta = overlay.read_meta(game / 'data/data_meta.js')
        meta['audio']['music'].pop('title_song', None)
        if not args.no_title_song:
            song = args.title_source / 'data/music/title_song.js'
            shutil.copy2(song, game / 'data/music/title_song.js')
            user = args.title_source / 'assets/audio/user'
            if user.exists():
                shutil.copytree(user, game / 'assets/audio/user', dirs_exist_ok=True)
            original = overlay.read_meta(args.title_source / 'data/data_meta.js')
            meta['audio']['music']['title_song'] = original['audio']['music']['title_song']
        (game / 'data/data_meta.js').write_text('window.GAME_DATA = ' + json.dumps(meta, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
        env['JOJO_GAME_ROOT'] = str(game)
        command = [sys.executable, '-B', str(args.base_builder), '--audio', '--release', '--full', '--all-music',
                   '--music-kbps', '32', '--sfx-kbps', '32', '--out-base', str(work / 'base')]
        if not args.no_title_song:
            command += ['--title-song', '--title-kbps', '96']
        # 基础工具的十兆预算只适用于原平台。只在当前进程导入时调整预算，其他异常照常终止。
        bootstrap = "import runpy,sys; from pathlib import Path; p=sys.argv.pop(1); sys.path.insert(0,str(Path(p).parent)); m=runpy.run_path(p,run_name='p5_iq_base'); m['main'].__globals__['LIMIT_ZIP']=20000000; m['main']()"
        subprocess.run([sys.executable, '-B', '-c', bootstrap, *command[2:]], env=env, check=True)
        subprocess.run([sys.executable, '-B', str(HERE.parent / 'release/build_platforms.py'),
                        '--base', str(work / 'base/dist-audio'), '--upload', str(out),
                        '--revision', args.revision, '--platform', 'iqiyi'], env=env, check=True)
    archive = out / f'jojo5-iqiyi-{args.revision}.zip'
    print(f'{archive}\t{archive.stat().st_size}\t{hashlib.sha256(archive.read_bytes()).hexdigest()}', flush=True)


if __name__ == '__main__':
    main()
