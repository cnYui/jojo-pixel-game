"""生成石之海标题素材并登记独立数据包，避免重建第五部资源影响其他游戏。

用法：在仓库根目录运行 python 第六部/游戏/tools/build_title_assets.py
可用 --font 指定系统 CJK 粗体字体；默认使用 Windows 微软雅黑粗体。
输出：第六部/游戏/assets/ui/title_a/*.png 与 第六部/游戏/data/title6.js。
图片沿用第四、五部的硬边字形、分段渐变、描边与投影算法；素材权利见 COPYRIGHT.md。
"""

import argparse
import base64
import json
from pathlib import Path
import sys

from PIL import Image, ImageColor, ImageOps


GAME = Path(__file__).resolve().parents[1]
REPO = GAME.parents[1]
OUT = GAME / "assets" / "ui" / "title_a"
REFERENCE = REPO / "第四部" / "assets" / "ui" / "title_a"
sys.path.insert(0, str(REPO / "第五部" / "tools" / "shared_art"))
import p4lib as LIB  # noqa: E402


def save_text(name, text, size, font, **style):
    image = LIB.styled_text(text, str(font), size, **style)
    image.save(OUT / f"{name}.png", optimize=True)


def build_emblem():
    # 徐伦的蝴蝶：只画左半边再镜像，保证左右对称；上翅大、下翅小，翅脉用亮色点出。
    # 21×15 像素，标题里放大 3 倍、菜单里按原尺寸都能认出蝴蝶。
    half = (
        "........k..",
        ".......k...",
        "..kkkk.kkkb",
        ".kllllkhhhb",
        "kllhhhllhlb",
        "klhhhhllhlb",
        "kllhhhllllb",
        ".kllllllllb",
        "..kkkkllkkb",
        "...kllllhlb",
        "...klhhlllb",
        "...kllllllb",
        "....kddkk..",
        ".....kk....",
    )
    palette = {"k": "#071b2b", "h": "#edffff", "l": "#82d7e6", "d": "#287990", "b": "#f4ffff"}
    width = len(half[0]) * 2 - 1
    image = Image.new("RGBA", (width, len(half) + 1))
    for y, row in enumerate(half):
        for x, key in enumerate(row):
            if key in palette:
                colour = ImageColor.getrgb(palette[key]) + (255,)
                image.putpixel((x, y), colour)
                image.putpixel((width - 1 - x, y), colour)
    image.save(OUT / "emblem.png", optimize=True)


def build_stone_free_idle():
    sheet = GAME / "assets" / "runtime-p6" / "characters" / "jolyne-motion" / "stand" / "stone-free-attack.png"
    frame0 = Image.open(sheet).convert("RGBA").crop((0, 0, 96, 80))
    bbox = frame0.getbbox()
    if bbox:
        frame0 = frame0.crop(bbox)
    frame0.save(OUT / "stone_free_idle.png", optimize=True)


def build_environment():
    source = GAME / "assets" / "p6" / "generated" / "backgrounds" / "ch01"
    layers = Image.new("RGBA", (480, 180))
    for name in ("sky", "far", "mid", "ground", "foreground"):
        layers.alpha_composite(Image.open(source / f"{name}.png").convert("RGBA"))
    # 把监狱退到人物后方，顶部渐隐以露出光束，避免原场景天花板盖住标题。
    distant = layers.resize((320, 112), Image.Resampling.NEAREST)
    image = Image.new("RGBA", (320, 180))
    image.alpha_composite(distant, (0, 68))
    pixels = image.load()
    for y in range(180):
        opacity = min(1, max(0, (y - 80) / 40))
        for x in range(320):
            r, g, b, a = pixels[x, y]
            pixels[x, y] = (round(r * .7), round(g * .86), b, round(a * opacity))
    image.save(OUT / "env.png", optimize=True)


def register_title_ui():
    # 标题图片在引擎启动前加入核心预载表，与现有 p6-runtime 的登记方式一致。
    images = {}
    for path in sorted(OUT.glob("*.png")):
        images["ui/title6/" + path.stem] = "data:image/png;base64," + base64.b64encode(path.read_bytes()).decode("ascii")
    script = (
        "// 由 tools/build_title_assets.py 生成；通过脚本重建以保持图片与登记一致。\n"
        "'use strict';\n(() => {\n  const D = window.G.D;\n"
        f"  const images = {json.dumps(images, ensure_ascii=False, separators=(',', ':'))};\n"
        "  Object.assign(D.img, images);\n"
        "  D.packKeys.core = [...new Set([...D.packKeys.core, ...Object.keys(images)])];\n"
        "})();\n"
    )
    (GAME / "data" / "title6.js").write_text(script, encoding="utf-8", newline="\n")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--font", type=Path, default=Path("C:/Windows/Fonts/msyhbd.ttc"))
    args = parser.parse_args()
    if not args.font.is_file():
        parser.error("找不到 CJK 粗体字体，请用 --font 指定本机字体路径")
    OUT.mkdir(parents=True, exist_ok=True)
    save_text("logo_main", "石之海", 60, args.font, fill=("#e7fcff", "#71d0e0", "#246b80"),
              edge="#10283b", shadow="#06151d", edge_w=3, shadow_d=(3, 4), inner="#ffffff", spacing=4)
    # 系列名直接复用已认可的字形，保持第三到第六部相同的系列标识。
    Image.open(REFERENCE / "logo_sub.png").save(OUT / "logo_sub.png", optimize=True)
    save_text("logo_en", "STONE  OCEAN", 11, args.font, fill=("#9be7f5", "#9be7f5"),
              edge="#10283b", shadow=None, edge_w=1, spacing=3)
    original = Image.open(REFERENCE / "go.png").convert("RGBA")
    cold = ImageOps.colorize(ImageOps.grayscale(original), "#06151d", "#9be7f5").convert("RGBA")
    cold.putalpha(original.getchannel("A"))
    cold.save(OUT / "go.png", optimize=True)
    build_emblem()
    build_stone_free_idle()
    build_environment()
    register_title_ui()
    print("石之海标题素材和独立数据包已生成：", OUT)


if __name__ == "__main__":
    main()
