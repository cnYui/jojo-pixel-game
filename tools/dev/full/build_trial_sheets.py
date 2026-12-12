"""将确认后的角色动作和两名试玩对手打包。加 --cutins 时用 ImageMagick 同步打包对战图和必杀图。"""
import base64
import json
import subprocess
from argparse import ArgumentParser
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
RIG = Path(__file__).with_name('trial_rig.js')


def pack_cutins(assets, part):
    """第七部已有对手立绘。前两部的试玩对手沿用待机首帧。"""
    for prefix in ('', 'foe-'):
        cut = assets / (prefix + 'cut.png')
        vs = assets / (prefix + 'vs.png')
        if prefix and part != '第七部':
            foe = 'ghoul' if part == '第一部' else 'boxer'
            subprocess.run([
                'magick', assets / f'trial-{foe}.png', '-crop', '40x36+0+0', '+repage',
                '-trim', '+repage', '-filter', 'point', '-resize', '186x154', cut,
            ], check=True)
        else:
            source = assets / ('rival.png' if prefix else 'hero.png')
            subprocess.run([
                'magick', source, '-trim', '+repage', '-gravity', 'North',
                '-crop', '100%x58%+0+0', '+repage', '-resize', '186x154', '-colors', '96', cut,
            ], check=True)
        subprocess.run(['magick', cut, '-filter', 'point', '-resize', '128x128', vs], check=True)


def pack(browser, part, cutins=False):
    game = ROOT / part / '游戏'
    assets = game / 'assets'
    page = browser.new_page()
    page.add_script_tag(path=str(game / 'src/chapter.js'))
    page.add_script_tag(path=str(RIG))
    portrait = (assets / 'hero.png').read_bytes()
    urls = {'portrait': 'data:image/png;base64,'+base64.b64encode(portrait).decode()}
    sheets = page.evaluate("async images => trialSheet(images)", urls)
    for name, data in sheets.pop('out').items():
        (assets / ('trial-'+name+'.png')).write_bytes(base64.b64decode(data.split(',')[1]))
    (game / 'src/frames.js').write_text('// 横版战斗动作帧表。\nwindow.TRIAL_FRAMES = '+json.dumps(sheets,indent=2)+';\n', encoding='utf-8')
    if cutins:
        pack_cutins(assets, part)
    print(part, sheets['cell'], sheets['pivot'])
    page.close()


if __name__ == '__main__':
    parser = ArgumentParser(description=__doc__)
    parser.add_argument('--cutins', action='store_true', help='同时生成对战和必杀切入图')
    args = parser.parse_args()
    subprocess.run(['node', RIG.with_name('pose_sheets.mjs')], cwd=ROOT, check=True)
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        for part in ['第一部','第二部','第七部']:
            pack(b, part, args.cutins)
        b.close()
