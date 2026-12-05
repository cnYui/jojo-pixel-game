"""按现有入口记录三部回归，隔离临时目录以免污染共享工作区。"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import json
import os
from pathlib import Path
import subprocess
import sys
import time
from urllib.parse import urlsplit
import functools
import http.server
import threading

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / 'tools/_playtest/fix35/regression'
OUT.mkdir(parents=True, exist_ok=True)
TEMP = OUT / 'temp'
TEMP.mkdir(exist_ok=True)
ENV = dict(os.environ, PYTHONUTF8='1', PYTHONDONTWRITEBYTECODE='1',
           TEMP=str(TEMP), TMP=str(TEMP),
           NODE_PATH=os.environ.get('NODE_PATH',str(ROOT / 'tools/_playtest/node/node_modules')))


def run(item):
    name, command = item
    started = time.monotonic()
    print('开始', name, flush=True)
    with (OUT / (name + '.log')).open('w', encoding='utf-8') as log:
        child = subprocess.run(command, cwd=ROOT, env=ENV, stdout=log, stderr=subprocess.STDOUT)
    row = dict(name=name, command=command, code=child.returncode,
               seconds=round(time.monotonic()-started, 2), log=str(OUT / (name+'.log')))
    (OUT / (name+'.json')).write_text(json.dumps(row, ensure_ascii=False, indent=2), 'utf-8')
    print('结束', name, child.returncode, row['seconds'], flush=True)
    return row


def main():
    p = argparse.ArgumentParser()
    p.add_argument('suite', choices=['p3-routes', 'p4-routes', 'p4-modes', 'p5', 'core', 'art'])
    p.add_argument('--part', choices=['3','4','5'], action='append', help='只运行所选部，避免写入其他工人的目录')
    args = p.parse_args()
    py = [sys.executable, '-B']
    commands = []
    workers = 1
    server = None
    if args.suite == 'p4-modes':
        storage=ROOT/'第四部/tools/dev/_out/final1205/final/route-storage.json'
        origin=json.loads(storage.read_text('utf-8'))['origins'][0]['origin']
        class Handler(http.server.SimpleHTTPRequestHandler):
            def log_message(self,*args):
                pass
            def do_GET(self):
                if self.path=='/favicon.ico':
                    self.send_response(204); self.end_headers()
                else:
                    super().do_GET()
            def copyfile(self, source, output):
                try:
                    super().copyfile(source,output)
                except ConnectionError:
                    pass
        server=http.server.ThreadingHTTPServer(('127.0.0.1',urlsplit(origin).port),
            functools.partial(Handler,directory=ROOT/'第四部/游戏'))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        commands=[('p4-modes',['node','第四部/tools/dev/p4_logic_smoke.js','--url',origin+'/',
                    '--storage',str(storage),'--out','第四部/tools/dev/_out/final1205/modes']),
                  ('p4-trial',['node','第四部/tools/dev/p4_play.js','--keyboard','--trial',
                    '--url',origin+'/','--storage',str(storage),'--out','第四部/tools/dev/_out/final1205/trial','--no-shots'])]
    elif args.suite == 'p3-routes':
        workers = 2
        for chapter in ['prologue']+[f'ch{i}' for i in range(1, 12)]+['final']:
            script = ('test_prologue' if chapter == 'prologue' else 'test_ch1' if chapter == 'ch1'
                      else 'test_mid_early' if chapter in ['ch2','ch3'] else 'test_late_routes'
                      if chapter in ['ch10','ch11','final'] else 'playtest_mid')
            commands.append(('p3-'+chapter, py+[f'tools/dev/full/{script}.py', chapter,
                '--timeout', '1200', '--out', f'tools/_playtest/final1205/{chapter}']))
    elif args.suite == 'p4-routes':
        for chapter in ['prologue']+[f'ch{i}' for i in range(1,12)]+['final']:
            commands.append(('p4-'+chapter, ['node','第四部/tools/dev/p4_play.js','--keyboard',
                '--out',f'第四部/tools/dev/_out/final1205/{chapter}','--read','0.15',
                '--max-min','45','--no-shots']+([] if chapter=='prologue' else ['--chapter',chapter])))
    elif args.suite == 'p5':
        commands = [('p5-build',py+['第五部/tools/dev/locked_build.py','data','check']),
                    ('p5-regression',['node','第五部/tools/dev/p5_regression.js']),
                    ('p5-smoke',['node','第五部/tools/dev/p5_smoke.js']),
                    ('p5-campaign',['node','第五部/tools/dev/p5_play.js','--extended','--out','第五部/tools/dev/_out/final1205/campaign'])]
    elif args.suite == 'core':
        commands = [('p3-contract',py+['tools/dev/full/test_asset_contract.py','--out',str(OUT/'p3-contract-report.json')]),
                    ('p3-combat',py+['tools/dev/p5/test_combat.py','--out','tools/dev/p5/_out/final1205/combat']),
                    ('p3-specials',py+['tools/dev/p5/test_specials.py','--out','tools/dev/p5/_out/final1205/specials']),
                    ('p3-special-visuals',py+['tools/dev/p5/test_special_visuals.py','--out','tools/dev/p5/_out/final1205/visuals']),
                    ('p3-touch',py+['tools/dev/full/test_touch_layout.py','--out','tools/_playtest/final1205/touch']),
                    ('p4-build',py+['第四部/tools/build_p4.py','--no-font']),
                    ('p4-kit',['node','第四部/tools/dev/p4_kit_smoke.js','--out','第四部/tools/dev/_out/final1205/kit']),
                    ('p4-rush',['node','第四部/tools/dev/p4_rush_loop.js','--out','第四部/tools/dev/_out/final1205/rush'])]
    else:
        commands = [('p4-art-check',py+['第四部/tools/art2/build_body_action_remaster.py','--check']),
                    ('p4-art-tests',py+['第四部/tools/art2/test_q_char_overrides.py']),
                    ('p4-art-contract',py+['第四部/tools/art2/check_q_char_assets.py','--baseline','230b987','--out','第四部/tools/dev/_out/final1205/q-contract']),
                    ('p4-art-review',['node','第四部/tools/dev/p4_action_art_review.cjs','第四部/tools/dev/_out/final1205/q-frames']),
                    ('p4-stands',['node','第四部/tools/dev/p4_legacy_stands.cjs','第四部/tools/dev/_out/final1205/stands'])]
    if args.part:
        commands = [(name,command) for name,command in commands if name[:2] in {'p'+part for part in args.part}]
    with ThreadPoolExecutor(max_workers=workers) as pool:
        results = list(pool.map(run, commands))
    (OUT/(args.suite+'.json')).write_text(json.dumps(results, ensure_ascii=False, indent=2),'utf-8')
    if server:
        server.shutdown(); server.server_close()
    return int(any(r['code'] for r in results))


if __name__ == '__main__':
    sys.exit(main())
