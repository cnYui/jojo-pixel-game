"""仅在爱奇艺打包时净化各部共用资源及界面文案。"""
from __future__ import annotations

import base64
from dataclasses import dataclass
import io
import json
import re
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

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
    ('掏出一张一万日元的大钞', '掏出一张一万块的整钱'),
    ('日元', '块钱'),
    ('大钞', '整钱'),
    ('赌博？', '比骰子？'),
    ('GAME_DATA 没加载', '数据没加载'),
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

# 第四部的金额和彩票剧情连同台词逻辑一起改写；旧文字是源码原文，须在通用货币替换之前匹配。
P4_STORY_REPLACEMENTS = (
    ('调查序章上学路的售货机，找到 10 日元。', '调查序章上学路的售货机，找到一枚徽章。'),
    ('找零口里……有 10 日元！', '出货口里……有一枚徽章！'),
    ('都别动！把收银台的钱装进来！', '都别动！把柜台里的东西装进来！'),
    ('十年前，家里欠了很多债。老爸替一个叫 DIO 的人做事，换来了钱。', '十年前，家里日子很难。老爸替一个叫 DIO 的人做事，才撑了下来。'),
    ('这可是名种猫。赔钱，五十万日元，一分都不能少！', '这可是名种猫。你得赔，拿最贵重的东西来赔！'),
    ('明天放学前把钱准备好。', '明天放学前把东西准备好。'),
    ('啊！我的钱包！里面有七千日元！', '啊！我的钱包！学生证还在里面！'),
    ('可是装着五十万日元呢。', '可是装着传家宝呢。'),
    ('你拿了人家的钱？', '你拿了人家的东西？'),
    ('您儿子偷了人家五十万日元哦～', '您儿子偷了人家的传家宝哦～'),
    ('好的，这一款三千日元。', '好的，这一款是店里最贵的。'),
    ('三千日元？！', '最贵的？！'),
    ('乔瑟夫掏出一张一万日元的大钞。', '乔瑟夫爽快地结了账。'),
    ('仗助，借我一百日元。我想买罐果汁。', '仗助，请我喝罐果汁吧。我走不动了。'),
    ('老妈把我这个月的零花钱扣光了。', '老妈这个月什么都不给我买了。'),
    ('全部家当：三百日元。', '全部家当：半罐汽水。'),
    ('不够两个人花。', '不够两个人喝。'),
    ('经常有人掉零钱……', '经常有人掉徽章……'),
    ('坐车也要钱啊……', '车还要等很久啊……'),
    ('虫……虫扛着钱在走？！', '虫……虫扛着徽章在走？！'),
    ('别抢我的钱哦。这条街的零钱都归我。', '别抢我的徽章哦。这条街的徽章都归我。'),
    ('镇上掉的零钱，它们都捡得到。', '镇上掉的徽章，它们都捡得到。'),
    ('捡了一年，存了五万多日元呢。', '徽章能换点数，捡了一年，攒了五万多点呢。'),
    ('一万三千日元……再加上这张彩票。', '一万三千点……再加上这张幸运卡。'),
    ('……五、五、五百万日元？！', '……头、头、头等奖？！'),
    ('中、中奖了？！', '真、真的中了？！'),
    ('一人一百六十多万！我要买……买……我想不出来！', '奖品三个人分！我要选……选……我想不出来！'),
    ('中奖了呢，恭喜。不过五百万日元以上要登记本人……', '是头等奖呢，恭喜。不过头等奖要登记本人……'),
    ('这张彩票背面，写着买的人的名字和电话。', '这张幸运卡背面，写着主人的名字和电话。'),
    ('那就要先联系这位买主了。', '那就要先联系这位主人了。'),
    ('……完了，五百万飞了。', '……完了，头等奖飞了。'),
    ('五百万也没了！', '头等奖也没了！'),
    ('银行的沙发软乎乎的……五百万……', '银行的沙发软乎乎的……头等奖……'),
    ('这是五百万日元的汇票。', '这是头等奖的领奖单。'),
    ('汇、汇票！五百万！', '领、领奖单！头等奖！'),
    ('这张汇票我先收着了。你们两个……一人两万日元，够了吧？', '这张领奖单我先收着了。你们两个……一人一份小奖品，够了吧？'),
    ('啊啊啊！五百万！你、你撕了它？！', '啊啊啊！头等奖！你、你撕了它？！'),
    ('钱是三个人一起赢的。', '奖是三个人一起赢的。'),
    ('一人一百六十六万……那、那个零头，能不能归我？', '奖品一人一份……那、那多出来的一份，能不能归我？'),
    ('假装道歉，说钱都给他', '假装道歉，说奖品都给他'),
    ('……对不起。钱全都给你，行了吧？', '……对不起。奖品全都给你，行了吧？'),
    ('嘿嘿，一百日元！钱我最喜欢了！', '嘿嘿，一枚徽章！徽章我最喜欢了！'),
    ('……那枚硬币，杀手皇后已经碰过了。', '……那枚徽章，杀手皇后已经碰过了。'),
    ('像是硬币掉在了地上。……是自己的钱包吗？', '像是徽章掉在了地上。……是自己的吗？'),
    ('红框的街区底数高', '红框的街区点数高'),
    ('时间到了……只捡到 ¥', '时间到了……只捡到点数 '),
    ('+¥', '+'),
    ('约 ¥', '点数约 '),
    ('一万多日元！……还有这个，一张彩票。', '一万多点！……还有这个，一张幸运卡。'),
    ('彩票？兑奖的号码，晚报上就有。', '幸运卡？对奖的号码，晚报上就有。'),
    ('杀手皇后碰过的硬币就是炸弹', '杀手皇后碰过的徽章就是炸弹'),
    ('我知道一个有钱又讨厌的漫画家。', '我知道一个有名又讨厌的漫画家。'),
    ('三颗骰子比大小，输的人掏钱。', '三颗骰子比大小，输的人请客。'),
    ('赌博？我对钱没兴趣。不过——', '比骰子？我对输赢没兴趣。不过——'),
    ('行啊。我赢了，老师出十万日元。', '行啊。我赢了，老师请我吃大餐。'),
    ('……那十万日元，我一分也没拿到。', '……那顿大餐，我一口也没吃到。'),
    ('当作零花钱啦！', '当作见面礼啦！'),
)

P4_TERM_REPLACEMENTS = (('彩票', '幸运卡'), ('汇票', '领奖单'), ('¥', '点数 '))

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


def _unicode_text_pattern(text: str) -> re.Pattern[str]:
    return re.compile(''.join(
        '(?:' + re.escape(char) + '|(?i:' + re.escape(r'\u%04x' % ord(char)) + '))'
        for char in text
    ))


def replace_p4_story(files: dict[str, bytes]) -> dict[str, bytes]:
    """改写第四部剧情里的钱和彩票；每条台词须正好命中一次，以免源码改词后静默漏掉。"""
    output = dict(files)
    matched_files = set()
    for old, revised in P4_STORY_REPLACEMENTS:
        pattern = _unicode_text_pattern(old)
        count = 0
        for name, raw in tuple(output.items()):
            if Path(name).suffix.lower() != '.js':
                continue
            text = raw.decode('utf-8')
            matches = list(pattern.finditer(text))
            count += len(matches)
            if matches:
                matched_files.add(name)
                output[name] = pattern.sub(lambda _match: revised, text).encode('utf-8')
        if count != 1:
            raise ValueError(f'第四部故事净化锚点不符：{old!r}，预期 1 次，实际 {count} 次')

    for name in matched_files:
        text = output[name].decode('utf-8')
        for old, revised in P4_TERM_REPLACEMENTS:
            text = _unicode_text_pattern(old).sub(lambda _match: revised, text)
        output[name] = text.encode('utf-8')
    return output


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


DOLLAR_ESCAPE_RE = re.compile(r'\\(?:u0024|x24)', re.IGNORECASE)
# 爱奇艺客户端注入的桥接对象名，由平台规定；改名后激励视频会一直判定为不可用。
PLATFORM_BRIDGE = '__$$$_qy_native_bridge_'
PLATFORM_BRIDGE_FILE = 'iq_ad.js'
END_ANCHOR = r'(?![\s\S])'
MULTILINE_END_ANCHOR = r'(?=[\n\r\u2028\u2029]|(?![\s\S]))'
_ID_ESCAPE = r'\\u(?:[0-9a-fA-F]{4}|\{[0-9a-fA-F]+\})'
_IDENTIFIER_RE = re.compile(r'(?:[^\W\d]|[$_]|' + _ID_ESCAPE + r')'
                            r'(?:\w|[$\u200c\u200d]|' + _ID_ESCAPE + r')*', re.UNICODE)
_NUMBER_RE = re.compile(r'(?:0[xX][\da-fA-F]+|0[bB][01]+|0[oO][0-7]+|'
                        r'(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)(?:n)?')
_OPERATORS = re.compile(r'===|!==|>>>?=?|<<=?|\*\*=?|=>|==|!=|<=|>=|'
                        r'\+\+|--|&&=?|\|\|=?|\?\?=?|\?\.|\.\.\.|[+\-*/%&|^]=|.')


@dataclass(frozen=True)
class JSToken:
    kind: str
    value: str
    start: int
    end: int


def scan_js(text: str) -> list[JSToken]:
    """保留词法位置，控制语句括号和对象括号决定斜线的含义。"""
    tokens: list[JSToken] = []
    significant: list[JSToken] = []
    stack: list[tuple[str, bool]] = []
    expression = True
    statement = True
    pending_function = None
    pending_class = None
    function_body = None
    i = 0
    while i < len(text):
        ch = text[i]
        if ch.isspace():
            i += 1
            continue
        start = i
        if text.startswith('//', i) or (i == 0 and text.startswith('#!', i)):
            end = re.search(r'[\r\n\u2028\u2029]', text[i:])
            i = i + end.start() if end else len(text)
            tokens.append(JSToken('comment', text[start:i], start, i))
            continue
        if text.startswith('/*', i):
            end = text.find('*/', i + 2)
            if end < 0:
                raise ValueError(f'未闭合注释：{text[start:start + 80]!r}')
            i = end + 2
            tokens.append(JSToken('comment', text[start:i], start, i))
            continue
        previous = significant[-1].value if significant else ''
        if ch in ('"', "'", chr(96)):
            i += 1
            while True:
                i = text.find(ch, i)
                if i < 0:
                    raise ValueError(f'未闭合字符串：{text[start:start + 80]!r}')
                escape = i - 1
                while escape > start and text[escape] == '\\':
                    escape -= 1
                i += 1
                if (i - 2 - escape) % 2 == 0:
                    break
            if ch == chr(96) and '$' in text[start:i]:
                raise ValueError('扫描前必须由 esbuild 降级模板字面量')
            kind = 'string'
            expression, statement = False, False
        elif ch == '/' and expression:
            i += 1
            in_class = False
            while i < len(text):
                c = text[i]
                if c == '\\':
                    i += 2
                    continue
                if c in '\r\n\u2028\u2029':
                    raise ValueError(f'未闭合正则：{text[start:i + 1]!r}')
                if c == '[':
                    in_class = True
                elif c == ']':
                    in_class = False
                elif c == '/' and not in_class:
                    i += 1
                    while i < len(text) and text[i].isalpha():
                        i += 1
                    break
                i += 1
            else:
                raise ValueError(f'未闭合正则：{text[start:start + 80]!r}')
            kind = 'regex'
            expression, statement = False, False
        else:
            match = _IDENTIFIER_RE.match(text, i)
            if match:
                i = match.end()
                kind = 'id'
                value = match[0]
                if value == 'function' and previous not in ('.', '?.'):
                    pending_function = statement
                if value == 'class' and previous not in ('.', '?.'):
                    pending_class = statement
                expression = value in {
                    'return', 'throw', 'case', 'delete', 'void', 'typeof', 'new',
                    'in', 'instanceof', 'yield', 'await', 'else', 'do',
                } and previous not in ('.', '?.')
                statement = (value in ('else', 'do', 'try', 'finally', 'export', 'default')
                             or (value == 'async' and statement))
            else:
                match = _NUMBER_RE.match(text, i)
                if match:
                    i = match.end()
                    kind = 'number'
                    expression, statement = False, False
                else:
                    match = _OPERATORS.match(text, i)
                    if not match:
                        raise ValueError(f'未知词法：{text[i:i + 60]!r}')
                    value, i, kind = match[0], match.end(), 'op'
                    if value == '(':
                        control = (previous in ('if', 'while', 'for', 'with', 'switch', 'catch')
                                   and (len(significant) < 2 or significant[-2].value not in ('.', '?.')))
                        if pending_function is not None:
                            stack.append(('function', pending_function))
                            pending_function = None
                        else:
                            stack.append(('control' if control else '(', False))
                        expression, statement = True, False
                    elif value == ')':
                        frame, declaration = stack.pop() if stack else ('(', False)
                        function_body = declaration if frame == 'function' else None
                        expression = statement = frame == 'control'
                    elif value == '{':
                        block = statement or previous in ('=>', ')', 'else', 'try', 'finally', ';')
                        if pending_class is not None:
                            block, after = True, pending_class
                            pending_class = None
                        elif function_body is not None:
                            block, after = True, function_body
                            function_body = None
                        else:
                            after = block and previous != '=>'
                        stack.append(('block' if block else 'object', after))
                        expression, statement = True, block
                    elif value == '}':
                        frame, after = stack.pop() if stack else ('block', True)
                        expression = statement = frame == 'block' and after
                    elif value == '[':
                        stack.append(('[', False))
                        expression, statement = True, False
                    elif value == ']':
                        if stack:
                            stack.pop()
                        expression, statement = False, False
                    elif value in ('++', '--'):
                        statement = False
                    else:
                        expression = value not in ('.', '?.')
                        statement = value == ';'
        token = JSToken(kind, text[start:i], start, i)
        tokens.append(token)
        significant.append(token)
    return tokens


def _decode_js_string(value: str) -> str:
    """只解码字符串，不执行源码。"""
    escapes = {'n': '\n', 'r': '\r', 't': '\t', 'b': '\b', 'f': '\f',
               'v': '\v', '0': '\0'}

    def decode(match):
        code = match[0][1:]
        if code.startswith('u{'):
            return chr(int(code[2:-1], 16))
        if code.startswith(('u', 'x')):
            return chr(int(code[1:], 16))
        if code.startswith(('\n', '\r', '\u2028', '\u2029')):
            return ''
        return escapes.get(code, code)

    return re.sub(r'\\(?:u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|'
                  r'\r\n|[\s\S])', decode, value[1:-1])


def _edit_js(text: str, edits: list[tuple[int, int, str]]) -> str:
    cursor = 0
    pieces = []
    for start, end, replacement in sorted(edits):
        if start < cursor:
            raise ValueError('净化编辑范围重叠')
        pieces.extend((text[cursor:start], replacement))
        cursor = end
    pieces.append(text[cursor:])
    return ''.join(pieces)


def _quote_js_string(value: str) -> str:
    # 旧版浏览器不接受字符串里未转义的两种 Unicode 行分隔符。
    return json.dumps(value, ensure_ascii=False).replace('\u2028', r'\u2028').replace('\u2029', r'\u2029')


def remove_dollar_glyphs(text: str) -> str:
    """仅删除数值字形记录，保留字符串内相似的内容。"""
    tokens = [t for t in scan_js(text) if t.kind != 'comment']
    edits = []
    i = 0
    while i + 3 < len(tokens):
        token = tokens[i]
        is_key = token.value == '$' or (
            token.kind == 'string' and _decode_js_string(token.value) == '$')
        if (is_key and i and tokens[i - 1].value in ('{', ',')
                and tokens[i + 1].value == ':' and tokens[i + 2].value == '['):
            j = i + 3
            while j < len(tokens) and (tokens[j].kind == 'number' or tokens[j].value in (',', '-')):
                j += 1
            if j < len(tokens) and tokens[j].value == ']' and j > i + 3:
                start, end = token.start, tokens[j].end
                if j + 1 < len(tokens) and tokens[j + 1].value == ',':
                    end = tokens[j + 1].end
                elif tokens[i - 1].value == ',':
                    start = tokens[i - 1].start
                if edits and start < edits[-1][1]:
                    start = edits.pop()[0]
                edits.append((start, end, ''))
                i = j
        i += 1
    return _edit_js(text, edits)


def rewrite_regex_dollars(pattern: str, flags: str = '') -> str:
    """锚点改为零宽断言；字面货币符号必须人工处理。"""
    output = []
    in_class = False
    i = 0
    while i < len(pattern):
        ch = pattern[i]
        if ch == '\\':
            if i + 1 < len(pattern) and pattern[i + 1] == '$':
                raise ValueError(f'正则含转义的字面 $：{pattern!r}')
            output.append(pattern[i:i + 2])
            i += 2
            continue
        if ch == '[':
            in_class = True
        elif ch == ']':
            in_class = False
        if ch == '$':
            if in_class or (i + 1 < len(pattern) and pattern[i + 1] not in ')|'):
                raise ValueError(f'正则含未知或字符类中的 $：{pattern!r}')
            output.append(MULTILINE_END_ANCHOR if 'm' in flags else END_ANCHOR)
        else:
            output.append(ch)
        i += 1
    return ''.join(output)


def _call_arguments(tokens: list[JSToken], opening: int) -> list[list[JSToken]]:
    arguments: list[list[JSToken]] = [[]]
    depth = 0
    for token in tokens[opening + 1:]:
        if token.value in (')', ']', '}'):
            if depth == 0:
                return arguments
            depth -= 1
        if depth == 0 and token.value == ',':
            arguments.append([])
            continue
        arguments[-1].append(token)
        if token.value in ('(', '[', '{'):
            depth += 1
    raise ValueError('调用参数未闭合')


def _capture_count(pattern: str) -> int:
    count, in_class, escaped = 0, False, False
    for i, ch in enumerate(pattern):
        if escaped:
            escaped = False
        elif ch == '\\':
            escaped = True
        elif ch == '[':
            in_class = True
        elif ch == ']':
            in_class = False
        elif ch == '(' and not in_class:
            tail = pattern[i + 1:]
            if not tail.startswith('?') or (tail.startswith('?<') and not tail.startswith(('?<=', '?<!'))):
                count += 1
    return count


def _replacement_callback(value: str, captures: int) -> str:
    pieces = []
    cursor = 0
    for match in re.finditer(r'\$([1-9][0-9]?)', value):
        literal = value[cursor:match.start()]
        if '$' in literal:
            raise ValueError(f'未知替换引用：{value!r}')
        if literal:
            pieces.append(_quote_js_string(literal))
        number = int(match[1])
        suffix = ''
        if number > captures and len(match[1]) == 2:
            number, suffix = int(match[1][0]), match[1][1]
        if number > captures:
            raise ValueError(f'替换引用超出捕获组：{value!r}')
        # 未参与匹配的可选组在原字符串替换中是空串。
        pieces.append(f'(m[{number}] || "")')
        if suffix:
            pieces.append(json.dumps(suffix))
        cursor = match.end()
    if '$' in value[cursor:]:
        raise ValueError(f'未知替换引用：{value!r}')
    if value[cursor:]:
        pieces.append(_quote_js_string(value[cursor:]))
    return '(...m) => ' + ' + '.join(pieces)


def choose_dollar_placeholder(sources: list[str]) -> str:
    """检查整个包，避免跨文件全局名和既有属性名发生碰撞。"""
    names = set()
    for text in sources:
        for token in scan_js(text):
            if token.kind == 'id':
                names.add(_decode_js_string('"' + token.value + '"'))
            elif token.kind == 'string' and len(token.value) < 256:
                value = _decode_js_string(token.value)
                if _IDENTIFIER_RE.fullmatch(value):
                    names.add(value)
    number = 0
    while True:
        candidate = '_d_' if number == 0 else f'_d{number}_'
        if all(candidate not in name for name in names):
            return candidate
        number += 1


def rewrite_js_dollars(text: str, placeholder: str) -> str:
    """纯 Python 改写，未知字符串带上下文失败，供无 esbuild 的 CI 验证。"""
    if not re.fullmatch(r'[A-Za-z_][A-Za-z0-9_]*', placeholder):
        raise ValueError('占位必须是合法且不含货币符号的标识符')
    text = remove_dollar_glyphs(text)
    all_tokens = scan_js(text)
    tokens = [t for t in all_tokens if t.kind != 'comment']
    strings = {}
    for i, token in enumerate(tokens):
        if token.value != '(' or not i:
            continue
        method = tokens[i - 1].value
        if method not in ('RegExp', 'replace', 'replaceAll'):
            continue
        args = _call_arguments(tokens, i)
        if method == 'RegExp' and args:
            dollar_strings = [t for t in args[0] if t.kind == 'string' and '$' in t.value]
            if not dollar_strings:
                continue
            flags = ''
            if len(args) > 1:
                if len(args[1]) != 1 or args[1][0].kind != 'string':
                    raise ValueError('含 $ 的 RegExp 必须使用明确的标志字符串')
                flags = _decode_js_string(args[1][0].value)
            # 仅接受字符串拼接片段，其他表达式中的字符串不能当作正则源。
            if any(t.kind not in ('id', 'string') and t.value not in ('+', '.', '?.') for t in args[0]):
                raise ValueError('含 $ 的 RegExp 参数不是可识别的字符串拼接')
            for t in dollar_strings:
                pattern = _decode_js_string(t.value)
                pattern = pattern.replace('(像素剧场.*)$', '(像素剧场.*)')
                strings[t.start] = _quote_js_string(rewrite_regex_dollars(pattern, flags))
        elif (method in ('replace', 'replaceAll') and i > 1 and tokens[i - 2].value in ('.', '?.')
              and len(args) == 2 and len(args[0]) == len(args[1]) == 1
              and args[0][0].kind == 'regex' and args[1][0].kind == 'string'):
            replacement = args[1][0]
            if '$' in replacement.value:
                regex = args[0][0].value
                strings[replacement.start] = _replacement_callback(
                    _decode_js_string(replacement.value), _capture_count(regex[1:regex.rfind('/')]))
    edits = []
    for token in all_tokens:
        if '$' not in token.value:
            continue
        value = token.value
        if token.kind == 'id':
            value = value.replace('$', placeholder)
        elif token.kind == 'comment':
            value = value.replace('$', '')
        elif token.kind == 'regex':
            end = value.rfind('/')
            value = '/' + rewrite_regex_dollars(value[1:end], value[end + 1:]) + value[end:]
        elif token.kind == 'string' and token.start in strings:
            value = strings[token.start]
        else:
            context = text[max(0, token.start - 60):min(len(text), token.end + 60)]
            raise ValueError(f'未知字符串 $，位置 {token.start}：{context!r}')
        edits.append((token.start, token.end, value))
    cleaned = _edit_js(text, edits)
    if '$' in cleaned or DOLLAR_ESCAPE_RE.search(cleaned):
        raise ValueError('改写后仍含禁用货币符号或转义')
    return cleaned


def _is_minified_js(text: str) -> bool:
    lines = text.splitlines()
    if len(lines) == 1:
        return not re.search(r'^\s|[=,:;{}]\s|\s[=,:;{}]', lines[0])
    return sum(len(line) for line in lines if len(line) > 500) > len(text) * .8


def _esbuild_dollar_js(raw: bytes, esbuild, *, minified: bool) -> bytes:
    # 不指定模块格式或标识符压缩，保留跨脚本共用的顶层名称。
    args = [str(esbuild), '--target=chrome61,es2017', '--supported:template-literal=false',
            '--charset=utf8', '--legal-comments=none', '--log-level=error']
    if minified:
        args.append('--minify-whitespace')
    result = subprocess.run(args, input=raw, capture_output=True, timeout=120)
    if result.returncode:
        raise ValueError('esbuild 语法检查失败：' + result.stderr.decode('utf-8', 'replace'))
    return result.stdout


def _without_platform_bridge(name: str, text: str) -> str:
    """只在广告接入文件里放行平台桥接名，别处出现仍算违规。"""
    if Path(name).name != PLATFORM_BRIDGE_FILE:
        return text
    return re.sub(r'(?<![\w$])' + re.escape(PLATFORM_BRIDGE) + r'(?![\w$])', '', text)


def strip_dollar_signs(files: dict[str, bytes], esbuild) -> dict[str, bytes]:
    """净化最终文件表；无改动的文件复用原字节，其他文本遇到符号立即失败。"""
    output = dict(files)
    sources = {}
    minified = {}
    for name, raw in files.items():
        suffix = Path(name).suffix.lower()
        if suffix not in ('.js', '.html', '.css', '.json', '.txt'):
            continue
        text = raw.decode('utf-8')
        if DOLLAR_ESCAPE_RE.search(text):
            # 不接受以字符转义绕过最终包的审核规则。
            raise ValueError(f'{name}: 含禁用货币转义')
        if '$' not in _without_platform_bridge(name, text):
            continue
        if Path(name).name == PLATFORM_BRIDGE_FILE:
            raise ValueError(f'{name}: 广告接入文件除桥接名外还有 $，请按来源处理')
        if PLATFORM_BRIDGE in text:
            raise ValueError(f'{name}: 平台桥接名只能放在 {PLATFORM_BRIDGE_FILE}，改名会让广告失效')
        if suffix != '.js':
            raise ValueError(f'{name}: 非 JS 文本含 $，请按来源处理')
        minified[name] = _is_minified_js(text)
        sources[name] = _esbuild_dollar_js(raw, esbuild, minified=minified[name]).decode('utf-8')
    if sources:
        # 也扫描未改动脚本，防止新名称撞上另一个文件的全局名。
        all_sources = [sources.get(name, raw.decode('utf-8')) for name, raw in files.items()
                       if Path(name).suffix.lower() == '.js']
        placeholder = choose_dollar_placeholder(all_sources)
        for name, text in sources.items():
            try:
                cleaned = rewrite_js_dollars(text, placeholder).encode('utf-8')
                _esbuild_dollar_js(cleaned, esbuild, minified=minified[name])
            except ValueError as exc:
                raise ValueError(f'{name}: {exc}') from exc
            output[name] = cleaned
    for name, raw in output.items():
        if Path(name).suffix.lower() in ('.js', '.html', '.css', '.json', '.txt'):
            text = _without_platform_bridge(name, raw.decode('utf-8'))
            if '$' in text or DOLLAR_ESCAPE_RE.search(text):
                raise ValueError(f'{name}: 最终文件仍有禁用货币符号或转义')
    return output


def audit_iqiyi_zip_clean(files: dict[str, bytes]) -> list[str]:
    """检查最终包中的敏感文案，以免源码或编译流程变化后静默漏净化。"""
    failures: list[str] = []
    for name, raw in sorted(files.items()):
        if Path(name).suffix.lower() in ('.js', '.html', '.json', '.css', '.txt'):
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
            for bad in ('¥', '￥', '人民币', '美元', '现金', '日元', '大钞'):
                if bad in decoded:
                    failures.append(f'{name}: 禁用货币文案 {bad} x{decoded.count(bad)}')
            rest = _without_platform_bridge(name, txt)
            if '$' in rest or DOLLAR_ESCAPE_RE.search(rest):
                failures.append(f'{name}: 禁用货币符号 $ 或转义')
    return failures


def audit_p4_money_words(files: dict[str, bytes]) -> list[str]:
    """第四部专用：别的部已带「硬币」等词过审，不把这些词放进通用审计。"""
    failures: list[str] = []
    banned = ('块钱', '万块', '日元', '大钞', '彩票', '汇票', '硬币', '零钱',
              '零花钱', '五百万', '现金', '¥', '￥')
    for name, raw in sorted(files.items()):
        if Path(name).suffix.lower() != '.js':
            continue
        text = raw.decode('utf-8', 'replace')
        decoded = re.sub(r'\\u([0-9a-fA-F]{4})', lambda match: chr(int(match[1], 16)), text)
        for word in banned:
            if word in decoded:
                failures.append(f'{name}: {word} x{decoded.count(word)}')
    return failures
