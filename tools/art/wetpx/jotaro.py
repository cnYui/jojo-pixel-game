"""空条承太郎：按游戏里的实际大小（27 像素高）手绘的头、上身、手臂、下摆。对照 80x64 原图逐行落点。"""
PAL = {'K': '#111512', 'H': '#333336', 'D': '#1b2522', 'S': '#ffd09d', 's': '#efad79', 'o': '#c98358', 'W': '#f7edda',
       'G': '#d5a02b', 'd': '#f4ce54', 'g': '#9e6d1e', 'b': '#a05164', 'Y': '#79384e', 'a': '#522734', 'w': '#a69a80'}

HEAD = ((18, 7), [
    '....K.KKK....',
    '..KKHKHHHK...',
    '.KHHHHDKdGK..',
    '.KDHHDKKGgK..',
    'KKHHDKadGGKK.',
    '.KHDKKKDDHHHK',
    '.KHKoKKKKKKK.',
    'KKDKSKSWKSK..',
    '..KKosSSSSK..',
    '...KGGoSSK...',
])
TORSO = ((18, 17), [
    '..KHKKKowKGK.',
    '.KHHHHKSwKdK.',
    '.KHHDHHKbKGK.',
    '.KHHHKHKbYKdK',
    '.KHHKHHHKbKGK',
    '.KHKKDHHKYKKHK',
    '.KHKHKaGdGKHHK',
    '..KKHHHDHHwKSSK',
    '...KHHHKHHwKSKK',
    '...KHHDKHHwoKK.',
])
ARM = [                                       # 近侧手臂：后摆、垂下、前摆
    [((16, 20), ['.KHH', 'KHHK', 'KHHK', 'KGHK', 'KSSK', 'KSoK', '.KK.'])],
    [((17, 20), ['KHH', 'KHHK', 'KHHK', 'KGHK', 'KSSK', 'KSoK', '.KK.'])],
    [((17, 20), ['KHH', 'KHHK', 'KHHK', '.KGHK', '.KSSK', '.KoSK', '..KK'])],
]
TAIL = [                                      # 大衣后摆：贴身、微扬、扬起
    [((16, 25), ['.KHHHH', '.KHHDHH', 'KHHHDHK', 'KHHDHHK', 'KHDDHHK', 'KKKKKK.'])],
    [((15, 25), ['..KHHHH', '..KHHDHH', '.KHHHDHK', '.KHHDHHK', 'KHHDHHK.', 'KKKKKKK.'])],
    [((14, 25), ['...KHHHH', '...KHHDHH', '..KHHHDHK', '.KHHHDHHK', 'KHHDDHHK.', 'KKKKKKKK.'])],
]
LEGS = ((16, 27), [
    '.KHHKHHKKHHwwK',
    '.KHDKHHKKHHKwK',
    'KHHDKDHK.KHHKK',
    'KKKKKHDK.KHDK.',
    '...KHHK..KHHK.',
    '...KHGHK.KHGHHK',
    '...KKKKK.KKKKKK',
])
JOTARO = dict(pal=PAL, hip=(23.6, 23.4), bones=(5.0, 5.2), thick=((2.3, 1.7), (1.3, 0.75)),
              legs=dict(ink='#111512', near='#333336', far='#1b2522', shoe='#333336', far_shoe='#1b2522', buckle='#d5a02b'),
              body=[HEAD, TORSO], arm=ARM, tail=TAIL, stand=[LEGS, HEAD, TORSO, ARM[1][0]])
