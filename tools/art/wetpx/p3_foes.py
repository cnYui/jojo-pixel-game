"""第三部的 Boss 和敌人：按游戏里的实际大小手绘的站立图，走路的头和上身直接用它。"""
from gait_rig import rig

CAST = {}


def add(cid, left, hem, hand, pal, legs, art, **more):
    """legs = 近腿、远腿、近鞋、远鞋、鞋上亮点的颜色。"""
    colours = dict(zip(('near', 'far', 'shoe', 'far_shoe', 'buckle'), legs.split()))
    table = dict(p.split('=') for p in pal.split())
    if 'knee' in more:
        colours['knee'] = more.pop('knee')
    CAST[cid] = rig(dict(pal=table, left=left, hem=hem, art=art.split(), legs=dict(ink=table['K'], **colours), **({'hand': hand} if hand else {}), **more))


add('dio', 17, 20, (0, 18, 2, 19),
    'K=#19131b D=#faca43 A=#d28824 M=#855022 N=#fee57f F=#2f4c2d J=#87b23e S=#fec694 s=#dd855f B=#f7bd32 H=#2f3234 W=#fefefd',
    '#f7bd32 #d28824 #faca43 #d28824 #fee57f', '''
..K.KKKK.KKK...
.KDKDDNDKDDDK..
..KDNDDADNDDAK.
KKADDNDDADDDDK.
.KDADDADDNDDAKK
KKAJFAFAJJJADK.
..KAMsKKKSKK...
..KAKsSWKSK....
..KAKKSSSsK....
...KKKSSsKK....
..KsBDKKKAMK...
.KSSsBBKHKBMK..
.KSSsBBKKKBAK..
KSSSKABKHHKAK..
KSSsKAAKKKKAK..
KSsKKKFJJFKsK..
KFJKKABFJKBFJK.
KJFKAJBKHKBJFK.
KSSKFJBBKABKSSK
KSsKKABBKABKsSK
.KKKFJFAKFJFKK.
...KJFJK.KJFJK.
...KDBAK.KBDAK.
..KBDAK..KBDAK.
..KJFJK..KJFJK.
.KMDAAK..KMDDAKK
.KKKKKK..KKKKKKK''', knee='#4f7735')

add('vanilla', 18, 19, (0, 17, 3, 18),
    'K=#18131b R=#883031 r=#501a27 H=#be5548 S=#fec392 s=#df8963 P=#4d366c p=#292036 I=#3c2b55 L=#6d4a8c T=#4e3249 N=#cc8c89 W=#ffffff',
    '#4e3249 #292036 #4d366c #3c2b55 #6d4a8c', '''
.....KKKKK.....
...KKRRRRRKK...
..KRRHRRrRRHK..
..KRHRRrKSKrK..
.KRRRrKSPSPrK..
.KRRrKsKKKSKRK.
KRRRrKSSWKSKRK.
KRRrKSsSSSSKrK.
KRrKKKsSSsKKrK.
.KRKPLKssKKrKK.
KRKSSKPKsPPKrK.
.KSSsKNPLLPSK..
.KSSsKpPIPPsK..
.KSSKKpPPIPSK..
KSSsK.KPpPKSK..
KPPKKKLPNPKPK..
KPPKKpPLPIKPPK.
KSSSKTKPPKTKSSK
KSsSKTTKpTTKsSK
.KKKTTTKpTTKKK.
...KTTpK.KpTK..
..KpTpK.KpTpK..
..KpPpK.KppTK..
..KPPK..KpPpK..
.KPLPK..KpPPPK.
.KKKKK..KKKKKK.''')

add('alessi', 18, 17, (0, 15, 2, 16),
    'K=#18151b H=#6c3e2c h=#422621 o=#905140 S=#f4c99d s=#d59770 V=#f0d5e7 v=#b593bd P=#432e4c p=#302638 q=#67446a T=#e4d6ba t=#bda284 W=#ffffff',
    '#e4d6ba #bda284 #302638 #231c28 #432e4c', '''
..K......K....
.KHK....KHK...
.KHHKKKKHHK...
.KhHHHoHhHK...
..KhhSSSShK...
..KSKKKKKSK...
...KsSSWKSK...
...KhSsSSSK...
...KvSKsSK....
..KVvKsSKvK...
.KSSVvKSSVK...
.KSSVVKsSVKK..
KSSKVvKSsvKK..
KSSKKPqqPPSK..
KPqKVvKTTVKPK.
KSSSKVTtTvKSsK
KSSKTTTKtTKSK.
.KKKTTtKtTTK..
..KTTTK.KtTK..
..KTTtK.KtTTK.
..KKsSK.KKSsK.
..KpPK..KpPPK.
..KKKK..KKKKK.''')

add('mariah', 18, 20, (0, 16, 2, 17),
    'K=#16141a R=#b72639 r=#7b182f q=#3b1826 H=#d8d9dc h=#9e9faa m=#696977 S=#db9864 s=#b2624c A=#2a2d34 a=#1c1d22 B=#631b2e W=#ffffff',
    '#2a2d34 #1c1d22 #631b2e #3b1826 #7b182f', '''
....KKKKKK....
..KKRRRRRRK...
.KRRRRrrKKmK..
.KRRRrKhmKhKK.
.KRRrHhSHHHK..
.KRRrHSKKSHHK.
.KRrhHSWKShK..
.KrrHHSSssHKrK
..KrKHKSSKHrK.
..KKrRrKKRrK..
.KRRRRRRSSRK..
.KSSKrRKAAAK..
.KSSKrKAaAAK..
.KSKKRKAAAKK..
KRRKrKKaAaKrK.
KRRKKAAAAAKrrK
KRSKAAKAAAKKSK
KSSKAAKaAAKsSK
KRKKAAKaAAKKK.
KRrKaAaKaAK...
.KrKaAKKaAKrK.
..KKKaK.KaKK..
..KBBK.KBBBK..
..KKKK.KKKKK..''', thick=((2.0, 1.6), (1.1, 0.8)))

add('holhorse', 18, 19, (0, 17, 3, 18),
    'K=#19131b T=#cea96a t=#9f713f b=#734e34 d=#422c21 Y=#f1d265 y=#cda53f S=#fdc495 s=#db8962 E=#ebd7a1 e=#c1a473 W=#ffffff',
    '#cea96a #9f713f #734e34 #422c21 #8d5839', '''
.....KKKK....
...KKtTTTK...
...KTTTTTK...
...KdbbbbKKKK
.KKTTTTTTTbK.
KTTTTKSSSKKK.
.KKYsKyKKSK..
..KYsKSWKSK..
..KYyKSsSSSK.
...KYyKSssK..
...KEKtSSK...
..KbEEtEtEK..
.KbbKEEEEEK..
.KSbKeeeeeK..
KSSsKEEEEKsK.
KSSKKtEebKSK.
KbbKbKbbbKbbK
KSSSKKTtTKSSK
KSsSKTTKtTKsK
.KKKTTTKtTK..
..KTTtK.KTTK.
..KtTK..KtTK.
..KddK..KddK.
.KdbbK..KdbbK
.KKKKK..KKKKK''')

add('jgeil', 18, 18, (0, 15, 2, 17),
    'K=#17141a F=#d6c6b5 f=#a6928c W=#ffffff A=#5b503c a=#37312b d=#272222 C=#bdab9f c=#7d6e56',
    '#37312b #272222 #5b503c #37312b #7d6e56', '''
....KKKK.....
..KKfFFFKK...
..KfFFFFFK...
..KffFFFFFK..
..KffFFFcFK..
..KKKfKKKKK..
..KfKfFWKFK..
..KKffFFFFK..
...KffKWWFK..
...KKfFFKK...
.KKAaKfFKaK..
.KAKKAAKaAAK.
.KFfKAAaaAK..
.KFfKaAAaFK..
KFfK.KaAafFK.
KCcK.KKKKKCK.
KFfKKAAAaKCcK
KFFKKaAaaKFFK
.KKKaaaKaaKK.
..KaaFK.KaaK.
..KaaaK.KaFK.
.KaadK..KadaK
.KddK...KdaK.
.KcAdK..KdAcK
.KKKKK..KKKKK''')

add('cameo', 18, 17, (0, 15, 2, 16),
    'K=#17151a E=#d7bc8c A=#a78b5d m=#6d5736 S=#d69056 s=#a96339 B=#825f3e C=#5e3b29 W=#f1f0eb',
    '#825f3e #5e3b29 #a78b5d #825f3e #d7bc8c', '''
....KKKKK....
..KKEEEEEKK..
..KEEAAEEEK..
.KEEEEEAAEK..
.KAAEEKKSSK..
.KAEKsKKKKK..
..KEKsSWWKK..
..KEKSSSSSK..
..KEEKSSsSK..
.KAEEEKKKK...
.KAmEEEEEAK..
.KAAmCEECmK..
KAAAKCAACmAK.
KAAmKCCCCmAK.
KmAKKmACCKmK.
KBsKAAAAAKKsK
KSSKAAAAmKSSK
.KKBBBKBBCKK.
..KBBBKCBBK..
..KCBBKCBCK..
..KKKKKKKKK..
...KAmK.KAmK.
..KmAEK.KBAAK
..KKKKK.KKKKK''')

add('chaka', 18, 17, (0, 15, 2, 16),
    'K=#161319 h=#342d31 q=#2b2425 S=#d98d5a s=#b2633f T=#ccb68b t=#a18166 p=#4d3c34 W=#fefefa',
    '#4d3c34 #2b2425 #d98d5a #b2633f #4d3c34', '''
.....KKK.K...
...KKhhhKhK..
.KKhhhhhhhK..
..KhqhhhshK..
.KhqhhKSsSKK.
..KhKKsKKKK..
..KKsKSSWSK..
.KhKKsSSSSK..
...KKSSssK...
..KKtTSSKTK..
.KSsTTtSTtK..
.KSSKtTtTtsK.
KSSsKtTTtTKSK
KSSK.tTtTtKSK
KSSK.KttptKsK
KSSKKTTtpTKSK
KSsKpKTtTKKsK
.KKppKKtKpKK.
..KpppKKppK..
..KqppK.KpqK.
..KKKKK.KKKK.
..KsKK..KqsK.
..KSsSK.KqpsK
..KKKKK.KKKKK''')

add('devo', 18, 18, (0, 16, 3, 17),
    'K=#161319 h=#342732 q=#201b21 I=#d0b39b c=#9c6e70 S=#d8905d s=#a85c3b V=#51282e v=#331e25 p=#342732 W=#ebece6',
    '#342732 #201b21 #342732 #201b21 #9c6e70', '''
.....KKKKK...
...KKhhhhhK..
..KhhhhIcIIK.
..KhhIcIcccK.
.KcKKKKSSSsK.
.KIhKsKKSKKK.
.KchKsSWKKSK.
..KhKsSSSSSK.
..KhhKSssSK..
..KhhKsSKKK..
..KKVKKsVhK..
.KSSKVKSKVK..
.KSSKcVSKcK..
KSSsKVVsKVsK.
KSSsKVVSKVKSK
KvVK.KcKIcKvK
KSSKKpppppKSK
KSSsKppKppKsK
.KKKppKKppKK.
...KppK.KppK.
..KpqK..KpqK.
..KppK..KppK.
.KhchK..KhchcK
.KKKKK..KKKKKK''')

add('fake_jotaro', 17, 21, (1, 17, 3, 19),
    'K=#141111 H=#474344 S=#fdcfa0 s=#c99a78 P=#c2c197 O=#836a5b L=#5e4947 M=#98c6c5 N=#414044 Q=#2d201f W=#f4efe0',
    '#414044 #2b2a2e #2d201f #2d201f #5e4947', '''
.....KKKKK....
...KKHHKKHHK..
..KHKKKKKHHK..
..KHKKKKKKHK..
..KHKKKKSKSK..
.KKHKKKPSOSK..
.KHKKSSSSSSKK.
KHHKKKKHHHHHHK
.KHKKSKPKKOK..
.KKSsSSWKSSK..
..KKSSSSSSSK..
...KKKKSSKK...
...KMMKKOLMK..
..KKMLMKOOMK..
..KSKLMKOLMKK.
.KSSKLMKOOMSK.
.KSSKMMKOLMSK.
.KSsKMMKLLKSK.
.KSSKMMKNNMSK.
.KsSKMMKNNMKK.
..KKKKKKKKKK..
...KNNNKKNNK..
...KNNK.KNNK..
...KNNK.KNNK..
...KKNK.KKNK..
...KQQK.KQLLK.
...KKKK.KKKKK.''')

add('fake_tennille', 18, 18, (0, 15, 2, 17),
    'K=#18151b A=#f6eed9 B=#d4c2a0 D=#9e8773 C=#25242b P=#5a585e S=#eda56f s=#d07d5a G=#d8932d J=#f9c14e b=#6b5147 W=#ffffff',
    '#f6eed9 #d4c2a0 #25242b #25242b #5a585e', '''
.....KKKKK...
...KKAAAAAK..
..KAAAAAJAK..
..KBAKGJJJK..
..KKKCCCPCKK.
..KCSsKKKKK..
..KCSSSWKSK..
..KKCSSSbSK..
...KKCSbbbK..
..KKABKsKSKK.
.KGJABDSKAGK.
.KAAABDDBAAK.
KAAAABADAAAK.
KAABKAADAAKAK
KAAKBAADGAKAK
KGJKBAADGAKJK
KSSKKAADAAKBK
KSsKAKKKKKKSK
.KKKAABKBBKK.
...KAABKBAK..
..KAABK.KBAK.
..KABK..KBAK.
..KBBK..KBBK.
.KCPCK..KCPPK
.KKKKK..KKKKK''')

add('kennyg', 18, 18, (0, 15, 3, 17),
    'K=#18141b H=#404045 h=#353243 g=#6f6775 S=#fed9b3 s=#e49f88 o=#a86059 V=#4b4d7a v=#302f50 p=#2b293a q=#24232d W=#f2f0ec',
    '#353243 #24232d #353243 #24232d #4b4d7a', '''
.....K.KK.K..
..K.KHHKHKK..
..KKHHgHHHHK.
.KKHgHHgHHKK.
..KHHKSKhKHK.
.KhKKSSSSSK..
..KKKsKKKSKK.
.KKSsSWWgSK..
..KKoSSSSSK..
...KKSssSK...
..KvVsSSKvK..
.KSKVVsSSVK..
.KSSKVVsSVsK.
KSSsKVvVVVsK.
KSSsKvVVVvKSK
KhKKKVKgKgKhK
KSSKKVVKgpKsK
KSSsKppKppKsK
.KKKppKKppKK.
..KpsK.KppsK.
..KpqK.KpqK..
.KpqK..KpqK..
.KsKK..KsKK..
.KpqpK.KqpppK
.KKKKK.KKKKKK''')

add('khan', 18, 19, (0, 16, 2, 17),
    'K=#17141a H=#2c2b34 q=#1e1e23 S=#d28053 s=#a15138 A=#eee7cf F=#c9ae8c L=#957667 M=#7e4931 N=#a5673d W=#ffffff',
    '#2c2b34 #1e1e23 #7e4931 #4d2a2a #a5673d', '''
....KKKKKK...
...KHHHHHHK..
..KqHHHHHHK..
..KqKSSSSSK..
..KKsSKKSKK..
..KKSKSWKSK..
...KKSSSSSK..
...KKSSKKKK..
....KFSSSK...
..KKAFLLLAK..
.KAAAAFAAAK..
KAAAALAAAAAK.
KFAAFLAAAAFK.
KSSsKLAAAAsK.
KSSsFLAAAFKSK
KSSKKKKKKKKSK
KSSKFHHHHHKSK
KSsKAqHHHHKsK
.KKKFHHHHHKK.
..KKKqHHHqK..
..KHHK.KHHK..
..KHHK.KHHK..
..KMMNK.KMMNK
..KKKKK.KKKKK''')

add('nena', 18, 19, (1, 13, 3, 14),
    'K=#17141a H=#472b2c h=#321e21 S=#d37f50 s=#9d492f R=#a61f47 r=#6d1732 G=#f3b544 g=#cd822d W=#ffffff',
    '#d37f50 #9d492f #d37f50 #9d492f #d37f50', '''
....KKKKK....
..KKHHHHGHK..
..KHHHHHSGK..
.KHHHHHSSRK..
.KHHKsKKSKK..
.KHKSKSWKSK..
.KhKGSSSSSK..
KhhKKsSSsK...
KhhKRGGKGKK..
.KhKRRKGRGK..
..KKGKGRRGK..
..KSKKRRGRsK.
.KSK.KRrRGKSK
.KGGKRRrGRKGK
.KSSKRrGGrKSK
.KKKGGGrRrKK.
..KRrRrRrRK..
..KRRrRRrRK..
.KgGgGGGGgGK.
..KSsK.KSSsK.
..KKKK.KKKKK.''', skirt=(15, 4, 9), thick=((1.7, 1.4), (0.9, 0.7)), stepping=0.85, steps=5)

add('nukesaku', 18, 18, (0, 16, 2, 17),
    'K=#17141a H=#483838 S=#f0dec9 s=#c2a5a1 B=#333144 b=#23212b F=#591b2a L=#921f38 W=#f8f5f2',
    '#333144 #23212b #333144 #23212b #483838', '''
....KKKKK....
..KKHHBHHKK..
..KHHHKHHHK..
.KBHKSSsSKK..
.KHKKSSSsSK..
..KsKKKKSKK..
..KKsSWKsSK..
.KBKKSSSSSKK.
..KBKSssSKFLK
...KKWSSKFLK.
..KKBKFLFFK..
.KBBBBKLKBBK.
.KBBbBBKBBBK.
KBBKbBBKBbBK.
KBBKKBbKBBKBK
KBbKKBBKBbKbK
KWWKKBBKBBKWK
KSSKBbBKBBKsK
.KKKBBKKBbKK.
...KBBK.KBBK.
..KBbK..KBbK.
..KBbK..KBbK.
.KbBbK..KbBbbK
.KKKKK..KKKKKK''')

add('polnareff_possessed', 18, 21, (0, 17, 3, 19),
    'K=#151318 A=#cacbc6 D=#9f9f9d E=#747379 H=#e6e7de S=#fece9f s=#e5a480 o=#986052 C=#292d38 F=#1a2324 N=#e0303c M=#694636 Y=#d5a02b P=#4b314a',
    '#cacbc6 #9f9f9d #292d38 #1a2324 #414551', '''
....KKKKKK....
..KKAAAHAAK...
..KAAAAAADK...
..KADAADAAK...
..KAADAAKoK...
..KAADAKoooK..
...KAAKKKKoK..
...KDKsKNKKK..
..KDKNSSSSSK..
..KAKKoSSSK...
..KKSSsKsKK...
.KSSSSSSsCK...
.KSSsSSKCCCK..
.KSSSSKCCCCK..
KSSSSKKCCFCKK.
KSSSKKKCCCKSK.
KPPCKMKYAYKSK.
KCPKKKMAAAKPCK
KSSSKAADAAKSSK
KSSoKAKADAKSoK
.KKKAAAKEAAKK.
...KAAAKEAAK..
..KAAHK.KEAAK.
..KADAK.KAAAK.
.KAEAK..KADAK.
.KKAAK..KAAK..
..KCCK..KCCK..
..KCCCK.KCCCCK
..KKKKK.KKKKKK''', hip=(24.6, 23.4), bones=(5.4, 5.6), thick=((2.5, 2.1), (1.6, 1.2)))

add('rubbersoul', 18, 17, (0, 15, 2, 16),
    'K=#18151a H=#3c2a29 h=#67463c S=#e5a671 s=#bf724e o=#874736 P=#52513f p=#2e3030 B=#221e23 W=#f8f8f6',
    '#52513f #2e3030 #2e3030 #221e23 #52513f', '''
....KKKKK....
..KKHHhhHKK..
..KHhhhHHHK..
..KHKsSsKKHK.
..KHKsKKSSKK.
..KHKSKKKKK..
..KKsSWKSK...
..KKsSSSSK...
..KKKSSssK...
...KssSKKKK..
.KKSSSSSsSKK.
.KSsSSSSSKsK.
KSSsKosSosKSK
KSSKKsSsSsKSK
KppKKPpKPpKpK
KSSKKPPKpPKSK
KSsKPPPKpPKsK
.KKKPPPKpPKK.
..KpPPKKpPpK.
..KpPPKKPpPK.
..KKPPK.KKKK.
..KKKK..KBKK.
..KBpK..KBBpK
..KKKK..KKKKK''', skins=[''])              # 黄色节制裹住全身的样子仍用原图

add('steelydan', 18, 20, (0, 15, 2, 17),
    'K=#161419 H=#2f2b37 h=#4d4b5e S=#fecfa1 s=#d68c6b q=#202025 L=#a29db6 l=#75708d p=#423749 W=#e8e8ea',
    '#423749 #2f2b37 #2f2b37 #202025 #4d4b5e', '''
.....KKKKK...
...KKHHHhHK..
..KHhHhHHHKK.
.KHhHHHSSKHK.
.KKHhKsSSKK..
KHHKSKKKKK...
.KKKSsSWWK...
.KHKsSSSSK...
..KKKsSsSK...
...KHLKsKKK..
..KHHLSSKHK..
.KHHKHLSSLHK.
.KHHKHHLSLHK.
.KHHKqHlLHKHK
.KHHKKKKKKKHK
KLlKqHHLlHKLK
KSSKHHHLLHKSK
KSsKqHLqlHKsK
.KKqHHLqHHK..
..KKKKKKKKK..
..KpK..KHpK..
..KppK.KHpK..
.KHHpK.KqHpK.
.KKKKK.KKKKKK''', skirt=(18, 4, 8))

add('telence', 18, 19, (0, 17, 2, 18),
    'K=#16141a E=#2f8c7b e=#1f5a60 N=#223547 S=#fecea1 s=#cf816b B=#ebede9 C=#aab8bf D=#202636 t=#5c7789 W=#ffffff',
    '#ebede9 #aab8bf #202636 #1c1c27 #415165', '''
...KKKKKK....
..KeEEEEEK...
..KeEeEEEK...
..KeeEEEEK...
..KeEeeEEK...
..KDNNNNNK...
..KDKSSSSK...
..KSKSKKSK...
..KsKSSWKK...
...KBsSSSK...
....KKsSSK...
..KKKBDeKKK..
.KCBBBKNEKBK.
.KBBBNKNEKCK.
KBBBKCBKKCBK.
KBBCKCBBKCCK.
KNKKKBBBKCKK.
KSSKBBCKtCKSK
KSSKBCKttKBKK
.KKKBKKtCKK..
..KBBK.KCBK..
..KBCK.KCBK..
..KDDDK.KDDDK
..KKKKK.KKKKK''')

add('wilson', 18, 18, (0, 16, 2, 17),
    'K=#14141a E=#d9aa85 H=#b69777 h=#635753 S=#e3a67c s=#9a745f V=#4d556e v=#313548 W=#d8d1c9 R=#be4743 B=#292830',
    '#313548 #262a3a #292830 #212126 #313548', '''
.....KKKK....
...KKEEhKK...
..KhEEhEEEK..
.KHHEEEEEEK..
.KHHHESEEEKK.
.KHHhKKKKKKK.
.KhHhsKWKWSSK
..KKSSSSSSSK.
..KKsSSSKKK..
...KKsSSSSK..
.KKVKWKKVKK..
.KVVVKRKVVK..
KVVKVVRVVVVK.
KVVKVVKVVVKVK
KVVKVVKKVKKVK
KKKKVVKVVVKKK
KSSKKKKKKKKSK
KSsKvvvKvvKsK
.KKKvvvKvvKK.
..KvvvK.KvvK.
..KvvvK.KvvK.
..KBBBK.KBBBK
..KKKKK.KKKKK''')

add('zz', 17, 16, (1, 14, 3, 15),
    'K=#151419 H=#2b1f21 S=#d6966c s=#a56e52 V=#734b38 v=#50352c T=#b99069 p=#362e31 q=#2b2325 W=#edd8c9',
    '#362e31 #2b2325 #2b1f21 #2a1c1d #4a3029', '''
....KKKKKK.....
...KHHHHHHK....
..KHHHHHHHK....
..KHHKsKKKK....
..KHKSWWKSKK...
..KKSSSSSSSK...
...KSSSKKKK....
....KKsSSK.....
..KKKVKKKKKKK..
.KSSSSKVTVKSSK.
KSSSSSKVTVKSSK.
KSsSSKVVTVVKSSK
KKssKVVVTVvKsSK
KSSSSKVvTvVKSSK
.KsSSKKKKKKKsSK
.KSSSKpppppKSSK
..KKKKppKppKKK.
...KpppK.KppK..
...KpqK..KpqK..
..KqqpK..KqqpK.
..KKKKK..KKKKK.''')

add('boingo', 18, 14, (1, 12, 3, 13),
    'K=#151821 H=#343e55 h=#252c3e S=#dd9f61 s=#a76635 J=#d78836 P=#514656 p=#393341 W=#f2e6cf B=#6b4030',
    '#514656 #393341 #6b4030 #4d2e22 #6b4030', '''
....KK..KK...
..KKHHKKHHK..
.KHHHHHHHHKK.
.KHHhHHhHHHK.
KHHHHKKKHHHHK
.KHHKhKsKhHK.
KHHKKSKWsKKK.
.KHKSSSWSK...
..KKKSSSK....
...KKJsKKK...
..KJJsKJJK...
.KSJJKKJKSK..
.KSSKPPpKSK..
.KSSKPPpKSK..
..KKPPPPpK...
..KpPPKPPK...
..KBBBKBBBK..
..KKKKKKKKK..''', small=True, steps=5)

add('enya', 18, 19, None,
    'K=#1a191c G=#e5dae8 g=#a89aaa S=#ebb288 s=#955a4c D=#563753 B=#542a3c J=#893941',
    '#4a2a37 #31262b #4a2a37 #31262b #652f3b', '''
..KKKK.......
.KGGGGK......
.KGGggKKKK...
..KgKGGGGGK..
.KGgGGgGSsKK.
..KKgGKSSKsKK
...KGgKSsSSSK
...KDDKsSSKK.
..KDDDDKsSK..
..KDDDDDKsK..
..KDJJKDBSK..
.KBKJJKBBBK..
.KBBKJKBJJKK.
.KBKSSKBJJSK.
KBBBSSKBBJSSK
KBBKKKKBBBKK.
KBBBBBBBKBBK.
.KBBKBBBKBBK.
KBBKBBKBBBKBK
.KBBBK.KBBK..
.KKKKK.KKKKK.''', skirt=(15, 4, 8), stepping=0.8, steps=5.5, thick=((1.8, 1.5), (0.9, 0.7)))

add('grayfly', 17, 17, (0, 15, 2, 16),
    'K=#14141b S=#e2b49a s=#b78a77 W=#dcdada V=#8f98a9 v=#69728a P=#464559 B=#54372f',
    '#464559 #33323f #54372f #3a2721 #6b4a40', '''
.....KKKKKK....
...KKSSSSSSK...
..KWWSSSSSSK...
.KWWWSsSSSsK...
.KWWWSKKSKKKK..
KKWWsSSWKSSSSK.
.KKKsSSSSSSKK..
..KvSSsKWWK....
..KKVsSsKKK....
.KVVVKsWWWK....
.KVVVvKKWKK....
KVVKVvVVKK.....
KVVKVVVvVK.....
KVvKVVVVvK.....
KVvKBBBBKVK....
KSSKPPPPKSSK...
KSSSKPPPKsK....
.KKKPPKPPKK....
..KPPK.KPPK....
..KPPK.KPPK....
..KBBK.KPBK....
..KKKKKKKKKK...''', hip=(23.0, 25.2), stepping=0.85, steps=5)

add('ndoul', 18, 17, (0, 14, 2, 15),
    'K=#161419 H=#292b32 S=#cb8953 s=#9c553b T=#ecd3a0 t=#bb9f77 E=#52362a P=#a57142 p=#6f4631 B=#3b2a22',
    '#a57142 #6f4631 #3b2a22 #2c1f19 #6f4631', '''
....KKKKK....
..KKHHHHHKK..
..KHHHHHHHK..
.KHHKHKHKHK..
..KHKSsSKKHK.
..KKKsKKKKK..
..KSsSKKKK...
..KsSSSSSK...
..KKSSSssK...
...KKSsKKK...
..KsEKSsKEK..
.KSSETTTTKK..
.KSsETTTTKsK.
KSSKtEtTTKSK.
KpBKKKKKKKpK.
KBpKPPpPpKpBK
.KKKPPpPPKKK.
.KKPPpKpPK...
..KPPpKKpPK..
.KPPpK.KPPK..
.KKBBK.KBBK..
.KBppK.KBBpK.'''.replace('.KBppK.KBBpK.', '.KKKKK.KKKKKK'))

add('oingo', 18, 20, (0, 17, 2, 18),
    'K=#141318 M=#349e98 m=#247070 W=#dbd3cf H=#553423 S=#ecb889 s=#bb853e J=#dca651 j=#bb853e P=#6b472d p=#543424 B=#38241b',
    '#6b472d #543424 #38241b #2d1f1d #553423', '''
....KKKK.....
....KWWK.....
...KKKKKKK...
..KMMMMMMMK..
.KMMmMMmMMMK.
.KmMmMMMMmMK.
.KKKKKKKKKKK.
..KHKSJJKJK..
.KHHKSSWKSK..
.KKHKSSSSSK..
...KKSSSsK...
....KJJJKK...
.KKKJKKKKJK..
KJJJKJJJjKJK.
KSSKJJjjjKSK.
KSSKJJJJJKSK.
KSsKKKKKKKKSK
KSSKJJJJJjKSK
KSSKKKKKKKKSK
.KKKPPPKppKK.
..KPPpKKpPK..
..KPPpK.KppK.
..KKBK..KBKK.
..KBBBK.KBBBK
..KKKKK.KKKKK''')

add('midler_back', 18, 21, None,
    'K=#18141b H=#90452c h=#662825 G=#c06638 S=#f4b88e s=#d17e5a D=#4e374e d=#30223a L=#604461 Y=#edad3e y=#b97028',
    '#4e374e #30223a #4e374e #30223a #604461', '''
....KKKKK....
..KKHHHHHK...
..KGHHHHHhK..
.KHHGHGHhK...
.KHHHHHhGK...
.KHHHHKKKSK..
.KhHhHKSKSK..
KHhHhHhKSSK..
KhHGhHhYKK...
.KHhHhHKSSK..
KhGHhGhKSSK..
KKhHhhKSsSYK.
..KKhhKSsKYK.
...KsKKYSSK..
..KsK.KDDYSK.
..KYKKYYDKSK.
..KsKDDDYYKSK
..KKKdDDYSKSK
..KDLLDYSKKK.
.KyDDLYSSKdK.
..KKYYKKKKYK.
...KdKKDDK...
...KddKKDDK..
...KKKKKKKKK.''', skirt=(17, 4, 8), stepping=0.9, steps=5, thick=((1.9, 1.6), (1.0, 0.8)))

add('mannish', 18, 10, None,
    'K=#141419 S=#edb688 s=#d79972 W=#f1eac6 w=#b6a78e',
    '#edb688 #d79972 #edb688 #d79972 #edb688', '''
........KK...
.......KK....
.....KKKKKK..
....KSSSSSSK.
....KSSSSKSKK
....KSsSSKSSK
....KSsSSSSK.
..KKKSSSSKK..
.KWWWKKWWK...
KSWWWWsWSK...
KSsKKKWsKSK..
KKKKKKKKKKK..''', hips=((19.8, 30.2), (26.0, 30.0)), small=True, steps=6, bones=(1.6, 1.6), thick=((1.5, 1.2), (0.8, 0.6)),
    gaits=dict(walk=dict(travel=16, stance=7, front=3, roll=2), stride=dict(travel=22, stance=7, front=3, roll=2),
               jog=dict(travel=22, stance=6, front=2, roll=2, kick=0)))
