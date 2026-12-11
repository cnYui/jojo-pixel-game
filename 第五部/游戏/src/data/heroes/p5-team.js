// 每个主角保留独立招式，弹体角色不会借用近战连打的命中和喊字。
'use strict';
(function () {
  const G = window.G, P = G.P5;
  const rows = [
    ['giorno',130,'goldexp','ムダムダ','#edc862'],
    ['bucciarati',150,'stickyfingers','アリアリ','#b9c8ff'],
    ['abbacchio',135,'moodyblues',null,'#bca1df'],
    ['trish',125,'spicegirl',null,'#f4aabb'],
    ['mista',120,'sexpistols','ズガッ','#ffda81'],
    ['narancia',120,'aerosmith','シュバババ','#f3a780'],
    ['fugo',140,'purplehaze','ジュウウ','#c299ee'],
    ['doppio',120,'kingcrimson','ズガッ','#f58cad'],
    ['requiem',150,'requiem','ムダムダ','#ffe599'],
  ];
  P.heroRows = rows;
  // 有效输出系数覆盖拳、弹体与必杀，防止多发子弹和毒雾越过统一结算。
  P.output={giorno:.85,bucciarati:.8,mista:.65,narancia:1,fugo:.35,doppio:1,requiem:.8};
  for (const [cid,hp,standId,word,accent] of rows) {
    const ranged = cid === 'mista' || cid === 'narancia';
    const combo = ['J1','J2','J3'].map((slot,i) => {
      const key = 'P5_H_' + cid + '_' + slot;
      const move = Object.assign({}, G.starplatLegacy['SP_' + slot], {
        word: i === 2 ? word : null, accent, push: 0, launch: null,
        reach: [0,cid === 'bucciarati' ? 60 : 52],
        dmg: cid === 'fugo' ? [18,18,30][i] : [10,10,18][i],
        dur: cid === 'fugo' ? .52 : .34,
      }, ranged ? {melee:false, dmg:0, stand:'rush', fireAt: [.08,.15,.22],
        shot:{kind:'bullet',speed:300,dmg:cid === 'mista' ? 4 : 3, range:260,
          colour:accent,hitR:[4,7,18],push:0}, stopAll:0, step:0} : {});
      G.MOVES[key] = ranged ? move : G.boxing.move(move, ['box_jab','box_cross','box_upper'][i]);
      return key;
    });
    const fin = 'P5_H_' + cid + '_FIN';
    const finisher = { ...G.starplatLegacy.SP_FIN, word, accent, push:0, launch:null };
    G.MOVES[fin] = ranged ? finisher : G.boxing.move(finisher, 'box_finish');
    G.KITS[cid] = { hp, speed:cid === 'narancia' ? 72.6 : 66, standId, combo,
      guard:{pose:'block'},parry:{effect:'reflect'},dodge:cid === 'bucciarati' ? {dist:72} : {},
      rush:{tick:ranged ? .12 : 4/60,dmg:cid === 'requiem' ? 6 : cid === 'fugo' ? 5 : 4,
        push:0,reach:[0,cid === 'bucciarati' ? 60 : 52],depth:12,word,accent,
        hitSfx:'punch',finisher:fin,...(ranged ? {chase:false,shot:{kind:'bullet',speed:300,
          dmg:cid === 'mista' ? 4 : 4,range:260,colour:accent,push:0,hitR:[4,7,18]}}
          : {pose:'box_rush',...((cid === 'giorno' || cid === 'requiem') ? {fx:'fists',fist:standId} : {})})},
    };
  }
  P.heroKit = (lead,stand) => G.KITS[stand === 'requiem' ? 'requiem' : lead];
  P.heroSpecial = (lead,stand) => lead === 'doppio' ? {need:100,jpSkill:'p5_doppio', async run(S,p,c,C){
    c.data.visionUntil=c.t+4; C.stand('pose'); S.mark('p5_campaign_special'); await C.wait(.24);
  }} : P.teamSpecial(stand === 'requiem' ? stand : lead);
})();
