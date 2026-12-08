// 杜王町的练习与连战沿用角色图集、招式、地图和战斗判定，各自使用独立的运行状态。
'use strict';
(() => {
  const G = window.G, P = G.P4, M = P.modes = { run: null, practice: null };
  const TITLE = '钻石试炼', KEY = 'p4-trial', MAIN = 'josuke', MAX_PARTY = 3;
  const roster = [
    ['josuke', '东方仗助', '疯狂钻石', '#f2aed2'],
    ['okuyasu', '虹村亿泰', '轰炸空间', '#b9d3ee'],
    ['koichi', '广濑康一', '回音', '#9bddba'],
    ['rohan', '岸边露伴', '天堂之门', '#e7c298'],
    ['jotaro4', '空条承太郎', '白金之星·世界', '#bbbcf3'],
    ['joseph_old', '乔瑟夫', '隐者之紫', '#d0b0d9'],
    [G.P4CH10.cid.yuya(), '喷上裕也', '公路之星', '#f5aec9'],
    [G.P4CH10.cid.mikitaka(), '支仓未起隆', '地球风与火', '#b5dbdc'],
  ];
  const hero = cid => roster.find(row => row[0] === cid);
  const ids = roster.map(([cid]) => cid);
  // 剧情机关在各章的 tick 接收技能键，触屏上显示当下能用的操作。
  const chapterSkills = {
    b_pro2_aqua: ['josuke', '修复'],
    b01_thehand: ['josuke', '修复'],
    b02_badcompany_b: ['josuke', '修复'],
    b04b_surface: ['josuke', '修复'],
    b05_lovedeluxe: ['koichi', '贴字陷阱'],
    b06b_rhcp: ['josuke', '修复'],
    b08b_hill: ['josuke', '屏息'],
    b09b_roof: ['josuke', '修复'],
    b11a_sha: ['jotaro4', '弹烟头'],
    b15_superfly: ['josuke', '修复'],
    b16_enigma_b: ['josuke', '修复纸张'],
    b19_kq_c: ['josuke', '修复'],
  };
  P.chapterSkill = (c, cid) => {
    if (!c || c.spec.trial || c.spec.practice) return null;
    if (c.id === 'b09a_wall') return '拉起伙伴';
    if (c.id === 'b06c_rhcp' && !c.data.found) return '削掉帽子';
    if (c.id === 'b19_kq_d' && cid !== 'josuke') return '拉开猫草';
    const skill = chapterSkills[c.id];
    return skill?.[0] === cid ? skill[1] : null;
  };
  // 轨道、悬空墙和剧情锁定改成所有角色能打的同地图连战；保留各战既有的招式和对应机关。
  const stages = M.stages = [
    ['b_pro2_aqua', 'living_pro', 'aqua', '水中项链', 400, 'e_aqua', ['AQ_RUSH']],
    ['b01_thehand', 'yard_ch1', 'okuyasu', '轰炸空间', 550, 'e_okuyasu', ['OK_ERASE', 'OK_PULL', 'OK_BRICK'], 'thehand'],
    ['b02_badcompany', 'hall_ch1', 'keicho', '极恶中队', 560, 'e_keicho', ['BC_VOLLEY', 'BC_SHELL', 'BC_MISSILE'], null, 'ranged'],
    ['b03_thelock', 'road_ch2', 'tamami', '心锁', 475, 'e_tamami', [], null, 'lock'],
    ['b04_surface', 'crossing_ch2', 'surface', '表面', 600, 'e_surface', ['SF_J1', 'SF_DASH', 'SF_KICK']],
    ['b05_lovedeluxe', 'villa_ch3', 'yukako', '爱之豪华版', 680, 'e_yukako', ['YK_WHIP', 'YK_GRAB']],
    ['b06_rhcp', 'harbor_ch4', 'rhcp', '辛红辣椒', 740, 'e_rhcp', ['RH_ZAP', 'RH_DASH', 'RH_PUNCH']],
    ['b07_heavensdoor', 'rohan_out_ch5', 'rohan', '天堂之门', 670, 'e_rohan', ['RH_PEN', 'RH_DOOR'], 'heavensdoor'],
    ['b08_ratt', 'farm_ch5', 'rat_a', 'Ratt', 475, 'e_rat', [], null, 'dart'],
    ['b09_harvest', 'roof_ch6', 'harvest', '丰收', 690, null, [], null, 'swarm'],
    ['b11b_sha', 'street_ch7', 'sha', '枯萎穿心攻击', 790, 'e_sha', [], null, 'heat'],
    ['b11c_kira', 'street_ch7', 'kira', '吉良吉影', 830, 'e_kira', ['KQ_JAB', 'KQ_JAB2'], 'killerqueen', 'bomb'],
    ['b12_atomheart', 'kirahouse_ch8', 'yoshihiro', '原子心之父', 760, 'e_yoshihiro', ['YH_SLASH', 'YH_CUP']],
    ['b14c_ward', 'ward_ch9', 'highway', '公路之星', 845, 'e_highway', ['HS_PUNCH', 'HS_LUNGE', 'HS_GRAB']],
    ['b15_superfly', 'tower_ch10', 'toyohiro', '超级飞人', 900, 'e_toyohiro', ['TY_KICK', 'TY_BOLTS', 'TY_BAR'], null, 'tower'],
    ['b16_enigma', 'miyamoto_ch10', 'terunosuke', '谜', 920, 'e_terunosuke', ['TE_SHURIKEN', 'TE_FIRE', 'TE_SCORP', 'TE_SPARK']],
    ['b17_cheaptrick', 'alley_ch11', 'cheaptrick', '廉价把戏', 870, null, [], null, 'back'],
    ['b19_killerqueen', 'street_fin', 'fin_kira', '杀手皇后', 1500, 'e_fin_kira', ['KQ_PUNCH', 'KQ_TOUCH'], 'fin_kq', 'final'],
  ].map(([id, map, cid, name, hp, kit, moves, stand, pattern]) =>
    ({ id, map, cid, name, hp, kit, moves, stand, pattern }));
  M.unlocked = () => !!G.progress.clear;
  const read = () => {
    const raw = G.store.get(KEY, null);
    const n = v => Number.isSafeInteger(v) && v >= 0 ? v : 0;
    return raw?.v === 1 ? { v: 1, starts: n(raw.starts), clears: n(raw.clears),
      farthest: Math.min(stages.length, n(raw.farthest)), best: n(raw.best) } :
      { v: 1, starts: 0, clears: 0, farthest: 0, best: 0 };
  };
  const timeText = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  const rules = () => G.ui.notice({ title: TITLE + '　规则', text: '任选 1-3 人，同时只上场一人。按 Q 或触屏换人，候补保留体力和能量。\n过关后，存活队员恢复体力。全队倒下才结束。' });
  let rulesSeen = false;
  M.menu = async () => {
    if (!M.unlocked()) { await G.ui.notice({ title: TITLE, text: '通关终章后开放。' }); return null; }
    if (!rulesSeen) { rulesSeen = true; await rules(); }
    for (;;) {
      const i = await G.ui.openMenu(TITLE, ['开始试炼', '规则', '最高纪录', '返回'], { escIndex: 3 });
      if (i === 3) return null;
      if (i === 1) { await rules(); continue; }
      if (i === 2) {
        const s = read();
        await G.ui.notice({ title: TITLE + '　最高纪录', text: '最远 ' + s.farthest + ' / ' + stages.length + ' 关\n通关 ' + s.clears + ' 次\n最快 ' + (s.best ? timeText(s.best) : '—') });
      } else {
        const squad = await M.select(true);
        if (squad) return squad;
      }
    }
  };
  const text = (g, s, x, y, col = '#fff0d9', big = false) => (big ? G.f16 : G.f12).draw(g, s, x, y, col);
  function fill(g, x, y, w, h, col) { g.fillStyle = col; g.fillRect(x, y, w, h); }
  const tile = i => ({ x: 18 + i % 4 * 153, y: 50 + Math.floor(i / 4) * 114, w: 145, h: 106 });
  const koichiMax = () => M.unlocked() ? 3 : G.progress.max >= 3 ? 2 : 1;
  const standName = (cid, act = koichiMax()) => cid === 'koichi' ? '回音 ACT' + act : hero(cid)[2];
  function actorKit(cid, act = koichiMax()) {
    if (cid === 'koichi' && act === 3) {
      return { ...G.KITS.koichi_act3, special: { name: '3 FREEZE', title: 'koichi_act3', bg: 'radial',
        colours: ['#0e5a3a', '#06241a', '#1ec080'],
        async run(p, C) {
          const e = C.target(145);
          if (!e) return;
          p.facing = e.x >= p.x ? 1 : -1;
          if (Math.abs(e.x - p.x) > 40) await C.dash(e.x - p.facing * 24, e.y, .14);
          C.stand('punch', { dx: 18 });
          await C.wait(.15);
          if (!C.valid() || e.dead || e.remove) return;
          const hit = G.combat.hit(p, e, { slot: 'special', dmg: 30, guard: 'none', energy: 0 });
          if (!hit.dmg || e.dead) return;
          e.atk = null; e.tele = null; e.mem.dash = null; e._push = null;
          e.mem.gravityUntil = G.clk.world + 5;
          e.play('hurt');
          C.fx('shockwave', { x: e.x, y: e.y - 4, r_max: 48, dur: .45, colour: '#7af0b8' });
          C.sfx('wall_slam'); C.word('咚——！', e);
          await C.wait(.55);
        },
      } };
    }
    if (cid === 'koichi' && act === 2) return { ...G.KITS.koichi_act2, technique: {
      name: '贴字陷阱', run: (S, p, c) => G.P4CH3.placePracticeTrap(S, c),
    } };
    if (cid === G.P4CH10.cid.yuya()) return { ...G.KITS[cid], special: { name: '吸养分', need: 0, title: 'yuya',
      run(p, C) { return G.P4CH10.yuyaHeal(G.S, C.ctx, p); } } };
    if (cid === G.P4CH10.cid.mikitaka()) return { ...G.KITS[cid], special: { name: '磁铁变形', title: 'mikitaka',
      async run(p, C) {
        const c = C.ctx, e = c.boss, S = G.S;
        const magnet = G.TPL.prop(S, 'magnet', p.x + p.facing * 10, p.y, { id: 'mode_magnet', z: 14 });
        p.visible = false; S.sfx('blip', .8);
        try {
          await C.wait(.35);
          if (e?.cid === 'toyohiro' && Math.abs(e.x - p.x) < 130) {
            e.x = G.lerp(e.x, p.x + p.facing * 24, .5); e.stunT = Math.max(2, e.stunT || 0);
            S.sfx('metal_crunch', .8);
          }
          await C.wait(.3);
        } finally { if (magnet) magnet.remove = true; p.visible = true; }
      },
    } };
    if (cid === MAIN) return { ...G.KITS[cid], technique: { name: '修复', async run(S, p, c) {
      const ally = c.allies().find(a => a !== p && a.hp > 0 && a.hp < a.maxHp && Math.hypot(a.x - p.x, a.y - p.y) <= 50);
      if (!ally) { S.hint('靠近受伤的伙伴再修复。', 2); return; }
      const next = (p.mem.repairAt || 0);
      if (c.t < next) return;
      p.mem.repairAt = c.t + 5;
      ally.hp = Math.min(ally.maxHp, ally.hp + 35);
      await G.LOOK.josuke.run(S, p, { x: ally.x, y: ally.y });
    } } };
    return G.KITS[cid];
  }
  function setKit(a, act) {
    const kit = actorKit(a.cid, act);
    a.kit = kit; a.maxHp = kit.hp; a.hp = kit.hp;
    a.setStand(kit.standId);
    a.dead = false; a.remove = false; a.alpha = 1;
  }
  M.select = (trial, initial = MAIN) => new Promise(resolve => {
    const prev = G.scene, squad = new Set([MAIN, 'okuyasu']);
    const available = trial ? roster : roster.slice(0, 6);
    const selectableIds = available.map(([cid]) => cid);
    let cursor = Math.max(0, selectableIds.indexOf(initial)), message = '', act = trial ? koichiMax() : (M.practiceAct || 1);
    const end = value => { G.setScene(prev); resolve(value); };
    const cycleAct = () => { act = act % 3 + 1; };
    function choose(i) {
      if (i === selectableIds.length) {
        if (squad.size) end([...squad]);
        else message = '请至少选择一名角色。';
        return;
      }
      const cid = selectableIds[i];
      if (!trial) { M.practiceAct = act; end(cid); return; }
      message = '';
      if (squad.has(cid)) squad.delete(cid);
      else if (squad.size < MAX_PARTY) squad.add(cid);
      else message = '队伍已满，请先取消一位伙伴。';
    }
    G.setScene({
      name: 'title',
      enter() { document.body.classList.add('p4-mode-select'); },
      leave() { document.body.classList.remove('p4-mode-select'); },
      update() {
        const I = G.input, tap = I.tap;
        if (I.hit('pause') || (tap && tap.x >= 542 && tap.y < 42)) { end(null); return; }
        if (tap) {
          if (!trial && tap.x >= 404 && tap.x < 542 && tap.y < 42) { cycleAct(); return; }
          if (trial && tap.x >= 452 && tap.y >= 288 && tap.y < 345) { choose(selectableIds.length); return; }
          const i = selectableIds.findIndex((id, j) => {
            const { x, y, w, h } = tile(j);
            return tap.x >= x && tap.x < x + w && tap.y >= y && tap.y < y + h;
          });
          if (i >= 0) { cursor = i; choose(i); }
          return;
        }
        const length = selectableIds.length + (trial ? 1 : 0);
        if (!trial && I.hit('technique')) cycleAct();
        const d = I.hit('right') ? 1 : I.hit('left') ? -1 : I.hit('down') || I.hit('up') ? 4 : 0;
        if (d) cursor = (cursor + d + length) % length;
        if (I.okHit()) choose(cursor);
      },
      drawUI(g) {
        fill(g, 0, 0, 640, 360, '#21182d');
        text(g, trial ? TITLE + '　编队' : '替身训练场', 18, 18, '#ffe3a3', true);
        text(g, '返回', 567, 21);
        if (!trial) text(g, 'I 康一 ACT' + act, 410, 21, '#9bddba');
        available.forEach(([cid, name, , accent], i) => {
          const { x, y, w, h } = tile(i), active = trial && squad.has(cid);
          fill(g, x, y, w, h, cursor === i ? accent : '#6e5a7c');
          fill(g, x + 1, y + 1, w - 2, h - 2, active ? '#47354d' : '#302338');
          const kit = actorKit(cid, act), standId = kit.standId || cid, atlas = G.atlas(standId);
          // 替身选人卡固定展示待机首帧，避免沿用出拳或战斗 pose。
          const pose = atlas.has('idle') ? 'idle' : atlas.has('pose') ? 'pose' : atlas._first;
          atlas.draw(g, pose, 0, x + 78, y + 64, { scale: 1.3 });
          text(g, name, x + 10, y + 63, '#fff0d9', true);
          text(g, standName(cid, act), x + 10, y + 86, accent);
          if (active) {
            const order = [...squad].indexOf(cid);
            text(g, order === 0 ? '首发' : '候补 ' + order, x + 91, y + 8, accent);
          }
        });
        if (trial) {
          fill(g, 454, 288, 168, 56, cursor === selectableIds.length ? '#a86f97' : '#49314b');
          text(g, '开始试炼', 502, 307, '#ffe3a3', true);
          text(g, message || '已选 ' + squad.size + ' / ' + MAX_PARTY + ' 人', 18, 307);
        } else {
          const kit = actorKit(selectableIds[cursor], act);
          text(g, 'J 出招　' + (kit.technique ? 'I ' + kit.technique.name + '　' : '') +
            (kit.special ? 'U ' + kit.special.name : ''), 18, 304, '#ffe3a3', true);
        }
        text(g, G.touch?.on ? '点按角色' : '方向键　 Enter 确认　 Esc 返回', 18, 333, '#c9b9cd');
      },
    });
  });
  function bomb(c, x, y, damage = 19) {
    c.hazard({ owner: c.boss, side: 'enemy', shape: 'ellipse', x, y, rx: 28, ry: 10,
      warn: .85, dur: .18, once: true, dmg: damage, push: 14, sfx: 'explosion', fxActive: 'explosion' });
  }
  function dart(c, e, p, turret) {
    const target = { x: p.x, y: p.y }, ang = Math.atan2(target.y - e.y, target.x - e.x);
    return c.hazard({ owner: e, side: 'enemy', shape: 'ellipse', x: target.x, y: target.y, rx: 14, ry: 7,
      warn: .58, dur: .08, dmg: 0, once: true, onActive: () => {
        const origin = { x: e.x, y: e.y, z: 14 };
        if (turret) turret.fired = { at: c.t, origin };
        c.shoot(e, { kind: 'dart', speed: 230, life: 2, dmg: 21, reflect: false,
          ang, hitR: [3, 6, 20], colour: '#cc79c2' }, origin);
      } });
  }
  function cast(c, e, p, stage) {
    if (stage.pattern === 'dart') {
      const shot = c.data.rattTurret = {};
      shot.cue = dart(c, e, p, shot);
      return;
    }
    if (stage.pattern === 'heat') {
      const x = c.data.heat.x, y = c.data.heat.y;
      bomb(c, x, y, 25);
      if (Math.hypot(e.x - x, e.y - y) < 44) {
        G.combat.hit(p, e, { slot: 'special', dmg: 90, guard: 'none', push: 0 });
        e.stunT = 1.5;
      }
      c.data.heat = { x: p.x, y: p.y }; return;
    }
    if (stage.pattern === 'swarm' || stage.pattern === 'back') {
      const side = stage.pattern === 'back' ? -p.facing : e.facing;
      G.standTrialFx.cast(c, e, stage.pattern === 'swarm' ? 'harvest' : 'cheaptrick', {
        x: G.clamp(p.x + side * 18, c.spec.arena[0] + 14, c.spec.arena[1] - 14), y: p.y,
        facing: e.facing, strong: (c.data.cycle + 1) % 4 === 0,
      }); return;
    }
    if (stage.pattern === 'lock') {
      const lock = c.data.trialLock = {};
      lock.cue = c.hazard({ owner: e, side: 'enemy', shape: 'ellipse', x: p.x, y: p.y, rx: 20, ry: 10,
        warn: .73, dur: .15, dmg: 12, root: .65, once: true, sfx: 'clang',
        onHit(_hazard, target, result) {
          if (result.dmg && !result.guard) lock.attach = { target, at: c.t };
        } });
      return;
    }
    if (stage.pattern === 'bomb' && c.data.cycle % 3 === 2) { bomb(c, p.x, p.y); return; }
    if (stage.pattern === 'final' && e.phaseI && c.data.cycle % 3 === 2) {
      dart(c, e, p); if (e.phaseI === 2) bomb(c, p.x, p.y, 23);
      return;
    }
    const id = stage.moves[c.data.cycle % stage.moves.length], move = G.MOVES[id];
    const atlas = e.atlasFor(move.body);
    // 极恶中队的弹道原本由士兵、坦克执行；试炼改由形兆本体出招，身体姿势用现有指挥帧。
    G.AI.tele(e, atlas.has(move.body) ? id : { ...move, body: atlas.has('cmd') ? 'cmd' : atlas._first });
  }
  function enemy(stage) {
    const source = G.KITS[stage.kit] || {};
    const standId = stage.stand && G.D.stands[stage.stand] ? stage.stand : source.standId || null;
    return {
      id: 'trial_enemy', cid: stage.cid, name: stage.name, hp: stage.hp, boss: true, armor: true,
      x: 235, y: 157, minHp: 0, phases: stage.pattern === 'final' ? [{ at: .7 }, { at: .35 }] : [],
      kit: { hp: stage.hp, standId, speed: Math.min(63, source.speed || 42), koStyle: 'fade',
        moves: stage.moves, brain(e, dt, c) {
          if (!dt || e.atk || e.tele || e.rootT > 0 || e.stunT > 0) return true;
          const p = c.player, ranged = ['ranged', 'dart', 'lock'].includes(stage.pattern);
          const goal = stage.pattern === 'heat' ? c.data.heat : p;
          G.AI.approach(e, goal || p, ranged ? 78 : stage.pattern === 'heat' ? 4 : 23, dt);
          if (c.t < c.data.next || Math.abs(e.y - p.y) > 28) return true;
          e.facing = p.x >= e.x ? 1 : -1;
          cast(c, e, p, stage);
          c.data.cycle++; c.data.next = c.t + Math.max(1.35, 2.5 - .3 * e.phaseI);
          return true;
        },
      },
    };
  }
  function watchDown(c) {
    const run = M.run;
    for (const id of run.alive.slice()) {
      const a = G.party.get(id);
      if (!a || a.hp > 0) continue;
      run.downs++;
      run.alive = run.alive.filter(cid => cid !== id);
      G.party.remove(id, { drop: true, stay: true });
      c.swap = run.alive.length > 1;
      a.stand?.hide();
      if (a !== c.player) a.remove = true;
      else { a.state = 'down'; a.play('down'); }
      G.ui.hint(hero(id)[1] + '　倒下了。', 2);
    }
    if (!run.alive.length) c.fail('全队倒下了。');
  }
  const hints = {
    heat: '红圈是爆炸范围。把它引向热源，再离开红圈。',
    back: '留意身后预警，闪开后转身反击。',
    final: '留意触爆和空气弹的落点，等预警消失再贴近。',
    dart: '横向离开准星，再追上老鼠。',
  };
  // 触屏右上角有全屏和暂停按钮，训练栏的绘制与命中一起左移，避免复位被遮挡。
  const practiceControls = () => G.touch?.on ? { swap: 250, target: 350, reset: 450, end: G.touch.safe.sys - 8 } :
    { swap: 327, target: 422, reset: 530, end: 640 };
  async function defeat(number, name) {
    const ads = G.ads;
    let supported = false;
    try { supported = !!(await ads?.supported?.()); } catch (_) { /* 广告不可用时仍可正常重开 */ }
    const choices = supported ? ['restart', 'revive', 'squad', 'title'] : ['restart', 'squad', 'title'];
    const labels = { restart: '重新开始', revive: '看广告·全员复活', squad: '重新编队', title: '回到标题' };
    for (;;) {
      const index = await G.ui.openMenu('全队倒下了', choices.map(choice => labels[choice]),
        { idx: choices.length - 1, escIndex: choices.length - 1, note: '止步第 ' + number + ' 关　' + name });
      if (choices[index] !== 'revive') return choices[index];
      let result;
      try { result = await ads.watch('trial_revive'); } catch (_) { /* 失败提示后返回试炼菜单 */ }
      if (result?.success === true) return 'revive';
      await G.ui.notice({ text: '本次广告未完成，队伍未复活。' });
    }
  }
  function drawRattTrial(g, ctx) {
    const shot = ctx.data.rattTurret, rat = ctx.boss;
    if (!shot) return;
    const { cue, fired } = shot;
    const age = fired ? .5 + ctx.t - fired.at : cue.t / cue.warn * .5;
    if (age > .86 || !fired && cue.dead) return;
    const origin = fired?.origin || { x: rat.x, y: rat.y, z: 14 };
    const muzzle = G.cam.w2u(origin.x, origin.y, origin.z);
    const aim = G.cam.w2u(cue.x, cue.y, 14);
    G.P4CH5.drawRattTurret(g, muzzle, aim, age);
  }
  function drawLockTrial(g, ctx) {
    const lock = ctx.data.trialLock;
    if (!lock) return;
    if (lock.attach) {
      const { target, at } = lock.attach, age = ctx.t - at;
      if (target.remove || target.dead || !target.visible || age >= .93) return;
      const frame = age < .08 ? 1 : age < .17 ? 2 : age < .65 ? 0 : 3 + Math.floor((age - .65) / .07);
      const p = G.cam.w2u(target.x, target.y, target.z + 7);
      G.ui.sheet(g, 'lock_s', frame, p.x, p.y, 2);
      return;
    }
    const { cue } = lock;
    if (cue.dead) return;
    const t = G.clamp(cue.t / cue.warn, 0, 1);
    const p = G.cam.w2u(cue.x, cue.y, 7 + Math.sin(t * Math.PI / 2) * 6);
    G.ui.sheet(g, 'lock_s', 1, p.x, p.y, 2, { alpha: .22 + .46 * t });
  }
  const trialArt = { dart: drawRattTrial, lock: drawLockTrial, tower: (g, c) => G.P4CH10.drawTowerAttack(g, c) };
  M.play = async (S, squad) => {
    const original = [...new Set(squad)].filter(cid => ids.includes(cid)).slice(0, MAX_PARTY);
    if (!original.length) return 'squad';
    const run = M.run = { alive: [...original], stage: 0, downs: 0 };
    const id = G.runId, record = read();
    record.starts++; G.store.set(KEY, record);
    let lead = original[0], elapsed = 0, retrying = false;
    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i], number = run.stage = i + 1;
      if (i && !retrying) await G.ui.notice({ title: '第 ' + i + ' 关完成', text: '存活队员已恢复体力。\n下一关　' + stage.name });
      retrying = false;
      if (id !== G.runId) return;
      if (number > record.farthest) { record.farthest = number; G.store.set(KEY, record); }
      G.flags = {};
      S.party(run.alive, { leader: lead });
      for (const cid of run.alive) setKit(G.party.get(cid));
      const def = G.STAGES[stage.map];
      const map = { ...def, id: 'trial_' + stage.map, x0: 0, x1: Math.min(def.x1, 440),
        yMin: 145, yMax: 173, props: [], npcs: [], hotspots: [], triggers: [], obstacles: [] };
      await S.setStage(map, { x: 115, y: 157, facing: 1, music: 'battle' });
      if (id !== G.runId) return;
      const start = G.clk.world, boss = enemy(stage);
      let overlay = null;
      try {
        await S.fight({ id: stage.id, trial: true, lead, swap: run.alive.length > 1,
          singleActive: true, allies: [], bench: 'hide', arena: [10, map.x1 - 10], losable: true,
          finish: 'fade', coverage: false, dmgScale: Math.min(1.6, 1 + .02 * i), waves: [[boss]],
          energy: { start: 35 },
          onWave(_, _index, _actors, _attempt, c) {
            Object.assign(c.data, { next: 1.2, cycle: 0, heat: { x: 148, y: 160 },
              addBomb: (x, y) => bomb(c, x, y) });
            const drawAttack = trialArt[stage.pattern];
            if (drawAttack) {
              overlay?.close();
              overlay = P.overlay(g => {
                if (G.world.fight === c && c.boss && !c.boss.dead) drawAttack(g, c);
              });
            }
            G.ui.hint(hints[stage.pattern] || '第 ' + number + ' 关　' + stage.name, 3);
          },
          onPhase(_s, _boss, phase) {
            G.ui.hint(phase === 1 ? '猫草开始发射空气弹。' : '空气弹与触爆交替出现。', 3);
          },
          tick(c) { watchDown(c); },
        });
      } catch (e) {
        if (e.name !== 'TrialFailed') throw e;
        G.audio.cue('game_over_jingle');
        const result = await defeat(number, stage.name);
        if (result !== 'revive' || id !== G.runId) return result;
        elapsed += G.clk.world - start;
        run.alive = [...original]; lead = original[0]; retrying = true; i--;
        continue;
      } finally {
        overlay?.close();
      }
      lead = run.alive.includes(S.player.cid) ? S.player.cid : run.alive[0];
      elapsed += G.clk.world - start;
    }
    const seconds = Math.max(1, Math.round(elapsed));
    record.clears++; record.best = record.best ? Math.min(record.best, seconds) : seconds;
    G.store.set(KEY, record);
    await G.ui.notice({ title: TITLE + '　完成', text: stages.length + ' 场全胜　' + timeText(seconds) + '\n倒下 ' + run.downs + ' 人' });
    return 'title';
  };
  M.playPractice = async (S, cid) => {
    const run = G.runId, row = hero(cid);
    if (!row) return;
    M.practice = cid;
    const allyId = cid === 'okuyasu' || cid === G.P4CH10.cid.yuya() ? MAIN : 'okuyasu';
    const act = M.practiceAct || 1;
    S.party([cid, allyId], { leader: cid });
    setKit(G.party.get(cid), act); setKit(G.party.get(allyId));
    await S.setStage(G.p4Stage.base('p4_practice', 'morioh_road', 320, { yMin: 145, yMax: 174 }),
      { x: 128, y: 160, facing: 1, music: 'battle', fade: false });
    if (run !== G.runId) return;
    const panel = P.overlay((g) => {
      const c = G.world.fight;
      if (!c?.spec.practice) return;
      const controls = practiceControls();
      fill(g, 0, 0, 640, 39, '#21182d');
      text(g, row[1], 16, 7, '#fff0d9', true);
      text(g, standName(cid, act), 149, 12, row[3]);
      text(g, 'Q 换人', controls.swap + 11, 13);
      text(g, c.data.moving ? 'T 对练中' : 'T 固定靶', controls.target + 13, 13);
      text(g, 'R 复位', controls.reset + 12, 13);
      fill(g, 0, 321, 640, 39, '#21182d');
      const kit = actorKit(cid, act), a = G.party.get(allyId);
      text(g, 'J 普攻　 ' + (kit.technique ? 'I ' + kit.technique.name + '　 ' : '') +
        (kit.special ? 'U ' + kit.special.name + '　 ' : '') + 'K 闪避　L 格挡', 15, 331);
      text(g, '陪练 ' + Math.ceil(a.hp) + ' / ' + a.maxHp + '　命中 ' + (c.data.hits || 0), 402, 331, row[3]);
    });
    try {
      await S.fight({
        id: 'p4_training', practice: cid, lead: cid, arena: [10, 310], playerMinHp: 1,
        losable: false, energy: { start: 100 }, coverage: false,
        waves: [[{ cid: 'tamami', id: 'practice_target', name: '训练对手', boss: true,
          hp: 430, minHp: 1, x: 155, y: 160, armor: true, kit: { speed: 38, moves: [], brain(e, dt, c) {
            if (!c.data.moving || e.atk || e.tele) return true;
            const trap = c.data.traps?.[0];
            G.AI.approach(e, trap || c.player, trap ? 4 : 26, dt);
            if (c.t >= c.data.next) { c.data.next = c.t + 2.7; G.AI.tele(e, 'BOSS_BURST'); }
            return true;
          } } }]],
        onWave(_s, _i, _actors, _attempt, c) {
          const ally = G.party.get(allyId);
          Object.assign(ally, { team: 'npc', x: 108, y: 169, hp: Math.ceil(ally.maxHp * .4), minHp: 1, visible: true, follow: null });
          // NPC 陪练不主动干扰进攻，但可以作为疯狂钻石的治疗对象。
          const original = c.allies.bind(c);
          c.allies = () => [...original(), ally];
          Object.assign(c.data, { moving: false, next: 2, hits: 0 });
          c.on('hit', ({ att, t }) => { if (att === c.player && t === c.boss) c.data.hits++; });
        },
        tick(c) {
          const I = G.input, tap = I.tap, controls = practiceControls(), top = tap && tap.y < 39 && tap.x < controls.end;
          if (I.hit('practiceReset') || top && tap.x >= controls.reset) { queueMicrotask(() => G.startPractice(cid)); return; }
          if (I.hit('swap') || top && tap.x >= controls.swap && tap.x < controls.target) { queueMicrotask(() => G.openPractice(cid)); return; }
          if (I.hit('practiceTarget') || top && tap.x >= controls.target && tap.x < controls.reset) {
            c.data.moving = !c.data.moving; c.data.next = c.t + 1;
          }
          c.player.energy = 100;
          if (cid === 'koichi' && act === 2) G.P4CH3.tickPracticeTraps(c);
          if (c.boss.hp <= 1 && !c.data.refill) c.data.refill = c.t + 1;
          if (c.data.refill && c.t >= c.data.refill) { c.boss.hp = c.boss.maxHp; c.data.refill = null; }
        },
      });
    } finally { panel.close(); }
  };
})();
