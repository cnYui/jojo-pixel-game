"""验证覆盖目录的失败边界，避免并行接图时漏输入后静默使用旧画稿。"""
import json
from pathlib import Path
import tempfile
import unittest

import build_body_action_remaster as art


class OverrideContract(unittest.TestCase):
    def test_json_rig_can_build_all_actions(self):
        specs = art.read_js(art.DATA / 'body-remaster.js')['actors']['josuke']
        legacy = art.Body(specs, art.RIGS['josuke'])
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / 'josuke'
            folder.mkdir()
            legacy.idle.save(folder / 'source.png')
            (folder / 'rig.json').write_text(json.dumps(art.RIGS['josuke']), encoding='utf-8')
            rig, source = art.load_overrides(Path(directory))['josuke']
            body = art.Body(specs, rig, source)
            self.assertEqual(body.clip('idle')[0].tobytes(), source.tobytes())
            self.assertTrue(body.movement_spec()['image'].startswith('data:image/png;base64,'))
            animations = art.read_js(art.DATA / 'data_meta.js')['chars']['josuke']['animations']
            self.assertEqual(set(art.build_sheet(body, animations)['poses']), set(animations))

    def test_empty_registry_preserves_legacy_art(self):
        with tempfile.TemporaryDirectory() as directory:
            self.assertEqual(art.load_overrides(Path(directory)), {})
        expected = art.read_js(art.DATA / 'body-action-remaster.js')
        # 没有覆盖的角色与替身保持语义一致，PNG 也逐字节相同。
        current = json.loads(json.dumps(art.build({})))
        overrides = art.load_overrides()
        changed = set(overrides)
        changed.update(v for rig, _ in overrides.values() for v in rig.get('variants', ()))
        for actor in expected.keys() - changed:
            self.assertEqual(expected[actor], current[actor], actor)

    def test_incomplete_directory_is_not_silently_skipped(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / 'josuke'
            folder.mkdir()
            (folder / 'rig.json').write_text('{}', encoding='utf-8')
            with self.assertRaisesRegex(ValueError, '同时提供'):
                art.load_overrides(Path(directory))

    def test_out_of_cell_joint_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / 'josuke'
            folder.mkdir()
            (folder / 'source.png').touch()
            (folder / 'rig.json').write_text(json.dumps({'near': [[80, 0], [30, 30], [30, 40]]}), encoding='utf-8')
            with self.assertRaisesRegex(ValueError, '超出'):
                art.load_overrides(Path(directory))


if __name__ == '__main__':
    unittest.main()
