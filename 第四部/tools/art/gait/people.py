"""第四部每个人的补点和拆件参数。坐标是 48x40 画布上的像素（脚底在 33 行，中线 x=24）。

eye：手工补的点，"x,y颜色"，K 墨线 W 眼白 S 本人肤色 - 擦掉，其余写 #rrggbb
cut：头和上身到哪一行为止（往下由骨架画腿）   hip：髋的高度   speed：移动速度，决定一步多长
rows：整行重画，{行: (起始 x, "字符")}，字符先查本人 pal，再查 K W S
arm_l / arm_r：左右手臂的框 (x0, x1, y0, y1)，不写就按露出来的手自动找；写 () 表示不摆
stride：剧情里会走得比 speed 快的人，大步按这个速度画（每秒最多 4.2 步，赶不上就会滑）
coat：大衣或裙子从哪一行起会摆                 legs：腿和鞋的颜色，不写就从站立图里取
"""
P = {
    'josuke': dict(name='仗助', speed=66, cut=26, hip=24.8, pal=dict(D='#34213f', P='#492c62', L='#613e8d', o='#dca677'), rows={
        10: (21, 'KKKKK'), 11: (20, 'KDPPPPKK'), 12: (19, 'KDPPLLLLPK'), 13: (19, 'KDDPPLLPPK'), 14: (19, 'KDKKKDDKK'),
        15: (19, 'KKDSWKSK'), 16: (20, 'KDoSSSK'), 17: (20, 'KKSSSSK')}, legs=dict(near='#3b2549', far='#24162c', shoe='#492c62', far_shoe='#34213f')),
    'okuyasu': dict(name='亿泰', speed=62, cut=27, hip=25.6, eye='24,16W 25,16K 25,15K 24,15#c98358 24,17#c98358',
                    legs=dict(near='#14263a', far='#0d1723', shoe='#416b4c'), alias=['fin_okuyasu', 'ph11_okuyasu', 'ph7_okuyasu']),
    'koichi': dict(name='康一', speed=68, cut=27, hip=26.2, eye='24,17S 24,18W 25,18K 26,18S 24,16K 25,16K 26,17S 25,17S',
                   legs=dict(near='#264038', shoe='#96907a')),
    'jotaro4': dict(name='承太郎', speed=64, cut=30, hip=25.0, coat=26, pal=dict(E='#293749', o='#ef9f6d'), rows={14: (19, 'KEEKSKKSK'), 15: (19, 'KEEKSWKSK'), 16: (20, 'KEKoSSSSK'), 17: (21, 'KKKSSSSK')},
                    legs=dict(near='#f8f8f8', far='#ada9bd', shoe='#293749')),
    'rohan': dict(name='露伴', speed=62, cut=27, hip=25.4, eye='24,17W 25,17K 26,17S 24,16K 25,16K',
                  legs=dict(near='#ece8e7', far='#b9babd', shoe='#5d894d'), alias=['fin_rohan', 'ph11_rohan', 'ph8_rohan']),
    'joseph_old': dict(name='老乔瑟夫', speed=58, cut=30, hip=26.0, coat=28, eye='24,18W', arm_l=(20, 21, 25, 28), arm_r=(27, 27, 25, 28),
                       legs=dict(near='#f4e3b6', far='#c9b184', shoe='#843d45'), alias=['fin_joseph', 'ph8_joseph', 'tmp6_joseph']),
    'yuya': dict(name='裕也', speed=70, cut=26, hip=25.0, eye='24,16W 25,16K 24,15K 25,15K',
                 legs=dict(near='#343444', shoe='#419bbb'), alias=['yuya_tmp']),
    'kawajiri': dict(name='川尻', speed=72, cut=27, hip=25.4, eye='24,16W 25,16K 26,16S', legs=dict(near='#f8f8f8', far='#c8c8b8', shoe='#585818')),
    'hayato': dict(name='早人', speed=56, cut=29, hip=27.4, eye='24,17#ca7c49 24,18W 25,18K 23,20#a65b32 24,20#ffcc9b 25,20#ffcc9b 24,19#ffcc9b',
                   legs=dict(near='#ffcc9b', far='#c98f63', shoe='#49823a')),
    # 第二批：Boss、敌人和同伴
    'angelo': dict(name='安杰罗', speed=52, cut=27, hip=25.6, eye='24,17W 25,17K 26,17S', legs=dict(shoe='#74493f', far_shoe='#4a2f29')),
    'keicho': dict(name='形兆', speed=60, cut=27, hip=25.4, eye='24,15W 25,15K 25,14K 24,14#8a5a2a', legs=dict(near='#383838', shoe='#8e2f4e')),
    'hazamada': dict(name='间田', speed=60, cut=27, hip=26.0, eye='24,17W 25,17K 24,16K 25,16K', legs=dict(near='#2b3146', shoe='#96582f')),
    'yukako': dict(name='由花子', speed=52, cut=28, hip=27.2, eye='24,17W 25,17K 26,17S', legs=dict(near='#ffcc9b', far='#c98f63', shoe='#0e1f66'), alias=['ph7_yukako'], arm_l=()),
    'otoishi': dict(name='音石', speed=52, cut=27, hip=25.8, eye='25,16W 26,16K 24,16S 24,17S 25,17#b6a3d6 26,17S', legs=dict(near='#e87846', shoe='#2a2a33'), arm_l=(), arm_r=()),
    'kira': dict(name='吉良', stride=58, speed=52, cut=27, hip=25.6, eye='24,16W 25,16K 26,16S', legs=dict(near='#9885c8', shoe='#8a4f2a'), alias=['ph7_kira']),
    'terunosuke': dict(name='辉之辅', speed=56, cut=30, hip=25.4, eye='24,16W 25,16K 26,16S', legs=dict(near='#22222e', far='#16161e', shoe='#22222e'), coat=27),
    'toyohiro': dict(name='丰大', stride=58, speed=50, cut=27, hip=26.0, eye='23,16S 24,16W 25,16K 26,16S 24,17S 25,17S 26,17S 23,17#a8284f', legs=dict(near='#43501f', shoe='#5f5bb8')),
    'fin_kira': dict(name='吉良（川尻脸）', speed=44, cut=27, hip=25.4, eye='24,16W 25,16K', legs=dict(near='#f8f8f8', far='#c8c8b8', shoe='#585818'), alias=['ph11_kosaku', 'ph8_kosaku']),
    'tamami': dict(name='玉美', speed=46, cut=27, hip=26.0, eye='24,18W 25,18K', legs=dict(near='#5c4349', far='#33201f', shoe='#ffe07a', far_shoe='#c9a84a')),
    'mikitaka': dict(name='未起隆', speed=66, cut=27, hip=25.6, eye='24,16W 25,16K 26,16S', legs=dict(near='#343366', shoe='#7e45a0'), alias=['mikitaka_tmp']),
    'thug_a': dict(name='混混甲', speed=60, cut=28, hip=26.0, eye='24,17W 25,17K 25,19#d9a07a', legs=dict(near='#4a524d', shoe='#b89a62')),
    'thug_b': dict(name='混混乙', speed=60, cut=27, hip=25.8, eye='24,17W 25,17K 24,16K 25,16K', legs=dict(near='#dcd4cd', far='#b09f95', shoe='#474747')),
    'robber': dict(name='劫匪', speed=60, cut=27, hip=25.6, eye='25,17W 26,17K 27,17S 25,16#5a4a6a 26,16#5a4a6a', legs=dict(near='#bab4d8', shoe='#37325e')),
    'biker_a': dict(name='飞车族甲', speed=60, cut=27, hip=26.0, eye='24,17W 25,17K', legs=dict(near='#857838', shoe='#3a302c')),
    'biker_b': dict(name='飞车族乙', speed=60, cut=27, hip=26.0, eye='25,17W 26,17K 27,17S', legs=dict(near='#c9c9c9', far='#948f8b', shoe='#4a3a4e')),
    # 第三批：剧情人物和路人
    'ryohei': dict(name='良平', speed=60, cut=28, hip=26.4, eye='24,17W 25,17K', legs=dict(near='#35486b', shoe='#3a3a3a')),
    'tomoko': dict(name='朋子', speed=60, cut=27, hip=25.8, eye='24,18W 25,18K 24,17K', legs=dict(near='#d7e8e8', far='#a9bcbc', shoe='#d9ea5e', far_shoe='#9fae3c')),
    'aya': dict(name='辻彩', speed=60, cut=30, hip=27.0, eye='24,18S 25,18W 26,18K 26,17S', legs=dict(near='#ffcc9b', far='#c98f63', shoe='#f0eef2'), coat=27),
    'tonio': dict(arm_l=(20, 21, 22, 27), name='东尼欧', speed=60, cut=28, hip=26.0, eye='24,15W 25,15K', legs=dict(near='#e6e6f5', far='#b9b8cf', shoe='#c23a28')),
    'shinobu': dict(name='忍', speed=60, cut=29, hip=27.6, eye='24,18W 25,18K 26,18S 25,17K 26,17S', legs=dict(near='#ffcc9b', far='#c98f63', shoe='#47682a'), alias=['fin_shinobu', 'ph11_shinobu']),
    'reimi': dict(name='铃美', speed=60, cut=28, hip=27.0, eye='24,18W 25,18K 26,18S 25,17K', legs=dict(near='#ffcc9b', far='#c98f63', shoe='#c9507e'), alias=['fin_reimi', 'ph11_reimi']),
    'oyanagi': dict(name='大柳贤', speed=60, cut=29, hip=27.6, eye='24,19W 25,19K 25,18#b0b4b2', legs=dict(near='#ffb98a', far='#c07f58', shoe='#5a3c30')),
    'clerk': dict(name='店员', speed=60, cut=29, hip=27.0, eye='24,18W 25,18K', legs=dict(near='#ffcc9b', far='#c98f63', shoe='#3b6a3a')),
    'fan_a': dict(name='女生甲', speed=60, cut=28, hip=27.0, eye='24,18K 26,18K', legs=dict(near='#ffcc9b', far='#c98f63', shoe='#5e443c')),
    'fan_b': dict(name='女生乙', speed=60, cut=28, hip=27.0, eye='24,18K 26,18K', legs=dict(near='#ffcc9b', far='#c98f63', shoe='#7a4c2e')),
    'flirt': dict(name='搭讪男', speed=60, cut=27, hip=25.8, eye='24,17W 25,17K', legs=dict(near='#cdb2c8', far='#97808f', shoe='#5a4248')),
    'kid': dict(arm_l=(20, 21, 27, 30), arm_r=(26, 27, 27, 30), name='小孩', speed=40, cut=28, hip=27.4, eye='25,22K', legs=dict(near='#5f6270', shoe='#3a3a40')),
    'kid_umb': dict(name='打伞的小孩', speed=40, cut=30, hip=28.6, eye='25,22K 27,22K', legs=dict(near='#f2c096', far='#c08a60', shoe='#9a6a48'), hx=25.8, arm_l=(), arm_r=()),
    'hirose_mom': dict(name='康一妈妈', speed=60, cut=30, hip=27.6, eye='25,19K 26,19S', legs=dict(near='#ffd6b5', far='#cf9c7c', shoe='#955d38')),
    'ayana': dict(name='绫奈', speed=60, cut=29, hip=27.4, eye='24,18W 25,18K', legs=dict(near='#ffd6b5', far='#cf9c7c', shoe='#bd5a7e')),
    'crew_oto': dict(name='船员音石', speed=60, cut=28, hip=26.2, eye='', legs=dict(near='#93764c', shoe='#4a2f22')),
    'spw_a': dict(name='财团职员', speed=60, cut=30, hip=26.0, eye='24,18W 25,18K 26,18S', legs=dict(near='#2a2634', far='#1b1822', shoe='#2d2630'), coat=27),
    'captain': dict(name='船长', speed=60, cut=27, hip=25.6, eye='24,18W 25,18K', legs=dict(near='#3c3b74', shoe='#5a4a50')),
    'fisher': dict(name='渔夫', speed=60, cut=27, hip=26.0, eye='24,18K 26,18K', legs=dict(near='#40556e', shoe='#40556e')),
    'crew_a': dict(name='船员甲', speed=60, cut=28, hip=26.6, eye='24,18K 26,18K', legs=dict(near='#8b714a', shoe='#4a2f22'), hx=24),
    'crew_b': dict(name='船员乙', speed=60, cut=27, hip=25.8, eye='24,19K 26,19K', legs=dict(near='#a78d62', shoe='#7a4c34')),
    'crew_c': dict(name='船员丙', speed=60, cut=28, hip=26.0, eye='24,19K 26,19K 22,19S', legs=dict(near='#b6935c', shoe='#5a3c2e')),
    'tailor': dict(name='裁缝', speed=60, cut=27, hip=25.8, eye='24,18W 25,18K', legs=dict(near='#a49a9c', shoe='#37272f')),
    'nurse9': dict(name='护士', speed=60, cut=28, hip=27.0, eye='25,18K', legs=dict(near='#ffcc9b', far='#c98f63', shoe='#b8b4cc')),
    'paramedic': dict(name='急救员', speed=60, cut=27, hip=25.8, eye='24,18W 25,18K', legs=dict(near='#efe6ea', far='#beaab2', shoe='#cfc4ca')),
    'shigechi': dict(name='重清', speed=20, cut=30, hip=28.4, eye='24,20W 25,20K 26,22K 27,18K 27,19K 27,20K 27,21K 21,18#93817a 21,20#93817a 22,19#93817a 23,18#93817a 25,18#93817a 22,21#93817a', legs=dict(near='#3d6663', shoe='#93817a')),
    # 表面：木头人偶，按人的步子走
    'surface': dict(name='表面', head=3, thick=((1.6, 1.3), (.8, .5)), speed=60, cut=25, hip=24.2, eye='22,22- 22,23- 22,24- 22,25- 25,22- 25,23- 25,24- 25,25- 27,23-', legs=dict(ink='#6b4526', near='#e0a266', far='#a8763f', shoe='#c98a55'), alias=['surface_doll', 'surface_cut']),
}
# 由花子第 3 章头发变灰、变白的两个样子，衣服和走法不变
for _skin in ('grey', 'white'):
    P['yukako@' + _skin] = {**P['yukako'], 'name': '由花子（' + {'grey': '灰发', 'white': '白发'}[_skin] + '）', 'alias': [], 'skins': [_skin]}
