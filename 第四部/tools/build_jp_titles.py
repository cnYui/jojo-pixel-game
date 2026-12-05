"""复用日文字库生成器，只更新第四部战斗标题，防止再次继承中文预制字图。"""
import importlib.util
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
spec = importlib.util.spec_from_file_location('jojo_jp_words', ROOT / 'tools/jp_words.py')
jp = importlib.util.module_from_spec(spec)
spec.loader.exec_module(jp)
TITLES = {
    'stand': 'スタンド',
    'jotaro_ts': '時は止まる',
    'jotaro_resume': '時は動き出す',
    'saiki': '再起不能',
}
SPECIALS = {
    'jotaro_ts': '時は止まる',
    'josuke': 'クレイジー・ダイヤモンド',
    'okuyasu': 'ザ・ハンド',
    'koichi': 'エコーズ',
    'koichi_act3': 'エコーズ ACT3 スリー・フリーズ',
    'photo8': 'ポラロイド撮影',
    'fin_okuyasu': 'ザ・ハンド',
}
SPECIALS = {
    'jotaro_ts': '時は止まる',
    'josuke': 'クレイジー・ダイヤモンド',
    'okuyasu': 'ザ・ハンド',
    'koichi': 'エコーズ',
    'koichi_act3': 'エコーズ ACT3 スリー・フリーズ',
    'photo8': 'ポラロイド撮影',
    'fin_okuyasu': 'ザ・ハンド',
}


def build():
    jp.TITLES = TITLES
    jp.EXTRA = [*jp.EXTRA, *TITLES.values(), *SPECIALS.values()]
    jp.build(ROOT / '第四部/游戏', Path('C:/Windows/Fonts/BIZ-UDGothicB.ttc'))
    path = ROOT / '第四部/游戏/data/jp_words.js'
    content = path.read_text('utf-8')
    import json
    value = json.dumps(SPECIALS, ensure_ascii=False, separators=(',', ':'))
    content = content.replace('})();',
        f'const p4Specials={value};Object.keys(p4Specials).forEach(k=>D.ui.specials[k]=D.ui.sfx[p4Specials[k]]);\n}})();')
    path.write_text(content, 'utf-8')


if __name__ == '__main__':
    build()
