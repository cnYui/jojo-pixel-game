"""核对第三部核准替身白名单和原生图集合同，防止排除项重新接入。"""
import argparse
import base64
import io
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
APPROVED = 'hiero chariot magred osiris atum cream hangedman darkbluemoon judgement lovers fool horus highpriestess empress death13 justice ebonydevil towergray seth'.split()
MODULED = set('osiris atum cream darkbluemoon judgement hangedman'.split())
IMAGE_ONLY = set(APPROVED) - MODULED
MODULE_ACTIONS = 'box_jab box_cross box_upper box_finish box_rush u_intro u_dash u_rush u_fin'.split()
# 承太郎 top 为35；倍率表描述相对本体身高，不能再以原图57px作为1倍。
BODY_REF = 35
SIZE_SCALE = dict(zip(APPROVED, [1, 1, 1.2, 1, 1, 1.5, 1, 1, 2, .4, .8, .8, .8, .6, 1, 1.5, .6, .4, 1]))


def expected_aliases():
    # 恶魔的正式运行编号是玩偶；不能为核验方便凭空增加角色登记。
    return {('devo_doll' if cid == 'ebonydevil' else cid): cid for cid in APPROVED}


def check():
    text = (ROOT / 'data/stand-remaster.js').read_text(encoding='utf-8')
    assert text.startswith('window.JOJO_STAND_REMASTER=') and len(text.splitlines()) == 1
    spec = json.loads(text.split('=', 1)[1].strip().removesuffix(';'))
    assert set(spec['stands']) == set(APPROVED), '核准替身清单不符'
    assert spec['aliases'] == expected_aliases(), '运行编号或别名清单不符'
    rows = []
    baseline = json.loads((ROOT / 'data/data_meta.js').read_text(encoding='utf-8').split('=', 1)[1].strip().removesuffix(';'))
    for cid, sheet in spec['stands'].items():
        image = Image.open(io.BytesIO(base64.b64decode(sheet['image'].split(',', 1)[1]))).convert('RGBA')
        width, height = sheet['cell']
        assert image.width % width == image.height % height == 0, (cid, '图集网格不整齐')
        assert len(sheet['pivot']) == 2 and sheet['heightPx'] > 0, (cid, '原生尺寸无效')
        animations = sheet['animations']
        # 模组只保护六只核准人形；其余必须禁用模组且保全各自原动作，不能强制通用拳击。
        required = ['idle'] + (MODULE_ACTIONS if cid in MODULED else [])
        assert all(name in animations for name in required), (cid, '缺少必要动作')
        if cid in IMAGE_ONLY:
            assert not any(name.startswith(('box_', 'u_')) for name in animations), (cid, '只换形象却带有攻击模组')
            runtime_id = 'devo_doll' if cid == 'ebonydevil' else cid
            original = baseline['chars'].get(runtime_id, {})
            assert set(original.get('animations', {})) <= set(animations), (cid, '遗漏原有动作行')
        assert SIZE_SCALE[cid] in {.4, .6, .8, 1, 1.2, 1.5, 2}
        count = 0
        for name, animation in animations.items():
            row, frames = animation['row'], animation['frames']
            assert isinstance(row, int) and isinstance(frames, int), (cid, name, '动作网格必须为整数')
            assert 0 <= row < image.height // height and 0 < frames <= image.width // width, (cid, name, '动作越界')
            for frame in range(frames):
                cell = image.crop((frame * width, row * height, (frame + 1) * width, (row + 1) * height))
                assert cell.getchannel('A').getbbox(), (cid, name, frame, '动作空帧')
                count += 1
        # 图集仍为57px原稿；显示身高跟随本体，不能反写判定身高。
        rows.append(dict(id=cid, frames=count, actions=len(animations), mode='模组' if cid in MODULED else '形象',
                         scale=sheet.get("fixedRatio", BODY_REF * SIZE_SCALE[cid] / 57),
                         nominal_height=int(57 * sheet.get("fixedRatio", BODY_REF * SIZE_SCALE[cid] / 57) + .5)))
    assert len((ROOT / 'engine/stand-remaster.js').read_text(encoding='utf-8').splitlines()) <= 600
    return dict(ok=True, rows=rows, aliases=spec['aliases'])


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    report = check()
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print('通过：第三部19只核准替身，别名、动作、帧边界、非空图集与代码行数合同')
