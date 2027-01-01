"""生成第五部标题页用的黄金体验高清待机帧，并登记进首屏预载表。

用法：在仓库根目录运行 python -B 第五部/tools/art/build_title_goldexp.py
原因：战斗用的 stand-remaster.js 会先把 57px 高清原画缩成 11x31 小图再放大 3.9 倍，
      导致标题页黄金体验模糊；提取原生高清待机首帧可与第三部、第六部标题页一致。
输出：第五部/游戏/assets/ui/title5/goldexp_idle.png 与 第五部/游戏/data/title5_stand.js。
"""
import base64
import io
import json
import re
from pathlib import Path

from PIL import Image

HERE = Path(__file__).resolve().parent
GAME = HERE.parents[1] / "游戏"
SOURCE = GAME / "data" / "stand-remaster.js"
OUT_PNG = GAME / "assets" / "ui" / "title5" / "goldexp_idle.png"
OUT_JS = GAME / "data" / "title5_stand.js"
KEY = "ui/title5/goldexp_idle"


def main():
    text = SOURCE.read_text(encoding="utf-8")
    match = re.search(r"=\s*(\{.*\})\s*;?\s*$", text, re.S)
    if not match:
        raise ValueError("无法解析 stand-remaster.js")
    data = json.loads(match.group(1))
    stand_key = data.get("aliases", {}).get("goldexp", "goldexp")
    spec = data["stands"][stand_key]
    uri = spec["image"]
    if "," not in uri:
        raise ValueError("goldexp 图像不是 data URI")
    sheet = Image.open(io.BytesIO(base64.b64decode(uri.split(",", 1)[1]))).convert("RGBA")
    cw, ch = spec["cell"]
    row = spec["animations"]["idle"]["row"]
    frame = sheet.crop((0, row * ch, cw, (row + 1) * ch))
    bbox = frame.getbbox()
    if not bbox:
        raise ValueError("goldexp idle 首帧为空")
    cropped = frame.crop(bbox)
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    cropped.save(OUT_PNG, optimize=True)
    b64 = "data:image/png;base64," + base64.b64encode(OUT_PNG.read_bytes()).decode("ascii")
    script = (
        "// 由 第五部/tools/art/build_title_goldexp.py 生成；标题页黄金体验高清待机帧。\n"
        "'use strict';\n(() => {\n  const D = window.G.D;\n"
        f'  const images = {{"{KEY}":"{b64}"}};\n'
        "  Object.assign(D.img, images);\n"
        "  D.packKeys.core = [...new Set([...D.packKeys.core, ...Object.keys(images)])];\n"
        "})();\n"
    )
    OUT_JS.write_text(script, encoding="utf-8", newline="\n")
    print("已生成", OUT_PNG, cropped.size, "->", OUT_JS.name, len(script), "bytes")


if __name__ == "__main__":
    main()
