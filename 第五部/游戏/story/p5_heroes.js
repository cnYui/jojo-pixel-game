// 每个主角保留独立招式，弹体角色不会借用近战连打的命中和喊字。
'use strict';
(function () {
  const G = window.G, P = G.P5;
  const rows = [
    ['giorno',130,'goldexp','MUDA','#edc862'],
    ['bucciarati',150,'stickyfingers','ARI','#b9c8ff'],
    ['mista',120,'sexpistols','开火','#ffda81'],
    ['narancia',120,'aerosmith','扫射','#f3a780'],
    ['fugo',140,'purplehaze','紫烟','#c299ee'],
    ['doppio',120,'kingcrimson','手刀','#f58cad'],
    ['requiem',150,'requiem','MUDA','#ffe599'],
  ];
  P.heroRows = rows;
  // 有效输出系数覆盖拳、弹体与必杀，防止多发子弹和毒雾越过统一结算。
  P.output={giorno:.85,bucciarati:.8,mista:.65,narancia:1,fugo:.35,doppio:1,requiem:.8};
  for (const [cid,hp,standId,word,accent] of rows) {
    const ranged = cid === 'mista' || cid === 'narancia';
    const combo = ['J1','J2','J3'].map((slot,i) => {
      const key = 'P5_H_' + cid + '_' + slot;
      G.MOVES[key] = Object.assign({}, G.MOVES['SP_' + slot], {
        word: i === 2 ? word : null, accent, push: 0, launch: null,
        reach: [0,cid === 'bucciarati' ? 60 : 52],
        dmg: cid === 'fugo' ? [18,18,30][i] : [10,10,18][i],
        dur: cid === 'fugo' ? .52 : .34,
      }, ranged ? {melee:false, dmg:0, stand:'rush', fireAt: [.08,.15,.22],
        shot:{kind:'bullet',speed:300,dmg:cid === 'mista' ? 4 : 3, range:260,
          colour:accent,hitR:[4,7,18],push:0}, stopAll:0, step:0} : {});
      return key;
    });
    const fin = 'P5_H_' + cid + '_FIN';
    G.MOVES[fin] = Object.assign({},G.MOVES.SP_FIN,{word,accent,push:0,launch:null});
    G.KITS[cid] = { hp, speed:cid === 'narancia' ? 72.6 : 66, standId, combo,
      guard:{pose:'block'},parry:{effect:'reflect'},dodge:cid === 'bucciarati' ? {dist:72} : {},
      rush:{tick:ranged ? .12 : 4/60,dmg:cid === 'requiem' ? 6 : cid === 'fugo' ? 5 : 4,
        push:0,reach:[0,cid === 'bucciarati' ? 60 : 52],depth:12,word,accent,
        hitSfx:'punch',finisher:fin,...(ranged ? {chase:false,shot:{kind:'bullet',speed:300,
          dmg:cid === 'mista' ? 4 : 4,range:260,colour:accent,push:0,hitR:[4,7,18]}} : {})},
    };
  }
  P.heroKit = (lead,stand) => G.KITS[stand === 'requiem' ? 'requiem' : lead];
  P.heroSpecial = (lead,stand) => ({ need:100,prompt:'能量满时按 U 必杀',
    async run(S,p,c,C) {
      const e = c.boss, id = stand === 'requiem' ? 'requiem' : lead;
      if (!e || e.dead) return;
      const hit = dmg => G.combat.hit(p,e,{slot:'special',dmg,push:0,guard:'none',sfxHit:'punch_heavy'});
      if (id === 'giorno') { p.hp = Math.min(p.maxHp,p.hp+25); if (!e.untargetable) hit(40); }
      if (id === 'bucciarati' && !e.untargetable) { hit(55); e.rootT = 1.5; }
      if (id === 'mista') for (let i=0;i<6;i++) {
        C.shoot({kind:'bullet',speed:210,dmg:14,homing:12,homingTarget:e,life:4,colour:'#ffda81',ang:Math.atan2(e.y-p.y,e.x-p.x)+ (i-2.5)*.12},
          {x:p.x,y:p.y,z:20});
      }
      if (id === 'narancia') c.data.bombs=Array.from({length:3},(_,i)=>({at:c.t+i*.35,x:e.x+(i-1)*12,y:e.y}));
      if (id === 'fugo') c.data.poison = {x:e.x,y:e.y,until:c.t+5,next:c.t};
      if (id === 'doppio') c.data.visionUntil = c.t+4;
      if (id === 'requiem') { G.world.hazards=[]; G.world.shots=[]; if (!e.untargetable) hit(90); }
      C.stand('rush',{dx:14}); S.mark('p5_campaign_special'); await C.wait(.24);
    }
  });
})();
