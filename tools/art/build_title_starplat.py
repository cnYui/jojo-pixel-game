"""生成第三部标题页用的白金之星高清待机帧，并登记进预载表。

用法：在仓库根目录运行 python tools/art/build_title_starplat.py
原因：战斗里的白金之星是把 12-06 骨骼烘焙新图集（assets/chars_new/starplat，96×72 一格）缩到 61×45 的版本，
标题页放大后发糊；标题只用待机首帧，直接取高清原图裁到不透明包围盒，不动战斗图集。
输出：assets/ui/title_a/starplat_idle.png 与 data/title_starplat.js（键 ui/title_a/starplat_idle）。
"""
import base64
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "assets" / "chars_new" / "starplat" / "starplat.png"
OUT = ROOT / "assets" / "ui" / "title_a" / "starplat_idle.png"


def main():
    sheet = Image.open(SOURCE).convert("RGBA")
    frame = sheet.crop((0, 0, 96, 72))          # 待机行第 0 帧
    frame = frame.crop(frame.getbbox())
    frame.save(OUT, optimize=True)
    data = "data:image/png;base64," + base64.b64encode(OUT.read_bytes()).decode("ascii")
    script = (
        "// 由 tools/art/build_title_starplat.py 生成；标题页白金之星高清待机帧。\n"
        "'use strict';\n(() => {\n  const D = window.G.D;\n"
        f"  const images = {{\"ui/title_a/starplat_idle\":\"{data}\"}};\n"
        "  Object.assign(D.img, images);\n"
        "  D.packKeys.core = [...new Set([...D.packKeys.core, ...Object.keys(images)])];\n"
        "})();\n"
    )
    (ROOT / "data" / "title_starplat.js").write_text(script, encoding="utf-8", newline="\n")
    print("已生成", OUT, frame.size)


if __name__ == "__main__":
    main()
