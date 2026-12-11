// 显式场景编号用于续玩与成就，避免插入节点后旧战斗编号漂移。
'use strict';
Object.assign(window.G.P5_EPISODES ||= {}, {
  "ch8": {
    "title": "第8章　撒丁岛",
    "subtitle": "过去",
    "bg": "p5_sardinia",
    "scenes": [
      {
        "say": [
          [
            "trish",
            "就是这个海边的村子。妈说过，她和我父亲是在这面石墙旁认识的。"
          ],
          [
            "abbacchio",
            "就在这面墙边。忧郁蓝调能重演十五年前那天发生的事。你们替我看住山路。"
          ],
          [
            "narancia",
            "山坡上有人。我让航空史密斯飞低一点。"
          ]
        ],
        "explore": "调查照片里的海边石墙",
        "id": "ch8_1"
      },
      {
        "say": [
          [
            "",
            "同一时刻，山坡上的多比欧听到电话铃声。他捡起脚边一块石头，贴在耳边。"
          ],
          [
            "doppio",
            "老板？对，我到了。可是这儿还有一个人。"
          ],
          [
            "risotto",
            "你看得见那架飞机。普通游客可看不见替身。"
          ],
          [
            "diavolo",
            "多比欧，我把预见未来的能力借给你。记住，里苏特能让铁砂盖住身形。"
          ],
          [
            "doppio",
            "我看见了……等他现身，飞机就会从他背后飞过。"
          ]
        ],
        "fight": {
          "enemy": "risotto",
          "stand": "metallica",
          "lead": "doppio",
          "heroStand": "kingcrimson",
          "attack": "shadow",
          "name": "里苏特",
          "hp": 1600,
          "id": "b_p5_ch8_2",
          "phases": [
            0.6,
            0.3
          ],
          "moves": [
            "blink",
            "rain",
            "grab"
          ],
          "intervals": [4.6, 4.0, 3.6]
        },
        "after": [
          [
            "risotto",
            "那条胳膊……我认得这个替身。原来我追的人一直就在我眼前。"
          ],
          [
            "",
            "多比欧伏倒在石坡后。航空史密斯只捕捉到里苏特的呼吸，朝他的方向掠过。"
          ],
          [
            "",
            "里苏特倒下后，多比欧拖着脚步走向了村子。"
          ]
        ],
        "id": "ch8_2"
      },
      {
        "say": [
          [
            "",
            "石墙边，有个踢球的孩子来找阿帕基帮忙。队友赶回来时，孩子已经不见了。"
          ],
          [
            "narancia",
            "阿帕基？我把山上的人赶走了。你听见没？"
          ],
          [
            "giorno",
            "阿帕基……已经不在了。"
          ],
          [
            "bucciarati",
            "纳兰迦，我知道你想留下。先来看看他做完了什么。"
          ],
          [
            "",
            "墙上的凹痕印下了一张脸。阿帕基在最后一刻，让忧郁蓝调把那个人的面容留在了石头上。"
          ]
        ],
        "explore": "拓下墙上的面容",
        "id": "ch8_3"
      },
      {
        "say": [
          [
            "",
            "米斯达把拓印照片传上网。一名知道那张脸的人联络了小队。"
          ],
          [
            "",
            "电话里，波鲁那雷夫说：“那人的名字是迪亚波罗。来罗马斗兽场，我有能对付他的东西。”"
          ],
          [
            "giorno",
            "我记下地址了。阿帕基，我们会找到他。"
          ]
        ],
        "id": "ch8_4"
      }
    ]
  },
  "final": {
    "title": "终章　罗马",
    "subtitle": "镇魂曲",
    "bg": "p5_rome",
    "scenes": [
      {
        "say": [
          [
            "",
            "罗马城外，乔可拉特的直升机掠过屋顶。只要有人从高处往低处走，绿日的霉菌就会蔓延。"
          ],
          [
            "mista",
            "乔鲁诺，台阶下面已经有人倒下了。我们怎么上去？"
          ],
          [
            "giorno",
            "走屋顶。你的子弹能把种子送上去，剩下的交给黄金体验。"
          ]
        ],
        "fight": {
          "enemy": "cioccolata",
          "stand": "greenday",
          "lead": "giorno",
          "attack": "zone",
          "name": "乔可拉特",
          "hp": 1650,
          "id": "b_p5_final_1",
          "phases": [
            0.5
          ],
          "moves": [
            "rain",
            "shot",
            "zones"
          ],
          "intervals": [4.6, 4.0, 3.6]
        },
        "after": [
          [
            "",
            "种子在直升机上抽出枝条。黄金体验击倒乔可拉特，笼罩街巷的绿雾开始消散。"
          ]
        ],
        "id": "final_1"
      },
      {
        "say": [
          [
            "",
            "石板在布加拉提脚下翻涌。塞可在地面下潜行，循着脚步声逼近。"
          ],
          [
            "secco",
            "再踩一步。我听得见。"
          ],
          [
            "bucciarati",
            "那你也听得见这条拉链。"
          ]
        ],
        "fight": {
          "enemy": "secco",
          "stand": "oasis",
          "lead": "bucciarati",
          "attack": "rush",
          "name": "塞可",
          "hp": 1700,
          "id": "b_p5_final_2",
          "phases": [
            0.5
          ],
          "moves": [
            "blink",
            "jab",
            "dash"
          ],
          "intervals": [4.6, 4.0, 3.6]
        },
        "after": [
          [
            "",
            "布加拉提借拉链穿过路面，从塞可身后钻出。石板渐渐沉稳下来。"
          ],
          [
            "bucciarati",
            "斗兽场就在前面。哪怕看不清路，我也得赶过去。"
          ]
        ],
        "id": "final_2"
      },
      {
        "bg": "p5_colosseum",
        "say": [
          [
            "",
            "斗兽场的拱门下，视力渐失的布加拉提循着特莉休的气息走近。给他带路的人却是多比欧。"
          ],
          [
            "",
            "石阶上，波鲁那雷夫认出了迪亚波罗。他用箭刺入自己的替身，银色战车化作镇魂曲。"
          ],
          [
            "",
            "众人醒来时，灵魂已换了身体。银色战车镇魂曲捧着箭穿过拱门，不许任何人靠近。"
          ],
          [
            "",
            "波鲁那雷夫的声音从乌龟背上的房间里传出：“让箭刺中替身，它就能获得新的力量。”"
          ],
          [
            "trish",
            "我在米斯达的身体里。等等……我还能感觉到我父亲。"
          ]
        ],
        "explore": "追踪银色战车镇魂曲",
        "apparition": "chariot_requiem",
        "apparitionCue": "众人醒来时，灵魂已换了身体。银色战车镇魂曲捧着箭穿过拱门，不许任何人靠近。",
        "id": "final_3"
      },
      {
        "bg": "p5_colosseum",
        "say": [
          [
            "",
            "纳兰迦借着乔鲁诺的身体抬起头，望向拱门外渐亮的天。"
          ],
          [
            "narancia",
            "回去以后，我想把书念完。再去见见福葛。"
          ],
          [
            "",
            "话音刚落，时间跳过了一瞬。纳兰迦再也没有回答。迪亚波罗仍藏在他们身边。"
          ],
          [
            "giorno",
            "你可以把刚才那一刻从我们眼前抹掉。我不会忘。"
          ],
          [
            "trish",
            "我找到他了。他跟我共用着同一具身体！"
          ],
          [
            "",
            "众人的影子都朝着不同的方向。布加拉提明白了，每个人背后都有一道自己才能碰到的光。"
          ]
        ],
        "explore": "查看影子的方向",
        "apparition": "chariot_requiem",
        "id": "final_4"
      },
      {
        "bg": "p5_colosseum",
        "say": [
          [
            "",
            "布加拉提击碎了自己身后的光。银色战车镇魂曲消散，灵魂归位，箭也从它手中掉落。"
          ],
          [
            "bucciarati",
            "那天在威尼斯，我就已经死过一次。是你让我还能走完这段路。"
          ],
          [
            "",
            "晨光越过断墙。乔鲁诺伸出手，布加拉提的身影已随光远去。"
          ],
          [
            "diavolo",
            "我已经看见你碰不到箭的未来。"
          ],
          [
            "",
            "特莉休出手拦住迪亚波罗的那一刻，乔鲁诺拾起箭，让它刺入黄金体验。"
          ]
        ],
        "fight": {
          "enemy": "diavolo",
          "stand": "kingcrimson",
          "lead": "giorno",
          "heroStand": "requiem",
          "attack": "shadow",
          "name": "迪亚波罗",
          "hp": 1800,
          "id": "b_p5_final_5",
          "phases": [
            0.66,
            0.33
          ],
          "moves": [
            "blink",
            "grab",
            "sweep"
          ],
          "intervals": [4.6, 4.0, 3.6]
        },
        "after": [
          [
            "diavolo",
            "为什么又回到这里？刚才明明已经结束了！"
          ],
          [
            "requiem",
            "你看见了结果，却永远走不到那里。"
          ],
          [
            "",
            "迪亚波罗每次都以为自己迎来了死亡。可在终点到来之前，他总会在另一个地方醒来。"
          ]
        ],
        "id": "final_5"
      },
      {
        "bg": "p5_rome",
        "say": [
          [
            "",
            "在这一切开始之前，米斯达曾在那不勒斯见过一块会自行滚动的石头。上面刻着布加拉提的脸。"
          ],
          [
            "",
            "米斯达打碎了它，以为这样就能避开预告的死亡。烟尘散去，碎石上却多了两张脸。"
          ],
          [
            "",
            "是阿帕基和纳兰迦。石头预见了他们的终点，却没有替他们决定一路上要做的事。"
          ],
          [
            "",
            "后来，乔鲁诺接掌了热情组织。那不勒斯的孩子再也不必从组织的人手里接过毒品。"
          ],
          [
            "mista",
            "人都在门外等着。要让他们进来吗？"
          ],
          [
            "giorno",
            "开门吧。从这件事开始，我们一件一件改。"
          ],
          [
            "",
            "黄金之风　完"
          ]
        ],
        "id": "final_6"
      }
    ]
  }
});

// 保留旧节点用于场景续玩；插入节点只使用独立编号，不挪动战斗编号。
(function(){
  const {ch8,final}=G.P5_EPISODES;
  ch8.bg='p5_sardinia_slope';
  Object.assign(ch8.scenes[0],{
    investigations:[
      ['海边石墙',['照片上的接缝还在，墙上没有新砌的石块。','忧郁蓝调需要这段没有移动过的墙，才能找回当年的站位。']],
      ['铁砂刀片',['山路上散着细铁屑，聚拢时会遮住人的轮廓。','飞机能捕捉呼吸；预见的红框则标出下一次袭击。']],
      ['旧皮鞋',['鞋底压过新鲜铁砂，脚印通向背坡。','这里没有电话线，铃声却从路边的物件里传来。']],
    ],clueXs:[80,320,554],props:[['razors',320,160],['shoe',554,160]],
    teamTalk:[['abbacchio','你们盯住山路。我得让回放停在同一个位置。'],['narancia','我让飞机从背坡绕一圈。铁砂能挡住眼睛，挡不住呼吸。']],
  });
  ch8.scenes.splice(1,0,{id:'ch8_g1',game:'phone',lead:'doppio',
    say:[['doppio','铃响了。老板，这里连电话亭都没有……先找出在响的东西。']],
    after:[['diavolo','别追着铁砂乱打。看预见的落点，飞机掠过时再靠近。']]});
  const wall=ch8.scenes.find(s=>s.id==='ch8_3');
  wall.props=[['rub_wall',160,158]];
  ch8.scenes.splice(ch8.scenes.indexOf(wall)+1,0,{id:'ch8_g2',game:'rubbing',lead:'giorno',
    say:[['giorno','石头表面的细线还在。先稳住手拓出轮廓，再把散开的四片按位置拼齐。']],
    after:[['mista','四片接缝都合上了。这张脸足够清楚，我现在就把照片传出去。']]});
  final.bg='p5_rome_street';
  final.scenes.splice(0,0,{id:'final_g1',bg:'p5_rome_roofs',game:'roof',lead:'giorno',
    say:[['giorno','霉菌顺着低处蔓延。沿屋脊换道，别踩进下方的绿雾。']]});
  const first=final.scenes.find(s=>s.id==='final_1');first.bg='p5_rome_roofs';
  const secco=final.scenes.find(s=>s.id==='final_2');secco.bg='p5_rome_street';
  const hall=final.scenes.find(s=>s.id==='final_3');
  Object.assign(hall,{bg:'p5_colosseum_inner',
    investigations:[
      ['乌龟背甲',['波鲁那雷夫的意识留在龟背的房间里。','箭不会替人选择方向，碰到替身才会改变它。']],
      ['拱门影子',['三个人站在同一面墙前，影子却朝着不同方向。','每个人背后的光，只能由那个人自己击碎。']],
      ['落下的箭',['镇魂曲始终挡在箭与追赶的人之间。','看清箭落下的时机，再伸手；过早追过去只会错失方向。']],
    ],clueXs:[72,238,416],props:[['turtle',72,159],['arrow',416,158]],
    teamTalk:[['trish','米斯达，先别开枪。那道光的位置跟着我们在变。'],['giorno','先找影子的反方向。确认是谁背后的光，再出手。']],
  });
  for(const s of final.scenes)if(s.bg==='p5_colosseum')s.bg='p5_colosseum_inner';
  const shadow=final.scenes.find(s=>s.id==='final_4');
  final.scenes.splice(final.scenes.indexOf(shadow)+1,0,{id:'final_g2',bg:'p5_colosseum_inner',game:'light',lead:'bucciarati',
    say:[['bucciarati','影子指向光的反面。避开镇魂曲的昏睡波动，沿着影子的反方向走过去击碎灵魂之光！']]});
  const last=final.scenes.find(s=>s.id==='final_5');
  last.eyeBeat='diavolo';
  final.scenes.splice(final.scenes.indexOf(last),0,{id:'final_g3',bg:'p5_colosseum_inner',game:'arrowChase',lead:'giorno',
    say:[['trish','他已经冲向箭了！乔鲁诺，上下变道闪开碎石与时删斩击，按 J 冲刺抢在迪亚波罗前面夺下箭！']]});
  // 四场新增战斗的教学与战后信息各占单页，避免把必要躲法埋在长段落里。
  const extra={
    ch8_2:{before:[['diavolo','红色轮廓是下一招的位置，提前一点换开。'],['doppio','喉咙又痛起来了……刀片得赶快吐出来。'],['diavolo','连按 J 挣脱。飞机一照到他，就抓住那几秒的空当。']],after:[['doppio','飞机扫过时，铁砂里的人影终于清楚了。'],['diavolo','收起刀片，往村子走。别让其他人认出你。'],['doppio','老板，我照你说的做。']]},
    final_1:{before:[['mista','绿雾在往下聚，向上走能把它甩开。'],['giorno','我从高处靠近，别沿着台阶一直退。'],['mista','直升机要投东西了。地面的圈一亮，就换位置。']],after:[['mista','下面的雾散了，街上还能动的人开始往外跑。'],['giorno','带他们上高处。我们还得去斗兽场。'],['mista','我跟你走。子弹还够。']]},
    final_2:{before:[['bucciarati','脚步会把它引过来。先站稳，让它自己露头。'],['secco','怎么不走了？我明明听见你在这里。'],['bucciarati','潜地的痕迹到脚边时，别再跑。冒头以后再动手。']],after:[['bucciarati','地下不再有声音了。'],['trish','你还能听见我吗？我就在拱门前。'],['bucciarati','听得见。我沿着你的声音走。']]},
    final_5:{before:[['diavolo','你能追上的只是我留下的位置。'],['giorno','残影落地后再闪避。红光亮起时，先停手。'],['trish','等红光熄灭，再靠近他。箭已经在你手里。']],after:[['giorno','这一次，不会再让你跳过。'],['trish','天亮了。大家走过的路还在。'],['mista','我们带着他们留下的东西回去。']]},
  };
  for(const ep of [ch8,final])for(const s of ep.scenes){const q=extra[s.id];if(q){s.say.push(...q.before);s.after.push(...q.after);}}
})();
