// 第 2–5 章敌人配置和 AI；招式数值在 src/data/moves/ch02-05-enemies.js。环境机关由战斗 tick 驱动，避免受伤或预警暂停机关计时。
'use strict';
(function () {
  const G = window.G, K = G.KITS;
  const data=c=>c&&c.data||{};
  // 近战停靠距离必须随人物缩放，娃娃的短射程才能命中静止玩家。
  const closeBrain=(e,dt,c)=>{if(!dt||e.rootT>0)return true;const p=c.player;e.facing=p.x>e.x?1:-1;G.AI.approach(e,p,34*((G.D&&G.D.ck)||1),dt);if(e.cool<=0&&G.combat.tokens()<2){const id=G.AI.pickMove(e,c);if(id){G.AI.tele(e,id);e.cool=.7;}}return true;};
  const kit=(id,hp,speed,moves,o={})=>K[id]=Object.assign({hp,speed,moves,brain:closeBrain},o);
  kit('e_darkmoon',700,90,['DB_CLAW','DB_SCALE','DB_AMBUSH'],{
    poiseMax: 60,
    dmgMul: () => {
      const c = G.world.fight;
      return c && c.t < data(c).damageOpenUntil ? 1.5 : 1;
    },
    brain(e, dt, c) {
      if (!dt || e.rootT > 0) return true;
      const d = c.data, p = c.player;
      d.nextVortex ??= 8;
      if (c.t >= d.nextVortex) {
        d.nextVortex = c.t + (e.hp <= e.maxHp * .5 ? 10 : 15);
        G.AI.tele(e, 'DB_VORTEX');
        return true;
      }
      if (c.t < d.openUntil) return true;

      const dx = p.x - e.x, dy = p.y - e.y;
      const keep = 28 * ((G.D && G.D.ck) || 1);
      const moveX = Math.sign(dx) * Math.max(0, Math.abs(dx) - keep);
      const distance = Math.hypot(moveX, dy);
      if (dx) e.facing = Math.sign(dx);
      // 横向抵达近战距离后仍可单独上潜或下潜，直到与玩家对齐。
      if (distance > 1) {
        const step = Math.min(distance, e.speed * dt);
        G.world.move(e, moveX / distance * step, dy / distance * step);
      }
      e.play('swim');
      if (Math.abs(p.y - e.y) > 8 || e.cool > 0 || G.combat.tokens() >= 2) return true;
      const id = G.AI.pickMove(e, c);
      if (id) {
        G.AI.tele(e, id);
        e.cool = .7;
      }
      return true;
    },
  });
  // 2026-10-10 晚第2章重做：自动测试 36 次只有 1 次打碎三只眼睛（每秒掉约 3 血、40 s 耗死）——间隔 1.6 → 2.4 s（每碎一只再 +0.5 s），
  //   管道 8 → 6、吊钩 16 → 12、扔东西 10 → 8、扑抓 18 → 14（规划 §6.1 第 4 战同步改了）。
  // 机关间隔 1.2 s → 1.6 s（每碎一只眼睛再 +0.6 s）：原来 1.2 s 一下，招本身就要 0.9–1.1 s，等于一招接一招，没空在眼睛底下打一套 J3 + 连打
  kit('e_strength',650,80,['ST_PIPE','ST_HOOK','ST_THROW','ST_GRAB'],{poiseMax:50,dmgMul:()=>{const c=G.world.fight;return c&&(data(c).eyes||0)>=3?1:0;},brain(e,dt,c){if(!dt)return true;const d=data(c);e.facing=c.player.x>e.x?1:-1;if((d.eyes||0)>=3)return closeBrain(e,dt,c);if(e.cool<=0){const i=e.patternI++%3,n=['ST_PIPE','ST_HOOK','ST_THROW'][i];G.AI.tele(e,n);e.cool=2.4+(d.eyes||0)*.5;}return true;}});
  kit('e_devo',300,55,['DE_RAZOR']);
  // 玩偶钻进家具底下时头顶冒「？」（登记过的拟声字；原来写的「看玻璃碎片里的倒影！」没有预渲染图，只能记缺图、用字库硬画）
  kit('e_doll',400,105,['DD_ANKLE','DD_JUMP'],{onHitBy:(t,a,m,i)=>{if(!t.mem.hidden)return null;if(i.slot==='J3'||i.slot==='special'){t.mem.hidden=false;t.mem.revealUntil=(G.world.fight?G.world.fight.t:0)+.5;t.alpha=1;return null;}return 'evade';},brain(e,dt,c){if(!dt)return true;if(c.t>=(e.mem.hideNext||0)){e.mem.hideNext=c.t+4;e.mem.hidden=true;G.uifx.sfx('？',c.player);}const striking=e.atk&&e.atkT>=(e.atk.active?e.atk.active[0]:0);if(striking&&!e.mem.wasStriking){e.mem.hidden=false;e.mem.revealUntil=c.t+.5;}e.mem.wasStriking=!!striking;if(c.t>=(e.mem.revealUntil||0))e.mem.hidden=true;e.alpha=e.mem.hidden?0:1;if(e.tele)G.combat.fxAt('dust',{x:e.x,y:e.y,n:3,life:.15},e,.15);return closeBrain(e,dt,c);}});
  kit('e_yellow',600,70,['YT_WHIP','YT_ENGULF','YT_SPLASH'],{dmgMul:()=>{const c=G.world.fight;return data(c).water?1.5:.1;},brain:(e,dt,c)=>{e.moves=data(c).water?['YT_GRAB']:['YT_WHIP','YT_ENGULF','YT_SPLASH'];return closeBrain(e,dt,c);}});
  kit('e_jgeil',600,80,['JG_KICK','JG_DUST'],{poiseMax:40});
  kit('e_empress',600,0,['EMP_BITE'],{dmgMul:(t,a,m)=>m.slot==='special'?.5:0,brain(e,dt,c){if(!dt)return true;e.x=c.player.x;e.y=c.player.y;if(e.cool<=0){G.AI.tele(e,data(c).growth>=3?'EMP_STRANGLE':'EMP_BITE');e.cool=2;}return true;}});
  kit('e_wheelroad',900,90,['WF_RAM','WF_SIDE'],{dmgMul:()=>0,brain(e,dt,c){if(!dt)return true;e.x=135+Math.sin(c.t*.8)*38;if(e.cool<=0){e.y=[152,160,168][Math.floor(c.t*1.7)%3];G.AI.tele(e,e.patternI++%2?'WF_RAM':'WF_SIDE');e.cool=1.2;}return true;}});
  // 胜利演出仍可能结算最后几拳；掀翻加成只读取正在进行的命运之轮战。
  kit('e_wheel',900,95,['WF_DIVE','WF_CHARGE','WF_RAIN'],{armor:true,poiseMax:0,dmgMul:()=>{const c=G.world.fight;return c&&c.id==='b09b_wheeloffortune'&&c.t<data(c).flippedUntil?1.5:.5;},brain(e,dt,c){if(!dt)return true;const d=data(c);if(d.sparkAt&&c.t>=d.sparkAt&&!e.atk&&!e.tele){d.sparkAt=null;d.sparkUntil=c.t+1.5;G.AI.tele(e,'WF_SPARK');return true;}if(c.t<(d.flippedUntil||0)){e.rot=Math.PI;return true;}e.rot=0;return closeBrain(e,dt,c);}});
  kit('e_zombie',30,40,['ZOMBIE_GRAB'],{koStyle:'fly'});
  kit('e_enya',800,0,[],{dmgMul:()=>{const c=G.world.fight;return c&&data(c).enyaOpen>c.t?1:0;},brain:()=>true});
  kit('e_lovers',600,65,['LV_SPORE','LV_DASH']);
})();
