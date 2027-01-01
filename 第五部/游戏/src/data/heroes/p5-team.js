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
  P.output={giorno:1,bucciarati:1,abbacchio:1,trish:1,mista:1,narancia:1,fugo:1,doppio:1,requiem:1.18};
  for (const [cid,hp,standId,word,accent] of rows) {
    const ranged = cid === 'mista' || cid === 'narancia';
    const combo = ['J1','J2','J3'].map((slot,i) => {
      const key = 'P5_H_' + cid + '_' + slot;
      const move = Object.assign({}, G.starplatLegacy['SP_' + slot], {
        word: i === 2 ? word : null, accent, push: 0, launch: null,
        reach: [0,cid === 'bucciarati' ? 60 : 52],
        dmg: [10,10,18][i],
        dur: cid === 'fugo' ? .38 : .34,
      }, ranged ? {melee:false, dmg:0, stand:'rush', fireAt: [.08,.15,.22],
        fireSfx:{name:'gunshot',vol:.36},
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
      rush:{tick:ranged ? .12 : 4/60,dmg:cid === 'requiem' ? 6 : 4,
        push:0,reach:[0,cid === 'bucciarati' ? 60 : 52],depth:12,word,accent,
        hitSfx:'punch',finisher:fin,...(ranged ? {chase:false,fireSfx:{name:'gunshot',vol:.32},shot:{kind:'bullet',speed:300,
          dmg:4,range:260,colour:accent,push:0,hitR:[4,7,18]}}
          : {pose:'box_rush',...((cid === 'giorno' || cid === 'requiem') ? {fx:'fists',fist:standId} : {})})},
    };
  }
  G.MOVES.P5_MB_I_STRIKE = G.boxing.move(Object.assign({}, G.starplatLegacy.SP_J3, {
    slot: 'technique', reach: [0, 56], depth: 14, dmg: 18, push: 6, launch: null,
    dur: .38, accent: '#bc9de8', word: 'ギュルッ',
  }), 'box_upper');
  G.MOVES.P5_MB_U_FIN = { ...G.starplatLegacy.SP_U_FIN, accent: '#bc9de8', word: 'ドゴォ' };
  P.heroKit = (lead,stand) => G.KITS[stand === 'requiem' ? 'requiem' : lead];
  P.heroSpecial = (lead,stand) => lead === 'doppio' ? {
    need:100, jpSkill:'p5_doppio', prompt:'U エピタフ', skillText:'エピタフ', colours:['#2b1328','#f58cad'],
    async run(S,p,c,C){
      c.data.visionUntil = c.t + 4;
      S.mark('p5_campaign_special');
      for (let i = 0; i < 3; i++) {
        if (!C.valid()) return;
        const t = C.target(220) || (c.boss && !c.boss.dead && !c.boss.untargetable ? c.boss : null);
        if (t) {
          C.aim(t);
          if (Math.abs(t.x - p.x) > 46 || Math.abs(t.y - p.y) > 12) {
            await C.dash(t.x - p.facing * 26, t.y, .12);
            if (!C.valid()) return;
            C.aim(t);
          }
        }
        C.stand(['box_jab', 'box_cross', 'box_finish'][i], { dx: 18, dur: .26 });
        C.sfx(i === 2 ? 'punch_heavy' : 'punch');
        const hits = C.hitArea(C.front(-6, 62, 16), {
          slot: 'special', dmg: 28, energy: 0, push: i === 2 ? 20 : 2, guard: 'none',
          sfxHit: i === 2 ? 'punch_heavy' : 'punch', fxHit: i === 2 ? 'heavy' : 'light',
          accent: '#f58cad', word: i === 2 ? 'ドゴォ' : 'ズガッ',
        });
        if (hits.length) {
          C.fx('shockwave', { x: hits[0].x, y: hits[0].y - 20, r_max: i === 2 ? 54 : 32, dur: .26, colour: '#f58cad' });
          if (i === 2) { C.impact(['invert', 'red'], 2 / 60, 6 / 60); C.shake(4, .2); }
        }
        await C.wait(.18);
      }
      if (C.valid()) c.data.visionUntil = Math.max(c.data.visionUntil || 0, c.t + 4);
    },
  } : P.teamSpecial(stand === 'requiem' ? stand : lead);
})();
