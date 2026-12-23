"""仅在爱奇艺打包时净化各部共用资源及界面文案。"""
from __future__ import annotations

import base64
import io
import json
import re
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

if __package__:
    from .audit_xhs_1208 import js_tokens
else:
    from audit_xhs_1208 import js_tokens

KANA_RE = re.compile(r'[\u3040-\u30ff\u31f0-\u31ff]')
UESC_KANA_RE = re.compile(r'\\u30[4-9a-fA-F][0-9a-fA-F]')
DATA_URI_PNG_RE = re.compile(r'data:image/png;base64,([A-Za-z0-9+/=]+)')

# Longest-first Japanese -> Chinese battle/stand/dialogue map across P3-P6.
KANA_REPLACEMENTS: list[tuple[str, str]] = [
    ('チープ・トリック・背後の囁き', '廉价把戏·背后低语'),
    ('普奇神父／メイド・イン・ヘブン', '普奇神父／天堂制造'),
    ('普奇神父／ホワイトスネイク', '普奇神父／白蛇'),
    ('凡苏斯／アンダー・ワールド', '凡苏斯／地底世界'),
    ('里奇艾尔／スカイ・ハイ', '里奇艾尔／骇人飞虫'),
    ('ハーヴェスト・総出', '收获重击·全员出动'),
    ('メイド・イン・ヘブン', '天堂制造'),
    ('ホワイトスネイク', '白蛇'),
    ('アンダー・ワールド', '地底世界'),
    ('ウェザー・リポート', '天气预报'),
    ('ヘビー・ウェザー', '狂风暴雨'),
    ('ストーン・フリー', '石之自由'),
    ('ダイバー・ダウン', '潜行者'),
    ('フー・ファイターズ', '斗魂骇客'),
    ('スカイ・ハイ', '骇人飞虫'),
    ('ザ・ワールド', '世界'),
    ('キッス', '亲吻'),
    ('F・F', 'F·F'),
    ('ボラボララッシュ', '波拉波拉连打'),
    ('ロデオ・ショット', '牛仔疾射'),
    ('再生（リプレイ）', '回放再现'),
    ('キラー・ヘイズ', '致命薄雾'),
    ('エピタフ · 剃刀', '墓志铭·剃刀'),
    ('U エピタフ', 'U 墓志铭'),
    ('エピタフ', '墓志铭'),
    ('リプレイ', '回放再现'),
    ('産まれろ生命よッ！', '诞生吧，生命！'),
    ('柔ラカクシマシタッ！', '已经软化了！'),
    ('ブルっちまう特技だろ……', '真是令人发抖的特技啊……'),
    ('ハッ……ハッ……', '哈……哈……'),
    ('ui/menace/ゴ', 'ui/menace/威'),
    ('ui/menace/ド', 'ui/menace/震'),
    ('ui/sfx/シュバババ', 'ui/sfx/唰唰唰！'),
    ('ui/sfx/バキッ!!', 'ui/sfx/啪嚓!!'),
    ('ui/sfx/バチバチッ', 'ui/sfx/噼啪作响！'),
    ('ui/sfx/メキメキッ', 'ui/sfx/咔嚓嚓！'),
    ('ui/sfx/オラオラ', 'ui/sfx/欧拉欧拉'),
    ('ui/sfx/ムダムダ', 'ui/sfx/木大木大'),
    ('ui/sfx/キィン！', 'ui/sfx/铿！'),
    ('ui/sfx/ギギギ…', 'ui/sfx/嘎吱吱…'),
    ('ui/sfx/ギクッ!', 'ui/sfx/一惊!'),
    ('ui/sfx/ギュルッ', 'ui/sfx/嗖卷！'),
    ('ui/sfx/ゴオオッ', 'ui/sfx/轰隆隆！！'),
    ('ui/sfx/ゴゴゴゴ', 'ui/sfx/隆隆隆……'),
    ('ui/sfx/シュバッ', 'ui/sfx/唰！'),
    ('ui/sfx/ジュウウ', 'ui/sfx/滋——'),
    ('ui/sfx/チッチッ', 'ui/sfx/啧啧'),
    ('ui/sfx/ドン!!', 'ui/sfx/咚'),
    ('ui/sfx/パリン!', 'ui/sfx/哗啦!'),
    ('ui/sfx/ガオン', 'ui/sfx/嗡——！'),
    ('ui/sfx/ガキッ', 'ui/sfx/咔！'),
    ('ui/sfx/ガシッ', 'ui/sfx/铮！'),
    ('ui/sfx/ギギ…', 'ui/sfx/嘎吱…'),
    ('ui/sfx/ギュッ', 'ui/sfx/紧绷！'),
    ('ui/sfx/ギロッ', 'ui/sfx/锐目！'),
    ('ui/sfx/ゴオッ', 'ui/sfx/轰！'),
    ('ui/sfx/シュッ', 'ui/sfx/唰！'),
    ('ui/sfx/ズガッ', 'ui/sfx/轰击！'),
    ('ui/sfx/ズバッ', 'ui/sfx/斩！'),
    ('ui/sfx/ズルッ', 'ui/sfx/滑脱！'),
    ('ui/sfx/タク…', 'ui/sfx/嗒…'),
    ('ui/sfx/チク…', 'ui/sfx/嘀…'),
    ('ui/sfx/ドクン', 'ui/sfx/扑通！'),
    ('ui/sfx/ドゴォ', 'ui/sfx/轰！！'),
    ('ui/sfx/ドサッ', 'ui/sfx/扑通'),
    ('ui/sfx/ドドド', 'ui/sfx/轰隆隆'),
    ('ui/sfx/バキィ', 'ui/sfx/砰！！'),
    ('ui/sfx/ピシッ', 'ui/sfx/噼！'),
    ('ui/sfx/ポロッ', 'ui/sfx/啪嗒'),
    ('ui/sfx/ふん', 'ui/sfx/哼'),
    ('オラオラオラ', '欧拉欧拉欧拉'),
    ('オラオラ', '欧拉欧拉'),
    ('オラァッ！', '欧拉！'),
    ('オラァッ', '欧拉！'),
    ('オラッ', '欧拉！'),
    ('ムダムダッ！', '木大木大！'),
    ('ムダムダ', '木大木大'),
    ('ムダ', '木大'),
    ('アリアリ', '阿里阿里'),
    ('シュバババ', '唰唰唰！'),
    ('バキッ!!', '啪嚓!!'),
    ('バチバチッ', '噼啪作响！'),
    ('メキメキッ', '咔嚓嚓！'),
    ('キィン！', '铿！'),
    ('ギギギ…', '嘎吱吱…'),
    ('ギクッ!', '一惊!'),
    ('ギクッ', '一惊'),
    ('ギュルッ', '嗖卷！'),
    ('ゴオオッ', '轰隆隆！！'),
    ('ゴゴゴゴ', '隆隆隆……'),
    ('ゴゴゴ', '隆隆隆'),
    ('シュバッ', '唰！'),
    ('ジュウウ', '滋——'),
    ('チッチッ', '啧啧'),
    ('ドン!!', '咚'),
    ('パリン!', '哗啦!'),
    ('ガオン', '嗡——！'),
    ('ガキッ', '咔！'),
    ('ガシッ', '铮！'),
    ('ギギ…', '嘎吱…'),
    ('ギュッ', '紧绷！'),
    ('ギロッ', '锐目！'),
    ('ゴオッ', '轰！'),
    ('シュッ', '唰！'),
    ('ズガッ', '轰击！'),
    ('ズバッ', '斩！'),
    ('ズルッ', '滑脱！'),
    ('タク…', '嗒…'),
    ('チク…', '嘀…'),
    ('ドクン', '扑通！'),
    ('ドゴォ', '轰！！'),
    ('ドサッ', '扑通'),
    ('ドドド', '轰隆隆'),
    ('バキィ', '砰！！'),
    ('バラッ', '哗啦！'),
    ('ピシッ', '噼！'),
    ('ポロッ', '啪嗒'),
    ('ふん', '哼'),
    ('ポン', '嘭'),
    ('ゴ', '威'),
    ('ド', '震'),
    ('・', '·'),
]

# Sensitive review wording sanitized for iQIYI packages only (applied post-esbuild).
TEXT_REPLACEMENTS: list[tuple[str, str]] = [
    ('GAME_DATA 没加载', '资源数据没加载'),
    ('奖金高达五千万美元', '奖金丰厚'),
    ('继续游戏', '继续游玩'),
    ('同人游戏', '同人作品'),
    ('传接球游戏', '传接球挑战'),
    ('游戏', '互动'),
    ('￥', '零钱 '),
    ('¥', '零钱 '),
    ('第2章　监狱面试', '第2章　高墙面试'),
    ('绿海豚街监狱', '绿海豚街重管所'),
    ('JAIL HOUSE LOCK · 监狱枷锁', 'JAIL HOUSE LOCK · 重管枷锁'),
    ('监狱枷锁', '重管枷锁'),
    ('越狱犯', '逃脱犯'),
    ('越狱', '突围'),
    ('监狱', '收容所'),
    ('禁止吸烟', '禁止明火'),
    ('抽烟', '点香'),
    ('吸烟', '明火'),
    ('香烟', '卷烟'),
    ('赌过几把', '较量过几局'),
    ('跟我赌一把', '跟我比一局'),
    ('赌注嘛', '彩头嘛'),
    ('赌上了', '押上了'),
    ('赌什么', '比什么'),
    ('赌就赌', '比就比'),
    ('那就赌', '那就比'),
    ('赌约', '约定'),
    ('赌局', '牌局'),
    ('赌徒', '对手'),
    ('赌注', '彩头'),
]

JP_WORDS_STUB = (
    '(function(){'
    'const D=window.GAME_DATA;'
    'D.jpWords={translations:{},skills:{},heroes:{},font:{},rushSfx:{}};'
    '})();\n'
)

P4_BG_KEYS_TO_PATCH = {
    'bg/morning_corner/near',
    'bg/morning_corner_rain/near',
    'bg/morioh_avenue/near',
    'bg/street_crossing/near',
}


# 按界面上下文逐条匹配，避免误改模板插值、正则及其他平台共用的源码。
P7_SOURCE_REPLACEMENTS: dict[str, tuple[tuple[str, str], ...]] = {
    'src/tour-ui.js': (
        ("text('$ '+s.money,619,25,24,gold,'right');",
         "text('旅费 '+s.money,619,25,24,gold,'right',100);"),
        ("text('水袋 '+s.water+'     饲料 '+s.feed+'     马力 '+s.stamina+'     耐久 '+s.gear,264,27,14,cream);",
         "text('水袋 '+s.water+'     饲料 '+s.feed+'     马力 '+s.stamina+'     耐久 '+s.gear,264,27,14,cream,'left',245);"),
        ("'    风险 '+r.risk+'    $'+r.money", "'    风险 '+r.risk+'  旅费 '+r.money"),
        ("feedback(o.name+'已补充，花费 $'+o.price)", "feedback(o.name+'已补充，旅费 −'+o.price)"),
        ("text(can.ok?'$'+o.price:can.reason,611,y+17,13,c,'right')",
         "text(can.ok?'旅费 '+o.price:can.reason,611,y+17,13,c,'right',96)"),
        ("['赛段奖金','+$'+history.reward]", "['赛段奖金','+'+history.reward]"),
        ("['剩余现金','$'+s.money]", "['剩余旅费',s.money]"),
    ),
    'src/ui/continental.js': (
        ("button('带上盘缠   +$14'", "button('带上盘缠   +14'"),
        ("const stats=['$ '+s.money,", "const stats=['旅费 '+s.money,"),
        ("stats.forEach((v,i)=>text(v,[20,104,178,264,365,474][i],176,15,i===0?gold:i===5?blue:paper));",
         "stats.forEach((v,i)=>text(v,[20,104,178,264,365,474][i],176,15,i===0?gold:i===5?blue:paper,'left',i===0?76:620));"),
        ("(i?'同行 +1   ':'$4   ')", "(i?'同行 +1   ':'旅费4  ')"),
        ("right('旅费   $ '+s.money,", "right('旅费   '+s.money,"),
        ("'补 '+Math.min(q,cap-s[k])+'     $'+price",
         "'补 '+Math.min(q,cap-s[k])+'  旅费 '+price"),
        ("labels=['$ 7','$ 11','$ 16'];prompt='树给了 $'+(cost+paid)+'，已经用去 $'+paid+'，还应付多少？';",
         "labels=['7 枚','11 枚','16 枚'];prompt='树给了 '+(cost+paid)+' 枚，用去 '+paid+' 枚，还应付多少枚？';"),
        ("' 分     奖金 $'+h.reward", "' 分     奖金 '+h.reward"),
        ("'     旅费 $'+s.money", "'     旅费 '+s.money"),
    ),
    'src/data/stages/continental.js': (
        ('// 赛段按戏剧冲突归并。价格与耗时是游戏数值，现金单位是旅费美元。',
         '// 赛段按戏剧冲突归并。价格统一以旅费表示，避免与现实金额混淆。'),
    ),
}


def _remove_currency_glyphs(text: str) -> str:
    """删除旧货币字形，避免两个符号被替成同一个多字键而覆盖宽度记录。"""
    pattern = re.compile(
        r'''([,{]\s*)["'](?:¥|￥|\\u00a5|\\uffe5)["']\s*:\s*'''
        r'\[\s*-?\d+(?:\s*,\s*-?\d+)*\s*\]\s*(,?)', re.IGNORECASE
    )

    def remove(match):
        # 保留相邻成员间的逗号；末尾成员则连同前置逗号一起移除。
        return match[1] if match[2] or match[1].lstrip().startswith('{') else ''

    # 相邻两个字形会共用分隔符，重复扫描才能把两者都删除。
    while True:
        text, count = pattern.subn(remove, text)
        if not count:
            return text


def _patch_p7_source(name: str, text: str) -> str:
    for source, replacements in P7_SOURCE_REPLACEMENTS.items():
        if name != source and not name.endswith('/' + source):
            continue
        for old, new in replacements:
            count = text.count(old)
            if count != 1:
                raise ValueError(f'第七部净化锚点不符：{name}，预期 1 次，实际 {count} 次：{old!r}')
            text = text.replace(old, new, 1)
        break
    return text


def translate_kana(text: str) -> str:
    for old, new in KANA_REPLACEMENTS:
        if old in text:
            text = text.replace(old, new)
    return text


def apply_text_replacements(text: str, extra_replacements: dict[str, str] | None = None) -> str:
    text = _remove_currency_glyphs(text)
    text = translate_kana(text)
    pairs = list(TEXT_REPLACEMENTS)
    if extra_replacements:
        for k, v in extra_replacements.items():
            if not any(old == k for old, _ in pairs):
                pairs.append((k, v))
    pairs.sort(key=lambda kv: len(kv[0]), reverse=True)
    for original, revised in pairs:
        if original in text:
            text = text.replace(original, revised)
        if '\\u' in text:
            # JSON 常保留英文而只转义中文，逐字兼容两种表示才不会漏掉旧报错。
            pattern = ''.join(
                '(?:' + re.escape(ch) + '|(?i:' + re.escape(r'\u%04x' % ord(ch)) + '))'
                for ch in original
            )
            text = re.sub(pattern, lambda _match: revised, text)
    return text


def patch_font_engine_js(code: str) -> str:
    """Ensure Font falls back to system canvas text whenever bitmap sheet is omitted."""
    code = code.replace('\r\n', '\n')
    # Exact anchors from engine/font.js (shared identically across P3-P6).
    old_img = 'this.img = m ? G.image(m.image) : null;'
    new_img = 'this.img = m && m.image ? G.image(m.image) : null;'
    if old_img not in code:
        raise RuntimeError('Unexpected engine/font.js: missing this.img initializer')
    code = code.replace(old_img, new_img, 1)

    old_raw = (
        "        else if (!gl && WS.indexOf(ch) < 0) {\n"
        "          noteMissing(ch);\n"
        "          g.fillStyle = color;\n"
        "          g.font = this.size + 'px SimSun, \"NSimSun\", serif';"
    )
    new_raw = (
        "        else if ((!gl || !atlas) && WS.indexOf(ch) < 0) {\n"
        "          if (this.img) noteMissing(ch);\n"
        "          g.fillStyle = color;\n"
        "          g.font = this.size + 'px SimSun, \"NSimSun\", \"PingFang SC\", \"Microsoft YaHei\", serif';"
    )
    if old_raw not in code:
        raise RuntimeError('Unexpected engine/font.js: missing raw() fallback block')
    code = code.replace(old_raw, new_raw, 1)
    return code


def patch_ui_cards_js(code: str) -> str:
    """Prevent G.image(undefined) when iQIYI localized sfx entries intentionally omit .image."""
    code = code.replace('\r\n', '\n')
    old = 'function imgOf(meta) {\n    if (!meta) return null;'
    new = 'function imgOf(meta) {\n    if (!meta || !meta.image) return null;'
    if old not in code:
        raise RuntimeError('Unexpected engine/ui_cards.js: missing imgOf check')
    return code.replace(old, new, 1)


def patch_menace_calls_js(code: str) -> str:
    """Normalize menacing default char & literal 'ゴ'/'ド' calls before bundle compilation."""
    code = code.replace("char: 'ゴ'", "char: '威'")
    code = code.replace("char:'ゴ'", "char:'威'")
    code = code.replace("char: 'ド'", "char: '震'")
    code = code.replace("char:'ド'", "char:'震'")
    return translate_kana(code)


def _load_cjk_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for path in (
        r'C:\Windows\Fonts\simsun.ttc',
        r'C:\Windows\Fonts\msyh.ttc',
        r'C:\Windows\Fonts\simhei.ttf',
    ):
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def _paint_clean_rect(
    im: Image.Image,
    box: tuple[int, int, int, int],
    is_text_px,
    *,
    horizontal: bool = True,
) -> None:
    """Replace only masked text pixels with nearest non-text sample on the same row/col."""
    px = im.load()
    x0, y0, x1, y1 = box
    w, h = im.size
    x0, y0 = max(0, x0), max(0, y0)
    x1, y1 = min(w, x1), min(h, y1)
    mask = [[False] * (x1 - x0) for _ in range(y1 - y0)]
    for y in range(y0, y1):
        for x in range(x0, x1):
            r, g, b = px[x, y][:3]
            if is_text_px(r, g, b):
                mask[y - y0][x - x0] = True

    if horizontal:
        for y in range(y0, y1):
            clean = [px[x, y] for x in range(x0, x1) if not mask[y - y0][x - x0]]
            if not clean:
                continue
            for x in range(x0, x1):
                if mask[y - y0][x - x0]:
                    best = min(
                        ((abs(sx - x), px[sx, y]) for sx in range(x0, x1) if not mask[y - y0][sx - x0]),
                        key=lambda t: t[0],
                    )[1]
                    px[x, y] = best
    else:
        for x in range(x0, x1):
            clean = [px[x, y] for y in range(y0, y1) if not mask[y - y0][x - x0]]
            if not clean:
                continue
            for y in range(y0, y1):
                if mask[y - y0][x - x0]:
                    best = min(
                        ((abs(sy - y), px[x, sy]) for sy in range(y0, y1) if not mask[y - y0][sy - x0]),
                        key=lambda t: t[0],
                    )[1]
                    px[x, y] = best


def _draw_crisp_text(im: Image.Image, xy: tuple[int, int], text: str, size: int, fill: tuple[int, int, int, int]):
    """Draw non-antialiased crisp bitmap-like Chinese text onto pixel art."""
    tmp = Image.new('RGBA', im.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(tmp)
    d.fontmode = '1'
    d.text(xy, text, font=_load_cjk_font(size), fill=fill)
    im.alpha_composite(tmp)


def patch_p4_bg_png(key: str, raw_png: bytes) -> bytes:
    """Clean Japanese/tobacco storefront & street signs on P4 Morioh backgrounds."""
    if key not in P4_BG_KEYS_TO_PATCH:
        return raw_png
    im = Image.open(io.BytesIO(raw_png)).convert('RGBA')

    if key in ('bg/morning_corner/near', 'bg/morning_corner_rain/near'):
        # 1. Red sign "たばこ" at ~(278,94)-(336,111) -> "百货"
        _paint_clean_rect(im, (278, 94, 336, 111), lambda r, g, b: (r + g + b) / 3 > 125 and g > 75)
        _draw_crisp_text(im, (293, 96), '百货', 13, (250, 248, 245, 255))
        # 2. Asphalt "止まれ" at ~(175,148)-(242,168) -> clean asphalt
        _paint_clean_rect(im, (175, 148, 242, 168), lambda r, g, b: max(r, g, b) > 135)

    elif key == 'bg/morioh_avenue/near':
        # 1. Left red sign "たばこ" at ~(22,63)-(78,81) -> "百货"
        _paint_clean_rect(im, (22, 63, 78, 81), lambda r, g, b: (r + g + b) / 3 > 125 and g > 75)
        _draw_crisp_text(im, (36, 65), '百货', 13, (250, 248, 245, 255))
        # 2. Right purple sign "シンデレラ" at ~(845,63)-(932,78) -> "造型馆"
        _paint_clean_rect(im, (845, 63, 932, 78), lambda r, g, b: r > 100 or g > 80)
        _draw_crisp_text(im, (870, 64), '造型馆', 12, (252, 232, 136, 255))

    elif key == 'bg/street_crossing/near':
        # 1. Left green sign "くすり" across pole (x=12..72, skip pole column x=20..28) -> "便民"
        _paint_clean_rect(im, (12, 72, 22, 90), lambda r, g, b: min(r, g, b) > 125)
        _paint_clean_rect(im, (28, 72, 72, 90), lambda r, g, b: min(r, g, b) > 125)
        _draw_crisp_text(im, (35, 74), '便民', 13, (245, 250, 246, 255))
        # 2. Cream sign "カメラ" (left of "DPE") at ~(124,72)-(174,90)
        _paint_clean_rect(im, (124, 72, 174, 90), lambda r, g, b: max(r, g) < 165)
        _draw_crisp_text(im, (134, 74), '影像', 13, (24, 42, 92, 255))
        # 3. Blue road sign "杜王グランドホテル" extending from x=575..695, y=54..74
        _paint_clean_rect(im, (575, 55, 695, 62), lambda r, g, b: min(r, g, b) > 185, horizontal=True)
        _paint_clean_rect(im, (575, 63, 695, 74), lambda r, g, b: min(r, g, b) > 160, horizontal=True)
        _draw_crisp_text(im, (614, 62), '杜王酒店', 11, (248, 252, 255, 255))
        # 4. Cream plaque "杜王[pole]ビル" — keep "杜王" + pole at x=678..702, replace "ビル" at x=703..720, y=106..117
        _paint_clean_rect(im, (703, 106, 720, 117), lambda r, g, b: min(r, g, b) < 170)
        _draw_crisp_text(im, (703, 106), '大厦', 9, (48, 46, 44, 255))

    out = io.BytesIO()
    im.save(out, 'PNG')
    return out.getvalue()


def sanitize_meta(meta: dict) -> dict:
    """Strip font atlas images and kana glyphs/sfx entries from data_meta."""
    for spec in (meta.get('font') or {}).values():
        if isinstance(spec, dict):
            spec.pop('image', None)
            glyphs = spec.get('glyphs')
            if isinstance(glyphs, dict):
                spec['glyphs'] = {
                    ch: [0, 0, v[2]] if isinstance(v, list) and len(v) >= 3 else v
                    for ch, v in glyphs.items()
                    if not KANA_RE.search(ch)
                }

    ui = meta.get('ui') or {}
    menace = ui.get('menace')
    if isinstance(menace, dict):
        ui['menace'] = {}

    sfx = ui.get('sfx')
    if isinstance(sfx, dict):
        new_sfx = {}
        for k, v in sfx.items():
            cn_k = translate_kana(k)
            if KANA_RE.search(k):
                # Do not point to removed JP PNGs; ui_cards.drawWord renders f16().bake(cn_k) cleanly when .image is absent.
                size = v.get('size', 16) if isinstance(v, dict) else 16
                new_sfx.setdefault(cn_k, {'text': cn_k, 'size': size})
            else:
                new_sfx[k] = v
        ui['sfx'] = new_sfx
    return meta


def make_menace_wei_png(
    width: int = 26,
    height: int = 29,
    *,
    top_col: tuple[int, int, int] = (196, 78, 248),
    bot_col: tuple[int, int, int] = (154, 46, 212),
    outline_col: tuple[int, int, int, int] = (24, 4, 38, 255),
) -> str:
    """Render a 26x29 pixel '威' badge matching ui/title_a/go, ui/title5/go, or ui/title6/go."""
    im = Image.new('RGBA', (width, height), (0, 0, 0, 0))
    mask_im = Image.new('L', (width, height), 0)
    md = ImageDraw.Draw(mask_im)
    md.fontmode = '1'
    font = _load_cjk_font(22)
    bbox = md.textbbox((0, 0), '威', font=font)
    tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
    ox = (width - tw) // 2 - bbox[0]
    oy = (height - th) // 2 - bbox[1]
    md.text((ox, oy), '威', font=font, fill=255)
    mpx = mask_im.load()
    px = im.load()
    for y in range(height):
        for x in range(width):
            if mpx[x, y]:
                continue
            for dx, dy in ((-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)):
                nx, ny = x + dx, y + dy
                if 0 <= nx < width and 0 <= ny < height and mpx[nx, ny]:
                    px[x, y] = outline_col
                    break
    for y in range(height):
        t = y / max(1, height - 1)
        col = tuple(int(top_col[i] + (bot_col[i] - top_col[i]) * t) for i in range(3)) + (255,)
        for x in range(width):
            if mpx[x, y]:
                px[x, y] = col
    buf = io.BytesIO()
    im.save(buf, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode('ascii')


def patch_title6_go_js(text: str) -> str:
    """Replace P6 title6.js teal katakana 'go' sprite with a matching teal pixel '威'."""
    wei_uri = make_menace_wei_png(
        26, 29, top_col=(110, 212, 232), bot_col=(44, 134, 162), outline_col=(10, 32, 42, 255)
    )
    return re.sub(
        r'''(["']ui/title6/go["']\s*:\s*["'])data:image/(?:png|webp);base64,[A-Za-z0-9+/=]+(["'])''',
        lambda m: m.group(1) + wei_uri + m.group(2),
        text,
    )


def sanitize_img_core_js(text: str) -> str:
    """Remove bitmap font sheets and Japanese sfx/menace PNG data URIs from data/img_core.js."""
    marker = 'Object.assign(D.img,'
    if marker not in text:
        return translate_kana(text)
    head, rest = text.split(marker, 1)
    rest_stripped = rest.lstrip()
    obj, end_idx = json.JSONDecoder().raw_decode(rest_stripped)
    after = rest_stripped[end_idx:]
    cleaned = {}
    removed = set()
    for k, v in obj.items():
        if k.startswith('font/'):
            removed.add(k)
            continue
        if k.startswith(('ui/sfx/', 'ui/menace/')) and KANA_RE.search(k):
            removed.add(k)
            continue
        if k in ('ui/title_a/go', 'ui/title5/go'):
            cleaned[k] = make_menace_wei_png(26, 29)
            continue
        cleaned[k] = v

    # Filter the exact same removed keys out of D.packKeys[...] in trailing statements.
    def _clean_packkeys(m):
        arr, end_pos = json.JSONDecoder().raw_decode(m.group(2))
        filtered = [item for item in arr if item not in removed]
        return m.group(1) + json.dumps(filtered, ensure_ascii=False, separators=(',', ':')) + m.group(2)[end_pos:]

    after = re.sub(r'(D\.packKeys\[["\'][^"\']+["\']\]\s*=\s*)(\[.*?\])', _clean_packkeys, after, flags=re.S)
    return head + marker + json.dumps(cleaned, ensure_ascii=False, separators=(',', ':')) + after


def sanitize_p4_scene_js(text: str) -> str:
    """Patch Morioh backgrounds inside data/img_scene_*.js prior to image compression."""
    for key in P4_BG_KEYS_TO_PATCH:
        if key not in text:
            continue
        pat = re.compile(
            r'''(['"]''' + re.escape(key) + r'''['"]\s*:\s*['"])data:image/png;base64,([A-Za-z0-9+/=]+)(['"])'''
        )
        def _repl(m):
            raw = base64.b64decode(m.group(2))
            patched = patch_p4_bg_png(key, raw)
            return m.group(1) + 'data:image/png;base64,' + base64.b64encode(patched).decode('ascii') + m.group(3)
        text = pat.sub(_repl, text)
    return text


def patch_battle_score_js(text: str) -> str:
    """Disable per-hero theme JS files on iQIYI while keeping continued.js under the 20 MiB cap."""
    return re.sub(r'^(\s*[3-6]\s*:\s*)\[[^\]]*\]', r'\1[]', text, flags=re.M)


def sanitize_source_file(name: str, text: str, part: str) -> str:
    """在编译前按来源净化，防止压缩后丢失界面锚点。"""
    text = text.replace('\r\n', '\n').replace('\r', '\n')
    name = name.replace('\\', '/')
    if part == 'p7':
        text = _patch_p7_source(name, text)
    if name == 'data/jp_words.js' or name == '_shared_p5/data/jp_words.js':
        return JP_WORDS_STUB
    if name == 'data/img_core.js' or name == '_shared_p5/data/img_core.js':
        return sanitize_img_core_js(text)
    if name == 'data/title6.js':
        return patch_menace_calls_js(patch_title6_go_js(text))
    if name == 'engine/font.js' or name == '_shared_p5/engine/font.js':
        return patch_font_engine_js(text)
    if name == 'engine/ui_cards.js' or name == '_shared_p5/engine/ui_cards.js':
        return patch_menace_calls_js(patch_ui_cards_js(text))
    if name == 'engine/battle-score.js':
        return patch_battle_score_js(text)
    if part == 'p4' and name.startswith('data/img_scene_'):
        text = sanitize_p4_scene_js(text)
    return patch_menace_calls_js(text)


def _currency_dollar_strings(text: str) -> list[str]:
    """用已有词法器区分文案与代码，避免把压缩变量和正则锚点当成金额。"""
    tokens = js_tokens(text)
    frames: list[list] = []
    amounts = []
    closing = {')': '(', ']': '[', '}': '{'}
    for index, (kind, value) in enumerate(tokens):
        if kind == 'string' and '$' in value:
            following = [v for _, v in tokens[index + 1:index + 3]]
            if value == '$' and following == [':', '[']:
                continue
            call = frames[-1] if frames else None
            if call and call[1] == 'RegExp' and call[2] == 0:
                continue
            # 正则源也可能先存进常量；明确的通配结尾与金额前缀不会混用。
            if value.endswith('$') and (value.startswith('^') or re.search(r'\.\*[^$]*\$$', value)):
                continue
            if call and call[1] in ('replace', 'replaceAll') and call[2] == 1:
                # 仅跳过替换参数中的合法引用，普通界面里的 "$7" 仍须报错。
                value = re.sub(r"\$(?:[0-9]{1,2}|[$&`']|<[^>]+>)", '', value)
            if re.search(r'\$(?:\s*$|\s*\d)', value):
                amounts.append(value)
        elif kind == 'op' and value in ('(', '[', '{'):
            previous = tokens[index - 1] if index else None
            method = tokens[index - 2][1] if index > 1 else None
            call_name = ''
            if value == '(' and previous and previous[0] == 'id':
                if previous[1] == 'RegExp' or (method in ('.', '?.') and previous[1] in ('replace', 'replaceAll')):
                    call_name = previous[1]
            frames.append([value, call_name, 0])
        elif kind == 'op' and value in closing:
            if frames and frames[-1][0] == closing[value]:
                frames.pop()
        elif kind == 'op' and value == ',' and frames:
            frames[-1][2] += 1
    return amounts


def audit_iqiyi_zip_clean(files: dict[str, bytes]) -> list[str]:
    """检查最终包中的敏感文案，以免源码或编译流程变化后静默漏净化。"""
    failures: list[str] = []
    for name, raw in sorted(files.items()):
        if Path(name).suffix in ('.js', '.html', '.json', '.css', '.txt'):
            txt = raw.decode('utf-8', 'replace')
            km = KANA_RE.findall(txt)
            if km:
                failures.append(f'{name}: kana x{len(km)} ({"".join(dict.fromkeys(km))[:20]})')
            for um in UESC_KANA_RE.finditer(txt):
                # Allow the character-range predicate in jp_battle_fx.js only if no literal kana escapes exist.
                ctx = txt[max(0, um.start() - 12):um.end() + 12]
                if '[\\u30a0-\\u30ff]' not in ctx and '[\\u3040-' not in ctx:
                    failures.append(f'{name}: escaped kana {um.group(0)} in {ctx!r}')
            if '游戏' in txt:
                failures.append(f'{name}: 游戏 x{txt.count("游戏")}')
            for bad in ('越狱', '监狱', '抽烟', '吸烟'):
                if bad in txt:
                    failures.append(f'{name}: {bad} x{txt.count(bad)}')
            # 审计视图解码转义，避免编译器换一种表示方式后绕过门禁。
            decoded = re.sub(r'\\u([0-9a-fA-F]{4})', lambda m: chr(int(m[1], 16)), txt)
            for match in re.finditer(r'(?<![A-Za-z0-9_$])GAME[A-Z0-9_$]*\s*[\u3400-\u9fff]', decoded):
                failures.append(f'{name}: 大写标识紧接中文 {match[0]!r}')
            for bad in ('¥', '￥', '人民币', '美元', '现金'):
                if bad in decoded:
                    failures.append(f'{name}: 禁用货币文案 {bad} x{decoded.count(bad)}')
            if '$' in txt or re.search(r'\\(?:u0024|x24)', txt, re.IGNORECASE):
                for value in _currency_dollar_strings(txt):
                    failures.append(f'{name}: 货币符号 $ {value[:80]!r}')
    return failures
