"""验证发布标题曲的真实转码、淡出、循环采样和最终包预算。"""
import argparse
import base64
import json
import math
from pathlib import Path
import struct
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch
import zipfile

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'tools/release'))
import audit_xhs_1208 as audit
import build_xhs_1208 as build


class TitleEncodingTests(unittest.TestCase):
    def test_real_encoding_fade_and_loop_samples(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            source = root / 'input.wav'
            subprocess.run(['ffmpeg', '-v', 'error', '-f', 'lavfi', '-i',
                            'sine=frequency=440:duration=4:sample_rate=44100', str(source)], check=True)
            args = argparse.Namespace(title_sources={'p3': source}, work_dir=root, title_kbps=64)
            meta = {'audio': {'music': {}}, 'packs': {'bg_title': {'music': ['title']}}}
            with patch.dict(build.TITLE_SECONDS, p3=3):
                script, proof = build.build_title_song('p3', args, meta)
            info = meta['audio']['music']['title_song']
            self.assertEqual((info['samples'], info['sec'], info['loopEnd']), (132300, 3, 3))
            self.assertEqual(meta['packs']['bg_title']['music'], ['title_song'])
            self.assertNotIn('stream', info)
            mp3 = root / 'title/p3/title_song.mp3'
            probe = json.loads(subprocess.check_output(['ffprobe', '-v', 'error', '-show_streams', '-of', 'json', str(mp3)]))['streams'][0]
            self.assertEqual((probe['sample_rate'], probe['channels'], probe['bit_rate']), ('44100', 1, '64000'))
            self.assertIn(base64.b64encode(mp3.read_bytes()), script)
            pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(mp3), '-f', 'f32le', '-'])
            samples = struct.unpack('<%df' % (len(pcm) // 4), pcm)
            rms = lambda a: math.sqrt(sum(s*s for s in a) / len(a))
            self.assertLess(rms(samples[-4410:]), rms(samples[:4410]) / 10)
            self.assertEqual(proof['fade_out_seconds'], 2)

    def test_missing_source_fails_without_substitution(self):
        with tempfile.TemporaryDirectory() as directory:
            args = argparse.Namespace(title_sources={'p3': Path(directory) / 'missing.mp3'})
            with self.assertRaisesRegex(ValueError, '缺少 p3 标题曲源文件'):
                build.build_title_song('p3', args, {})

    def test_demo_and_full_title_choice(self):
        source = (build.ROOT / 'main.js').read_text('utf-8')
        for variant in ('demo', 'full'):
            main, _ = build.variant_main(source, 'p3', variant)
            import re
            expression = re.search(r'G\.audio\.music\(([^,]+title[^,]+),\s*\{ fade: 1.5 \}', main)[1]
            program = ('var DEMO={last:0};var G={D:{audio:{music:{title_song:{}}}}};'
                       'if((' + expression + ')!=="title_song")throw Error("wrong title");')
            subprocess.run(['node', '-e', program], check=True)
        self.assertEqual(source, (build.ROOT / 'main.js').read_text('utf-8'))


class TitleAuditTests(unittest.TestCase):
    def files(self):
        metadata = dict(file=build.TITLE_FILE, sec=96, samples=4233600, encDelay=1105, loopStart=0, loopEnd=96)
        scripts = ['polyfill.js', 'xhs_variant.js', 'xhs_platform.js', 'xhs_share_art.js',
                   'engine/core.js', 'main.js', 'data/data_meta.js', build.TITLE_FILE]
        files = {name: b'' for name in scripts}
        files.update({
            'index.html': ''.join('<script src="%s"></script>' % name for name in scripts).encode(),
            'xhs_variant.js': b"window.XHS_VARIANT='full';window.XHS_REWARD=true;",
            'engine/core.js': b"const PFX='jojo-p3-full-';G.releaseLandscapeChecked=true;",
            'data/data_meta.js': ('window.GAME_DATA=' + json.dumps({'audio': {'music': {'title_song': metadata}}}) + ';').encode(),
            build.TITLE_FILE: b'window.JOJO_AUDIO={music:{},sfx:{}};JOJO_AUDIO.music["title_song"]="//tQAA==";',
        })
        return files, scripts

    def test_missing_unloaded_and_streaming_titles_rejected(self):
        files, scripts = self.files()
        errors = []
        self.assertIsNotNone(audit.audit_title_song(files, scripts, errors))
        self.assertFalse(errors)
        for change in ('missing', 'unloaded', 'stream', 'samples', 'demo'):
            modified = dict(files)
            order = list(scripts)
            if change == 'missing':
                del modified[build.TITLE_FILE]
            elif change == 'unloaded':
                order.remove(build.TITLE_FILE)
            elif change == 'stream':
                modified['data/data_meta.js'] = modified['data/data_meta.js'].replace(b'"sec": 96', b'"stream": true, "sec": 96')
            elif change == 'samples':
                modified['data/data_meta.js'] = modified['data/data_meta.js'].replace(b'4233600', b'4000000')
            else:
                modified['main.js'] = b"G.audio.music(!DEMO && G.D.audio.music.title_song ? 'title_song' : 'title');"
            errors = []
            audit.audit_title_song(modified, order, errors)
            self.assertTrue(errors, change)

    def test_esbuild_scientific_sample_count(self):
        files, scripts = self.files()
        files['data/data_meta.js'] = files['data/data_meta.js'].replace(b'4233600', b'42336e2')
        errors = []
        audit.audit_title_song(files, scripts, errors)
        self.assertFalse(errors)

    def audit(self, root, files):
        target = root / 'p3-xhs-full.zip'
        with zipfile.ZipFile(target, 'w', zipfile.ZIP_STORED) as package:
            for name, data in files.items():
                package.writestr(name, data)
        with patch.object(audit, 'compile_js', side_effect=lambda data, _: data):
            return audit.audit_package(target, 'p3', 'full', None)

    def test_180_entries_pass_181_fail(self):
        with tempfile.TemporaryDirectory() as directory:
            for count in (180, 181, 201):
                files, _ = self.files()
                files.update({'padding/%d.json' % i: b'{}' for i in range(count - len(files))})
                result = self.audit(Path(directory), files)
                self.assertEqual(result['entries'], count)
                self.assertEqual(result['ok'], count == 180, result['errors'])

    def test_9_point_5_mib_budget(self):
        with tempfile.TemporaryDirectory() as directory:
            files, _ = self.files()
            files['padding.json'] = b' ' * (audit.ZIP_BUDGET - 10000)
            result = self.audit(Path(directory), files)
            self.assertTrue(result['ok'], result['errors'])
            files['padding.json'] += b' ' * 20000
            result = self.audit(Path(directory), files)
            self.assertTrue(any('9.5 MiB' in e for e in result['errors']))


if __name__ == '__main__':
    unittest.main()
