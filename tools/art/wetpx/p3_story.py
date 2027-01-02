"""第三部的剧情人物和路人：按游戏里的实际大小手绘的站立图。"""
import p3_foes as F
from gait_rig import rig

_keep = F.CAST
F.CAST = CAST = {}                            # 借用同一个登记函数，图单独成表
add = F.add

add('holly', 18, 17, (0, 14, 2, 15),
    'K=#26181f G=#e1ac52 g=#b4783a o=#7f4b2d N=#fcda80 S=#fed2aa s=#e7a480 D=#ee969a d=#cb5c6c W=#fdf2ec w=#f4d1c8 L=#e1c7a8 H=#683c2c',
    '#f4d1c8 #e1c7a8 #683c2c #4d2b20 #683c2c', '''
...KKKKKK....
..KGGGGGGK...
.KGNGNGGGGK..
.KGGNGooSGK..
.KgGoSSSSoK..
.KggSSKSSKK..
KGKSSWKSSK...
KGgKSSSssK...
.KKdWsKKK....
..KDWWSWdK...
.KDDDWDDDK...
.KWdDDDDdWK..
..KSKdddKSK..
.KSSKWWWKSSK.
.KSKDWwwWKsK.
KSSKDWWWWDKSK
.KKdDDdDDDKK.
..KKKKKKKKK..
...KLK.KLK...
...KLK.KLK...
..KHHK.KHHK..
..KKKK.KKKKK.'''.replace('.KSKDWwwWKsK.', '.KSKDWwwWKsK.'), skirt=(13, 4, 8), stepping=0.85, steps=5, thick=((1.6, 1.4), (0.8, 0.6)))

add('anne', 19, 13, (0, 11, 2, 12),
    'K=#191318 C=#f9e4cb c=#d6ae94 D=#9aadcd P=#5a5387 p=#443c5b S=#f4ba91 s=#de9a70 E=#c8505e e=#993844 W=#ffffff',
    '#f4ba91 #de9a70 #993844 #622934 #c8505e', '''
...KKKKK...
..KCCCCCK..
.KCCcCKSCK.
.KDDCCKWSK.
.KDPKCSSSK.
..KKKSSSK..
...KEeEKK..
..KSKEEcCK.
..KSKEEECK.
.KSKKEEeKK.
.KSKKEEEKK.
KSSKPPPPKSK
KSSKPpPpKSK
.KKKDDKDKK.
..KSSK.KSK.
..KSsK.KSK.
.KeeK..KeK.
.KeeeK.KeeK
.KKKKK.KKKK''', small=True, steps=5, thick=((1.6, 1.4), (0.8, 0.6)))


# 路人：头各画各的，身体按男装、女装两个底子配色再改细节
MAN = """
...KVVVKK..
..KVVVVVVK.
.KVVKVVvVK.
.KVVKVVvVK.
.KVVKVVvVK.
.KVVKVVvVK.
.KVVKKKKKK.
.KSSKPPpPK.
.KSsKPPpPK.
..KKPPpPKK.
..KPPK.KpPK
..KPPK.KpPK
..KPPK.KpPK
..KBBBKKBBBK
..KKKKKKKKKK"""
WOMAN = """
...KVVVK...
..KVVVVVK..
.KVKVVvVK..
.KSKVVvSK..
.KSKCCcSK..
.KSKCCcSK..
..KKCCCcK..
..KCCCCcK..
..KKKKKKKK.
...KSK.KSK.
..KBBK.KBBK
..KKKK.KKKK"""


def man(cid, pal, legs, head, body=MAN, swap=(), **more):
    for a, b in swap:
        assert a in body, (cid, a)
        body = body.replace(a, b, 1)
    art = (head + body).split()
    hem = len(art) - 5
    add(cid, 19, hem, (1, hem - 3, 3, hem - 2), pal, legs, '\n'.join(art), thick=((1.9, 1.6), (1.1, 0.9)), skins=[''], **more)


def woman(cid, pal, legs, head, body=WOMAN, swap=(), **more):
    for a, b in swap:
        assert a in body, (cid, a)
        body = body.replace(a, b, 1)
    art = (head + body).split()
    hem = len(art) - 3
    add(cid, 19, hem, None, pal, legs, '\n'.join(art), thick=((1.5, 1.3), (0.7, 0.6)), skirt=(hem - 3, 4, 6), stepping=0.85, steps=5, skins=[''], **more)


man('npc_bellhop', 'K=#1b1317 R=#a8404b V=#a8404b v=#7f343c G=#efc083 H=#3a2b32 S=#faccac s=#d3a572 P=#554850 p=#3f2f38 B=#30252c',
    '#554850 #3f2f38 #30252c #24181d #a37358', """
..KKRRRRRK.
.KRRRRRRGK.
.KGGGGGGKK.
..KHHHHSSK.
.KHHHKSKSK.
.KHKSSSKSK.
..KKSSSSSK.
...KKSSSK..
....KSKK...""", swap=(('.KVVKVVvVK.\n.KVVKKKKKK.', '.KVVKVVvVK.\n.KGGKGGGGK.'), ('.KVVKVVvVK.', '.KVVKVVGVK.'), ('.KVVKVVvVK.\n', '.KVVKVVGVK.\n')))

man('npc_dealer', 'K=#1b1217 H=#3a2f37 h=#4f4149 S=#fccdaa s=#efc2a1 W=#fdf2e2 V=#57767f v=#466069 P=#5f5158 p=#443a41 B=#2c2127',
    '#5f5158 #443a41 #2c2127 #24181d #7b6b70', """
...KKKKKK..
..KHHhHhHK.
.KHHhHHHHK.
.KHhHHHSSK.
.KHHHKSKSK.
.KHKSSSKSK.
..KKSSSSSK.
...KKSSSK..
....KWKK...""", swap=(('.KVVKVVvVK.', '.KWWKVVvWK.'), ('.KVVKVVvVK.', '.KWWKVVvWK.'), ('.KVVKVVvVK.', '.KWWKVVvWK.'),
                          ('.KVVKVVvVK.', '.KSSKVVvSK.'), ('.KVVKKKKKK.', '.KSSKKKKKK.')))

man('npc_hk_granny', 'K=#1b1318 G=#e6d6d1 g=#b19b98 S=#fccba8 s=#dcb7a1 V=#4c496d v=#3c3a58 P=#5a4b51 p=#413641 B=#382b32',
    '#5a4b51 #413641 #382b32 #271b21 #5a4b51', """
..KK.KKKK..
.KGGKGGGGK.
.KGGGGgGGK.
..KGgGKSSK.
..KgGKSKSK.
...KKSSSSK.
....KKSSK..""", swap=(('.KVVKVVvVK.\n.KVVKVVvVK.\n', '.KVVKVVvVK.\n'),), stepping=0.85, steps=5)

man('npc_hk_owner', 'K=#21161c H=#43353d h=#625856 S=#fccba7 s=#e0a98a T=#fceede A=#b09997 a=#8a746f P=#625856 p=#48403e B=#8a6f62',
    '#625856 #48403e #8a6f62 #6a5249 #8a6f62', """
...KKKKKK..
..KHHHhHHK.
.KHhHHKSSK.
.KHHHKSSSK.
.KHHKSSKSK.
..KKSSSSSSK
...KKSssSK.
....KSSKK..""".replace('V', 'S'), swap=(('...KVVVKK..', '...KTTTKK..'), ('..KVVVVVVK.', '..KSTTTTSK.'), ('.KVVKVVvVK.', '.KSSKTTTSK.'), ('.KVVKVVvVK.', '.KSSKTTTSK.'),
                                         ('.KVVKVVvVK.', '.KSSKAAAAK.'), ('.KVVKVVvVK.', '.KSSKAAaAK.'), ('.KVVKKKKKK.', '.KSSKAAAAK.'),
                                         ('.KSSKPPpPK.', '.KSSKAaAAK.'), ('.KSsKPPpPK.', '.KSsKAAAAK.')))

man('npc_hk_passer_a', 'K=#1d1319 H=#362a30 h=#4a3d44 S=#fccba8 s=#e1b79f V=#c8c8e7 v=#a6a5cb P=#5f5157 p=#453a41 B=#372a31',
    '#5f5157 #453a41 #372a31 #271b22 #5f5157', """
...KKKKKK..
..KHhHHhHK.
.KHHhHHHHK.
.KHHHHHKHK.
.KHHKHKSSK.
.KHKSSSKSK.
..KKSSSSSK.
...KKSSSK..
....KSKK...""", swap=(('.KVVKVVvVK.\n.KVVKVVvVK.\n.KVVKVVvVK.\n.KVVKVVvVK.\n.KVVKKKKKK.', '.KVVKVVvVK.\n.KVVKVVvVK.\n.KSSKVVvSK.\n.KSSKVVvSK.\n.KSSKKKKKK.'),))

woman('npc_hk_passer_b', 'K=#21151b H=#4a393f h=#5c4c57 S=#fccba7 V=#d66b58 v=#b5543f C=#5b4753 c=#43353d B=#3b2e35',
      '#fccba7 #d69277 #3b2e35 #2a1c23 #5c4c57', """
...KKKKK...
..KHhHHHK..
.KHHHHHSK..
.KHHHKSSK..
.KHHKSKSK..
..KKSSSSK..
...KKSSK...
....KSK....
....KSK....""")

man('npc_islander', 'K=#181117 G=#e3cec3 g=#a8938a S=#dc976b s=#b0714f V=#f0dcc6 v=#c8ae99 O=#726742 P=#e3cbb4 p=#b59484 B=#dc976b',
    '#dc976b #b0714f #dc976b #b0714f #dc976b', """
...KKKKKK..
..KGGgGGGK.
.KGGGGKSSK.
.KGgGKSSSK.
.KGGKSSKSK.
..KKSSSSSSK
...KSsGGGK.
....KSGKK..""".replace('G.', 'G.'), swap=(('.KVVKVVvVK.', '.KVVKOOvVK.'), ('.KVVKVVvVK.', '.KVVKOOvVK.'), ('.KVVKVVvVK.\n.KVVKVVvVK.\n', '.KVVKOOvVK.\n'),
                                          ('.KVVKKKKKK.', '.KSSKOOOOK.')), steps=5)

man('npc_kid', 'K=#1e151b H=#463639 h=#594a50 S=#df9c70 s=#b87a55 V=#f9c46d v=#d49c4b P=#8f5d4a p=#6a4538 B=#df9c70',
    '#df9c70 #b87a55 #df9c70 #b87a55 #df9c70', """
..KKKKK....
.KHhHHHK...
KHHHHHHHK..
KHHHHKKHK..
KHHKSKSK...
.KKSSSSSK..
..KKSSSK...
...KKKK....
..KVVVVK...
.KVVVVvVK..
.KSKVVvSK..
.KSKVVvSK..
.KSKPPpSK..""", body="""
..KPPPpPK..
..KSSKSSK..
..KSSKSsK..
..KSSKKSSK.
..KKKKKKKK.""", small=True, steps=5.5)

man('npc_merchant', 'K=#1a1319 W=#f9e2cd w=#debb9f S=#e19d70 s=#b8764f V=#767ba0 v=#5c6085 b=#f8dfc7 c=#cfae90 P=#6f749c p=#54587c B=#876254',
    '#6f749c #54587c #876254 #684839 #cf9a78', """
...KKKKK...
..KWWwWWK..
.KWwWWWWWK.
.KWWKSSSSK.
.KWWKSKKSK.
.KWKSSSKSSK
.KWWKSSSSK.
..KWKKssK..
..KKwWKK...""", swap=(('.KVVKVVvVK.\n.KVVKKKKKK.', '.KVVKbbbbK.\n.KVVKbccbbK'), ('.KSSKPPpPK.', '.KSSKbbcbbK'), ('.KSsKPPpPK.', '.KSsKbbbbK.')), steps=5)

woman('npc_nurse', 'K=#211a21 H=#352b33 W=#fbf3f8 R=#f0b9c8 S=#fbc9a7 V=#f9eef4 v=#d9ccd6 C=#f9eef4 c=#d9ccd6 B=#f5e6ec',
      '#bfd0ee #9ab0d8 #f5e6ec #d6c5cf #f5e6ec', """
...KKKK....
..KWRWWK...
.KKKKKKKK..
.KHHHHHSK..
.KHHHKSSK..
.KHHKSKSK..
..KKSSSSK..
...KKSSK...
....KSK....""")

man('npc_police', 'K=#191319 N=#45426a n=#33304f G=#efc98e H=#4a3a40 S=#fad2a6 s=#d8a97f V=#45426a v=#33304f P=#3f3c61 p=#2d2a46 B=#3a323d',
    '#3f3c61 #2d2a46 #3a323d #271f29 #6a5d66', """
..KKKKKKK..
.KNNNNNNNK.
.KNNNNGNNK.
..KKKKKKKKK
..KHHKSKKK.
..KHKSSKSK.
...KSSSSSK.
...KKSSSK..
....KSKK...""", swap=(('.KVVKVVvVK.', '.KVVKVVGVK.'), ('.KVVKVVvVK.', '.KVVKVVGVK.')))

man('npc_police@india', 'K=#191319 N=#3a4160 n=#2c3149 G=#efc98e H=#2c2228 S=#e08a50 s=#b0673a V=#c6a463 v=#a07f45 P=#c6a463 p=#a07f45 B=#2a2024',
    '#c6a463 #a07f45 #2a2024 #1d161a #6a4a30', """
...KKKKKK..
.KKNNNNNNK.
.KNNNNNNNK.
.KNNKKKKKK.
..KHHKSKSK.
..KHKSSKSKK
...KSSSSSK.
...KKSSSK..
....KSKK...""", swap=(('.KVVKVVvVK.\n.KVVKVVvVK.\n.KVVKKKKKK.', '.KSSKVVvVK.\n.KSSKVVvVK.\n.KSSKKKKKK.'),))
CAST['npc_police@india']['skins'] = ['india']

man('npc_sailor', 'K=#1a1218 W=#f6e9dc w=#cdbcb2 H=#7a5347 S=#f6d0b0 s=#d2a288 V=#f6e9dc v=#3c3a5c P=#4c4b78 p=#383759 B=#463842',
    '#4c4b78 #383759 #463842 #30252e #6a5a63', """
....KKKK...
..KKWWWWK..
.KWWWwWWWK.
.KKKKKKKKK.
..KHHHKSSK.
..KHKSSKSK.
...KSSSSSK.
...KKSSSK..
....KvKK...""", swap=(('..KVVVVVVK.', '..Kvvvvvv\u004b.'), ('.KVVKVVvVK.', '.KVVKVVVVK.'), ('.KVVKVVvVK.', '.KvvKvvvvK.'), ('.KVVKVVvVK.', '.KVVKVVVVK.'),
                          ('.KVVKVVvVK.', '.KvvKvvvvK.'), ('.KVVKKKKKK.', '.KSSKKKKKK.')))

man('npc_spw', 'K=#1b1417 Y=#efc274 y=#c99a4f S=#f8cfa8 s=#d9a67f V=#b89c62 v=#8f7745 W=#f2e6d4 P=#a88c55 p=#806a3d B=#46352e',
    '#a88c55 #806a3d #46352e #30231e #6b5243', """
...KKKKKK..
..KYYyYYYK.
.KYYYYYyYK.
.KYyYYKSSK.
.KYYYKSKSK.
.KYyKSSKSK.
..KKSSSSSK.
...KKSSSK..
....KSKK...""", swap=(('.KVVKVVvVK.\n.KVVKVVvVK.\n.KVVKVVvVK.', '.KVVKVVvVK.\n.KWWKVVvVK.\n.KVVKVVvVK.'), ('.KVVKKKKKK.', '.KvvKvvvvK.')))

woman('npc_stewardess', 'K=#1e151c H=#3c3240 N=#45426a G=#f0c59a S=#fbcba6 V=#f8ece2 v=#33304f C=#45426a c=#33304f B=#45426a',
      '#fbcba6 #d8a383 #45426a #33304f #6a6690', """
...KKKK....
..KNNGNK...
.KKKKKKKK..
.KHHHHHSK..
.KHHHKSSK..
.KHHKSKSK..
..KKSSSSK..
...KKSSK...
....KSK....""", swap=(('..KVVVVVK..', '..KVVvvvK..'), ('.KVKVVvVK..', '.KVKvVvVK..'), ('.KSKVVvSK..', '.KVKvvvVK..')))

woman('npc_student_f_a', 'K=#1c151b H=#453a42 h=#5b4a52 R=#9a6560 S=#f8cdb0 V=#3c3a58 v=#2a283f W=#f3e6e6 C=#3c3a58 c=#2a283f B=#40373d',
      '#f3e6e6 #cbb9ba #40373d #2c252a #40373d', """
...KKKKK...
..KhHHHHK..
.KHhHHHHHK.
.KHHHHKSSK.
.KHHHKSKSK.
.KHHKSSSSK.
.KHHKKSSK..
.KHHKWKK...""", swap=(('...KVVVK...', '.KHHKVWVK..'), ('..KVVVVVK..', '.KHKVVVVK..')))

woman('npc_student_f_b', 'K=#1c151b H=#96604f h=#7b4b3e W=#fdf3ea S=#fbcfab V=#3c3a58 v=#2a283f C=#3c3a58 c=#2a283f B=#7b4b3e',
      '#fbcfab #d8a587 #7b4b3e #5c372d #7b4b3e', """
.KK.KKKK...
KHHWHHHHK..
KHhKHHHHHK.
KHHKHHKSSK.
KhHKHKSKSK.
KHhKKSSSSK.
KHK..KSSK..
.K..KWKK...""", swap=(('...KVVVK...', '...KVWWK...'), ))

man('npc_student_m', 'K=#17131a H=#2c2830 C=#4a444d G=#a98a6a S=#fbd3ab s=#d8a67f V=#3a363d v=#2b282e P=#34313a p=#25222a B=#302b33',
    '#34313a #25222a #302b33 #1f1b22 #4a444d', """
..KKKKKKK..
.KCCCCCCCK.
.KCCCGGCCK.
.KKKKKKKKKK
.KHHHKSSSK.
.KHHKSSKSK.
..KKSSSSSK.
...KKSSSK..
....KVKK...""", swap=(('.KVVKVVvVK.', '.KVVKVVGVK.'), ('.KVVKVVvVK.', '.KVVKVVGVK.')))

man('npc_townsfolk', 'K=#1c141a W=#e4cfc0 w=#b89e92 H=#453538 S=#f5cdb5 s=#d29a80 V=#c4684b v=#9a4c36 P=#69493c p=#4d342b B=#53382f',
    '#69493c #4d342b #53382f #39251f #7d5a4a', """
...KKKKKK..
.KKWWWWWWK.
.KWWwWWWWKK
..KKKKKKKK.
..KHHKSSSK.
..KHKSSKSK.
...KSSSSSK.
...KKSsSK..""")

woman('npc_villager_f', 'K=#1c151b W=#f5e9dc w=#bfae a2 S=#f5bd92 V=#c95f6a v=#99434f C=#5d8f86 c=#456c66 B=#5a4d52'.replace('bfae a2', 'bfaea2'),
      '#f5bd92 #cf9168 #5a4d52 #40363b #5a4d52', """
...KKKKKK..
..KWWWWWWK.
.KWWWWWWKK.
.KWwWWKSSK.
.KWWWKSKSK.
.KWKKSSSSK.
.KWWKKSSK..
.KWWKSKK...
..KKVVVK...""", swap=(('...KVVVK...\n', ''), ('.KVKVVvVK..\n', '.KVKVVvVK..\n.KVKVVvVK..\n')))

F.CAST = _keep

F.CAST = CAST
CLAY = 'K=#1a101c H=#6f4429 h=#3a2014 L=#9a6a3e S=#c49468 D=#5a3523 m=#3a2420'
add('clay_gold', 18, 21, (0, 16, 2, 17), CLAY, '#6f4429 #5a3523 #3a2420 #2c1a18 #6f4429', '''
...KKKKKKK...
..KhhHhhhhK..
.KhHhhhhhhhK.
.KhhhhhhhhhK.
KhhLLLLLLLLK.
KhHHHHHHHHHK.
.KhKLhLLhLLK.
.KhKLhLLhLK..
.KhhKLLLLLK..
..KhKLLDLK...
...KKKLLK....
..KHHKLLHHK..
.KHHKLLLKHHK.
.KHHKLLLKHHK.
.KHHKLhLKHHK.
.KHDKLLhKHDK.
KSSKHLLLHKSK.
KSSKHLhLHKSK.
.KKHHHKHHHK..
.KHHHHKHHHK..
.KKKKKKKKKK..
..KmmK.KmmK..
..KmmK.KmmK..
..KmmK.KmmK..
..KmmmKKmmmK.
..KKKKKKKKKK.''', skirt=(18, 4, 7))

add('clay_pol', 18, 21, (0, 15, 2, 17), CLAY, '#c49468 #9a6a3e #3a2014 #2c1a18 #6f4429', '''
...KKKKKKK...
...KLLLLHhK..
..KHLHHHHhK..
..KHHhHhHhK..
..KHHhHhHhK..
..KHHHHHHhK..
..KSHHHHHhK..
.KSSSSSSSSK..
.KSShhSShhK..
.KKSSLSSLSK..
..KSSSSSSSK..
..KKSSDDSK...
....KKSSKK...
..KSSLLSHHK..
.KSSKHHHHHK..
KSSSKHHHHKSK.
KSSKKHhHHKSK.
KLLKKHHhHKLK.
KSSKKSSSSKSK.
KSSKKSSSSKKK.
.KKKKKKKKKK..
..KLSLK.KLLK.
..KLSLK.KLLK.
..KLSLK.KLLK.
..KLSLK.KLhK.
..KLSLK.KLLK.
..KhhhK.KhhK.
..KhhhhKKhhhK
..KKKKKKKKKKK''')

add('clay_sherry', 18, 19, (1, 14, 2, 15), CLAY, '#3a2420 #2c1a18 #3a2420 #2c1a18 #3a2420', '''
....KKKKK....
..KKHLLHHKK..
.KHHHhhHHHK..
.KHhSSSSSHK..
KHHKhhShhKK..
KHHKSSSSSK...
KHHKKSSDSK...
.KHHKKSSKK...
.KHHHKLLKHK..
.KDHKLLLKDK..
.KDHKLhLKDK..
.KDHKLLhKDK..
.KDHKLLLKDK..
.KDDKLLLKDK..
.KSSKKKKKSK..
.KSSKHHHKSK..
KHDHHDHHDHHK.
KHDHHDHHDHHK.
.KKKKKKKKKK..
...KmK.KmK...
...KmmKKmmK..
...KKKKKKKK..''', skirt=(16, 4, 7), stepping=0.8, steps=5)

add('zombie', 18, 16, None,
    'K=#1a0f20 H=#4b3f26 G=#9ab582 g=#6b8a62 Y=#f0f060 V=#8a6240 v=#5c3a2c J=#4e6a86 P=#2b3a5c p=#20304c B=#4a2c18 R=#7a2c34 M=#4a2029',
    '#2b3a5c #20304c #4a2c18 #33200f #4a2c18', '''
...KKKKKKK....
..KHHHHHHHK...
.KHHHHHHHHK...
.KHHGGGHGGK...
.KHGgGGGgGK...
.KHKgYGGgYK...
.KKGGGgGGGKR..
..KgGGGGGGK...
..KKMMMMMK....
.KVKKGWGKKKKK.
.KVVKKVGGGGGGK
.KVvVVVKgggGGK
.KVvVVJKKKKKK.
KVVvVJJVK.....
KVVVVJVVK.....
KvvvvvvvK.....
.KKPPKPPK.....
..KPPKPPK.....
..KPPKpPK.....
..KBBKBBBK....
..KKKKKKKK....'''.replace('W', 'G'), stepping=0.9, steps=5)

add('devo_doll', 21, 8, None,
    'K=#1f0b1c O=#fb7a1e R=#d43a2c Y=#f4cf3e y=#c99a24 S=#f2b9a0 W=#f4f4f4',
    '#f4cf3e #c99a24 #fb7a1e #a84a12 #f4cf3e', '''
.KKKKK..
KOOOOKK.
KROKOOK.
.KSKSK..
.KKSKK..
.KYYYKWK
KYKYySKK
KKYYyK..
.KYKyK..
.KYKyK..
.KKKKK..''', small=True, steps=7, bones=(1.9, 1.9), thick=((1.2, 1.1), (0.5, 0.4)),
    gaits=dict(walk=dict(travel=12, stance=6, front=2, roll=2), stride=dict(travel=20, stance=6, front=2, roll=2),
               jog=dict(travel=24, stance=6, front=2, roll=2, kick=1.5)))

CAT = ''' 
..........K.K.
.........KOKOK
.K.......KOOOK
KOK......KOKOW
KOK..KKKKKOOWK
.KOKKOoOOoOWK.
..KOOOoOOoOWK.
...KOOOOOOWK..
...KOKKKKOWK..
...KOK..KOWK..
...KKK..KKKK..'''
CAT_PAL = 'K=#1c1420 O=#f4ac5c o=#c4672f W=#fbeadb'
add('npc_cat', 17, 8, None, CAT_PAL, '#f4ac5c #c4672f #fbeadb #e0b894 #fbeadb', CAT.strip(),
    hips=((21.4, 30.0), (26.6, 30.0)), small=True, steps=7, bones=(1.9, 1.9), thick=((1.2, 1.0), (0.5, 0.4)), skins=[''],
    gaits=dict(walk=dict(travel=16, stance=7, front=3, roll=2), stride=dict(travel=22, stance=7, front=3, roll=2),
               jog=dict(travel=28, stance=7, front=3, roll=2, kick=0)))
# 猫平时是蹲坐着的，站立图用蹲坐，走起来才站起身
CAST['npc_cat']['stand'] = [((18, 23), [
    '.......K.K..',
    '......KOKOK.',
    '.KK...KOOOK.',
    'KOOK..KOKOWK',
    'KOKK.KKOOWK.',
    'KOK.KOoOWK..',
    'KOKKOoOOWK..',
    'KOKOOOoOWK..',
    'KoKOoOOWWK..',
    '.KoOOWKOWK..',
    '..KKKKKKKK..'])]

add('npc_cow', 9, 15, None,
    'K=#1c141c W=#f4e8dc w=#d6c2b2 B=#5a4c56 b=#40343e P=#d9a59a',
    '#f4e8dc #c6b2a4 #40343e #2c232b #5a4c56', '''
......................KKK.....
....................KKWWWK....
...KKKKKKKKKKKKKKKKKWWwWWKK...
..KWWWBBBBBBWWWWWWBWWWWWWWWK..
.KWWWWBBBBBBBWWWWBBWWWKWWWWWK.
KWKWWWWBBBBBWWWWWBWWWWKKWWWPK.
KWKWWWWWBBBWWWWWWWWWWKWWWWPPK.
KKKWWWWWWWWWWWBBWWWWWKKWWKKK..
KbKWWBWWWWWWWBBBBWWWWK.KKK....
KbKWBBBWWWWWWWBBWWWWWK........
.KKWWBBWWWWWWWWWWWWWK.........
..KWWWWWWWWWWWWWWWWWK.........
..KWWWKwwwwwwwwwwKWWK.........
..KWWWKKwPPwKKKKKKWWK.........
..KWWKwKKKKK....KWWKwK........
..KWWKwK........KWWKwK........
..KWWKwK........KWWKwK........
..KWWKwK........KWWKwK........
..KWWKwK........KWWKwK........
..KWWKwK........KWWKwK........
..KbbKbK........KbbKbK........
..KKKKKK........KKKKKK........''', hips=((13.2, 24.4), (27.2, 24.4)), small=True, steps=4, bones=(4.1, 4.2), thick=((1.9, 1.5), (1.0, 0.7)), skins=[''],
    gaits=dict(walk=dict(travel=26, stance=13, front=5, roll=3), stride=dict(travel=36, stance=14, front=5, roll=3),
               jog=dict(travel=44, stance=14, front=5, roll=3, kick=0)))

F.CAST = _keep
