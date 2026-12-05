// 黄金试炼使用各章战斗配置，编队、成绩和角色倒下状态独立于剧情。
'use strict';
(() => {
  const G = window.G, P = G.P5, T = P.trial = { run: null };
  const KEY = 'p5-trial', MAIN = 'giorno', MAX_PARTY = 3, TITLE = '黄金试炼';
  const roster = Object.keys(P.roster).filter(id => id !== 'requiem');
  const stages = [
    { stage: 'car_ch1', name: '布加拉提 · 缆车', phase: 1 },
    { stage: 'square_ch1', name: '布加拉提 · 广场', phase: 2 },
    ...Object.values(G.P5_EPISODES).flatMap(ep => ep.scenes.filter(s => s.fight).map(s =>
      ({ stage: s.id, name: s.fight.name, config: s.fight }))),
  ];
  const heroForm = id => id === MAIN && P.arrowFound() ? 'requiem' : id;
  const timeText = t => Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0');
  function stats() {
    const raw = G.store.get(KEY, null);
    const integer = n => Number.isSafeInteger(n) && n >= 0 ? n : 0;
    return raw?.v === 1 ?
      { v: 1, starts: integer(raw.starts), clears: integer(raw.clears), farthest: Math.min(stages.length, integer(raw.farthest)), best: integer(raw.best) } :
      { v: 1, starts: 0, clears: 0, farthest: 0, best: 0 };
  }
  T.unlocked = () => !!G.progress.clear;
  const rules = () => G.ui.notice({ title: TITLE + '　规则', text:
    '任选 1-3 人，同时只上场一人。按 Q 或触屏换人，候补保留体力和能量。\n过关后，存活队员恢复体力。全队倒下才结束。' });
  let rulesSeen = false;
  T.menu = async () => {
    if (!T.unlocked()) {
      await G.ui.notice({ title: TITLE, text: '通关终章后开放。' });
      return null;
    }
    if (!rulesSeen) { rulesSeen = true; await rules(); }
    for (;;) {
      const i = await G.ui.openMenu(TITLE, ['开始试炼', '规则', '最高纪录', '返回'], { escIndex: 3 });
      if (i === 3) return null;
      if (i === 1) { await rules(); continue; }
      if (i === 2) {
        const s = stats();
        await G.ui.notice({ title: TITLE + '　最高纪录', text: '最远 ' + s.farthest + ' / ' + stages.length +
          ' 关\n通关 ' + s.clears + ' 次\n最快 ' + (s.best ? timeText(s.best) : '—') });
        continue;
      }
      const squad = await T.select();
      if (squad) return squad;
    }
  };
  const fill = (g, x, y, w, h, color) => { g.fillStyle = color; g.fillRect(x, y, w, h); };
  const label = (g, s, x, y, color = '#fff3d5', large = false) =>
    (large ? G.f16 : G.f12).draw(g, s, x, y, color);
  const tile = i => ({ x: 18 + i % 4 * 153, y: 54 + Math.floor(i / 4) * 112, w: 145, h: 102 });
  T.select = () => new Promise(resolve => {
    const prev = G.scene, selected = new Set([MAIN, 'bucciarati']);
    let cursor = 0, message = '';
    const done = value => { G.setScene(prev); resolve(value); };
    const press = i => {
      if (i === roster.length) {
        if (selected.size) done([...selected]);
        else message = '请至少选择一名角色。';
        return;
      }
      const id = roster[i];
      message = '';
      if (selected.has(id)) selected.delete(id);
      else if (selected.size < MAX_PARTY) selected.add(id);
      else message = '队伍已满，请先取消一位伙伴。';
    };
    G.setScene({
      name: 'title',
      enter() { document.body.classList.add('p5-selection'); },
      leave() { document.body.classList.remove('p5-selection'); },
      update() {
        const I = G.input, tap = I.tap;
        if (I.hit('pause') || (tap && tap.x >= 542 && tap.y < 42)) { done(null); return; }
        if (tap) {
          if (tap.x >= 452 && tap.y >= 287 && tap.y < 345) { press(roster.length); return; }
          const i = roster.findIndex((id, j) => {
            const { x, y, w, h } = tile(j);
            return tap.x >= x && tap.x < x + w && tap.y >= y && tap.y < y + h;
          });
          if (i >= 0) { cursor = i; press(i); }
          return;
        }
        const steps = roster.length + 1;
        if (I.hit('left')) cursor = (cursor + steps - 1) % steps;
        if (I.hit('right')) cursor = (cursor + 1) % steps;
        if (I.hit('up') || I.hit('down')) cursor = (cursor + 4) % steps;
        if (I.okHit()) press(cursor);
      },
      drawUI(g) {
        fill(g, 0, 0, 640, 360, '#191423');
        label(g, TITLE + '　编队', 18, 21, '#ffe2a2', true);
        label(g, '返回', 574, 22);
        roster.forEach((id, i) => {
          const form = heroForm(id), [name, stand, , , color] = P.roster[form], { x, y, w, h } = tile(i);
          fill(g, x, y, w, h, cursor === i ? color : '#5c4d60');
          fill(g, x + 1, y + 1, w - 2, h - 2, selected.has(id) ? '#3b3044' : '#29212e');
          const atlas = G.atlas(G.KITS[form].standId);
          atlas.draw(g, 'pose', atlas.frameAt('pose', G.clk.ui), x + 77, y + 58, { scale: 1.12 });
          label(g, name, x + 10, y + 56, '#fff3d5', true);
          label(g, stand, x + 10, y + 78, color);
          const order = [...selected].indexOf(id);
          if (order >= 0) label(g, order === 0 ? '首发' : '候补 ' + order, x + 94, y + 9, color);
        });
        label(g, message || '已选 ' + selected.size + ' / ' + MAX_PARTY + ' 人', 18, 308);
        label(g, G.touch?.on ? '点按角色编队' : '方向键　 Enter 选择　 Esc 返回', 18, 332, '#c1afbd');
        fill(g, 455, 289, 167, 55, cursor === roster.length ? '#e0b762' : '#5d483a');
        fill(g, 457, 291, 163, 51, '#342638');
        label(g, '开始试炼', 504, 308, '#ffe2a2', true);
      },
    });
  });
  function watchDown(c) {
    const run = T.run;
    for (const id of run.alive.slice()) {
      const actor = G.party.get(id);
      if (!actor || actor.hp > 0) continue;
      run.downs++;
      run.alive = run.alive.filter(cid => cid !== id);
      G.party.remove(id, { drop: true, stay: true });
      c.swap = run.alive.length > 1;
      actor.stand?.hide();
      if (actor !== c.player) actor.remove = true;
      else { actor.state = 'down'; actor.play('down'); }
      G.ui.hint(P.roster[id][0] + '　倒下了。', 2);
    }
    if (!run.alive.length) c.fail('全队倒下了。');
  }
  function battleOptions(run, lead, index) {
    return {
      lead,
      wrap(spec) {
        const kitOverride = Object.fromEntries(run.alive.map(id => {
          const form = heroForm(id);
          return [id, { ...G.KITS[form], special: P.heroSpecial(id, G.KITS[form].standId) }];
        }));
        return {
          ...spec, lead, kitOverride, trial: true, losable: true, after: null, checkpoint: false, vs: null,
          swap: run.alive.length > 1, singleActive: true, allies: [], bench: 'hide',
          dmgScale: Math.min(1.6, 1 + .02 * index), finish: 'fade',
          onWave(S, wave, actors, attempt, c) {
            spec.onWave?.(S, wave, actors, attempt, c);
            for (const id of run.alive) {
              const actor = G.party.get(id);
              actor.dmgOut = P.output[heroForm(id)] || 1;
            }
            const reserve = new Map();
            let previous = c.player;
            c.on('swap', ({ who }) => {
              const a = c.data.tech;
              P.finishSkills(c, previous);
              if (a) {
                // 场上召唤物退场，个人技能计数与剩余冷却留给原来的角色。
                reserve.set(previous, {
                  ...a, rounds: [], clouds: [], marks: [], craters: [], salvos: [], raid: null, label: null,
                  pausedAt: c.t,
                });
              }
              const next = reserve.get(who);
              delete c.data.tech;
              if (next) {
                const pause = c.t - next.pausedAt;
                c.data.tech = { ...next, nextJ: next.nextJ + pause, nextI: next.nextI + pause,
                  trail: next.trail.map(point => ({ ...point, t: point.t + pause })) };
              }
              previous = who;
            });
          },
          tick(c, dt, held) { watchDown(c); if (!held && c.player.hp > 0) spec.tick?.(c, dt); },
        };
      },
    };
  }
  async function defeat(number, name) {
    const ads = G.ads;
    let supported = false;
    try { supported = !!(await ads?.supported?.()); } catch (_) { /* 平台广告不可用时仍可重开 */ }
    const choices = supported ? ['restart', 'revive', 'squad', 'title'] : ['restart', 'squad', 'title'];
    const labels = { restart: '重新开始', revive: '看广告·全员复活', squad: '重新编队', title: '回到标题' };
    for (;;) {
      const index = await G.ui.openMenu('全队倒下了', choices.map(choice => labels[choice]),
        { idx: choices.length - 1, escIndex: choices.length - 1, note: '止步第 ' + number + ' 关　' + name });
      if (choices[index] !== 'revive') return choices[index];
      let result;
      try { result = await ads.watch('trial_revive'); } catch (_) { /* 失败提示后返回本轮菜单 */ }
      if (result?.success === true) return 'revive';
      await G.ui.notice({ text: result?.reason === 'skipped' ? '广告没有看完，队伍未复活。' : '本次广告未完成，队伍未复活。' });
    }
  }
  T.play = async (S, squad) => {
    const original = [...new Set(squad)].filter(id => roster.includes(id)).slice(0, MAX_PARTY);
    if (!original.length) return 'squad';
    const run = T.run = { alive: [...original], stage: 0, downs: 0 };
    const originalRun = G.runId, result = stats();
    result.starts++; G.store.set(KEY, result);
    let lead = original[0], elapsed = 0, retrying = false;
    for (let i = 0; i < stages.length; i++) {
      const stage = stages[i], number = run.stage = i + 1;
      if (number > result.farthest) { result.farthest = number; G.store.set(KEY, result); }
      if (i && !retrying) await G.ui.notice({ title: '第 ' + i + ' 关完成', text: '存活队员已恢复体力。\n下一关　' + stage.name });
      retrying = false;
      if (originalRun !== G.runId) return;
      G.flags = {};
      S.party(run.alive, { leader: lead });
      for (const id of run.alive) {
        const actor = G.party.get(id), kit = G.KITS[heroForm(id)];
        actor.setStand(kit.standId);
        actor.maxHp = kit.hp; actor.hp = kit.hp; actor.dead = false; actor.remove = false; actor.alpha = 1;
      }
      await S.setStage(stage.stage, { x: 96, y: 160, facing: 1, music: 'battle' });
      if (originalRun !== G.runId) return;
      const options = battleOptions(run, lead, i), started = G.clk.world;
      try {
        if (stage.phase) await G.P5CH1.fight(S, stage.phase, options);
        else await P.campaignBattle(S, { ...stage.config }, stage.config.id, options);
      } catch (e) {
        if (e.name !== 'TrialFailed') throw e;
        G.audio.cue('game_over_jingle');
        const result = await defeat(number, stage.name);
        if (result !== 'revive' || originalRun !== G.runId) return result;
        elapsed += G.clk.world - started;
        run.alive = [...original]; lead = original[0]; retrying = true; i--;
        continue;
      }
      lead = run.alive.includes(S.player.cid) ? S.player.cid : run.alive[0];
      elapsed += G.clk.world - started;
    }
    const seconds = Math.max(1, Math.round(elapsed));
    result.clears++; result.best = result.best ? Math.min(result.best, seconds) : seconds;
    G.store.set(KEY, result);
    await G.ui.notice({ title: TITLE + '　完成', text: stages.length + ' 场全胜　用时 ' + timeText(seconds) +
      '\n倒下 ' + run.downs + ' 人' });
    return 'title';
  };
})();
