"""离线验证爱奇艺净化、误报边界与真实源码；直接用 python -B 运行。"""
from __future__ import annotations

from html.parser import HTMLParser
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import unittest
from unittest.mock import patch

import iqiyi_sanitize as sanitize


ROOT = Path(__file__).resolve().parents[2]
P7 = ROOT / '第七部/游戏'
P4 = ROOT / '第四部/游戏'
P5 = ROOT / '第五部/游戏'
NODE = shutil.which('node')
ESBUILD = os.environ.get('ESBUILD_BINARY_PATH') or shutil.which('esbuild')
if ESBUILD and not Path(ESBUILD).is_file():
    ESBUILD = shutil.which(ESBUILD)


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
            ('GAME_DATA 没加载', '数据没加载'),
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
        self.assertIn("new Error('数据没加载')", source)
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
                    self.assertEqual(bool(audit(cleaned, '.json')), '$' in cleaned)

    def test_audit_rejects_sensitive_wording(self):
        """门禁覆盖字面量、转义金额及大写标识紧接中文。"""
        examples = (
            'GAME_DATA 没加载', 'GAME_DATA没加载', 'GAME 未加载',
            'GAME2_STATE\t资源缺失', 'GAME$STATE资源缺失', r'GAME_DATA \u6ca1加载',
            '¥', '￥', r'\u00a5', r'\u00A5', r'\uffe5', r'\uFFE5',
            '人民币', '美元', '现金', r'\u73b0\u91d1', '日元', '大钞', r'\u65e5\u5143',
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

    def test_audit_rejects_non_currency_dollars(self):
        """最终包门禁禁止所有美元字符，不能沿用金额白名单。"""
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
        )
        for text in examples:
            with self.subTest(text=text):
                for suffix in ('.js', '.html', '.json', '.css', '.txt'):
                    self.assertTrue(audit(text, suffix))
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

    @unittest.skipUnless(ESBUILD, '未安装 esbuild，跳过源码降级集成测试')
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
        files = sanitize.strip_dollar_signs(files, ESBUILD)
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
        cleaned = sanitize.remove_dollar_glyphs(cleaned)
        self.assertEqual(audit(cleaned), [])
        self.check_js(name, cleaned)
        original = (P4 / 'data/data_meta.js').read_text('utf-8')
        meta = json.loads(original.split('=', 1)[1].strip().removesuffix(';'))
        sanitize.sanitize_meta(meta)
        self.assertTrue(any('¥' in spec.get('glyphs', {}) for spec in meta['font'].values()))
        source = 'window.GAME_DATA=' + json.dumps(meta, ensure_ascii=False) + ';'
        cleaned = sanitize.apply_text_replacements(sanitize.sanitize_source_file('data/data_meta.js', source, 'p4'))
        cleaned = sanitize.remove_dollar_glyphs(cleaned)
        actual = json.loads(cleaned.split('=', 1)[1].removesuffix(';'), object_pairs_hook=no_duplicate_keys)
        for key, spec in meta['font'].items():
            self.assertEqual(actual['font'][key]['glyphs'],
                             {k: v for k, v in spec['glyphs'].items() if k not in ('¥', '￥', '$')})
        self.assertEqual(audit(cleaned), [])
        self.check_js('data/data_meta.js', cleaned)
        print('第四部第六章及真实字库：审计为空、JSON 无重复键；'
              + ('node --check 通过' if NODE else '未安装 node，跳过语法检查'), flush=True)


class P4StoryTests(unittest.TestCase):
    def story_files(self, *, escaped_first=False, omit=()):
        entries = []
        for index, (old, _revised) in enumerate(sanitize.P4_STORY_REPLACEMENTS):
            if index in omit:
                continue
            if escaped_first and index == 0:
                old = ''.join(r'\u%04x' % ord(char) for char in old)
            entries.append(old)
        entries.append('余词：彩票、汇票、¥。')
        return {'game-008.js': '\n'.join(entries).encode('utf-8')}

    def test_story_replacements_and_input_is_unchanged(self):
        files = self.story_files()
        files['game-001.js'] = b"const glyphs={'\xc2\xa5':[0,0,4]};"
        original = dict(files)
        cleaned = sanitize.replace_p4_story(files)
        self.assertIsNot(cleaned, files)
        self.assertEqual(files, original)
        self.assertEqual(cleaned['game-001.js'], original['game-001.js'])
        result = cleaned['game-008.js'].decode('utf-8')
        for _old, revised in sanitize.P4_STORY_REPLACEMENTS:
            self.assertIn(revised, result)
        self.assertIn('余词：幸运卡、领奖单、点数 。', result)
        self.assertEqual(sanitize.audit_p4_money_words({'game-008.js': cleaned['game-008.js']}), [])

    def test_missing_story_replacement_raises(self):
        with self.assertRaisesRegex(ValueError, '调查序章上学路的售货机.*实际 0 次'):
            sanitize.replace_p4_story(self.story_files(omit={0}))

    def test_duplicate_story_replacement_raises(self):
        files = self.story_files()
        files['extra.js'] = sanitize.P4_STORY_REPLACEMENTS[0][0].encode('utf-8')
        with self.assertRaisesRegex(ValueError, '调查序章上学路的售货机.*实际 2 次'):
            sanitize.replace_p4_story(files)

    def test_unicode_escaped_story_replacement(self):
        cleaned = sanitize.replace_p4_story(self.story_files(escaped_first=True))
        result = cleaned['game-008.js'].decode('utf-8')
        self.assertIn(sanitize.P4_STORY_REPLACEMENTS[0][1], result)
        self.assertNotIn(r'\u8c03\u67e5', result)

    def test_story_source_anchors_occur_once_without_line_comments(self):
        source = '\n'.join(
            re.sub(r'(?m)^[ \t]*//[^\r\n]*$', '', path.read_text('utf-8'))
            for path in (P4 / 'story').glob('*.js')
        )
        for old, _revised in sanitize.P4_STORY_REPLACEMENTS:
            with self.subTest(old=old):
                self.assertEqual(source.count(old), 1)

    def test_p4_money_word_audit(self):
        banned = ('块钱', '万块', '日元', '大钞', '彩票', '汇票', '硬币', '零钱',
                  '零花钱', '五百万', '现金', '¥', '￥')
        for word in banned:
            with self.subTest(word=word):
                failures = sanitize.audit_p4_money_words(
                    {'story.js': ('const text=' + json.dumps(word, ensure_ascii=False) + ';').encode('utf-8')}
                )
                self.assertTrue(any(word in failure for failure in failures), failures)
        escaped = r'const text="\u65e5\u5143";'
        self.assertTrue(sanitize.audit_p4_money_words({'story.js': escaped.encode('utf-8')}))
        clean = "const text='幸运卡和徽章';".encode('utf-8')
        self.assertEqual(sanitize.audit_p4_money_words({'story.js': clean}), [])


class DollarRewriteTests(unittest.TestCase):
    def rewrite(self, text):
        return sanitize.rewrite_js_dollars(text, sanitize.choose_dollar_placeholder([text]))

    def same_result(self, original, revised=None):
        if not NODE:
            self.skipTest('未安装 node，跳过执行结果比较')
        if revised is None:
            revised = self.rewrite(original)
        results = []
        for text in (original, revised):
            run = subprocess.run([NODE], input=text, encoding='utf-8', capture_output=True, timeout=30)
            self.assertEqual(run.returncode, 0, run.stderr)
            results.append(run.stdout)
        self.assertEqual(*results)
        self.assertNotIn('$', revised)
        self.assertIsNone(sanitize.DOLLAR_ESCAPE_RE.search(revised))

    def test_scanner_positions_and_context(self):
        source = (r'let $n=12; const s="escaped \" quote $"; /* $ */'
                  r'if ($n) /a[\/]$|b$/m.test(s); $n=$n/2;'
                  r'function f(){return /end$/;} if(s){} /z$/.test(s);'
                  r'const o={n:1}; o.n/2; // $')
        tokens = sanitize.scan_js(source)
        for token in tokens:
            self.assertEqual(source[token.start:token.end], token.value)
        self.assertEqual([t.value for t in tokens if t.kind == 'regex'],
                         [r'/a[\/]$|b$/m', '/end$/', '/z$/'])
        self.assertEqual(sum(t.kind == 'comment' for t in tokens), 2)
        self.assertEqual(sum(t.kind == 'op' and t.value == '/' for t in tokens), 2)
        self.assertTrue(any(t.kind == 'string' and '$' in t.value for t in tokens))

    def test_identifier_rename_and_collision(self):
        source = ('const _d_=50, _d1_=7; var $value=2;'
                  'function $add($arg){const obj={$key:$arg}; return obj.$key+$value;}'
                  'console.log(JSON.stringify([$add(3),_d_,_d1_]));')
        self.assertEqual(sanitize.choose_dollar_placeholder([source]), '_d2_')
        self.same_result(source)

    def test_scanner_keyword_properties_and_declarations(self):
        source = ('const o={if(){return 4}}; o.if() / 2;'
                  'async function f(){} /end$/.test("end");'
                  'class A{} /tail$/.test("tail");'
                  'const B=class {}; 4/2; const f2=function(){}; 4/2;')
        tokens = sanitize.scan_js(source)
        self.assertEqual([t.value for t in tokens if t.kind == 'regex'], ['/end$/', '/tail$/'])
        self.assertEqual(sum(t.kind == 'op' and t.value == '/' for t in tokens), 3)
        self.same_result(source + 'console.log("ok");')

    def test_unicode_identifier_collision(self):
        source = r'var \u005fd_=8; var \u0061$=3; console.log(\u0061$+\u005fd_);'
        self.assertEqual(sanitize.choose_dollar_placeholder([source]), '_d1_')
        self.same_result(source)

    def test_cross_file_names_and_quoted_collision(self):
        parts = ['var $shared=9; function $get(){return $shared;}',
                 'const obj={"_d_existing":1}; var _d1_=3; console.log($get()+_d1_);']
        placeholder = sanitize.choose_dollar_placeholder(parts)
        self.assertEqual(placeholder, '_d2_')
        self.same_result('\n'.join(parts),
                         '\n'.join(sanitize.rewrite_js_dollars(t, placeholder) for t in parts))
        for placeholder in ('0bad', '$', 'x-y', ''):
            with self.subTest(placeholder=placeholder), self.assertRaises(ValueError):
                sanitize.rewrite_js_dollars('var $a=1;', placeholder)

    def test_regex_rewrite_pure_python(self):
        self.assertEqual(sanitize.rewrite_regex_dollars(r'^(a$|b$)$'),
                         '^(a' + sanitize.END_ANCHOR + '|b' + sanitize.END_ANCHOR + ')' + sanitize.END_ANCHOR)
        self.assertEqual(sanitize.rewrite_regex_dollars('end$', 'gm'),
                         'end' + sanitize.MULTILINE_END_ANCHOR)
        for pattern in (r'[\$]', '[$]', r'\$', r'a\$|b$', 'a$b'):
            with self.subTest(pattern=pattern), self.assertRaises(ValueError):
                sanitize.rewrite_regex_dollars(pattern)

    def test_regex_literal_runtime_with_multiline(self):
        source = (r'const rules=[/a$/, /a$/m, /^(a$|b$)/gm, /a[\/]$/m, /\\$/];'
                  r'const samples=["a","ba","a\n","a\r","a\r\n","a\u2028","a\u2029","b\na","a/","\\"];'
                  r'console.log(JSON.stringify(rules.map(r=>samples.map(s=>{r.lastIndex=0;return r.exec(s)}))));')
        self.same_result(source)

    def test_regexp_constructor_strings(self):
        source = (r'const partTitleName="不灭钻石";'
                  r'const title=new RegExp("^"+partTitleName+"(像素剧场.*)$");'
                  r'const rules=[new RegExp("^a$","m"),RegExp("^a$|b$","g"),new RegExp("\\w+$")];'
                  r'console.log(JSON.stringify([title.exec("不灭钻石像素剧场作品"),'
                  r'...rules.map(r=>["a","a\n","b","ab","\n"].map(s=>{r.lastIndex=0;return r.exec(s)}))]));')
        revised = self.rewrite(source)
        self.assertIn('"(像素剧场.*)"', revised)
        self.assertIn(r'\\s', revised)
        self.same_result(source, revised)

    def test_regexp_dynamic_flags_fail(self):
        for source in ('new RegExp("a$", flags)', 'new RegExp(choose("a$"))'):
            with self.subTest(source=source), self.assertRaises(ValueError):
                self.rewrite(source)

    def test_rewritten_strings_keep_es2017_line_separators(self):
        for source in (r'new RegExp("\u2028$")', r'new RegExp("\u2029$","m")',
                       r's.replace(/(a)/,"$1\u2028\u2029")'):
            with self.subTest(source=source):
                revised = self.rewrite(source)
                self.assertNotIn('\u2028', revised)
                self.assertNotIn('\u2029', revised)
                self.assertNotIn('$', revised)

    def test_replace_callback_pure_python(self):
        cleaned = self.rewrite(r's.replace(/(a)(b)(c)/, "$1 $2/$3")')
        self.assertIn('(...m) => ', cleaned)
        self.assertIn('m[1]', cleaned)
        self.assertNotIn('$', cleaned)
        for source in ('s.replace(/a/,"$1")', 's.replace(/(a)/,"$&")', 's.replace(/(a)/,"$7")'):
            with self.subTest(source=source), self.assertRaises(ValueError):
                self.rewrite(source)

    def test_replace_callback_runtime(self):
        source = (r'const values=["继续游玩：第一章","成就 2 / 30","abc","b","a"];'
                  r'console.log(JSON.stringify(values.map(s=>['
                  r's.replace(/^(继续游玩|继续|重温)[：:（(].*$/, "$1")'
                  r'.replace(/^(成就)\s*(\d+)\s*\/\s*(\d+)$/, "$1 $2/$3"),'
                  r's.replace(/(a)(b)(c)/, "$1 $2/$3"),'
                  r's.replace(/(a)?(b)/g, "$1:$2"), s.replace(/(a)/,"$12")])));')
        self.same_result(source)

    def test_dollar_glyph_keys_and_string_boundary(self):
        for text, expected in (
            ('{"$":[0,0,6]}', '{}'),
            ('{$:[0,0,6],a:[1,0,6]}', '{a:[1,0,6]}'),
            ('{a:[1,0,6],$:[0,0,6]}', '{a:[1,0,6]}'),
            ('{a:[1,0,6],"$":[0,0,6],b:[2,0,6]}', '{a:[1,0,6],b:[2,0,6]}'),
            ('{$:[0,0,6],"$":[0,0,6]}', '{}'),
            (r'{"\"":[0,0,6],"$":[0,0,6]}', r'{"\"":[0,0,6]}'),
        ):
            with self.subTest(text=text):
                self.assertEqual(sanitize.remove_dollar_glyphs(text), expected)
                self.assertEqual(self.rewrite(text), expected)
        source = 'const example=\'{"$":[0,0,6]}\';'
        self.assertEqual(sanitize.remove_dollar_glyphs(source), source)
        self.same_result('const glyphs={$:[0,0,6],a:[1,0,6]}; console.log(glyphs.a);')

    def test_platform_bridge_name_is_kept(self):
        """桥接名由客户端注入，改名后广告永远不可用；只有接入文件能保留它。"""
        bridge = b'const ok=Boolean(window.__$$$_qy_native_bridge_||window.webkit?.messageHandlers?.__$$$_qy_native_bridge_);'
        for name in ('iq_ad.js', 'engine/iq_ad.js'):
            with self.subTest(name=name):
                files = {name: bridge, 'main.js': b'const a=1;'}
                self.assertEqual(sanitize.strip_dollar_signs(files, None), files)
                self.assertEqual(sanitize.audit_iqiyi_zip_clean(files), [])
                for extra in (b'const $=1;', b'const s="$7";', b'const t="x__$$$_qy_native_bridge_";'):
                    bad = {name: bridge + extra}
                    self.assertTrue(sanitize.audit_iqiyi_zip_clean(bad))
                    with self.assertRaisesRegex(ValueError, '桥接名外'):
                        sanitize.strip_dollar_signs(bad, None)
        with self.assertRaisesRegex(ValueError, '只能放在'):
            sanitize.strip_dollar_signs({'main.js': bridge}, None)
        self.assertTrue(sanitize.audit_iqiyi_zip_clean({'main.js': bridge}))

    def test_unknown_dollar_strings_raise_with_context(self):
        for value in ('界面 $7', '前缀$后缀', '__$$$_qy_native_bridge_', '(像素剧场.*)$'):
            source = 'const before=1; const label=' + json.dumps(value, ensure_ascii=False) + ';'
            with self.subTest(value=value), self.assertRaisesRegex(ValueError, '未知字符串.*位置.*const'):
                self.rewrite(source)
        self.assertNotIn('$', self.rewrite('// $只是说明\nconst value=1; /* $ */'))

    def test_yen_dialogue_and_full_source_context(self):
        examples = {
            '乔瑟夫掏出一张一万日元的大钞。': '乔瑟夫掏出一张一万块的整钱。',
            '好的，这一款三千日元。': '好的，这一款三千块钱。',
            '捡了一年，存了五万多日元呢。': '捡了一年，存了五万多块钱呢。',
            '赌博？我对钱没兴趣。不过——': '比骰子？我对钱没兴趣。不过——',
            '大钞': '整钱',
        }
        for before, after in examples.items():
            for escaped in (False, True):
                with self.subTest(before=before, escaped=escaped):
                    actual = sanitize.apply_text_replacements(json.dumps(before, ensure_ascii=escaped))
                    self.assertEqual(json.loads(actual), after)
                    self.assertEqual(audit(actual), [])
        hits = 0
        for path in (P4 / 'story').glob('*.js'):
            source = path.read_text('utf-8')
            hits += source.count('日元')
            cleaned = sanitize.apply_text_replacements(source)
            self.assertNotIn('日元', cleaned, str(path))
            self.assertNotIn('大钞', cleaned, str(path))
            self.assertNotIn('赌博？', cleaned, str(path))
        self.assertGreater(hits, 20)

    def test_strip_unchanged_bytes_and_non_js_failures(self):
        files = {'plain.js': b'const a=1;\r\n', 'style.css': b'body{}', 'asset.bin': b'$'}
        with patch.object(sanitize, '_esbuild_dollar_js', side_effect=AssertionError('不得编译未改动文件')):
            cleaned = sanitize.strip_dollar_signs(files, None)
        self.assertIsNot(cleaned, files)
        for name in files:
            self.assertIs(cleaned[name], files[name])
        for suffix in ('.html', '.css', '.json', '.txt'):
            for text in ('$', r'\u0024', r'\x24', r'\u0024'.upper()):
                with self.subTest(suffix=suffix, text=text), self.assertRaises(ValueError):
                    sanitize.strip_dollar_signs({'entry' + suffix: text.encode()}, None)
        for escaped in (r'\u0024', r'\x24'):
            with self.subTest(escaped=escaped), self.assertRaises(ValueError):
                sanitize.strip_dollar_signs({'entry.js': ('let s="' + escaped + '";').encode()}, None)

    @unittest.skipUnless(NODE, '未安装 node，跳过字体回退执行测试')
    def test_new_dialogue_characters_use_system_font(self):
        source = sanitize.patch_font_engine_js((ROOT / 'engine/shared/font.js').read_text('utf-8'))
        before = (
            'const window={G:{D:{font:{"12":{lh:13,asc:11,glyphs:{"块":[0,0,11]}}},jpWords:{}},'
            'ready:()=>false,image:()=>{throw Error("不应加载已移除图集")}}};'
        )
        after = (
            'const f=new window.G.Font(12), calls=[];'
            'const canvas={fillText:(ch,x,y)=>calls.push([ch,x,y])};'
            'f.raw(canvas,"块整骰",0,0,"black");'
            'console.log(JSON.stringify({calls,width:f.width("块整骰"),font:canvas.font}));'
        )
        result = subprocess.run([NODE], input=before + source + after, encoding='utf-8',
                                capture_output=True, timeout=30)
        self.assertEqual(result.returncode, 0, result.stderr)
        actual = json.loads(result.stdout)
        self.assertEqual(actual['calls'], [['块', 0, 0], ['整', 11, 0], ['骰', 23, 0]])
        self.assertEqual(actual['width'], 35)
        self.assertIn('SimSun', actual['font'])
        self.assertIn('Microsoft YaHei', actual['font'])

    def test_esbuild_flags_preserve_top_level(self):
        self.assertTrue(sanitize._is_minified_js('var $a=1;'))
        self.assertFalse(sanitize._is_minified_js('var $a = 1;\nconsole.log($a);\n'))
        def fake_run(args, **kwargs):
            self.assertIn('--target=chrome61,es2017', args)
            self.assertIn('--supported:template-literal=false', args)
            for flag in ('--charset=utf8', '--legal-comments=none', '--log-level=error'):
                self.assertIn(flag, args)
            self.assertFalse(any(arg.startswith(('--format', '--minify-identifiers', '--bundle')) for arg in args))
            return subprocess.CompletedProcess(args, 0, kwargs['input'], b'')
        with patch.object(sanitize.subprocess, 'run', side_effect=fake_run) as run:
            sanitize._esbuild_dollar_js(b'var $=1;', 'esbuild', minified=True)
            self.assertIn('--minify-whitespace', run.call_args.args[0])
            sanitize._esbuild_dollar_js(b'var $=1;', 'esbuild', minified=False)
            self.assertNotIn('--minify-whitespace', run.call_args.args[0])

    @unittest.skipUnless(ESBUILD, '未安装 esbuild，跳过模板降级集成测试')
    def test_template_lowering_and_global_scope(self):
        source = ('var $global=4;\nfunction $label(o) {\n'
                  ' return [第(o), ' + chr(96) + '还剩 ' + chr(36) + '{o.left} 天' + chr(96) + '];\n}\n'
                  'function 第(o) {return ' + chr(96) + '第' + chr(36) + '{o.day}天' + chr(96) + ';}\n')
        files = {'one.js': source.encode(), 'two.js': b'console.log(JSON.stringify($label({day:$global,left:2})));',
                 'plain.js': b'var _d_=1;'}
        actual = sanitize.strip_dollar_signs(files, ESBUILD)
        self.assertIs(actual['plain.js'], files['plain.js'])
        self.assertNotIn(chr(96), actual['one.js'].decode())
        self.assertIn('var _d1_global', actual['one.js'].decode())
        self.assertNotIn('(()', actual['one.js'].decode())
        self.same_result('\n'.join(b.decode() for b in files.values()),
                         '\n'.join(b.decode() for b in actual.values()))

    @unittest.skipUnless(ESBUILD, '未安装 esbuild，跳过最终语法门禁测试')
    def test_changed_files_get_final_parse(self):
        with patch.object(sanitize, '_esbuild_dollar_js', wraps=sanitize._esbuild_dollar_js) as compile_js:
            sanitize.strip_dollar_signs({'a.js': b'var $a=1;'}, ESBUILD)
            self.assertEqual(compile_js.call_count, 2)
        with patch.object(sanitize, 'rewrite_js_dollars', return_value='const = ;'):
            with self.assertRaisesRegex(ValueError, 'esbuild'):
                sanitize.strip_dollar_signs({'a.js': b'var $a=1;'}, ESBUILD)


if __name__ == '__main__':
    unittest.main(verbosity=2)
