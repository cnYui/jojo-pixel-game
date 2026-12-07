"""独立烘焙日文拟声、招式条和补充字库；不重建或覆写原数据包。"""
import argparse
import base64
import io
import json
import os
import re
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
TRANSLATIONS = {
    'ORA!!!': 'オラァ！', 'ORA!!': 'オラァ！', 'ORA!': 'オラ！', 'ORA': 'オラ',
    'DORARARA': 'ドラララ', 'DORA!!!': 'ドラァ！', 'DORA!!': 'ドラァ！', 'DORA!': 'ドラ！', 'DORA': 'ドラ',
    'HORA': 'ホラホラ', 'MUDA': 'ムダ', '木大': '無駄', '欧拉欧拉欧拉': 'オラオラオラ', '欧拉欧拉': 'オラオラ',
    '欧拉——': 'オラァー', '欧拉': 'オラ',
    '多拉拉拉拉': 'ドララララ', '白金之星·世界': 'スタープラチナ・ザ・ワールド', '白金之星': 'スタープラチナ',
    '绿宝石水花': 'エメラルドスプラッシュ', '十字火焰风暴': 'クロスファイヤーハリケーン',
    '隐者之紫': 'ハーミットパープル', '波纹疾走': '波紋疾走（オーバードライブ）',
    '愚者·沙之巨像': 'ザ・フール', '银色战车——卸甲': 'シルバーチャリオッツ',
    '阳光飞踢': 'サンライト・キック',
    '疯狂钻石': 'クレイジー・ダイヤモンド', '轰炸空间': 'ザ・ハンド', '世界': 'ザ・ワールド',
    '回音 ACT3': 'エコーズ ACT3', '回音': 'エコーズ', '3 FREEZE！': 'スリー・フリーズ！',
    '天堂之门！': 'ヘブンズ・ドアー！', '天堂之门': 'ヘブンズ・ドアー',
    '吸养分': 'ハイウェイ・スター', '磁铁！': 'マグネット！',
    '削掉！！': 'ガオン！', '削！！': 'ガオン！', '削！': 'ガオン',
    '咚——！': 'ドォン！', '咚咚！': 'ドドン！', '咚!!': 'ドン!!', '咚！': 'ドン！', '咚': 'ドン',
    '锵！！': 'キィン！！', '锵！': 'キィン！', '锵': 'キィン', '轰！': 'ドゴォ！',
    '砰！': 'バン！', '砰': 'バン', '啪！': 'パァン！', '啪啦啪啦': 'パラパラ', '啪啦': 'パラッ',
    '啪嘤！！': 'バイィン！！', '啪嘤！': 'バイィン！', '啪嘤': 'バイィン', '啪': 'パシッ',
    '唰！': 'シュバッ！', '唰': 'シュバッ', '滋——': 'ジュウウ', '滋……': 'ジュウウ', '滋啦！': 'バチバチッ', '滋': 'ジジッ',
    '哒哒哒': 'ダダダ', '当当当当': 'ガンガンガン', '咣': 'ガァン', '哐！': 'ガン！',
    '咔咔咔': 'ガガガ', '咔咔': 'ガガッ', '咔哒': 'カチッ', '咔嚓': 'ガシャッ', '咔！': 'ガキッ！', '咔': 'ガキッ',
    '咕噜咕噜': 'ゴロゴロ', '咕噜': 'ゴロッ', '咕！': 'ゴクッ！', '叮': 'チン',
    '嗖——': 'シュウウ', '嗡——': 'ブウウン', '嘀嘀——': 'ピピッ', '嘀——': 'ピィー', '嘀': 'ピッ', '嘟——': 'プーッ',
    '嘶啦': 'ビリッ', '噗嗤': 'ブシュッ', '噗！': 'プシュッ！', '噗': 'プシュッ',
    '扑通——！！': 'ドボォン！！', '扑通': 'ドボン', '沙沙': 'サラサラ',
    '哗啦哗啦': 'バラバラ', '哗啦': 'バラッ', '哗——': 'バサァッ', '沙': 'サラッ',
}
SKILLS = {
    'jotaro': 'オラオラ', 'jotaro_ts': 'スタープラチナ・ザ・ワールド',
    'kakyoin': 'エメラルドスプラッシュ', 'avdol': 'クロスファイヤーハリケーン',
    'polnareff': 'シルバーチャリオッツ', 'joseph': '波紋疾走（オーバードライブ）', 'iggy': 'ザ・フール',
    'josuke': 'クレイジー・ダイヤモンド', 'okuyasu': 'ザ・ハンド', 'koichi': 'エコーズ',
    'koichi_act3': 'エコーズ ACT3 スリー・フリーズ',
    'fin_okuyasu': 'ザ・ハンド', 'rohan': 'ヘブンズ・ドアー',
    'jail_bars': 'オラオラ', 'avdol_sp': 'クロスファイヤーハリケーン',
    '阳光飞踢': 'サンライト・キック', '正义 · 吸雾': 'スタープラチナ', 'photo8': 'ポラロイド撮影',
    'yuya': 'ハイウェイ・スター', 'mikitaka': 'アース・ウインド・アンド・ファイヤー',
}
# 第三部独立合并，避免改写其他部共用的旧名称；没有确定招式名时只写原作替身名。
SKILLS_P3 = {
    'jotaro': 'スタープラチナ', 'jail_bars': 'スタープラチナ',
    'jotaro_ts': 'スタープラチナ・ザ・ワールド',
    'kakyoin': 'エメラルドスプラッシュ', 'w6_hg_splash': 'エメラルドスプラッシュ',
    'avdol': 'クロスファイヤーハリケーン', 'avdol_sp': 'クロスファイヤーハリケーン・スペシャル',
    'polnareff': 'シルバーチャリオッツ', 'joseph': 'ハーミットパープル', 'iggy': 'ザ・フール',
    '星之指：U': 'スターフィンガー', '抱住他跳窗：U': 'スタープラチナ',
    '念写：U → 柏油方向': 'ハーミットパープル', '汽油打火！U 挖地': 'スタープラチナ',
    '骷髅张嘴！U 反吸': 'スタープラチナ', '用它没见过的招！U 射出剑身': 'シルバーチャリオッツ',
    '阳光飞踢': 'シルバーチャリオッツ', '正义 · 吸雾': 'スタープラチナ',
    '反光！U 找准方向，J 投石:jotaro': 'スタープラチナ', '反光！U 找准方向，J 投石:joseph': 'ハーミットパープル',
    '反光！U 找准方向，J 投石:kakyoin': 'ハイエロファントグリーン', '反光！U 找准方向，J 投石:polnareff': 'シルバーチャリオッツ',
    'dio_ts': 'ザ・ワールド', 'roadroller': 'ロードローラーだッ！',
}
# 第四部独立登记：只补原作名称，剧情能力没有确定招式名时退回替身名。
SKILLS_P4 = {
    'p4_jotaro': 'スタープラチナ', 'p4_joseph_old': 'ハーミットパープル',
    'p4_koichi_act2': 'エコーズ ACT2', 'photo8': 'スタープラチナ',
    'p4_killerqueen': 'キラークイーン', 'p4_sha': 'シアーハートアタック',
    'p4_bites_dust': 'キラークイーン バイツァ・ダスト',
    'w6_hg_splash': 'エメラルドスプラッシュ',
}
HEROES = {**SKILLS, 'jotaro4': SKILLS['jotaro_ts'], 'koichi_act2': 'エコーズ ACT2', 'joseph_old': SKILLS['joseph']}
# 第五部独立条目使用前缀，合并工人的改动时不覆盖其他部的同名角色。
# 不确定原作招式名时仅使用替身名；多比欧的预测能力使用原名エピタフ。
SKILLS_P5 = {
    'p5_giorno': 'ゴールド・エクスペリエンス',
    'p5_goldexp': 'ゴールド・エクスペリエンス',
    'p5_bucciarati': 'スティッキィ・フィンガーズ',
    'p5_stickyfingers': 'スティッキィ・フィンガーズ',
    'p5_abbacchio': 'ムーディー・ブルース',
    'p5_moodyblues': 'ムーディー・ブルース',
    'p5_mista': 'セックス・ピストルズ', 'p5_sexpistols': 'セックス・ピストルズ',
    'p5_narancia': 'エアロスミス', 'p5_aerosmith': 'エアロスミス',
    'p5_fugo': 'パープル・ヘイズ', 'p5_purplehaze': 'パープル・ヘイズ',
    'p5_trish': 'スパイス・ガール', 'p5_spicegirl': 'スパイス・ガール',
    'p5_requiem': 'ゴールド・エクスペリエンス・レクイエム',
    'p5_doppio': 'エピタフ', 'p5_kingcrimson': 'キング・クリムゾン',
    'p5_echoes3': 'エコーズ ACT3 スリー・フリーズ',
    'p5_starplat': 'スタープラチナ',
    'p5_blacksabbath': 'ブラック・サバス', 'p5_softmachine': 'ソフト・マシーン',
    'p5_kraftwork': 'クラフト・ワーク', 'p5_littlefeet': 'リトル・フィート',
    'p5_mirrorman': 'マン・イン・ザ・ミラー',
    'p5_gratefuldead': 'ザ・グレイトフル・デッド', 'p5_beachboy': 'ビーチ・ボーイ',
    'p5_babyface': 'ベイビィ・フェイス', 'p5_whitealbum': 'ホワイト・アルバム',
    'p5_clash': 'クラッシュ', 'p5_talkinghead': 'トーキング・ヘッド',
    'p5_metallica': 'メタリカ', 'p5_greenday': 'グリーン・ディ', 'p5_oasis': 'オアシス',
}
TITLES = {
    'w6_hg_splash': SKILLS['kakyoin'],
    'stand': 'スタンド', 'egypt': 'エジプト', 'day50': '五十日目', 'day_unit': '日',
    'saiki': '再起不能', 'draw': '引き分け', 'invoice': '請求書', 'wryyy': 'WRYYYY',
    'roadroller': 'ロードローラーだッ！', 'dio_ts': 'ザ・ワールド',
    'dio_resume': 'そして時は動き出す', 'jotaro_ts': SKILLS['jotaro_ts'],
    'jotaro_resume': '時は動き出す', 'nine_gods': 'エジプト九栄神',
    'god_geb': 'ゲブ神', 'god_khnum': 'クヌム神', 'god_thoth': 'トト神',
    'god_anubis': 'アヌビス神', 'god_bast': 'バステト女神', 'god_seth': 'セト神',
    'god_osiris': 'オシリス神', 'god_horus': 'ホルス神', 'god_atum': 'アトゥム神',
}
EXTRA = ['バキィ', 'ドゴォ', 'ズバッ', 'シュバッ', 'ゴオッ', 'ジュウウ', 'ギュルッ', 'ズガッ', 'ガオン',
         'オラオラ', 'ドララ', 'ムダムダ', 'アリアリ', 'ゴオオッ', 'ガシッ', 'シュッ', 'ドドド']
HIT_WORDS = set(EXTRA[:9])


def png(im):
    stream = io.BytesIO()
    im.save(stream, format='PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(stream.getvalue()).decode('ascii')


def mask(text, font, size):
    face = ImageFont.truetype(str(font), size)
    m = Image.new('L', (round(face.getlength(text)) + 16, size * 2 + 16))
    draw = ImageDraw.Draw(m)
    draw.fontmode = '1'
    draw.text((4, 4), text, font=face, fill=255)
    if not m.getbbox():
        raise ValueError('空字形：' + text)
    return m.crop(m.getbbox())


def styled(text, font, size=26, colours=('#fff3c5', '#edb850')):
    # 与第五部相同的 1 bit 边缘、上下两档渐变、深紫描边和右下投影。
    m = mask(text, font, size)
    pad = Image.new('L', (m.width + 12, m.height + 12))
    pad.paste(m, (4, 4))
    edge = pad.filter(ImageFilter.MaxFilter(5))
    out = Image.new('RGBA', pad.size)
    shadow = Image.new('L', pad.size)
    shadow.paste(edge, (2, 2))
    out.paste('#0a0412', (0, 0), shadow)
    out.paste('#130b20', (0, 0), edge)
    fill = Image.new('RGBA', pad.size)
    d = ImageDraw.Draw(fill)
    for y in range(fill.height):
        d.line((0, y, fill.width, y), fill=colours[0 if y < 4 + m.height / 2 else 1])
    out.paste(fill, (0, 0), pad)
    return out.crop(out.getbbox())


def build(game, font):
    source = (game / 'data/data_meta.js').read_text(encoding='utf-8')
    data = json.JSONDecoder().raw_decode(source[source.index('{'):])[0]
    translations = dict(TRANSLATIONS)
    if game == ROOT:
        skills = {**SKILLS, **SKILLS_P3}
        heroes = {**HEROES, **{key: skills[key] for key in HEROES if key in skills}}
    elif game == ROOT / '第四部/游戏':
        skills = {**SKILLS, **SKILLS_P4}
        heroes = {**HEROES, 'jotaro': SKILLS_P4['p4_jotaro'], 'joseph_old': SKILLS_P4['p4_joseph_old']}
    elif game == ROOT / '第五部/游戏':
        skills, heroes = {**SKILLS, **SKILLS_P5}, HEROES
    else:
        skills, heroes = SKILLS, HEROES
    texts = set(EXTRA + list(translations.values()) + list(skills.values()) + list(heroes.values()) + list(TITLES.values()))
    # 完整收集带标点的运行时拟声，避免翻译后的变体退回白色兜底。
    for folder in ['engine', 'story', 'src']:
        for file in (game / folder).rglob('*.js'):
            source = file.read_text(encoding='utf-8')
            for match in re.finditer(r'''(?:\bword\s*:\s*|(?:sfxText|uifx\.sfx|C\.word)\(\s*)(['"])(.*?)\1''', source):
                original = match[2]
                translated = translations.get(original, original)
                if translated == original:
                    for key in sorted(translations, key=len, reverse=True):
                        translated = translated.replace(key, translations[key])
                if translated != original:
                    texts.add(translated)
    images, sfx, rush_sfx, titles, fonts = {}, {}, {}, {}, {}
    for i, text in enumerate(sorted(texts)):
        colours = ('#ffeafa', '#ed8dc3') if text.startswith('ドラ') else ('#fff3c5', '#edb850')
        size = 42 if text in HIT_WORDS else 26
        im = styled(text, font, size=size, colours=colours)
        key = f'ui/jp/word_{i}'
        images[key] = png(im)
        sfx[text] = dict(image=key, w=im.width, h=im.height, size=size)
        if text in HIT_WORDS:
            small = styled(text, font, 26, colours=colours)
            small_key = f'ui/jp/rush_{i}'
            images[small_key] = png(small)
            rush_sfx[text] = dict(image=small_key, w=small.width, h=small.height, size=26)
    for key, text in TITLES.items():
        titles[key] = sfx[text]
    # 康一的文字弹体仍走原弹体规则，仅替换独立图片 key。
    echoes = []
    for i, text in enumerate(['ドン！', 'ブウウン', 'チン', 'パァン！']):
        key = f'ui/jp/echo_{i}'
        images[key] = png(styled(text, font, 20, ('#edffcf', '#91d85f')))
        echoes.append(key)
    # 日文整串使用同一字重；连打数字、ACT 和标点也不能退回宋体。
    chars = set(''.join(texts)) | set('ザ・ワールドハーミットパープル無駄 ×0123456789')
    if game == ROOT / '第五部/游戏':
        # 验收以实心方框字形比对，避免字体缺字时把非空方框当成有效假名。
        chars.add('□')
    for size in [12, 16]:
        old = data['font'][str(size)]
        glyph_chars = sorted(chars)
        cell, lh, asc = size + 2, old['lh'], old['asc']
        atlas = Image.new('RGBA', (32 * cell, max(lh, ((len(glyph_chars) + 31) // 32) * lh)))
        face = ImageFont.truetype(str(font), size)
        glyphs = {}
        for i, ch in enumerate(glyph_chars):
            tile = Image.new('L', (cell, lh))
            draw = ImageDraw.Draw(tile)
            draw.fontmode = '1'
            draw.text((0, asc), ch, font=face, fill=255, anchor='ls')
            if not tile.getbbox() and ch.strip():
                raise ValueError(f'{size}px 日文字形为空：{ch}')
            if ch.strip() and bytes(face.getmask(ch)) == bytes(face.getmask('\u0378')):
                raise ValueError(f'{size}px 日文字体不支持：{ch}')
            x, y = i % 32 * cell, i // 32 * lh
            atlas.paste('white', (x, y, x + cell, y + lh), tile)
            glyphs[ch] = [x, y, min(cell, round(face.getlength(ch)))]
        key = f'font/jp_{size}'
        images[key] = png(atlas)
        fonts[str(size)] = dict(image=key, lh=lh, asc=asc, glyphs=glyphs)
    payload = dict(translations=translations, skills=skills, heroes=heroes, font=fonts, echoes=echoes, rushSfx=rush_sfx)
    dump = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
    output = ('// 独立日文表现资源，由 tools/jp_words.py 生成；原始图集保持只读。\n'
              '(function(){const D=window.GAME_DATA;\n'
              f'Object.assign(D.img,{dump(images)});\n'
              f'Object.assign(D.ui.sfx,{dump(sfx)});\n'
              f'Object.assign(D.ui.titles,{dump(titles)});\n'
              f'D.jpWords={dump(payload)};\n'
              f'D.packKeys.core.push(...{dump(list(images))});\n'
              '})();\n')
    path = game / 'data/jp_words.js'
    path.write_text(output, encoding='utf-8', newline='\n')
    print(f'{path}：{len(sfx)} 张字图，日文整字库 {[(s,len(m["glyphs"])) for s,m in fonts.items()]}')


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--part', choices=['3', '4', '5', 'all'], default='all')
    parser.add_argument('--font', type=Path, default=Path(os.environ.get('JP_WORD_FONT', 'C:/Windows/Fonts/BIZ-UDGothicB.ttc')))
    args = parser.parse_args()
    if not args.font.is_file():
        raise SystemExit('请通过 --font 指定支持日文的本机字体')
    if args.part in ['3', 'all']:
        build(ROOT, args.font)
    if args.part in ['4', 'all']:
        build(ROOT / '第四部/游戏', args.font)
    if args.part in ['5', 'all']:
        build(ROOT / '第五部/游戏', args.font)
