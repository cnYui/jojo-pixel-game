// 训练沿用角色的战斗招式，在独立场景里试招并记录本次命中。
'use strict';
(() => {
  const G = window.G;
  const P = G.PRACTICE = { active: null };
  const normal = [
    ['jotaro', '承太郎', '白金之星', '#c6aff7', false],
    ['polnareff', '波鲁纳雷夫', '银色战车', '#b8ccf7', false],
    ['joseph', '乔瑟夫', '隐者之紫', '#e1afe6', true],
    ['kakyoin', '花京院', '绿色法皇', '#96dab4', true],
    ['avdol', '阿布德尔', '红色魔术师', '#fbaa8a', true],
    ['iggy', '伊奇', '愚者', '#e3cd8e', false],
  ];
  const awakened = ['jotaro_sptw', '承太郎·觉醒', '白金之星·世界', '#9bd4ff', false];
  // 固定第七格，旧存档通关后前六格不移位。体验版不展示终章奖励。
  const entries = () => G.DEMO ? normal : [...normal, awakened];
  const locked = key => key === awakened[0] && (G.DEMO || !G.progress?.clear || !G.SPTW?.practiceSpecial);
  const actorId = key => key === 'jotaro_sptw' ? 'jotaro' : key;
  const kitFor = key => key === awakened[0] ? { ...G.KITS.jotaro, special: G.SPTW.practiceSpecial } : G.KITS[key];
  const practiceKit = key => key === 'polnareff' ?
    { ...kitFor(key), technique: { name: '踢沙', move: 'PO_SAND_KICK' } } : kitFor(key);
  const dark = '#18132b', muted = '#c8bfd6', paper = '#fff0d3';
  const text = (g, value, x, y, color = paper, font = G.f12) => font.draw(g, String(value), x, y, color);
  function box(g, x, y, w, h, color) { g.fillStyle = color; g.fillRect(x, y, w, h); }
  function portrait(g, id, x, y, scale, standPreview = false) {
    const atlas = G.atlas(id);
    // 替身用悬浮待机首帧展示，人物本体仍用招牌 pose。
    const action = standPreview && atlas.has('idle') ? 'idle' :
      atlas.has('pose') ? 'pose' : atlas.has('idle') ? 'idle' : Object.keys(atlas.anims)[0];
    const frame = standPreview ? 0 : atlas.frameAt(action, G.clk.ui);
    atlas.draw(g, action, frame, x, y, { scale });
  }
  const tile = i => ({ x: 18 + i % 4 * 153, y: 53 + Math.floor(i / 4) * 120, w: 145, h: 112 });
  P.select = key => {
    const options = entries();
    let cursor = Math.max(0, options.findIndex(row => row[0] === key));
    const select = i => {
      cursor = i;
      const id = options[i][0];
      if (!locked(id)) G.startPractice(id);
    };
    G.audio.music('title', { fade: .35 });
    G.setScene({
      name: 'title',
      enter() { document.body.classList.add('practice-selection'); },
      leave() { document.body.classList.remove('practice-selection'); },
      update() {
        const I = G.input, tap = I.tap;
        if (I.hit('pause') || (tap && tap.x >= 542 && tap.y < 42)) { G.goTitle(); return; }
        if (tap) {
          const i = options.findIndex((row, i) => {
            const { x, y, w, h } = tile(i);
            return tap.x >= x && tap.x < x + w && tap.y >= y && tap.y < y + h;
          });
          if (i >= 0) select(i);
          return;
        }
        const direction = I.hit('left') ? -1 : I.hit('right') ? 1 : 0;
        const row = I.hit('up') || I.hit('down') ? (cursor < 4 ? 4 : -4) : 0;
        if (direction) cursor = (cursor + direction + options.length) % options.length;
        else if (row) cursor = Math.min(cursor + row, options.length - 1);
        if (I.okHit()) select(cursor);
      },
      drawUI(g) {
        box(g, 0, 0, 640, 360, dark);
        text(g, '替身训练场', 18, 18, paper, G.f16);
        text(g, '返回标题', 557, 19, muted);
        options.forEach(([id, name, stand, accent], i) => {
          const { x, y, w, h } = tile(i), selected = i === cursor;
          box(g, x, y, w, h, selected ? accent : '#574b68');
          box(g, x + 1, y + 1, w - 2, h - 2, selected ? '#393050' : '#242037');
          if (locked(id)) {
            box(g, x + 65, y + 25, 15, 14, muted);
            box(g, x + 68, y + 28, 9, 11, selected ? '#393050' : '#242037');
            box(g, x + 61, y + 36, 23, 16, muted);
            box(g, x + 71, y + 41, 3, 6, dark);
            text(g, name, x + 10, y + 79, muted, G.f16);
            text(g, '通关后解锁', x + 10, y + 97, accent);
            return;
          }
          portrait(g, kitFor(id).standId, x + 88, y + 77, 1.4, true);
          portrait(g, actorId(id), x + 51, y + 79, 1.25);
          text(g, name, x + 10, y + 79, paper, G.f16);
          text(g, stand, x + 10, y + 97, accent);
        });
        const entry = options[cursor];
        if (locked(entry[0])) {
          text(g, '通关终章后解锁　白金之星·世界', 18, 304, entry[3], G.f16);
        } else {
          const kit = practiceKit(entry[0]);
          const duration = kit.special.timeStopSec ? '　时停 ' + kit.special.timeStopSec + ' 秒' : '';
          text(g, 'J 普攻与连打　 ' + (kit.technique ? 'I ' + kit.technique.name + '　 ' : '') + 'U ' + kit.special.name + duration,
            18, 304, entry[3], G.f16);
        }
        text(g, G.touch?.on ? '点按角色试招' : '方向键选人　 Enter 确认　 Esc 返回', 18, 329, muted);
      },
    });
  };
  P.play = async key => {
    const entry = entries().find(row => row[0] === key);
    if (!entry || locked(key)) { await G.openPractice(key); return; }
    P.active = key;
    const [id, , , , ranged] = entry, lead = actorId(id), kit = practiceKit(id), S = G.S;
    const run = G.runId;
    await G.res.loadPack('bg_ch1');
    if (run !== G.runId) return;
    S.party([lead], { leader: lead });
    const stage = { ...G.STAGES.hk_garden_ch1, id: 'p3_practice', npcs: [], props: [], hotspots: [], triggers: [] };
    await S.setStage(stage, { x: 110, y: 156, fade: false, music: 'battle' });
    if (run !== G.runId) return;
    S.player.kit = kit;
    S.player.visible = true;
    const opponent = {
      id: 'p3_practice_dio', cid: 'dio', name: '训练对手', boss: true, hp: 450, minHp: 1, armor: true,
      x: ranged ? 195 : 133, y: 156,
      kit: { hp: 450, standId: 'theworld', moves: [], speed: 42, brain(enemy, dt, fight) {
        const player = fight.player, data = fight.data;
        enemy.facing = player.x < enemy.x ? -1 : 1;
        if (!data.moving) return true;
        G.combat.walkTo(enemy, player.x - enemy.facing * 27, player.y, dt, 42);
        if (fight.t >= data.counterAt && !enemy.atk && !enemy.tele && !enemy.stunT) {
          data.counterAt = fight.t + 2.6;
          G.AI.tele(enemy, 'BOSS_BURST');
        }
        return true;
      } },
    };
    await S.fight({
      id: 'p3_training_' + id, practice: key, lead, arena: [10, 310], playerMinHp: 1,
      energy: { start: 100 }, coverage: false, music: 'battle', waves: [[opponent]],
      onWave(_s, _wave, _actors, _attempt, fight) {
        Object.assign(fight.data, { hits: 0, damage: 0, moving: false, counterAt: 2 });
        fight.on('hit', ({ att, t, dmg }) => {
          if (att === fight.player && t === fight.boss) { fight.data.hits++; fight.data.damage += dmg || 0; }
        });
      },
      tick(fight) {
        const I = G.input, tap = I.tap, top = tap && tap.y < 37, data = fight.data;
        if (I.hit('practiceReset') || (top && tap.x >= 534)) { queueMicrotask(() => G.startPractice(key)); return; }
        if (I.hit('swap') || (top && tap.x >= 353 && tap.x < 430)) { queueMicrotask(() => G.openPractice(key)); return; }
        if (I.hit('practiceTarget') || (top && tap.x >= 430 && tap.x < 534)) {
          data.moving = !data.moving; data.counterAt = fight.t + 1;
        }
        fight.player.energy = 100;
        if (fight.boss.hp <= 1 && !data.refillAt) data.refillAt = fight.t + 1;
        if (data.refillAt && fight.t >= data.refillAt) { fight.boss.hp = fight.boss.maxHp; data.refillAt = 0; }
      },
    });
  };
  P.hud = (g, fight) => {
    const [id, name, stand, accent] = entries().find(row => row[0] === fight.spec.practice);
    const enemy = fight.boss;
    box(g, 0, 0, 640, 37, dark);
    box(g, 0, 36, 640, 1, accent);
    text(g, name, 17, 7, paper, G.f16);
    text(g, stand, 140, 10, accent);
    if (id === awakened[0]) {
      const t = G.time;
      let left = G.SPTW.practiceSpecial.timeStopSec;
      if (t?.by === fight.player) {
        if (t.phase === 'stopped') left = Math.ceil(Math.max(0, t.o.dur - t.t));
        if (t.phase === 'resume' || t.settling) left = 0;
      }
      text(g, '时停 ' + left + ' 秒', 252, 10, accent);
    }
    text(g, 'Q 换人', 363, 11, muted);
    text(g, fight.data.moving ? 'T 对练中' : 'T 固定靶', 440, 11, muted);
    text(g, 'R 复位', 550, 11, muted);
    // 训练有独立 HUD，仍复用正式血条和正面头像，避免只修剧情页。
    G.hud.drawLeader(g, fight.player || G.world.player, 34);
    if (enemy) G.hud.drawBoss(g, enemy, 34);
    box(g, 0, 319, 640, 41, dark);
    const kit = practiceKit(id);
    text(g, 'J 普攻　 K 闪避　 L 格挡　 ' + (kit.technique ? 'I ' + kit.technique.name + '　 ' : '') + 'U ' + kit.special.name, 17, 328);
    if (!enemy) return;
    text(g, '命中 ' + fight.data.hits + '　伤害 ' + Math.round(fight.data.damage), 444, 345, accent);
  };
})();
