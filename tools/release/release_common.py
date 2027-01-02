"""JOJO 各部发布脚本共用的工具函数：esbuild 探测、JS 编译降级与 PNG base64 -> WebP 压缩缓存。"""
from __future__ import annotations

import base64
from concurrent.futures import ThreadPoolExecutor
import glob
import hashlib
import io
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from PIL import Image

DATA_URI_PNG_RE = re.compile(r'data:image/png;base64,([A-Za-z0-9+/=]+)')

# 标题主题曲共用元数据与转码逻辑（供 build_xhs_1208.py 和 build_final_1205.py 共享，避免双份逻辑漂移）
TITLE_FILE = 'data/music/title_song.js'
TITLE_NAMES = {'p3': 'STAND PROUD', 'p4': 'Great Days breakdown', 'p5': "il vento d'oro"}
TITLE_HASHES = {
    'p3': '230cc6a9e5d4e392632f2c4882b8076e6b8a2a7e03a1ebb55ecb486ecfeaa8a2',
    'p4': 'eb3c614db5182df6e295969d030b21108f3a471ac2edbce7ddc393c8845666dc',
    'p5': '0e05a305bd70e94276142087358293908b339a1c64ff5d4392aa88bc43399b69',
}
TITLE_SECONDS = {'p3': 96.0, 'p4': 62.117333333333335, 'p5': 110.0}
TITLE_GAIN_DB = {'p3': -2, 'p4': 0, 'p5': 0}
TITLE_SR = 44100
TITLE_FADE = 2


def default_title_candidates(part: str) -> list[Path]:
    """按本机未跟踪 receipts、platform-releases、旧 CodeWorkSpace 顺序寻找默认标题曲源。"""
    root = Path(__file__).resolve().parents[2]
    legacy = {
        'p3': [
            Path('D:/GameWorkSpace/platform-releases/233-ads-20261129/tb/p3/游戏/assets/audio/user/title_song.mp3'),
            Path('D:/CodeWorkSpace/233-ads-20261129/tb/p3/游戏/assets/audio/user/title_song.mp3'),
        ],
        'p4': [
            Path('D:/GameWorkSpace/platform-releases/233-ads-20261129/tb/p4-g2/data/music/title_song.js'),
            Path('D:/CodeWorkSpace/jojo4_release/repo_bgm/第四部/assets/audio/user/title_song.mp3'),
        ],
        'p5': [
            Path('D:/GameWorkSpace/platform-releases/233-ads-20261129/tb/p5-g2/data/music/title_song.js'),
            Path('D:/CodeWorkSpace/233-ads-20261129/tb/p5-g2/data/music/title_song.js'),
        ],
    }
    return [root / '发布' / 'resubmit-20261210' / 'receipts' / f'{part}-title.js', *legacy.get(part, [])]


def resolve_title_source(part: str) -> Path | None:
    for cand in default_title_candidates(part):
        if cand.is_file():
            return cand.resolve()
    return None


def build_title_song(
    part: str,
    work_dir: Path,
    meta: dict,
    *,
    source: Path | None = None,
    title_kbps: int = 48,
    verify_hash: bool = False,
) -> tuple[bytes, dict]:
    """在发布中间目录把标题曲转码为单声道 MP3 并写入 meta['audio']['music']['title_song']。"""
    src = (source or resolve_title_source(part))
    if src is None or not Path(src).is_file():
        raise ValueError(f'缺少 {part} 标题曲源文件：{src}')
    src = Path(src).resolve()
    raw = src.read_bytes()
    input_hash = sha256_bytes(raw)
    if src.suffix.lower() == '.js':
        match = re.search(rb'JOJO_AUDIO\.music\[["\']title_song["\']\]\s*=\s*["\']([A-Za-z0-9+/=]+)["\']', raw)
        if not match:
            raise ValueError('标题曲 JS 不是可识别的 base64 MP3：' + str(src))
        raw = base64.b64decode(match[1], validate=True)
    raw_hash = sha256_bytes(raw)
    if verify_hash and raw_hash != TITLE_HASHES[part]:
        raise ValueError('默认标题曲与已核对的曲目哈希不符：' + str(src))
    directory = Path(work_dir) / 'title' / part
    directory.mkdir(parents=True, exist_ok=True)
    original = directory / ('source' + ('.mp3' if src.suffix.lower() == '.js' else src.suffix))
    original.write_bytes(raw)
    probe = json.loads(subprocess.check_output([
        'ffprobe', '-v', 'error', '-show_entries', 'stream=channels:format=duration', '-of', 'json', str(original)]))
    duration = min(TITLE_SECONDS[part], float(probe['format']['duration']))
    if duration <= TITLE_FADE:
        raise ValueError('标题曲源文件短于淡出区间：' + str(src))
    channels = probe['streams'][0]['channels']
    mono = 'pan=mono|c0=0.5*c0+0.5*c1' if channels == 2 else 'aformat=channel_layouts=mono'
    target = directory / 'title_song.mp3'
    subprocess.run([
        'ffmpeg', '-y', '-v', 'error', '-i', str(original), '-map', '0:a:0', '-vn', '-t', str(duration),
        '-af', mono + f',volume={TITLE_GAIN_DB[part]}dB,afade=t=out:st={duration - TITLE_FADE}:d={TITLE_FADE}',
        '-ar', str(TITLE_SR), '-ac', '1', '-c:a', 'libmp3lame', '-b:a', f'{title_kbps}k',
        '-map_metadata', '-1', '-id3v2_version', '0', '-write_id3v1', '0', '-write_xing', '1', str(target),
    ], check=True)
    encoded = target.read_bytes()
    if len(encoded) > 1024 * 1024:
        raise ValueError('标题曲 MP3 超过单条 base64 的 1 MiB 预算，请降低 title_kbps')
    pcm = subprocess.check_output(['ffmpeg', '-v', 'error', '-i', str(target), '-f', 's16le',
                                   '-ac', '1', '-ar', str(TITLE_SR), '-'])
    samples = len(pcm) // 2
    sec = samples / TITLE_SR
    metadata = dict(file=TITLE_FILE, sec=round(sec, 9), samples=samples, encDelay=1105,
                    loopStart=0, loopEnd=round(sec, 9))
    meta['audio']['music']['title_song'] = metadata
    for name, pack in meta['packs'].items():
        if 'title' in name and name.startswith('bg_'):
            pack['music'] = ['title_song']
    script = ('window.JOJO_AUDIO=window.JOJO_AUDIO||{music:{},sfx:{}};'
              'JOJO_AUDIO.music["title_song"]="' + base64.b64encode(encoded).decode('ascii') + '";\n').encode('ascii')
    proof = dict(name=TITLE_NAMES[part], source=str(src), source_sha256=input_hash, audio_sha256=raw_hash,
                 source_seconds=float(probe['format']['duration']), start=0, end=sec, kbps=title_kbps,
                 channels=1, sample_rate=TITLE_SR, fade_out_seconds=TITLE_FADE, bytes=len(encoded),
                 gain_db=TITLE_GAIN_DB[part], sha256=sha256_bytes(encoded), metadata=metadata)
    print('%s：标题曲 %s，0–%.6f 秒，%d kbps 单声道，%d 字节' %
          (part, TITLE_NAMES[part], sec, title_kbps, len(encoded)), flush=True)
    return script, proof


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def find_esbuild(explicit: str | Path | None = None) -> Path:
    """按显式参数、环境变量、PATH 及本机已知工作区顺序定位 esbuild，避免硬编码单一路径。"""
    candidates: list[Path] = []
    if explicit:
        candidates.append(Path(explicit))
    env_bin = os.environ.get('ESBUILD')
    if env_bin:
        candidates.append(Path(env_bin))
    which_bin = shutil.which('esbuild')
    if which_bin:
        candidates.append(Path(which_bin))
    root = Path(__file__).resolve().parents[2]
    candidates += [
        root.parent / 'rusty-lake/rusty-lake-roots-3d/node_modules/@esbuild/win32-x64/esbuild.exe',
        Path(r'D:\GameWorkSpace\rusty-lake\rusty-lake-roots-3d\node_modules\@esbuild\win32-x64\esbuild.exe'),
        Path(r'D:\GameWorkSpace\rusty-lake\rusty-lake-promo\233-listing\_ark\bin\esbuild.exe'),
    ]
    # 已知位置找得到就直接用；下面的全盘搜索要十来分钟
    for cand in candidates:
        if cand.is_file():
            return cand
    for pattern in (
        r'D:\GameWorkSpace\**\esbuild.exe',
        r'D:\CodeWorkSpace\**\esbuild.exe',
    ):
        for hit in sorted(glob.glob(pattern, recursive=True))[:4]:
            candidates.append(Path(hit))
            break
    for cand in candidates:
        if cand.is_file():
            return cand
    raise FileNotFoundError('找不到 esbuild 可执行文件，请设置 ESBUILD 环境变量或传入 --esbuild')


def compile_js(
    data: str | bytes,
    esbuild: str | Path,
    *,
    target: str = 'chrome61,es2017',
    minify: bool = False,
    format_iife: bool = False,
    sourcefile: str | None = None,
) -> str:
    """用 esbuild 统一做 ES2017/Chrome 61 降级与可选压缩。"""
    raw = data.encode('utf-8') if isinstance(data, str) else data
    cmd = [str(esbuild), '--loader=js', f'--target={target}', '--charset=utf8', '--legal-comments=none', '--log-level=error']
    if minify:
        cmd.append('--minify')
    if format_iife:
        cmd.append('--format=iife')
    if sourcefile:
        cmd.append(f'--sourcefile={sourcefile}')
    proc = subprocess.run(cmd, input=raw, stdout=subprocess.PIPE, stderr=subprocess.PIPE, check=False)
    if proc.returncode != 0:
        raise RuntimeError(f'esbuild 编译失败 ({sourcefile or "stdin"}): {proc.stderr.decode("utf-8", "replace")[:400]}')
    return proc.stdout.decode('utf-8').replace('\r\n', '\n')


def compress_png_bytes(raw: bytes, *, lossy: bool = False, quality: int = 80, verify_lossless: bool = False) -> tuple[bytes, str]:
    """将 PNG 转为 WebP（无损或指定质量有损），仅在体积更小时替换。"""
    original = Image.open(io.BytesIO(raw)).convert('RGBA')
    buf = io.BytesIO()
    if lossy:
        original.save(buf, 'WEBP', quality=quality, method=4, alpha_quality=100, use_sharp_yuv=True)
    else:
        original.save(buf, 'WEBP', lossless=True, quality=100, method=4, exact=True)
    webp = buf.getvalue()
    if verify_lossless:
        restored = Image.open(io.BytesIO(webp)).convert('RGBA')
        if restored.size != original.size or (not lossy and restored.tobytes() != original.tobytes()):
            raise ValueError('图片压缩破坏尺寸或无损像素合同')
    if len(webp) < len(raw):
        return webp, 'webp'
    return raw, 'png'


def compact_data_uri_images(
    data: bytes | str,
    cache_dir: Path,
    *,
    lossy: bool = False,
    quality: int = 80,
    verify_lossless: bool = True,
    workers: int = 4,
) -> bytes:
    """把 JS 数据包里的 PNG data URI 批量压成 WebP，并按内容哈希缓存。"""
    cache_dir.mkdir(parents=True, exist_ok=True)
    suffix = f'-q{quality}' if lossy else '-lossless'

    def convert(encoded: str) -> str:
        raw = base64.b64decode(encoded)
        target = cache_dir / (sha256_bytes(raw) + suffix + '.txt')
        if target.exists():
            try:
                Image.open(io.BytesIO(base64.b64decode(target.read_text('ascii').split(',', 1)[1]))).verify()
            except (ValueError, OSError):
                target.unlink()
        if not target.exists():
            out_b, ext = compress_png_bytes(raw, lossy=lossy, quality=quality, verify_lossless=verify_lossless)
            uri = f'data:image/{ext};base64,' + base64.b64encode(out_b).decode('ascii')
            tmp = target.with_suffix('.tmp')
            tmp.write_text(uri, 'ascii')
            os.replace(tmp, target)
        return target.read_text('ascii')

    text = data.decode('utf-8') if isinstance(data, (bytes, bytearray)) else data
    unique = list(dict.fromkeys(DATA_URI_PNG_RE.findall(text)))
    if not unique:
        return text.encode('utf-8')
    with ThreadPoolExecutor(max_workers=workers) as pool:
        converted = dict(zip(unique, pool.map(convert, unique)))
    return DATA_URI_PNG_RE.sub(lambda m: converted[m[1]], text).encode('utf-8')
