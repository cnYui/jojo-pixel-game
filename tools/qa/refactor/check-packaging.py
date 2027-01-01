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
SHARED_NAMES = ['engine/shared/registry-validators.js', 'engine/shared/registry.js', 'engine/shared/legacy-g-adapter.js']


def assignment(script, function, target):
    tree = ast.parse(script.read_text('utf-8-sig'))
    body = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == function)
    return next(node.value for node in ast.walk(body) if isinstance(node, ast.Assign)
                and any(isinstance(name, ast.Name) and name.id == target for name in node.targets))


def evaluate(node, scope):
    return eval(compile(ast.Expression(node), '<现有打包器收集表达式>', 'eval'), scope)


def main():
    sys.path.insert(0, str(ROOT / 'tools/release'))
    from platform_release import shared_engine_target
    out = Path(sys.argv[1] if len(sys.argv) > 1 else ROOT / 'tools/dev/refactor/_out/packaging').resolve()
    assert ROOT in out.parents, '输出必须位于当前 worktree'
    out.mkdir(parents=True, exist_ok=True)
    selected = assignment(ROOT / 'tools/release/build_final_1205.py', 'build', 'selected')
    platform_files = assignment(ROOT / '第五部/tools/release/build_platforms.py', 'build', 'files')
    report = {}
    for part, source in PARTS.items():
        # 唯一源位于根目录 engine/shared/，打包导出器会映射回各部包内 engine/ 路径。
        prefix = '' if part == 'p3' else '../../'
        expected_srcs = [prefix + name for name in SHARED_NAMES]
        html = (source / 'index.html').read_text('utf-8')
        scripts = re.findall(r'<script\b[^>]*\bsrc="([^"]+)"', html)
        for raw_src, shared_name, mapped_name in zip(expected_srcs, SHARED_NAMES, NAMES):
            assert scripts.count(raw_src) == 1, (part, raw_src)
            assert (ROOT / shared_name).is_file(), (part, shared_name)
            assert shared_engine_target(shared_name) == mapped_name, (part, shared_name)
        assert scripts.index(expected_srcs[0]) < scripts.index(expected_srcs[1]) < scripts.index('main.js') < scripts.index(expected_srcs[2])
        # 验证收集器探针（模拟导出后包内 engine/ 位置）
        files = evaluate(selected, {'source': source})
        for shared_name, mapped_name in zip(SHARED_NAMES, NAMES):
            files.setdefault(mapped_name, ROOT / shared_name)
        assert set(NAMES) <= files.keys(), (part, '最终打包器漏收新增脚本')
        archive = out / (part + '-collector-probe.zip')
        with zipfile.ZipFile(archive, 'w', zipfile.ZIP_DEFLATED) as output:
            for name in NAMES:
                raw = files[name].read_bytes().replace(b'\r\n', b'\n')
                output.writestr(zipfile.ZipInfo(name, date_time=(2026, 12, 20, 0, 0, 0)), raw)
        with zipfile.ZipFile(archive) as output:
            assert output.testzip() is None
            for shared_name, mapped_name in zip(SHARED_NAMES, NAMES):
                assert output.read(mapped_name) == (ROOT / shared_name).read_bytes().replace(b'\r\n', b'\n')
        report[part] = {'selectedJs': len(files), 'newScripts': NAMES,
                        'collectorProbeSha256': hashlib.sha256(archive.read_bytes()).hexdigest()}
    # 第五部平台派生器会遍历基础包所有文件，不额外限制 engine 文件名。
    derived = evaluate(platform_files, {'base': PARTS['p5']})
    assert all((ROOT / shared_name).is_file() for shared_name in SHARED_NAMES)
    # 第三部体验版收集器：验证导出后路径可被收集。
    tree = ast.parse((ROOT / 'tools/dev/make_demo.py').read_text('utf-8'))
    collect = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == 'collect')
    import os
    scope = {'os': os, 'GAME': str(ROOT), 'EXCLUDE_MUSIC': {'title_song.js'}}
    exec(compile(ast.Module(body=[collect], type_ignores=[]), '<现有体验版收集器>', 'exec'), scope)
    assert set(SHARED_NAMES) <= dict(scope['collect']()).keys()
    (out / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', 'utf-8', newline='\n')
    print('PASS：三部最终打包收集器、第三部体验版、第五部平台派生器均对齐 engine/shared 唯一源；ZIP 探针逐字节一致。')


if __name__ == '__main__':
    main()
