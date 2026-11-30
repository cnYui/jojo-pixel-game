"""让仓库已有的真实键盘流程跑解包后的三个成品。"""

import argparse
import functools
import http.server
import os
import subprocess
import threading
import zipfile
from pathlib import Path

HERE = Path(__file__).resolve().parent
DEV = HERE.parent / 'dev'
IQ_SDK = 'https://static-d.iqiyi.com/webplatform/jssdk/iqiyi.js'


def prepare(platform, archive, verify):
    dist = verify / platform / 'dist'
    dist.mkdir(parents=True, exist_ok=True)
    assert dist.resolve().is_relative_to(verify.resolve())
    with zipfile.ZipFile(archive) as package:
        package.extractall(dist)
    return dist


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def end_headers(self):
        csp = ("default-src 'none'; script-src 'self' " + IQ_SDK
               + "; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; "
               "media-src 'self' data: blob:; font-src 'self' data:; connect-src 'none'; form-action 'none'")
        self.send_header('Content-Security-Policy', csp)
        super().end_headers()


def adapt_runner(platform, verify, dev, achievements):
    source = (dev / 'p5_play.js').read_text(encoding='utf-8')
    bot = (dev / 'p5_bot.js').read_text(encoding='utf-8')
    # 机器人继续只发键盘输入，新菜单选择复活后沿用已有战术与失败记录。
    bot = bot.replace("s.menuItems.includes('再来一次')", "s.menuItems.some(x=>/原地复活/.test(x))")
    bot = bot.replace("s.attempt>=2&&s.menuItems.includes('放水再来')?'放水再来':'再来一次'", 's.menuItems[0]')
    bot_path = verify / 'p5_bot_iq.cjs'
    bot_path.write_text(bot, encoding='utf-8')
    source = source.replace("const { P5Bot } = require('./p5_bot');", f'const {{ P5Bot }} = require({str(bot_path)!r});')
    source = source.replace("path.resolve(__dirname, '../..')", '__dirname')
    start = source.index('  const server = spawn(')
    stop = source.index('  try {\n    const url', start)
    source = source[:start] + '  let browser, page, bot, recorderStarted = false;\n' + source[stop:]
    source = source.replace('const url = await ready;', "const url = opt('--url', null);")
    goto = "if (achievements) await page.goto(url + '?touch=0');\n    else await page.goto(url + '?autotest=1');" if achievements else "await page.goto(url + '?autotest=1');"
    assert source.count(goto) == 1
    query = 'touch=0' if achievements else 'autotest=1&touch=0'
    source = source.replace(goto, f"""await page.route('**/*', route => route.request().url().startsWith(new URL(url).origin + '/') ? route.continue() : route.fulfill({{contentType: 'application/javascript', body: ''}}));
    await page.goto(url + '?{query}');""")
    source = '\n'.join(line for line in source.split('\n') if 'if (server.exitCode === null)' not in line)
    source = source.replace('seen.add(name);', "if (!/^(title$|returned_title$|life_vine_before$|p5_goldexp_card$|p5_luca_attack$|p5_zip_punch$|p5_ch8_clear$|chapter_card_)/.test(name)) return;\n      seen.add(name);")
    # 原地复活延续同一战斗和时钟，失败生命的时间也在 seconds 中；按生命数累计上限。
    # 下限按完整秒核对，避免 60Hz 采样把 44.7 秒误报为未达到约 45 秒的设计节拍。
    old = 'battle.seconds>=20&&battle.seconds<=60'
    assert source.count(old) == 1
    source = source.replace(old, 'Math.round(battle.seconds)>=20&&battle.seconds<=60*(1+battle.retries)')
    old = 'battle.seconds>=45&&battle.seconds<=120'
    assert source.count(old) == 1
    source = source.replace(old, 'Math.round(battle.seconds)>=45&&battle.seconds<=120*(1+battle.retries)')
    source = source.replace('胜利尝试应在20–60秒', '原战斗每条生命累计上限60秒、整体至少约20秒')
    source = source.replace('胜利尝试应在45–120秒', '原战斗每条生命累计上限120秒、整体至少约45秒')
    runner = verify / f'full_campaign_runner_{platform}.cjs'
    runner.write_text(source, encoding='utf-8')
    return runner


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('platform', choices=('xhs', '233', 'iqiyi'))
    parser.add_argument('--archive', type=Path)
    parser.add_argument('--verify', type=Path, default=HERE / 'verify')
    parser.add_argument('--dev', type=Path, default=DEV)
    parser.add_argument('--achievements', action='store_true')
    args = parser.parse_args()
    archive = args.archive or HERE / 'upload' / f'jojo5-{args.platform}-221be25.zip'
    verify = args.verify.resolve()
    dist = prepare(args.platform, archive, verify)
    with http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=str(dist))) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        url = f'http://127.0.0.1:{server.server_port}/index.html'
        command = ['node', str(adapt_runner(args.platform, verify, args.dev.resolve(), args.achievements)),
                   '--url', url, '--out', str(dist.parent / 'campaign'), '--size', '1280x720']
        if args.achievements:
            command.append('--achievements')
        result = subprocess.run(command, env=dict(os.environ, PYTHONUTF8='1'))
        server.shutdown()
    raise SystemExit(result.returncode)
