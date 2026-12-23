"""离线验证爱奇艺净化、误报边界与真实源码；直接用 python -B 运行。"""
from __future__ import annotations

from html.parser import HTMLParser
import json
from pathlib import Path
import shutil
import subprocess
import unittest

import iqiyi_sanitize as sanitize


ROOT = Path(__file__).resolve().parents[2]
P7 = ROOT / '第七部/游戏'
P4 = ROOT / '第四部/游戏'
P5 = ROOT / '第五部/游戏'
NODE = shutil.which('node')


class Scripts(HTMLParser):
    """读取入口的全部脚本，避免漏掉目录外的共用文件和内联代码。"""

    def __init__(self):
        super().__init__()
        self.sources = []
        self.inline = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            src = dict(attrs).get('src')
            if src:
                self.sources.append(src)
            else:
                self.current = []

    def handle_data(self, data):
        if self.current is not None:
            self.current.append(data)

    def handle_endtag(self, tag):
        if tag == 'script' and self.current is not None:
            self.inline.append(''.join(self.current))
            self.current = None


def no_duplicate_keys(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise AssertionError('JSON 出现重复键：' + key)
        result[key] = value
    return result


def audit(text, suffix='.js'):
    return sanitize.audit_iqiyi_zip_clean({'检查' + suffix: text.encode('utf-8')})


class SanitizeTests(unittest.TestCase):
    def check_js(self, name, text):
        if NODE:
            # 从标准输入检查，既不改原文件，也不在工作树留下临时构建产物。
            result = subprocess.run([NODE, '--check'], input=text, encoding='utf-8',
                                    capture_output=True, cwd=ROOT, timeout=30)
            self.assertEqual(result.returncode, 0, name + '\n' + result.stderr)

    def test_shared_error_and_text_replacements(self):
        """旧包报错、奖金和两种货币符号都能被兜底。"""
        pairs = (
            ('GAME_DATA 没加载', '资源数据没加载'),
            ('奖金高达五千万美元', '奖金丰厚'),
            ('￥', '零钱 '), ('¥', '零钱 '),
        )
        for old, new in pairs:
            for original in (json.dumps(old, ensure_ascii=False), json.dumps(old, ensure_ascii=True),
                             '"' + ''.join(r'\u%04x' % ord(ch) for ch in old) + '"'):
                with self.subTest(original=original):
                    result = sanitize.apply_text_replacements(original)
                    self.assertEqual(json.loads(result), new)
                    self.assertEqual(audit(result, '.json'), [])
        source = (ROOT / 'engine/shared/res.js').read_text('utf-8')
        self.assertIn("new Error('资源数据没加载')", source)
        self.assertNotIn('GAME_DATA 没加载', source)
        self.check_js('engine/shared/res.js', source)

    def test_currency_glyph_keys(self):
        """移除字形时保留 JSON 结构，已有零钱键也不能被覆盖。"""
        for keys in (('¥',), ('￥', '¥'), ('a', '¥'), ('¥', 'a'),
                     ('a', '¥', '￥', 'b'), ('零钱 ', '¥', '￥', '$')):
            for escaped in (False, True):
                with self.subTest(keys=keys, escaped=escaped):
                    original = {key: [n, 0, 6] for n, key in enumerate(keys)}
                    text = json.dumps(original, ensure_ascii=escaped)
                    cleaned = sanitize.apply_text_replacements(text)
                    actual = json.loads(cleaned, object_pairs_hook=no_duplicate_keys)
                    self.assertEqual(actual, {k: v for k, v in original.items() if k not in ('¥', '￥')})
                    self.assertEqual(audit(cleaned, '.json'), [])

    def test_audit_rejects_sensitive_wording(self):
        """门禁覆盖字面量、转义金额及大写标识紧接中文。"""
        examples = (
            'GAME_DATA 没加载', 'GAME_DATA没加载', 'GAME 未加载',
            'GAME2_STATE\t资源缺失', 'GAME$STATE资源缺失', r'GAME_DATA \u6ca1加载',
            '¥', '￥', r'\u00a5', r'\u00A5', r'\uffe5', r'\uFFE5',
            '人民币', '美元', '现金', r'\u73b0\u91d1',
            '游戏', '监狱', '吸烟',
        )
        for text in examples:
            for suffix in ('.js', '.html', '.json', '.css', '.txt'):
                with self.subTest(text=text, suffix=suffix):
                    self.assertTrue(audit(text, suffix))

    def test_audit_rejects_currency_dollars(self):
        """所有界面中的金额前缀和金额常量都必须报错。"""
        examples = (
            "text('$ '+money)", 'text("$"+price)', "text('+$'+reward)",
            "text('旅费   $ '+money)", "text('$ 7')", "text('$4   ')",
            "text('带上盘缠   +$14')", "text('树给了 $'+n)",
            'const a="$1";', "const a='单价$12';", r'text("\u0024 7")',
            r'text("\x2414")', "s.replace(/x/, '$ 7')",
            '<script>text("$"+money)</script>',
        )
        for text in examples:
            with self.subTest(text=text):
                self.assertTrue(audit(text))

    def test_audit_allows_non_currency_dollars(self):
        """字形、正则、替换引用、模板插值及桥接名不能误报。"""
        examples = (
            '{"$": [52,0,6]}', '{"\\\"": [1,0,6], "$": [52,0,6]}',
            "new RegExp('^'+partTitleName+'(像素剧场.*)$')",
            "const pattern='(像素剧场.*)$'", 'const r=/["\']$7$/;',
            "a.replace(/^(成就).*$/, '$1')",
            'a.replace(/(a)(b)(c)/, "$1 $2/$3")',
            'a.replaceAll(new RegExp("(a)"), "$1")',
            'let $=2,$1=3;function f($){return $+$1}',
            'const key=`font/${id}/${size}`;',
            'window.__$$$_qy_native_bridge_={};',
            'const bridge="__$$$_qy_native_bridge_";',
            '// "$7" 只是注释\nconst a="旅费 7";',
            'const d=window.GAME_DATA;const s="GAME_DATA.ready";',
            'const s="game_data 没加载，允许日元";',
        )
        for text in examples:
            with self.subTest(text=text):
                self.assertEqual(audit(text), [])
                if not text.startswith('{'):
                    self.check_js('误报边界', text)

    def test_p7_names_newlines_and_exact_anchors(self):
        """不同收集器路径和换行均命中；源码少一处或多一处都立即失败。"""
        sentinels = '\nconst $=1;const r=/end$/;const t=`${$}`;const s="__$$$_qy_native_bridge_";\n'
        for name, replacements in sanitize.P7_SOURCE_REPLACEMENTS.items():
            source = (P7 / name).read_text('utf-8')
            expected = sanitize.sanitize_source_file(name, source, 'p7')
            for prefix in ('', '_root/', '_root/第七部/游戏/'):
                for newline in ('\n', '\r\n', '\r'):
                    supplied = (source + sentinels).replace('\n', newline)
                    for supplied_name in (prefix + name, (prefix + name).replace('/', '\\')):
                        with self.subTest(name=supplied_name, newline=repr(newline)):
                            self.assertEqual(sanitize.sanitize_source_file(supplied_name, supplied, 'p7'), expected + sentinels)
            for old, _ in replacements:
                with self.subTest(name=name, anchor=old):
                    self.assertEqual(source.count(old), 1)
                    with self.assertRaisesRegex(ValueError, '实际 0 次'):
                        sanitize.sanitize_source_file(name, source.replace(old, '', 1), 'p7')
                    with self.assertRaisesRegex(ValueError, '实际 2 次'):
                        sanitize.sanitize_source_file(name, source + '\n' + old, 'p7')
            # 同一源文件被其他部别复用时不能触发第七部界面的专用规则。
            for part in ('p4', 'p5'):
                self.assertEqual(sanitize.sanitize_source_file(name, source, part), sanitize.patch_menace_calls_js(source))

    def test_p7_copy_and_layout(self):
        """检查改后文案、数学题单位和相邻列之间预留的空间。"""
        tour = sanitize.sanitize_source_file('src/tour-ui.js', (P7 / 'src/tour-ui.js').read_text('utf-8'), 'p7')
        road = sanitize.sanitize_source_file('_root/第七部/游戏/src/ui/continental.js',
                                             (P7 / 'src/ui/continental.js').read_text('utf-8'), 'p7')
        for expected in ("'旅费 '+s.money", "'  旅费 '+r.money", "'已补充，旅费 −'+o.price",
                         "'旅费 '+o.price", "['赛段奖金','+'+history.reward]", "['剩余旅费',s.money]",
                         "cream,'left',245", "gold,'right',100", "c,'right',96"):
            self.assertIn(expected, tour)
        for expected in ("'带上盘缠   +14'", "'旅费 '+s.money", "'旅费4  '", "'旅费   '+s.money",
                         "'  旅费 '+price", "['7 枚','11 枚','16 枚']",
                         "'树给了 '+(cost+paid)+' 枚，用去 '+paid+' 枚，还应付多少枚？'",
                         "' 分     奖金 '+h.reward", "'     旅费 '+s.money", 'i===0?76:620'):
            self.assertIn(expected, road)
        self.assertLess(264 + 245, 619 - 100)
        self.assertLess(20 + 76, 104)
        self.assertLess(406 + 14 * 7, 611 - 96)

    def test_real_p7_entry_and_sources(self):
        """实读第七部入口、全部源码及目录外引用，再审计并检查语法。"""
        html = (P7 / 'index.html').read_text('utf-8')
        entry = Scripts()
        entry.feed(html)
        self.assertTrue(entry.inline)
        self.assertTrue(any(src.startswith('../../') for src in entry.sources))
        paths = {(P7 / src).resolve() for src in entry.sources}
        paths.update(path.resolve() for path in (P7 / 'src').rglob('*.js'))
        files = {'index.html': sanitize.apply_text_replacements(
            sanitize.sanitize_source_file('index.html', html, 'p7')).encode('utf-8')}
        for path in sorted(paths):
            self.assertTrue(path.is_relative_to(ROOT))
            text = path.read_text('utf-8')
            if path.is_relative_to(P7):
                name = path.relative_to(P7).as_posix()
            elif path.is_relative_to(P5):
                name = '_shared_p5/' + path.relative_to(P5).as_posix()
            else:
                name = '_root/' + path.relative_to(ROOT).as_posix()
            if path.name == 'data_meta.js':
                # 模拟已有打包顺序，先移除假名宽度和字库图，再做文本净化。
                meta = json.loads(text.split('=', 1)[1].strip().removesuffix(';'))
                text = 'window.GAME_DATA=' + json.dumps(sanitize.sanitize_meta(meta), ensure_ascii=False) + ';'
            cleaned = sanitize.apply_text_replacements(sanitize.sanitize_source_file(name, text, 'p7'))
            files[name] = cleaned.encode('utf-8')
            self.check_js(name, cleaned)
        for number, text in enumerate(entry.inline):
            name = f'inline-{number}.js'
            cleaned = sanitize.apply_text_replacements(sanitize.sanitize_source_file(name, text, 'p7'))
            files[name] = cleaned.encode('utf-8')
            self.check_js(name, cleaned)
        self.assertEqual(sanitize.audit_iqiyi_zip_clean(files), [])
        print(f'第七部真实源码：{len(paths)} 个脚本、{len(entry.inline)} 段内联，审计为空；'
              + ('node --check 通过' if NODE else '未安装 node，跳过语法检查'), flush=True)

    def test_real_p4_chapter_and_font(self):
        """第四部第六章用零钱保持剧情语境，真实字库也不能出现重复键。"""
        name = 'story/p4_ch6_fights_a.js'
        source = (P4 / name).read_text('utf-8')
        self.assertEqual(source.count('¥'), 4)
        cleaned = sanitize.apply_text_replacements(sanitize.sanitize_source_file(name, source, 'p4'))
        for expected in ("'时间到了……只捡到 零钱 '", "'+零钱 '", "'约 零钱 '", "'零钱 '"):
            self.assertIn(expected, cleaned)
        self.assertEqual(audit(cleaned), [])
        self.check_js(name, cleaned)
        original = (P4 / 'data/data_meta.js').read_text('utf-8')
        meta = json.loads(original.split('=', 1)[1].strip().removesuffix(';'))
        sanitize.sanitize_meta(meta)
        self.assertTrue(any('¥' in spec.get('glyphs', {}) for spec in meta['font'].values()))
        source = 'window.GAME_DATA=' + json.dumps(meta, ensure_ascii=False) + ';'
        cleaned = sanitize.apply_text_replacements(sanitize.sanitize_source_file('data/data_meta.js', source, 'p4'))
        actual = json.loads(cleaned.split('=', 1)[1].removesuffix(';'), object_pairs_hook=no_duplicate_keys)
        for key, spec in meta['font'].items():
            self.assertEqual(actual['font'][key]['glyphs'],
                             {k: v for k, v in spec['glyphs'].items() if k not in ('¥', '￥')})
        self.assertEqual(audit(cleaned), [])
        self.check_js('data/data_meta.js', cleaned)
        print('第四部第六章及真实字库：审计为空、JSON 无重复键；'
              + ('node --check 通过' if NODE else '未安装 node，跳过语法检查'), flush=True)


if __name__ == '__main__':
    unittest.main(verbosity=2)
