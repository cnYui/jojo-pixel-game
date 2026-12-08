"""核验小红书合并的执行语义、分包原路径与平台文件数边界。"""
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
import zipfile

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools/release'))
import audit_xhs_1208 as audit
import build_xhs_1208 as build


class BundleTests(unittest.TestCase):
    def test_strict_order_and_shared_globals(self):
        files = {
            'a.js': b'var shared=2;var log=[];log.push((function(){return this===undefined})()); // tail',
            'b.js': b'(function(){shared+=3})();log.push(shared);',
            'c.js': b'"use strict";log.push((function(){return this===undefined})());',
            'd.js': b'"use strict";log.push(shared);',
            'e.js': b'log.push((function(){return this===undefined})());',
        }
        scripts = list(files)
        merged, order, proof = build.bundle_scripts(files, scripts)
        self.assertEqual([proof['bundles'].get(n, [n]) for n in order],
                         [['a.js', 'b.js'], ['c.js', 'd.js'], ['e.js']])
        for name, sources in proof['bundles'].items():
            self.assertEqual(merged[name], b'\n;\n'.join(files[n] for n in sources))
        program = '''const vm=require('node:vm');const input=JSON.parse(require('node:fs').readFileSync(0,'utf8'));
function run(parts){const c=vm.createContext({});for(const s of parts)vm.runInContext(s,c);return c.log;}
const a=run(input.original),b=run(input.merged);
if(JSON.stringify(a)!==JSON.stringify(b)||JSON.stringify(b)!=='[false,5,true,5,false]')throw Error(JSON.stringify({a,b}));'''
        result = subprocess.run(['node', '-e', program], input=json.dumps({
            'original': [files[n].decode() for n in scripts],
            'merged': [merged[n].decode() for n in order],
        }), text=True, capture_output=True)
        self.assertEqual(result.returncode, 0, result.stderr)

    def test_first_statement_with_comments(self):
        self.assertTrue(build.script_is_strict(b'\xef\xbb\xbf// why\n/* why */\n\'use strict\';x();'))
        self.assertFalse(build.script_is_strict(b'(function(){"use strict";})();'))
        self.assertFalse(build.script_is_strict(b'"use strict"+x;'))

    def test_dynamic_and_platform_boundaries(self):
        files = {name: b'window.n=1;' for name in [
            'polyfill.js', 'xhs_variant.js', 'xhs_platform.js', 'xhs_share_art.js',
            'engine/core.js', 'engine/touch.js', 'main.js', 'a.js', 'b.js',
            'runtime.js', 'data/img_a.js', 'data/music/a.js', 'data/sfx_1.js', 'c.js', 'd.js']}
        files['a.js'] = b'loadScript("./runtime.js?cache=1");'
        files['unused.js'] = b'loadScript("data/img_a.js");'
        scripts = [n for n in files if n != 'unused.js']
        merged, order, proof = build.bundle_scripts(files, scripts)
        for name in set(files) - {'a.js', 'b.js', 'c.js', 'd.js'}:
            self.assertEqual(merged[name], files[name])
        expanded = [source for name in order for source in proof['bundles'].get(name, [name])]
        self.assertEqual(expanded, scripts)

    def test_byte_limit_and_unsafe_marker(self):
        files = {name: b'x();' for name in ('a.js', 'b.js', 'c.js', 'd.js', 'e.js')}
        files['c.js'] = b'var x="</ScRiPt>";'
        merged, order, proof = build.bundle_scripts(files, list(files), limit=11)
        self.assertEqual([proof['bundles'].get(n, [n]) for n in order],
                         [['a.js', 'b.js'], ['c.js'], ['d.js', 'e.js']])
        self.assertEqual(proof['max_bundle_bytes'], 11)
        self.assertTrue(all(b'</script' not in merged[n].lower() for n in proof['bundles']))

    def test_oversized_original_stays_independent(self):
        files = {'a.js': b'x();', 'big.js': b'x();'*4, 'b.js': b'x();'}
        merged, order, proof = build.bundle_scripts(files, list(files), limit=11)
        self.assertEqual(order, list(files))
        self.assertEqual(merged, files)
        self.assertFalse(proof['bundles'])


class AuditTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.esbuild = audit.find_esbuild()

    def package(self, root, count, extra=None):
        files = {
            'polyfill.js': b'', 'xhs_variant.js': b"window.XHS_VARIANT='full';window.XHS_REWARD=true;",
            'xhs_platform.js': b'', 'xhs_share_art.js': b'',
            'engine/core.js': b"const PFX='jojo-p3-full-';var G={};G.releaseLandscapeChecked=true;",
            'index.html': b'<script src="polyfill.js"></script><script src="xhs_variant.js"></script>'
                          b'<script src="xhs_platform.js"></script><script src="xhs_share_art.js"></script>'
                          b'<script src="engine/core.js"></script>',
        }
        files.update(extra or {})
        files.update({'padding/%03d.json' % i: b'{}' for i in range(count-len(files))})
        target = root / 'p3-xhs-full.zip'
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_DEFLATED) as z:
            # 目录条目不消耗平台非目录文件数配额。
            z.writestr('padding/', b'')
            for name, data in files.items():
                z.writestr(name, data)
        return audit.audit_package(target, 'p3', 'full', self.esbuild)

    def test_hard_and_soft_file_count_boundaries(self):
        with tempfile.TemporaryDirectory() as directory:
            for count in (180, 181, 200, 201):
                with self.subTest(count=count):
                    record = self.package(Path(directory), count)
                    self.assertEqual(record['entries'], count)
                    self.assertEqual(record['ok'], count <= 200, record['errors'])
                    self.assertEqual(bool(record['warnings']), 180 < count <= 200)
                    if count > 200:
                        self.assertIn('平台硬限 200', '\n'.join(record['errors']))

    def test_unsafe_bundle_marker(self):
        with tempfile.TemporaryDirectory() as directory:
            record = self.package(Path(directory), 8, {'bundles/game-001.js': b'var text="</script>";'})
            self.assertTrue(any('script 结束标记' in e for e in record['errors']))

    def test_bundle_six_mib_limit(self):
        with tempfile.TemporaryDirectory() as directory:
            record = self.package(Path(directory), 8, {'bundles/game-001.js': b'//' + b'x'*(6*audit.MIB)})
            self.assertTrue(any('bundle 超过 6 MiB' in e for e in record['errors']))


if __name__ == '__main__':
    unittest.main()
