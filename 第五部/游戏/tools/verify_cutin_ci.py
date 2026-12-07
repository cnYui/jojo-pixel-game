"""把当前源码复制到本目录的隔离沙箱，再运行 CI，避免其他部的构建越出第五部游戏目录。"""
import concurrent.futures
import argparse
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import playwright

GAME = Path(__file__).resolve().parents[1]
REPO = GAME.parents[1]
OUT = GAME / 'tools/_out/ci'
SANDBOX = OUT / 'repo'


def run(name, command):
    log = OUT / (name + '.log')
    env = dict(os.environ, PYTHONUTF8='1', PYTHONDONTWRITEBYTECODE='1', NODE_PATH=str(OUT / 'node-deps'))
    with log.open('w', encoding='utf-8') as stream:
        result = subprocess.run(command, cwd=SANDBOX, stdout=stream, stderr=subprocess.STDOUT, env=env)
    print(name, result.returncode, flush=True)
    return {'name':name, 'command':command, 'code':result.returncode}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--case', action='append', help='只重跑指定检查，保留其他检查结果')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    # 复用已安装的 Python Playwright 驱动，旧 Node 测试写死的外部 node_modules 在新机器上可能不存在。
    bridge = OUT / 'node-deps/playwright/index.js'
    bridge.parent.mkdir(parents=True, exist_ok=True)
    driver = Path(playwright.__file__).parent / 'driver/package'
    bridge.write_text('module.exports=require(' + json.dumps(str(driver)) + ');\n', encoding='utf-8')
    paths = subprocess.check_output(['git', 'ls-files', '-z', '--cached', '--others', '--exclude-standard'], cwd=REPO).decode('utf-8').split('\0')
    for relative in set(paths) - {''}:
        source = REPO / relative
        if source.is_file():
            dest = SANDBOX / relative
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, dest)
    py = [sys.executable, '-B']
    results = []
    for name, command in [('locked-build', py + ['tools/dev/full/locked_build.py','data','check']),
                          ('p5-locked-build', py + ['第五部/tools/dev/locked_build.py','data','check'])]:
        if not args.case or name in args.case:
            results.append(run(name, command))
    cases = [
        ('contract',py+['tools/dev/full/test_asset_contract.py','--out','tools/_playtest/ci-contract.json']),
        ('load',py+['tools/dev/p6/test_load.py','--both']),
        ('combat',py+['tools/dev/p5/test_combat.py']),
        ('hit-reactions',py+['tools/dev/full/test_hit_reactions.py']),
        ('specials',py+['tools/dev/p5/test_specials.py','--out','tools/_playtest/ci-specials']),
        ('special-visuals',py+['tools/dev/p5/test_special_visuals.py','--out','tools/_playtest/ci-visuals']),
        ('demo',py+['tools/dev/full/test_demo.py','--out','tools/_playtest/ci-demo']),
        ('touch',py+['tools/dev/full/test_touch_layout.py','--out','tools/_playtest/ci-touch']),
        ('p5-regression',['node','第五部/tools/dev/p5_regression.js']),
        ('pixel-cutins',py+['第五部/游戏/tools/test_pixel_cutins.py']),
        ('cutin-packaging',py+['第五部/游戏/tools/test_cutin_packaging.py']),
        ('p5-ch1',['node','第五部/tools/dev/p5_play.js','--chapter','ch1']),
        ('p5-final',['node','第五部/tools/dev/p5_play.js','--chapter','final']),
    ]
    # 浏览器控制台和图像测试各自启动独立进程；限制并发以免争抢本机资源。
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:
        futures = [pool.submit(run, name, command) for name, command in cases if not args.case or name in args.case]
        results.extend(future.result() for future in concurrent.futures.as_completed(futures))
    if args.case and (OUT / 'report.json').exists():
        previous = json.loads((OUT / 'report.json').read_text(encoding='utf-8'))
        results.extend(item for item in previous if item['name'] not in {r['name'] for r in results})
    (OUT / 'report.json').write_text(json.dumps(results, ensure_ascii=False, indent=2), encoding='utf-8')
    return int(any(item['code'] for item in results))


if __name__ == '__main__':
    sys.exit(main())
