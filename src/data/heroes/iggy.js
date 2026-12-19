// 伊奇的角色招式组（G.KITS）和大招演出；招式数值在 src/data/moves/iggy.js。
'use strict';
(function () {
  const G = window.G;
  const f = (n) => n / 60;
  const K = G.KITS;

  K.iggy = {
    hp: 105, speed: 84, standId: 'fool',
    combo: ['IG_J1', 'IG_J2', 'IG_J3'],
    // 连打 沙暴连抓：愚者每一跳重新抓一下（claw 帧 0 → 1，relash），每抓一下扬沙；L 沙盾 = 愚者的 wall 帧（规划 §3.3）
    rush: { tick: f(4), dmg: 4, push: 1, reach: [6, 52], depth: 12, loop: null, voice: null, word: null, fx: 'sand',
      accent: '#e8c070', hitSfx: 'punch', finisher: 'IG_FIN', tickSfx: 'sand', tickSfxEvery: f(12),
      pose: 'claw', standDx: 18, relash: true, lashSeq: [[0, f(2)], [1, 99]] },
    technique: { name: '沙潜突袭', move: 'IG_DIVE' },
    guard: { pose: 'wall', dx: 22 }, parry: { effect: 'sink', dur: f(30) }, dodge: { dist: 52 },
    special: { name: '愚者·三连爪', title: 'iggy', bg: 'radial', colours: ['#9a5420', '#6e3614', '#c08040'], run: spIggy },
    explore: { pose: 'idle' }, grunt: null,
  };
  // 连抓期间沿用同一目标，首两爪只轻推，第三爪才击飞。每次异步推进后重验战斗对象。
  async function spIggy(p, C) {
    const target = C.target(104, true);
    const valid = () => target && target.hp > 0 && !target.remove && !target.dead && !target.untargetable;
    C.aim(target);
    const dir = p.facing || 1;
    const sand = ['#ffc152', '#fff2b9', '#d79443'];
    // 正式图集为蓄势、斜挥、反抓、双爪。旧测试夹具只有两帧。
    const frames = p.stand?.atlas?.frames('claw') || 1;
    const pose = (frame, dx) => C.stand('claw', {
      dx:dx/(G.D.ck||1), z:2, hold:true, seq:[[Math.min(frame,frames-1),99]],
    });
    pose(0, 5);
    C.sfx('sand');
    C.fx('dust', {x:p.x, y:p.y, n:12, speed:55}, {life:.48});
    await C.wait(.16);
    for (let i = 0; i < 3 && C.valid(); ++i) {
      const end = i === 2;
      const gap = valid() ? (target.x-p.x)*dir : 0;
      const dx = Math.min(i === 0 ? 45 : 14, Math.max(0, gap - [48,38,28][i]));
      const dy = valid() ? Math.max(-20, Math.min(20, target.y-p.y)) : 0;
      if (i) pose(0, 7);
      await C.dash(p.x+dir*dx, p.y+dy, end ? .13 : .09);
      if (!C.valid()) return;
      const reach = valid() ? Math.max(10, Math.min(58, (target.x-p.x)*dir)) : 38;
      pose(i+1, Math.max(6,reach-[21,27,31][i]));
      C.sfx(end ? 'crit' : 'whoosh');
      const x = p.x + dir*reach, y = p.y;
      C.fx('sand_rake', {x,y,dir,index:i}, {life:end ? .52 : .34,layer:'over'});
      C.fx('burst', {x,y,n:end?32:14,speed:end?145:95,life:.45,colours:sand,gravity:265,angle:90,spread:145,size:1}, {life:.45});
      await C.wait(.055);
      if (!C.valid()) return;
      const hits = C.hitMove(['IG_U_LEFT','IG_U_RIGHT','IG_U'][i]);
      if (end) {
        C.fx('shockwave',{x,y,r_max:54,squash:.42,colour:'#ffdb78',dur:.42},{life:.42});
        if (hits.length) { C.impact(['invert','purple'], f(2), f(2)); C.stopAll(f(9)); }
      }
      await C.wait(end ? .39 : .17);
    }
  }
})();
