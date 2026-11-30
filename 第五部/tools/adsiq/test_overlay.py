"""锚点漂移、重复补丁与源目录保护必须在打包前失败。"""
from pathlib import Path
import tempfile
import unittest
import os
import json
import shutil
import sys

import overlay


class OverlayTests(unittest.TestCase):
    def fixture(self, root, nl='\n'):
        for rel in overlay.PATCHES:
            path = root / rel
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes((overlay.SOURCE / rel).read_text(encoding='utf-8').replace('\n', nl).encode())

    def test_newlines(self):
        for nl in ('\n', '\r\n'):
            with tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp); self.fixture(root, nl)
                overlay.apply(root)
                for rel, pairs in overlay.PATCHES.items():
                    text = (root / rel).read_bytes().decode()
                    for old, new in reversed(pairs):
                        self.assertEqual(text.count(new.replace('\n', nl)), 1)
                        text = text.replace(new.replace('\n', nl), old.replace('\n', nl))
                    self.assertEqual(text, (overlay.SOURCE / rel).read_text(encoding='utf-8').replace('\n', nl))
                with self.assertRaises(ValueError):
                    overlay.apply(root)

    def test_drift_writes_nothing(self):
        for duplicated in (False, True):
            with tempfile.TemporaryDirectory() as tmp:
                root = Path(tmp); self.fixture(root)
                path = root / 'engine/fight.js'
                text = path.read_text(encoding='utf-8')
                path.write_text(text + '\n' + overlay.OLD_FAILED if duplicated else text.replace(overlay.OLD_FAILED, ''), encoding='utf-8')
                before = {p: p.read_bytes() for p in root.rglob('*') if p.is_file()}
                with self.assertRaises(ValueError):
                    overlay.apply(root)
                self.assertEqual(before, {p: p.read_bytes() for p in root.rglob('*') if p.is_file()})

    def test_source_protected(self):
        with self.assertRaises(ValueError):
            overlay.apply(overlay.SOURCE)

    def test_platform_gate(self):
        sys.path.insert(0, str(overlay.HERE.parent / 'release'))
        from build_platforms import check_iq_files, arklib
        files = {'index.html': f'<script src="{arklib.SDK_IQ}"></script>'.encode(), 'main.js': b'var x=1;'}
        check_iq_files(files)
        for text in ['游戏', r'\u6e38\u620f', 'カ', 'MetaH5Ad', '233乐园', '口袋方舟', '日元', '美元', '里拉', '现金', 'https://example.com/ad.js']:
            with self.assertRaises(AssertionError, msg=text):
                check_iq_files(dict(files, **{'main.js': ('var x="' + text + '";').encode()}))

    @unittest.skipUnless(os.environ.get('P5_FONT'), '设置 P5_FONT 后验证实际点阵字扩充')
    def test_font_extension(self):
        from PIL import Image
        import io
        import base64
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp); (root / 'data').mkdir()
            for name in ('data_meta.js', 'img_core.js'):
                shutil.copy2(overlay.SOURCE / 'data' / name, root / 'data' / name)
            path = root / 'data/data_meta.js'
            meta = overlay.read_meta(path)
            for cfg in meta['font'].values():
                cfg['glyphs'].pop('复')
            path.write_text('window.GAME_DATA = ' + json.dumps(meta, ensure_ascii=False) + ';', encoding='utf-8')
            overlay.ensure_font(root)
            meta = overlay.read_meta(path)
            text = (root / 'data/img_core.js').read_text(encoding='utf-8')
            start = text.index('Object.assign(D.img,') + len('Object.assign(D.img,')
            pack = json.loads(text[start:text.index(');D.packKeys', start)])
            for cfg in meta['font'].values():
                x, y, width = cfg['glyphs']['复']
                image = Image.open(io.BytesIO(base64.b64decode(pack[cfg['image']].split(',')[1])))
                self.assertIsNotNone(image.crop((x, y, x + width, y + cfg['lh'])).getbbox())


if __name__ == '__main__':
    unittest.main()
