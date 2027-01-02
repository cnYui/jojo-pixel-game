"""第四部每个人的补点和拆件参数。坐标是 48x40 画布上的像素（脚底在 33 行，中线 x=24）。

eye：手工补的点，"x,y颜色"，K 墨线 W 眼白 S 本人肤色，其余写 #rrggbb
cut：头和上身到哪一行为止（往下由骨架画腿）   hip：髋的高度   speed：移动速度，决定一步多长
rows：整行重画，{行: (起始 x, "字符")}，字符先查本人 pal，再查 K W S
arm_l / arm_r：左右手臂的框 (x0, x1, y0, y1)，不写就按露出来的手自动找；写 () 表示不摆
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
}
