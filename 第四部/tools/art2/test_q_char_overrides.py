"""验证覆盖目录的失败边界，避免并行接图时漏输入后静默使用旧画稿。"""
import json
from pathlib import Path
import copy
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

    def test_empty_registry_loads_no_overrides(self):
        with tempfile.TemporaryDirectory() as directory:
            self.assertEqual(art.load_overrides(Path(directory)), {})

    def test_preserve_legacy_skips_q_export_and_tracks_variants(self):
        with tempfile.TemporaryDirectory() as directory:
            folder = Path(directory) / 'joseph_old'
            folder.mkdir()
            art.Image.new('RGBA', art.SIZE, (17, 21, 18, 255)).save(folder / 'source.png')
            (folder / 'rig.json').write_text(json.dumps({
                'preserve_legacy': True,
                'variants': ['tmp6_joseph', 'ph8_joseph', 'fin_joseph'],
            }), encoding='utf-8')
            self.assertEqual(art.load_overrides(Path(directory)), {})
            self.assertEqual(art.preserved_legacy_ids(Path(directory)), {
                'joseph_old', 'tmp6_joseph', 'ph8_joseph', 'fin_joseph',
            })

    def test_full_frame_pose_modes_keep_source_pixels_and_raise_characters(self):
        overrides = art.load_overrides()
        for actor, action, mode in (('hazamada', 'knocked', 'down'),
                                    ('mikitaka', 'float', 'airborne')):
            rig, source = overrides[actor]
            body = art.Body(art.read_js(art.DATA / 'body-remaster.js')['actors'][actor], rig, source)
            frame = body.pose(action, 0)
            box = frame.getbbox()
            self.assertIsNotNone(box, actor)
            self.assertTrue(set(frame.getchannel('A').getdata()) <= {0, 255}, actor)
            self.assertLessEqual({p for p in frame.getdata() if p[3]}, set(body.palette), actor)
            if mode == 'crawl':
                source_box = source.getbbox()
                self.assertGreaterEqual(box[2] - box[0], source_box[2] - source_box[0], actor)
                self.assertLessEqual(box[3] - box[1], source_box[3] - source_box[1] - 8, actor)
                self.assertNotEqual(body.pose(action, 0).tobytes(), body.pose(action, 1).tobytes(), actor)
            if mode == 'airborne':
                self.assertLess(box[3], art.PIVOT[1], actor)
                frames = [body.pose(action, i) for i in range(2)]
                boxes = [frame.getbbox() for frame in frames]
                bottoms = [box[3] for box in boxes]
                self.assertEqual(bottoms, [art.PIVOT[1] - 5, art.PIVOT[1] - 8], actor)
                self.assertTrue(all(box[1] > 0 for box in boxes), actor)

    def test_approved_crawl_frames_keep_original_action_keys(self):
        overrides = art.load_overrides()
        for actor in ('tamami', 'shigechi'):
            rig, source = overrides[actor]
            self.assertNotIn(actor, art.preserved_legacy_ids())
            body = art.Body(art.read_js(art.DATA / 'body-remaster.js')['actors'][actor], rig, source)
            frames = art.read_js(art.DATA / 'data_meta.js')['chars'][actor]['animations']['crawl']['frames']
            self.assertEqual(frames, 2)
            for i, path in enumerate(rig['source_frames']['crawl']):
                approved = art.Image.open(art.ROOT / path).convert('RGBA')
                self.assertEqual(body.pose('crawl', i).tobytes(), approved.tobytes())

    def test_read_has_no_rejected_floating_pixels(self):
        rig, source = art.load_overrides()['ryohei']
        body = art.Body(art.read_js(art.DATA / 'body-remaster.js')['actors']['ryohei'], rig, source)
        for frame in range(2):
            image = body.pose('read', frame)
            for rect in rig['clear_rects']['read']:
                self.assertIsNone(image.crop(rect).getbbox())

    def test_pose_modes_reject_empty_or_wrong_frame_counts(self):
        specs = art.read_js(art.DATA / 'body-remaster.js')['actors']['mikitaka']
        rig, source = art.load_overrides()['mikitaka']
        broken = copy.deepcopy(rig)
        broken['pose_modes']['float'] = []
        body = art.Body(specs, broken, source)
        with self.assertRaisesRegex(ValueError, '不可为空'):
            body.pose_mode('float', 0)
        broken['pose_modes']['float'] = ['airborne']
        body = art.Body(specs, broken, source)
        animations = art.read_js(art.DATA / 'data_meta.js')['chars']['mikitaka']['animations']
        with self.assertRaisesRegex(ValueError, '帧数应为 2'):
            art.build_sheet(body, animations)

    def test_rotation_keeps_extremities_and_default_down_is_horizontal(self):
        # 四个角的极值色模拟头、手、脚，旋转前不能先在 80×64 格内裁切。
        source = art.Image.new('RGBA', art.SIZE)
        for point, color in zip(((24, 5), (53, 5), (24, 58), (53, 58)),
                                ((255, 0, 0, 255), (0, 255, 0, 255),
                                 (0, 0, 255, 255), (255, 255, 0, 255))):
            art.ImageDraw.Draw(source).rectangle((*point, point[0] + 1, point[1] + 1), fill=color)
        frame = art.rotate_grounded(source, 90, (38, 44))
        self.assertEqual({p for p in source.getdata() if p[3]}, {p for p in frame.getdata() if p[3]})
        rig, idle = art.load_overrides()['josuke']
        specs = art.read_js(art.DATA / 'body-remaster.js')['actors']['josuke']
        box = art.Body(specs, rig, idle).pose('down', 0).getbbox()
        self.assertGreater(box[2] - box[0], box[3] - box[1])

    def test_color_states_and_newspaper_come_from_existing_pixels(self):
        overrides = art.load_overrides()
        rig, source = overrides['yukako']
        for name in ('grey', 'white'):
            styled = art.apply_style(source, rig['styles'][name])
            self.assertEqual(styled.getchannel('A').tobytes(), source.getchannel('A').tobytes())
            self.assertNotEqual(styled.tobytes(), source.tobytes())
        silhouette = art.apply_style(source, rig['styles']['silhouette'])
        self.assertEqual({p[:3] for p in silhouette.getdata() if p[3]}, {(17, 21, 24)})
        ryohei, r_source = overrides['ryohei']
        body = art.Body(art.read_js(art.DATA / 'body-remaster.js')['actors']['ryohei'], ryohei, r_source)
        frames, config = body.accessories['read']
        self.assertEqual(len(frames), 2)
        self.assertEqual(config['source'], 'assets/chars_full/ryohei.png')
        self.assertTrue(all(frame.getbbox() for frame in frames))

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
