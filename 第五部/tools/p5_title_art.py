# 标题页 A 方案（金色徽章 + 罗马黄昏）的画面素材：大标题字、瓢虫胸针、ゴ 字和淡化用的罗马背景。
#   用法：python 第五部/tools/p5_title_art.py   输出 第五部/assets/ui/title5/*.png（构建时自动进 core 包）
#   大字沿用第四部 UI 的描边渐变字（Noto Sans SC Black），罗马全景原图是本机 GPT 生图，放在 assets/bg_src/p5_title_rome.png。
import sys
from PIL import Image
from p5_paths import ASSETS, P5, SHARED_ART

sys.path.insert(0, str(SHARED_ART))
import p4lib as LIB  # noqa: E402

OUT = ASSETS / 'ui/title5'
INK = '#2a1030'          # 标题字描边：深紫，和放射光底色同一色系
GOLD3 = ('#fff6d0', '#f2c94c', '#b8741a')

# 乔鲁诺领口的金色瓢虫胸针，15×15 手点像素（k 描边、h 头、e 头部反光、g 金、l 高光、d 暗金、s 斑点、m 中缝）
LADYBUG = [
    '...k.......k...',
    '....k.....k....',
    '.....kkkkk.....',
    '....kehhhhk....',
    '..kkkkkkkkkkk..',
    '.kllgggmggggdk.',
    'klgssggmggssgdk',
    'klgssggmggssgdk',
    'klgggggmggggggk',
    'klssgggmgggssdk',
    'kgggsggmggsgggk',
    '.kggssgmgssggk.',
    '..kdgggmgggdk..',
    '...kkddkddkk...',
    '....kkk.kkk....',
]
LADYBUG_COL = {'k': '#0c0414', 'h': '#2a1208', 'e': '#8a5a30', 'g': '#f2c94c', 'l': '#fff6d0', 'd': '#c88a2a',
               's': '#3a1c08', 'm': '#5a2c0c'}


def text(name, s, size, fill, edge=INK, shadow='#0e0618', edge_w=2, shadow_d=(2, 2), inner=None, spacing=0):
    im = LIB.styled_text(s, LIB.gfont_full('Noto Sans SC', 900), size, fill=fill, edge=edge, shadow=shadow,
                         edge_w=edge_w, shadow_d=shadow_d, inner=inner, spacing=spacing)
    im = im.crop(im.getbbox())
    im.save(OUT / f'{name}.png')
    return im


def ladybug():
    im = Image.new('RGBA', (len(LADYBUG[0]), len(LADYBUG)))
    for y, row in enumerate(LADYBUG):
        for x, k in enumerate(row):
            if k in LADYBUG_COL:
                im.putpixel((x, y), LIB.hexc(LADYBUG_COL[k]))
    im.save(OUT / 'ladybug.png')


def rome():
    # 原图 1536×1024，取中间 16:9 横带（第 80–944 行）整块缩到 320×180；游戏里按 45% 透明度叠在放射光上
    src = Image.open(ASSETS / 'bg_src/p5_title_rome.png').convert('RGB')
    src.crop((0, 80, 1536, 944)).resize((320, 180), Image.Resampling.BOX).save(OUT / 'rome.png')


def build():
    LIB.FONTS = str(P5 / 'tools/font_cache')
    OUT.mkdir(parents=True, exist_ok=True)
    text('logo_main', '黄金之风', 60, GOLD3, shadow_d=(3, 4), edge_w=3, inner='#ffffff', spacing=4)
    text('logo_sub', 'JoJo的奇妙冒险', 18, ('#f4e8ff', '#c8a8f0'))
    text('logo_en', 'GOLDEN  WIND', 11, ('#f2c94c', '#f2c94c'), shadow=None, edge_w=1, spacing=3)
    text('go', 'ゴ', 26, ('#d090ff', '#8a3cc8'), edge='#1a0828', shadow=None)
    ladybug()
    rome()


if __name__ == '__main__':
    build()
    print('标题页素材已写入', OUT)
