// 两场布加拉提战共用公共战斗判定，重试由S.fight恢复；拉链图随原判定缩放。
'use strict';
(function () {
  const G = window.G, R = G.P5CH1 = {};
  R.fight = async (S, phase, trial) => {
    const second = phase === 2, id = 'b_ch1_' + phase, arena = second ? [150, 550] : [20, 300];
    let context;
    const ink = G.P5.worldInk((at, t, g) => {
      const c = context;
      if (!c || G.world.fight !== c) return;
      for (const h of G.world.hazards) {
        if (h.dead || !h.p5zip) continue;
        at((h.x0 + h.x1) / 2, (h.y0 + h.y1) / 2, q => {
          const w = (h.x1 - h.x0) / 2, active = h.phase === 'active';
          q.scale(w * 2 / 28, active && h.ankle ? 1.2 : .8);
          G.ui.sheet(q, 'zipper', 0, 0, 5, 1, { alpha: active ? 1 : .45 + Math.abs(Math.sin(t * 12)) * .35 });
        });
      }
      if (c.data.hidden > 0 && c.boss) at(c.data.doorX, c.boss.y, q => {
        q.scale(22 / 28, .7);
        G.ui.sheet(q, 'zipper', 0, 0, 5);
      });
    });
    try {
      const spec = { id, arena, lead: 'giorno', swap: false, music: 'battle', after: null,
        checkpoint: true, onPhase: (_S, e, i, a, c) => { c.player.hp = Math.min(c.player.maxHp,c.player.hp+Math.round(c.player.maxHp*.25)); }, losable: true, coverage: false, energy: { start: second ? 100 : 0 }, vs: id,
        waves: [[{ kit: 'p5_bucciarati', cid: 'bucciarati', actor: trial ? undefined : 'bucciarati', id: trial ? 'trial_bucciarati' : 'bucciarati', name: '布加拉提',
          x: second ? 380 : 218, y: 161, hp: second ? 760 : 720, minHp: second || trial ? 0 : 288, boss: true, phases: (second ? [.6,.3] : [.4]).map(at => ({at,checkpoint:true})) }]],
        onWave: async (S2, wave, actors, attempt, c) => {
          context = c;
          const e = actors[0];
          Object.assign(e, { visible: true, alpha: 1, hidden: false, untargetable: false, slowK: 1, hold: false, tint: null });
          Object.assign(c.player, { x: second ? 230 : 105, y: 162, facing: 1 });
          Object.assign(c.data, { next: 1, cycle: 0, hidden: 0, action: 0, jabs: 0, zips: 0, dives: 0, holes: 0, ankles: 0, specials: 0 });
          S2.hint(second ? 'J 连打；K 离开拉链口；L 弹反远端抓取；能量满 U：无駄连拳' : 'J 连打；拉链长条亮起用 K 闪避，或在命中前 L 弹反', 9);
          S2.mark('p5_ch1_' + phase + '_start');
        },
        kitOverride: {giorno:{special:G.P5.heroSpecial('giorno')}},
        tick: (c, dt) => {
          const d = c.data, e = c.boss, p = c.player;
          if (!e) return;
          d.action = Math.max(0, d.action - dt * G.world.slow);
          if (d.hidden > 0) {
            d.hidden -= dt * G.world.slow;
            if (d.hidden <= 0) {
              d.hidden = 0;
              e.x = G.clamp(p.x - d.diveFromSide * 62, arena[0] + 16, arena[1] - 16);
              d.diveToSide = Math.sign(e.x - p.x);
              e.y = p.y; e.alpha = 1; e.hidden = false; e.untargetable = false;
              S.sfx('whoosh'); S.mark('p5_zip_reappear');
            }
            return;
          }
          d.next -= dt * G.world.slow;
          if (d.next > 0 || e.atk || e.tele) return;
          const kind = d.cycle++ % (second ? 4 : 2); d.next = 2.5; d.action = .9;
          G.jpFx.castName(e);
          if (kind === 1) {
            d.dives++; d.hidden = .8; d.doorX = e.x; d.diveFromSide = Math.sign(e.x - p.x) || e.facing;
            e.alpha = 0; e.hidden = true; e.untargetable = true;
            S.sfx('whoosh'); S.mark('p5_zip_dive'); return;
          }
          const hole = second && kind === 2, ankle = second && kind === 3;
          const x0 = hole ? p.x - 18 : Math.min(e.x, p.x) - 12;
          const x1 = hole ? p.x + 18 : Math.max(e.x, p.x) + 12;
          const h = c.hazard({ owner: e, side: 'enemy', shape: 'rect', x0, x1, y0: p.y - 6, y1: p.y + 6,
            warn: hole ? .9 : .7, dur: hole ? 1.3 : .23, dmg: hole ? 10 : ankle ? 16 : 18,
            push: 0, guard: hole ? 'none' : 'normal', parry: !hole, once: true, root: hole || ankle ? .65 : 0,
            sfx: 'whoosh', onHit: () => { d.hits = (d.hits || 0) + 1; S.mark('p5_ch1_hazard_hit'); } });
          h.p5zip = true; h.ankle = ankle;
          S.standAct(e, 'punch', { dx: 16, dur: .9 });
          if (hole) { d.holes++; S.mark('p5_zip_hole'); }
          else if (ankle) { d.ankles++; S.mark('p5_zip_ankle'); }
          else { d.zips++; S.mark('p5_zip_punch'); }
        },
        endWhen: c => !trial && !second && c.boss && c.boss.hp <= 288,
        testHint: c => ({ phase, bossHp: c.boss?.hp, bossX: c.boss?.x, bossY: c.boss?.y,
          ...c.data, hazards: G.world.hazards.filter(h => !h.dead).map(h => ({ x0: h.x0, x1: h.x1, y0: h.y0, y1: h.y1, phase: h.phase, left: h.warn - h.t })) }),
      };
      const res = await S.fight(trial ? trial.wrap(spec) : spec);
      G.combat.stopRush(S.player); S.recall(S.player);
      G.flags['p5Ch1Fight' + phase] = res.attempts;
      S.mark('p5_ch1_' + phase + '_win'); await S.wait(.6);
    } finally {
      ink.close(); G.world.slow = 1;
      const e = S.actor(trial ? 'trial_bucciarati' : 'bucciarati');
      if (e) Object.assign(e, { alpha: 1, hidden: false, untargetable: false, ghostOn: false, slowK: 1 });
    }
  };
})();
