"""将本机未跟踪的三、四、五部标题主题曲安装到已被 .gitignore 忽略的 assets/audio/user/ 目录。

用法：python -B tools/dev/install_local_title_songs.py
原因：
  1. 严格遵守版权红线，主题曲不提交到 GitHub，也不写进 data/data_meta.js；
  2. 放在 assets/audio/user/title_song.js 而非 data/music/，完全不干扰 p5_contract.py、
     test_asset_contract.py 与 make_demo.py 对 data/music/ 的白名单校验；
  3. engine/shared/audio.js 在本机 HTTP 模式下会自动探测并播放该文件。
"""
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RECEIPTS = ROOT / "发布" / "resubmit-20261210" / "receipts"
TARGETS = {
    "p3": ROOT / "assets" / "audio" / "user" / "title_song.js",
    "p4": ROOT / "第四部" / "游戏" / "assets" / "audio" / "user" / "title_song.js",
    "p5": ROOT / "第五部" / "游戏" / "assets" / "audio" / "user" / "title_song.js",
}


def main():
    for part, dst in TARGETS.items():
        src = RECEIPTS / f"{part}-title.js"
        if not src.is_file():
            print(f"跳过 {part}：未找到 {src}")
            continue
        dst.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(src, dst)
        print(f"已安装 {part}: {dst} ({dst.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
