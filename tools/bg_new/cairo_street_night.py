# -*- coding: utf-8 -*-
r"""开罗夜街使用重绘底图，事件图层沿用原来开罗街的坐标与卷动速度。"""
import sys
sys.dont_write_bytecode = True

import importlib.util  # noqa: E402
import os  # noqa: E402

HERE = os.path.dirname(os.path.abspath(__file__))


def _parts():
    key = 'bg_new_cairo_parts'
    if key not in sys.modules:
        spec = importlib.util.spec_from_file_location(key, os.path.join(HERE, 'cairo_parts.py'))
        mod = importlib.util.module_from_spec(spec)
        sys.modules[key] = mod
        spec.loader.exec_module(mod)
    return sys.modules[key]


def export(ex, BJ):
    parts = _parts()
    layers = [dict(type='pano', image=ex.generated_img('base', (parts.PW, parts.H)), k=1.0, x=0, y=0)]
    states = [('crashed', 'crashed', 808, 107), ('stand_wrecked', 'wrecked', 434, 116), ('sign_gone', 'signgone', 574, 123)]
    for state, image, x, y in states:
        frames = [ex.generated_img(f'{image}{i}') for i in (0, 1)]
        layers.append(dict(type='pick', key=state, images=frames, values=[0, 1], x=x, y=y, k=1.0))
    dust = parts.strip('dust', parts.cached(parts.raw_smoke), k=1.0, key='crashed')
    layers.extend(parts.export_layers(ex, BJ, [dust]))
    layers.append(dict(type='tint', color='#120c2c', alpha=0.4, key='dark'))
    layers.append(dict(type='static', image=ex.generated_img('scroll_sky', (parts.W, parts.H)), x=0, y=0, key='scroll'))
    for name in ('far', 'mid', 'road'):
        image = ex.generated_img('scroll_' + name, (2 * parts.SCROLL_P, parts.H))
        layers.append(dict(type='wrap', image=image, period=parts.SCROLL_P, k=0, y=0,
                           vx=parts.SCROLL_VX[name], key='scroll'))
    return ex.stage(parts.PW, parts.GROUND, parts.WALK, layers, [], parts.street_anchors('night'))
