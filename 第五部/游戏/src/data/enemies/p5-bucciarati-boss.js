// 第 1 章敌方布加拉提的配置和 AI。
'use strict';
(function () {
  const G = window.G;

  if (G.enemyUltimate?.register && !G.enemyUltimate.profiles?.has('bucciarati')) {
    const base = G.enemyUltimate.profiles?.get('e_bucciarati');
    G.enemyUltimate.register(
      'bucciarati',
      base?.name || '钢链手指·拉链分身袭',
      base?.form || 'cross',
      base?.color || '#78c8f8',
      base?.damage || 20
    );
  }

  G.MOVES.P5_SF_ZIP_SHOT = {
    slot: 'enemy', body: 'attack', stand: 'punch', standDx: 14,
    dur: .52, active: [.14, .22], fireAt: [.16], melee: false,
    dmg: 11, cd: 3.2, guard: 'normal', sfx: 'whoosh', fireSfx: { name: 'whoosh', vol: .6 },
    warn: {
      tier: 'W4', dur: .42,
      path: (e, c) => {
        const t = e === c?.player ? c?.boss : c?.player;
        return [[e.x, e.y], [t ? t.x : e.x + e.facing * 180, t ? t.y : e.y]];
      },
    },
    shot: {
      kind: 'bullet', speed: 210, dmg: 11, range: 210, push: 6, reflect: true,
      hitR: [6, 8, 18], colour: '#91d7f6',
      draw: (P, x, y, s) => {
        const d = s.vx < 0 ? -1 : 1;
        G.px.line(P, x - d * 10, y, x - d * 3, y, '#dceeff', .85, 2);
        G.px.rect(P, x - 3, y - 3, 6, 6, '#91d7f6', 1);
        G.px.rect(P, x + d, y - 2, 3, 4, '#fff4b8', .95);
      },
    },
    shotMod: (a, c) => {
      const t = a === c?.player ? c?.boss : c?.player;
      return t ? { ang: Math.atan2(t.y - a.y, t.x - a.x) } : {};
    },
  };

  G.KITS.p5_bucciarati = {
    hp: 140, speed: 54, standId: 'stickyfingers', koStyle: 'none',
    enemyUltimate: 'bucciarati',
    moves: ['P5_SF_J', 'P5_SF_ZIP_SHOT'],
    iSkill: { name: '脱臂拉链拳', kind: 'shot', dmg: 11, cd: 3.2 },
    brawl: {
      cn: '布加拉提', standCN: '钢链手指', standEN: 'STICKY FINGERS',
      normal: [
        { name: '布加拉提突刺', dmg: 7 },
        { name: '拉链拳连打', dmg: 10 },
        { name: '全开撕裂击', dmg: 14 },
      ],
      iSkill: { name: '脱臂拉链拳', kind: 'shot', dmg: 11, cd: 3.2 },
      ultimate: { name: '钢链手指·拉链分身袭', form: 'cross', dmg: 20, energyCost: 100 },
    },
    brain(e, dt, c) {
      if (!dt || !c) return true;
      const p = c.player, d = c.data;
      if (d.hidden > 0 || d.action > 0 || e.atk || e.tele) return true;
      e.facing = p.x >= e.x ? 1 : -1;
      // 停靠距离和拳的有效距离均按当前人物大小核对，保持近身三连能命中。
      G.AI.approach(e, p, 20, dt);
      d.jab = (d.jab || 0) - dt;
      d.zipShot = (d.zipShot == null ? 1.8 : d.zipShot) - dt;
      const dx = Math.abs(e.x - p.x), dy = Math.abs(e.y - p.y);
      if (d.jab <= 0 && dx < 30 && dy < 10) {
        G.AI.tele(e, 'P5_SF_J'); d.jab = 1.5; d.jabs = (d.jabs || 0) + 1;
        G.S.mark('p5_ch1_jabs');
      } else if (d.zipShot <= 0 && !(e.moveCd?.P5_SF_ZIP_SHOT > 0) && dx >= 52 && dx <= 210 && Math.abs(e.y - p.y) < 36) {
        G.AI.tele(e, 'P5_SF_ZIP_SHOT'); d.zipShot = 3.2;
      }
      return true;
    },
  };
})();
