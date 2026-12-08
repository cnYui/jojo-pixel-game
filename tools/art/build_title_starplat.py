"""生成第三部标题页用的白金之星高清待机帧，并登记进预载表。

用法：在仓库根目录运行 python tools/art/build_title_starplat.py
原因：标题与三至六部战斗必须使用用户选定的同一设计；从新图集元数据取待机首帧，避免继续读旧图。
输出：assets/ui/title_a/starplat_idle.png 与 data/title_starplat.js（键 ui/title_a/starplat_idle）。
"""
import base64
import json
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / "assets" / "stands" / "starplat-v3" / "atlas.png"
OUT = ROOT / "assets" / "ui" / "title_a" / "starplat_idle.png"


def main():
    sheet = Image.open(SOURCE).convert("RGBA")
    meta = json.loads(SOURCE.with_suffix('.json').read_text(encoding='utf-8'))
    w, h = meta['cell']
    row = meta['animations']['idle']['row']
    frame = sheet.crop((0, row * h, w, (row + 1) * h))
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
