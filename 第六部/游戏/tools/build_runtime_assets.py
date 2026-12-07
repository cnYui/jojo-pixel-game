"""把第六部原始图层和 Q 版图集等比缩到共用引擎的逻辑像素尺寸。"""

from pathlib import Path

from PIL import Image


ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "assets" / "runtime-p6"
GENERATED = ROOT / "assets" / "p6" / "generated"


def save_scaled(source: Path, destination: Path, factor: float = 0.5) -> None:
    image = Image.open(source).convert("RGBA")
    size = (round(image.width * factor), round(image.height * factor))
    image.resize(size, Image.Resampling.NEAREST).save(destination, optimize=True)


def build_backgrounds() -> None:
    for chapter in range(1, 16):
        name = f"ch{chapter:02d}"
        output = GENERATED / "backgrounds" / name
        output.mkdir(parents=True, exist_ok=True)
        source = ASSETS / "backgrounds-v2" / name
        for layer in ("sky", "far", "mid", "ground", "foreground"):
            save_scaled(source / f"{layer}.png", output / f"{layer}.png")


def build_body_atlas(actor: str) -> None:
    source = ASSETS / "characters" / "party-motion"
    output = GENERATED / "characters" / "party-motion"
    output.mkdir(parents=True, exist_ok=True)
    cell = (40, 32)
    width, height = 80, 64
    actions = ["idle", "walk", "dodge", "attack", "skill", "hurt", "down"]
    atlas = Image.new("RGBA", (cell[0] * 8, cell[1] * len(actions)))
    sheets = [
        (source / f"{actor}-atlas.png", (0, 1, 2), (0, 1, 2)),
        (source / f"{actor}-combat.png", (0, 1), (3, 4)),
    ]
    for path, source_rows, destination_rows in sheets:
        sheet = Image.open(path).convert("RGBA")
        for source_row, destination_row in zip(source_rows, destination_rows):
            source_y = source_row * height
            frame_row = sheet.crop((0, source_y, width * 8, source_y + height))
            atlas.paste(frame_row.resize((cell[0] * 8, cell[1]), Image.Resampling.NEAREST), (0, destination_row * cell[1]))
    # 受击和倒地帧放在人物专属动作图的最后一行，动作可以由 G.Atlas 的普通行映射播放。
    combat = Image.open(source / f"{actor}-combat.png").convert("RGBA")
    for destination_row, source_row in ((5, 1), (6, 2)):
        frame = combat.crop((source_row * width, 0, source_row * width + width, height))
        atlas.paste(frame.resize(cell, Image.Resampling.NEAREST), (0, destination_row * cell[1]))
    atlas.save(output / f"{actor}.png", optimize=True)


def build_enemy_atlas(actor: str) -> None:
    source = ASSETS / "characters" / "enemy-motion" / f"{actor}-atlas.png"
    output = GENERATED / "characters" / "enemy-motion"
    output.mkdir(parents=True, exist_ok=True)
    image = Image.open(source).convert("RGBA")
    image.resize((image.width // 2, image.height // 2), Image.Resampling.NEAREST).save(output / f"{actor}.png", optimize=True)


def build_stone_free() -> None:
    source = ASSETS / "characters" / "jolyne-motion" / "stand" / "stone-free-attack.png"
    output = GENERATED / "characters" / "stands"
    output.mkdir(parents=True, exist_ok=True)
    image = Image.open(source).convert("RGBA")
    image.resize((image.width // 2, image.height // 2), Image.Resampling.NEAREST).save(output / "stone-free.png", optimize=True)


def main() -> None:
    build_backgrounds()
    for actor in ("jolyne", "ermes", "ff", "weather", "anasui", "jotaro", "emporio"):
        build_body_atlas(actor)
    enemy_motion = ASSETS / "characters" / "enemy-motion" / "motion.js"
    import json
    import re

    text = enemy_motion.read_text(encoding="utf-8")
    match = re.search(r"window\.P6_ENEMY_MOTION\s*=\s*(\{.*\});", text)
    if not match:
        raise ValueError("第六部敌人动作表格式不匹配")
    json.loads(match.group(1))
    source_dir = ASSETS / "characters" / "enemy-motion"
    for atlas in source_dir.glob("*-atlas.png"):
        actor = atlas.stem.removesuffix("-atlas")
        if actor.endswith("-left"):
            continue
        build_enemy_atlas(actor)
    build_stone_free()


if __name__ == "__main__":
    main()
