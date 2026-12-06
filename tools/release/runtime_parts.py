"""按页面装载顺序读取运行时分片，让发版补丁保留原有的整体锚点校验。"""
import re


BOUNDARY = '\n// __JOJO_RUNTIME_PART_BOUNDARY__\n'


def script_parts(files, rel):
    pattern = re.escape(rel[:-3]) + r'(?:_[a-h])?\.js'
    names = {name for name in files if re.fullmatch(pattern, name)}
    refs = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', files['index.html'].decode('utf-8'))
    ordered = [name for name in refs if re.fullmatch(pattern, name)]
    expected = sorted(names - {rel}) + [rel]
    if rel not in names or ordered != expected:
        raise ValueError(f'{rel} 分片缺失、重复或顺序错误：{ordered} / {expected}')
    return ordered


def script_text(files, rel):
    return '\n'.join(files[name].decode('utf-8') for name in script_parts(files, rel))


def transform_parts(files, rel, transform):
    names = script_parts(files, rel)
    texts = [files[name].decode('utf-8') for name in names]
    if any(BOUNDARY in text for text in texts):
        raise ValueError('源码包含分片补丁边界')
    # 边界只用于分发补丁结果，不写进产物；跨越分片的锚点必须明确失败。
    patched = transform(BOUNDARY.join(texts)).split(BOUNDARY)
    if len(patched) != len(names):
        raise ValueError(f'{rel} 补丁破坏了分片边界')
    return {name: text.encode('utf-8') for name, text in zip(names, patched)}
