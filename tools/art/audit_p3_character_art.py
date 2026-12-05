"""列出第三部实际注册的角色图、旧头像和独立演出，便于逐张复核换图范围。"""
from __future__ import annotations

import argparse
import csv
import json
from pathlib import Path


ROOT = Path(__file__).resolve().parents[2]


def meta(name):
    return json.loads((ROOT / f'tools/_meta/{name}.json').read_text(encoding='utf-8'))


def bundled(name):
    return json.loads((ROOT / f'data/{name}.js').read_text(encoding='utf-8')
                      .partition('=')[2].strip().removesuffix(';'))


def rows():
    remaster = bundled('body-remaster')['actors']
    stand_remaster = bundled('starplat-remaster')['poses']
    chars = meta('chars')['chars']
    props = meta('props')
    ui = meta('ui')
    for cid, actor in sorted(chars.items()):
        q = ROOT / 'assets/ui/q_portraits' / cid
        for action, anim in sorted(actor['animations'].items()):
            if action.startswith('portrait'):
                status = '旧图集肖像，另核头图取用'
            elif cid in remaster:
                status = '新版显示；核对通用姿势与独立场景层'
            elif cid == 'starplat' and action in stand_remaster and action != 'fist':
                status = '新版显示'
            else:
                status = '旧图；拳影/非人形按用途区分'
            yield '角色图集', cid, actor['kind'], action, anim['frames'], actor['image'], status
        for emotion, frames in sorted(actor['heads'].items()):
            normal_q = emotion == 'normal' and (q / 'dialogue0.png').is_file()
            yield '头像', cid, actor['kind'], emotion, len(frames), ' '.join(frames), (
                '新版对白；旧头键仍登记' if normal_q else '旧头像')
        for image in sorted(q.glob('*.png')):
            yield '新版立绘', cid, actor['kind'], image.stem, 1, image.relative_to(ROOT).as_posix(), '已有新版'
    for sid, item in sorted(props['scene'].items()):
        # 道具注册的分类不能保证画面里没有角色，所以道具/特效也列候选而不直接判定。
        category = item['category']
        tag = '旧独立图；查实际使用或头像重定向' if category in {'npc', 'pose', 'portrait', 'part'} else '候选；含普通道具与特效'
        yield '场景独立图', sid, category, '—', item['frames'], item['image'], tag
    for sid, item in sorted(props['props'].items()):
        yield '道具图集', sid, 'prop', '—', item['frames'], item['image'], '候选；见专项盘点'
    for group in ('standcards', 'specials', 'vs', 'panels'):
        for key, item in sorted(ui[group].items()):
            if item.get('image'):
                yield '界面预制图', key, group, '—', 1, item['image'], '候选；区分文字底板和动态人物'
            else:
                for layer, data in sorted(item.items()):
                    if isinstance(data, dict) and data.get('image'):
                        yield '界面预制图', key, group, layer, 1, data['image'], '文字层；人物由引擎另绘'
    for name, item in sorted(meta('video').items()):
        for key in ('src', 'webm'):
            if key in item:
                yield '预渲染视频', name, key, '—', '—', item[key], '旧视频；需重做内嵌人物'


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('out', type=Path)
    dest = parser.parse_args().out.resolve()
    if not dest.is_relative_to(ROOT):
        raise ValueError('盘点输出必须在当前克隆内')
    dest.parent.mkdir(parents=True, exist_ok=True)
    with dest.open('w', encoding='utf-8', newline='') as fp:
        writer = csv.writer(fp, delimiter='\t', lineterminator='\n')
        writer.writerow(('入口', '资源编号', '分类', '动作/表情', '帧数', '图片键/路径', '状态'))
        writer.writerows(rows())


if __name__ == '__main__':
    main()
