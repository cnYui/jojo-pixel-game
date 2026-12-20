"""执行现有打包器的收集表达式，验证新增脚本无需白名单改动即可进入包。"""
import ast
import hashlib
import json
from pathlib import Path
import re
import sys
import zipfile

ROOT = Path(__file__).resolve().parents[3]
PARTS = {'p3': ROOT, 'p4': ROOT / '第四部/游戏', 'p5': ROOT / '第五部/游戏'}
NAMES = ['engine/registry-validators.js', 'engine/registry.js', 'engine/legacy-g-adapter.js']


def assignment(script, function, target):
    tree = ast.parse(script.read_text('utf-8-sig'))
    body = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == function)
    return next(node.value for node in ast.walk(body) if isinstance(node, ast.Assign)
                and any(isinstance(name, ast.Name) and name.id == target for name in node.targets))


def evaluate(node, scope):
    return eval(compile(ast.Expression(node), '<现有打包器收集表达式>', 'eval'), scope)


def main():
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'tools/dev/refactor/_out/packaging').resolve()
    assert ROOT in out.parents, '输出必须位于当前 worktree'
    out.mkdir(parents=True, exist_ok=True)
    selected = assignment(ROOT / 'tools/release/build_final_1205.py', 'build', 'selected')
    platform_files = assignment(ROOT / '第五部/tools/release/build_platforms.py', 'build', 'files')
    report = {}
    for part, source in PARTS.items():
        # 只执行原脚本的文件枚举，不触发其写在其他工作目录的发布默认值。
        files = evaluate(selected, {'source': source})
        assert set(NAMES) <= files.keys(), (part, '最终打包器漏收新增脚本')
        html = (source / 'index.html').read_text('utf-8')
        scripts = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', html)
        for name in NAMES:
            assert scripts.count(name) == 1 and name in files, (part, name)
        assert scripts.index(NAMES[0]) < scripts.index(NAMES[1]) < scripts.index('main.js') < scripts.index(NAMES[2])
        # 这是收集器探针，只有新增源码；不冒充平台包，也不执行平台发布。
        archive = out / (part + '-collector-probe.zip')
        with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as output:
            for name in NAMES:
                # 统一按 LF 写入，避免 Windows 默认检出 CRLF 导致脚本字节校验分叉。
                raw = files[name].read_bytes().replace(b'\r\n', b'\n')
                output.writestr(zipfile.ZipInfo(name, date_time=(2026, 12, 20, 0, 0, 0)), raw)
        with zipfile.ZipFile(archive) as output:
            assert output.testzip() is None
            for name in NAMES:
                assert output.read(name) == (source / name).read_bytes().replace(b'\r\n', b'\n')
        report[part] = {'selectedJs': len(files), 'newScripts': NAMES,
                        'collectorProbeSha256': hashlib.sha256(archive.read_bytes()).hexdigest()}
    # 第五部平台派生器会遍历基础包所有文件，不额外限制 engine 文件名。
    derived = evaluate(platform_files, {'base': PARTS['p5']})
    assert set(NAMES) <= derived.keys()
    # 第三部体验版也使用已有 collect 函数，避免只检查源码中的 glob 字样。
    tree = ast.parse((ROOT / 'tools/dev/make_demo.py').read_text('utf-8'))
    collect = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == 'collect')
    import os
    scope = {'os': os, 'GAME': str(ROOT), 'EXCLUDE_MUSIC': {'title_song.js'}}
    exec(compile(ast.Module(body=[collect], type_ignores=[]), '<现有体验版收集器>', 'exec'), scope)
    assert set(NAMES) <= dict(scope['collect']()).keys()
    (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', 'utf-8', newline='\n')
    print('PASS：三部最终打包收集器、第三部体验版、第五部平台派生器均带上新增脚本；ZIP 探针逐字节一致。')


if __name__ == '__main__':
    main()
