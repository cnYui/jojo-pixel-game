"""统一生成 JOJO 平台包、校验来源并登记发布状态。"""
import argparse
from contextlib import contextmanager
from datetime import datetime, timezone
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile
from types import SimpleNamespace
import zipfile

ROOT = Path(__file__).resolve().parents[2]
PROFILES = Path(__file__).with_name('platforms')
LEDGER = ROOT / 'releases/ledger.json'
SOURCE_URL = 'https://github.com/cnYui/jojo-pixel-game.git'
SOURCE_REF = 'refs/heads/main'
GAMES = {'p3': Path('.'), 'p4': Path('第四部/游戏'), 'p5': Path('第五部/游戏')}
PLATFORMS = ('233', 'xhs', 'iqiyi')
STATES = ('unknown', 'built', 'uploaded', 'in_review', 'approved', 'rejected', 'live', 'superseded', 'offline')
VERSION = re.compile(r'v?\d+[.]\d+[.]\d+(?:[-+][A-Za-z0-9.-]+)?\Z')
COMMIT = re.compile(r'[0-9a-f]{40}\Z')
SHA256 = re.compile(r'[0-9a-f]{64}\Z')


def now():
    return datetime.now(timezone.utc).isoformat(timespec='seconds')


def sha256(path):
    with path.open('rb') as stream:
        return hashlib.file_digest(stream, 'sha256').hexdigest()


def read_json(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))


def write_json(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=path.parent, prefix=path.name + '.', delete=False) as stream:
        temporary = Path(stream.name)
        try:
            stream.write((json.dumps(data, ensure_ascii=False, indent=2) + '\n').encode('utf-8'))
            stream.close()
            os.replace(temporary, path)
        finally:
            temporary.unlink(missing_ok=True)


@contextmanager
def edit_ledger(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    lock = path.with_name(path.name + '.lock')
    try:
        handle = os.open(lock, os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError as error:
        raise ValueError('台账正在写入：' + str(lock)) from error
    os.close(handle)
    try:
        data = read_json(path) if path.exists() else {'schema': 1, 'packages': []}
        validate(data)
        yield data['packages']
        validate(data)
        write_json(path, data)
    finally:
        lock.unlink()


def date(value):
    stamp = datetime.fromisoformat(value)
    if stamp.tzinfo is None:
        raise ValueError('状态时间必须包含时区')
    return stamp


def lane(record):
    return tuple(record[field] for field in ('platform', 'part', 'variant'))


def status(record):
    return record['history'][-1]['state']


def validate(data):
    if data['schema'] != 1 or not isinstance(data['packages'], list):
        raise ValueError('发行台账格式无效')
    ids, artifacts, live = set(), set(), set()
    for record in data['packages']:
        key = lane(record)
        platform, part, variant = key
        identity = record['id']
        if not identity or identity in ids:
            raise ValueError('重复或为空的发行记录编号：' + identity)
        ids.add(identity)
        if platform not in PLATFORMS or part not in GAMES:
            raise ValueError('发行平台或部别无效：' + identity)
        if variant not in (('demo', 'full') if platform == 'xhs' else ('standard',)):
            raise ValueError('平台版本变体无效：' + identity)
        version, commit, digest = (record[field] for field in ('version', 'source_commit', 'sha256'))
        if (version is not None and not VERSION.fullmatch(version)
                or commit is not None and not COMMIT.fullmatch(commit)
                or digest is not None and not SHA256.fullmatch(digest)):
            raise ValueError('版本号、提交号或 ZIP 校验值格式有误：' + identity)
        if digest:
            artifact = (*key, version, digest)
            if artifact in artifacts:
                raise ValueError('同一平台和变体的 ZIP 已登记：' + identity)
            artifacts.add(artifact)
        history = record['history']
        if not history:
            raise ValueError('每条记录必须标明已知状态：' + identity)
        previous = None
        for observation in history:
            observed_at = date(observation['at'])
            if (observation['state'] not in STATES or not observation['evidence'].strip()
                    or previous is not None and observed_at < previous):
                raise ValueError('状态证据为空或时间倒序：' + identity)
            previous = observed_at
        if status(record) == 'live':
            if not version or key in live:
                raise ValueError('线上记录缺少版本，或同一平台版本有多条线上记录：' + identity)
            live.add(key)


def record_package(ledger, record):
    with edit_ledger(ledger) as packages:
        known = next((item for item in packages if item['id'] == record['id']), None)
        if known:
            for field in ('platform', 'part', 'variant', 'version', 'source_commit', 'sha256'):
                if known[field] != record[field]:
                    raise ValueError('已登记包的归属不可覆盖：' + record['id'])
        else:
            packages.append(record)


def git(*args):
    return subprocess.check_output(['git', *args], cwd=ROOT)


def shared_engine_target(ref):
    """共享源和包内逻辑名分开，支持 engine/shared、src/shared、story/shared（含 p45 子目录）。"""
    for root_dir in ('engine', 'src', 'story'):
        prefix = root_dir + '/shared/'
        if ref.startswith(prefix):
            rest = ref.removeprefix(prefix)
            if rest.startswith('p45/'):
                rest = rest.removeprefix('p45/')
            if not re.fullmatch(r'(?:[\w-]+/)*[\w-]+\.js', rest):
                raise ValueError('非法共享引擎路径：' + ref)
            return f'{root_dir}/{rest}'
    return ref


def export_main(output, part, source_ref=SOURCE_REF):
    if not source_ref.startswith('refs/heads/') or not source_ref.isascii():
        raise ValueError('源码必须来自远程 Git 分支')
    git('check-ref-format', source_ref)
    refs = git('ls-remote', '--exit-code', SOURCE_URL, source_ref).decode('ascii').split()
    commit, ref = refs
    if ref != source_ref or not COMMIT.fullmatch(commit):
        raise ValueError('无法解析 远程分支的源码提交')
    if subprocess.run(['git', 'cat-file', '-e', commit + '^{commit}'], cwd=ROOT).returncode:
        git('fetch', '--no-tags', SOURCE_URL, commit)
    game = GAMES[part]
    files = ['index.html', 'main.js', 'data', 'engine', 'story', 'src']
    tree = commit if game == Path('.') else commit + ':' + game.as_posix()
    tracked = set(git('ls-tree', '--name-only', '-z', tree).decode('utf-8').split('\0'))
    paths = [(game / name).as_posix() for name in files if name in tracked]
    if not set(files[:4]) <= tracked:
        raise ValueError('远程分支缺少游戏入口或引擎目录')
    shared_root_refs = []
    if game != Path('.'):
        index_html = git('show', f'{commit}:{(game / "index.html").as_posix()}').decode('utf-8')
        shared_root_refs = (
            re.findall(r'<script\b[^>]*\bsrc="\.\./\.\./((?:data|engine|src|story)/[^"]+)"', index_html)
        )
        if len(set(shared_root_refs)) != len(shared_root_refs):
            raise ValueError('共享脚本重复加载')
        for ref in shared_root_refs:
            if not re.fullmatch(r'(?:data|engine|src|story)/(?:[\w-]+/)*[\w-]+\.js', ref):
                raise ValueError('非法共享脚本路径：' + ref)
        paths.extend(ref for ref in shared_root_refs if ref not in paths)
    archive = output / 'source.zip'
    git('archive', '--format=zip', '--output=' + str(archive), commit, '--', *paths)
    source = output / 'source'
    with zipfile.ZipFile(archive) as package:
        package.extractall(source)
    if game == Path('.') or shared_root_refs:
        html_path = source / game / 'index.html'
        html_text = html_path.read_text(encoding='utf-8')
        prefix = '' if game == Path('.') else '../../'
        refs = shared_root_refs if prefix else re.findall(r'<script\b[^>]*\bsrc="((?:engine|src|story)/shared/[^"]+)"', html_text)
        for ref in refs:
            target = shared_engine_target(ref)
            dst = source / game / target
            if dst.exists():
                raise ValueError('共享根目录脚本与子工程路径冲突：' + ref)
            dst.parent.mkdir(parents=True, exist_ok=True)
            if prefix:
                shutil.copyfile(source / ref, dst)
            else:
                # 只在本次导出的临时树中改名，防止递归收集器重复入包。
                (source / ref).rename(dst)
            html_text = html_text.replace(f'src="{prefix}{ref}"', f'src="{target}"')
        if not prefix:
            for shared_dir in ('engine/shared', 'src/shared', 'story/shared'):
                shutil.rmtree(source / shared_dir, ignore_errors=True)
        if refs:
            html_path.write_text(html_text.replace('\r\n', '\n'), encoding='utf-8', newline='\n')
    return commit, source / game


def build_zip(args, profile, source, provenance, work, destination, esbuild):
    platform = args.platform
    commit = provenance['source_commit']
    if platform == 'xhs':
        from build_xhs_1208 import build_variant, common_part, load_platform

        templates = work / 'template'
        templates.mkdir()
        shutil.copyfile(args.template, templates / (args.part + '-xhs-base.zip'))
        config = profile['packaging']
        platform_dir = args.adapter_dir or ROOT / config['platform_dir']
        adapters = load_platform(platform_dir)
        options = SimpleNamespace(
            source=source, source_commit=commit, templates=templates, audio_recipe=args.audio_recipe,
            title_sources={args.part: args.title_source}, title_kbps=config['title_kbps'],
            audio_kbps=config['audio_kbps'], music_kbps=config.get('music_kbps'), short_music=config.get('short_music'),
            reward=profile['ads']['reward_enabled'],
            platform_dir=platform_dir, work_dir=work, out=destination, preflight=False,
            release_info=provenance)
        common, legacy, proof = common_part(args.part, options, esbuild)
        report = build_variant(args.part, args.variant, common, legacy, proof, adapters, options, esbuild)
        output = destination / f'{args.part}-xhs-{args.variant}.zip'
        # 记录输入脚本，以区分打包后的转译和合并。
        adapter_hashes = {name: hashlib.sha256(data).hexdigest() for name, data in adapters.items()}
    else:
        from build_final_1205 import build

        ads = profile['ads']
        config = profile['packaging']
        paths = {'polyfill.js', ads['adapter'], *ads['bridges'][args.part],
                 *config['before_game'], *config['after_game']}
        adapters = {}
        if args.adapter_dir:
            adapters = {name: (args.adapter_dir / name).read_bytes() for name in paths
                        if (args.adapter_dir / name).is_file()}
        report = build(args.part, platform, destination, source=source, template=args.template,
                       work=work, esbuild=esbuild, audio_recipe=args.audio_recipe,
                       source_commit=commit, profile=profile, adapters=adapters, release_info=provenance,
                       title_source=args.title_source, title_kbps=config.get('title_kbps', config['audio_kbps']))
        output = destination / f'{args.part}-{platform}.zip'
        with zipfile.ZipFile(output) as package:
            adapter_hashes = {name: hashlib.sha256(package.read(name)).hexdigest() for name in sorted(paths)}
    if report['source_head'] != commit or report['sha256'] != sha256(output):
        raise ValueError('打包报告与源码提交或输出 ZIP 不一致')
    check_embedded(output, provenance)
    return output, adapter_hashes


def check_embedded(output, record):
    fields = ('platform', 'part', 'variant', 'version', 'source_commit', 'source_ref', 'profile_sha256')
    embedded = {name: record[name] for name in fields}
    with zipfile.ZipFile(output) as package:
        if json.loads(package.read('release-info.json')) != embedded:
            raise ValueError('ZIP 内的版本或源码来源与外部清单不一致')


def build_package(args):
    from audit_xhs_1208 import find_esbuild

    profile_path = PROFILES / (args.platform + '.json')
    profile_bytes = profile_path.read_bytes()
    profile = json.loads(profile_bytes)
    profile_digest = hashlib.sha256(profile_bytes).hexdigest()
    if args.part not in profile['parts'] or args.variant not in profile['variants']:
        raise ValueError('当前平台配置未接入该部别或版本变体')
    if not VERSION.fullmatch(args.version):
        raise ValueError('版本号应类似 1.0.14')
    if args.platform == 'xhs' and args.title_source is None:
        raise ValueError('小红书版本需要通过 --title-source 提供本地标题曲')
    if args.title_source is None and not getattr(args, 'no_title_song', False):
        import release_common
        args.title_source = release_common.resolve_title_source(args.part)
    out = args.out.resolve()
    if not out.is_relative_to(ROOT.resolve()):
        raise ValueError('发行构建产物请放在当前克隆的发布目录')
    final = out / args.platform / args.part / args.variant / args.version
    if final.exists():
        raise ValueError('已有同名本地包目录：' + str(final))
    dependencies = {'template': args.template, 'audio_recipe': args.audio_recipe}
    if args.title_source:
        dependencies['title_source'] = args.title_source
    input_hashes = {name: sha256(path) for name, path in dependencies.items()}
    esbuild = find_esbuild(args.esbuild)
    for name in ('ffmpeg', 'ffprobe'):
        tool = shutil.which(name)
        if tool:
            dependencies[name] = Path(tool)
            input_hashes[name] = sha256(Path(tool))
    dependencies['esbuild'] = Path(esbuild)
    input_hashes['esbuild'] = sha256(Path(esbuild))
    final.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='build-', dir=final.parent) as temporary:
        work = Path(temporary)
        source_ref = getattr(args, 'source_ref', SOURCE_REF)
        commit, source = export_main(work, args.part, source_ref)
        destination = work / 'output'
        destination.mkdir()
        print(f'{args.platform} {args.part} {args.variant} {args.version} ← {source_ref} {commit}', flush=True)
        provenance = dict(platform=args.platform, part=args.part, variant=args.variant,
                          version=args.version, source_commit=commit, source_ref=source_ref,
                          profile_sha256=profile_digest)
        output, adapter_hashes = build_zip(args, profile, source, provenance, work, destination, esbuild)
        if profile_path.read_bytes() != profile_bytes:
            raise ValueError('平台配置在打包过程中发生变化')
        for name, path in dependencies.items():
            if sha256(path) != input_hashes[name]:
                raise ValueError('输入文件在打包过程中发生变化：' + name)
        digest = sha256(output)
        package = f'jojo-{args.part}-{args.platform}-{args.variant}-{args.version}.zip'
        record = dict(
            **provenance, id=f'{args.platform}-{args.part}-{args.variant}-{args.version}-{digest}',
            sha256=digest, filename=package, bytes=output.stat().st_size, ads=profile['ads'],
            packaging=profile['packaging'], input_sha256=input_hashes, adapter_sha256=adapter_hashes,
            history=[{'state': 'built', 'at': now(), 'evidence': source_ref + ' 构建、横屏门禁和 ZIP 校验通过'}])
        artifact_dir = work / 'artifact'
        artifact_dir.mkdir()
        output.rename(artifact_dir / package)
        write_json(artifact_dir / 'release.json', record)
        if final.exists():
            raise ValueError('已有同名本地包目录：' + str(final))
        artifact_dir.rename(final)
    record_package(args.ledger, record)
    print(f'发行包 {final / package}\n发行记录 {record["id"]}', flush=True)


def record_manifest(args):
    record = read_json(args.manifest)
    name = record['filename']
    if Path(name).name != name or not name.endswith('.zip'):
        raise ValueError('清单中的 ZIP 文件名无效')
    package = args.manifest.with_name(name)
    if sha256(package) != record['sha256']:
        raise ValueError('ZIP 与清单的 SHA-256 不一致')
    check_embedded(package, record)
    record_package(args.ledger, record)


def get_record(packages, identity):
    record = next((item for item in packages if item['id'] == identity), None)
    if record is None:
        raise ValueError('没有找到发行记录：' + identity)
    return record


def identify(args):
    values = {name: getattr(args, name) for name in ('version', 'source_commit', 'sha256')
              if getattr(args, name) is not None}
    if not values or not args.evidence.strip():
        raise ValueError('至少补录一项归属，并写明证据')
    with edit_ledger(args.ledger) as packages:
        record = get_record(packages, args.id)
        for name, value in values.items():
            if record[name] is not None and record[name] != value:
                raise ValueError('已有归属记录，无法覆盖：' + name)
        record.update(values)
        record.setdefault('identity_evidence', []).append(dict(at=now(), evidence=args.evidence, fields=values))


def set_status(args):
    stamp = args.at or now()
    observed_at = date(stamp)
    with edit_ledger(args.ledger) as packages:
        record = get_record(packages, args.id)
        observation = {'state': args.state, 'at': stamp, 'evidence': args.evidence}
        if args.state == 'live':
            if not record['version']:
                raise ValueError('记录上线时需要已核实的平台版本号')
            for item in packages:
                if item is not record and lane(item) == lane(record) and status(item) == 'live':
                    if observed_at < date(item['history'][-1]['at']):
                        raise ValueError('新记录的上线时间早于当前线上观察')
                    item['history'].append({'state': 'superseded', 'at': stamp,
                                            'evidence': '同一变体已上线 ' + record['version'] + '。' + args.evidence})
        if record['history'][-1] != observation:
            record['history'].append(observation)


def show(args):
    data = read_json(args.ledger)
    validate(data)
    for item in data['packages']:
        if args.platform and item['platform'] != args.platform:
            continue
        if args.live and status(item) != 'live':
            continue
        print('\t'.join((*lane(item), item['version'] or '待核实', item['source_commit'] or '待核实',
                         status(item), item['history'][-1]['at'], item['sha256'] or '待核实', item['id'])))


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--ledger', type=Path, default=LEDGER, help='发行台账路径')
    commands = parser.add_subparsers(required=True)
    build = commands.add_parser('build', help='从 GitHub main 构建、校验并登记')
    build.add_argument('--platform', choices=PLATFORMS, required=True)
    build.add_argument('--part', choices=GAMES, required=True)
    build.add_argument('--variant', choices=('standard', 'demo', 'full'), required=True)
    build.add_argument('--version', required=True)
    build.add_argument('--source-ref', default=SOURCE_REF, help='用于本次构建的远程分支完整引用')
    build.add_argument('--template', type=Path, required=True)
    build.add_argument('--audio-recipe', type=Path, required=True)
    build.add_argument('--esbuild', type=Path)
    build.add_argument('--title-source', type=Path)
    build.add_argument('--no-title-song', action='store_true', help='跳过自动查找本机标题曲')
    build.add_argument('--adapter-dir', type=Path)
    build.add_argument('--out', type=Path, default=ROOT / '发布/platform-release')
    build.set_defaults(run=build_package)
    record = commands.add_parser('record', help='从已生成的清单和相邻的 ZIP 恢复台账条目')
    record.add_argument('manifest', type=Path)
    record.set_defaults(run=record_manifest)
    identity = commands.add_parser('identify', help='凭证据补录历史记录缺失的版本、来源或校验值')
    identity.add_argument('id')
    identity.add_argument('--version')
    identity.add_argument('--source-commit')
    identity.add_argument('--sha256')
    identity.add_argument('--evidence', required=True)
    identity.set_defaults(run=identify)
    state = commands.add_parser('status', help='登记上传、审核、上线或下线证据')
    state.add_argument('id')
    state.add_argument('state', choices=STATES)
    state.add_argument('--at', help='带时区的 ISO 8601 时间，默认当前时间')
    state.add_argument('--evidence', required=True)
    state.set_defaults(run=set_status)
    display = commands.add_parser('list', help='查看发行记录')
    display.add_argument('--platform', choices=PLATFORMS)
    display.add_argument('--live', action='store_true')
    display.set_defaults(run=show)
    check = commands.add_parser('check', help='验证台账结构、重名、状态及时间')
    check.set_defaults(run=lambda args: validate(read_json(args.ledger)))
    args = parser.parse_args()
    try:
        args.run(args)
    except (OSError, ValueError, KeyError, TypeError, subprocess.SubprocessError, zipfile.BadZipFile) as error:
        parser.exit(1, str(error) + '\n')


if __name__ == '__main__':
    main()
