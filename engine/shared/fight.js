// 战斗生命周期、波次、检查点、放水与结算（七部共用）
'use strict';
(function () {
  const G = window.G, W = G.world, S = G.S;
  const PART = Number(typeof document !== 'undefined' && document.documentElement?.dataset?.part) || 3;
  const alive = a => a && !a.remove && !a.dead && a.hp > 0;
  const actor = id => typeof id === 'object' ? id : S.actor(id);
  const names = a => (G.D.heroes && G.D.heroes[a.cid] && G.D.heroes[a.cid].name) || a.name || a.cid;

  S.fight = async function fight(raw) {
    const spec = Object.assign({ arena: [W.stage.x0, W.stage.x1], waves: [], energy: { start: 0 }, playerMinHp: 0, warnTier: 1, dmgScale: 1, coverage: true }, raw);
    if (!spec.id) throw new Error('战斗必须有 id');
    spec.losable = spec.losable == null ? spec.playerMinHp === 0 : spec.losable;
    spec.kitOverride = Object.assign({}, spec.kitOverride);
    if (spec.onSpecial) spec.kitOverride[spec.lead] = Object.assign({}, spec.kitOverride[spec.lead], { special: { need: 100, run: spec.onSpecial } });
    const fightStart = G.clk.ui; let attemptStart = fightStart;
    const run = G.runId, active = () => run === G.runId && W.fight === c;
    const guard = async p => { try { await Promise.race([Promise.resolve(p), G.until(() => !active())]); return active(); } catch (e) { if (G.cancelled(e)) return false; throw e; } };
    const members = (G.party.members || []).slice();
    const stateKeys = ['team', 'visible', 'follow', 'followSlot', 'minHp', 'speed', 'atkSpeed', 'dmgOut', 'dmgIn', 'scale', 'alpha', 'z', 'frozen', 'hold', 'untargetable', 'hidden', 'controlReverseUntil', 'x', 'y'];
    const capture = a => ({ a, values: Object.fromEntries(stateKeys.map(k => [k, a[k]])) });
    if (PART === 3) for (const a of [W.player, spec.lead && G.party.get(spec.lead)]) if (a) { a.hold = false; a.frozen = null; }
    const saved = members.map(capture);
    const previous = { combat: W.combat, free: W.free, x0: W.stage.x0, x1: W.stage.x1, locked: G.party.locked };
    const managed = [], listeners = new Map(), defaults = new Map();
    let attempt = 0, assist = false, assistLevel = 0, adRevived = false, outcome = null, checkpoint = null, phaseBusy = false, storyWas = false;
    let eventDone = new Set(), hazardTicks = [], reinforceT = 0, reinforceN = 0, hurt = false, parry = 0;

    const c = {
      spec, id: spec.id, attempt, assist, assistLevel: 0, wave: 0, swap: !!spec.swap, lockMsg: spec.lockMsg, storyU: false, data: {},
      get t() { return W.fightT; }, get player() { return W.player; }, get boss() { return this.enemies().find(a => a.boss && alive(a)) || this.enemies().find(a => a.boss) || null; },
      enemies() { return W.stage.actors.filter(a => a.team === 'enemy' && !a.remove && (managed.includes(a) || managed.includes(a._cloneOf))); },
      allies() { return W.stage.actors.filter(a => a === W.player || a.team === 'ally' || a.vip); },
      objects() { return W.stage.actors.filter(a => a.team === 'object' && !a.remove); },
      gauge: null, hazard: o => G.combat.hazard(o), shoot: (owner, shot, o) => G.combat.shoot(owner, shot, o),
      spawn(e) {
        const cid = e.cid || e.actor || e.id, k = typeof e.kit === 'string' ? G.KITS[e.kit] : e.kit;
        const x = e.x == null ? (e.side === 'left' ? spec.arena[0] + 20 : spec.arena[1] - 24) : e.x, y = e.y == null ? W.player.y : e.y;
        let a = e._obj;
        if (!a) {
          a = e._obj = (e.actor && actor(e.actor)) || new G.Actor(cid, x, y, Object.assign({}, e, { kit: k, team: e.team || 'enemy' }));
          if (k) { a.kit = k; a.moves = k.moves || []; a.brain = k.brain || null; }
          for (const key of ['boss', 'name', 'poiseMax', 'speed', 'bodyW', 'fly', 'pivotMode', 'onHitBy', 'dmgMul', 'armor', 'koStyle', 'brain']) if (e[key] != null) a[key] = e[key];
          if (e.pivot) a.pivotMode = e.pivot;
          a.team = e.team || 'enemy'; if (e.hp != null) a.maxHp = e.hp;
          defaults.set(a, { speed: a.speed, atkSpeed: a.atkSpeed, minHp: a.minHp, skin: a.skin, koStyle: a.koStyle, dmgIn: a.dmgIn, dmgOut: a.dmgOut, hold: a.hold, frozen: a.frozen, alpha: a.alpha });
        }
        if (!W.stage.actors.includes(a)) W.stage.actors.push(a);
        if (!managed.includes(a)) managed.push(a);
        const def = defaults.get(a); G.combat.resetActor(a); if (def) Object.assign(a, def);
        a.x = x; a.y = y; a.z = e.z || 0; a.hold = e.hold == null ? a.hold : !!e.hold; a.visible = true; a.untargetable = !!e.untargetable;
        a.phaseI = 0; a.patternI = 0; a.moveCd = {}; a.cool = .6; a._koDone = false; a._finishing = null; a._phaseDone = new Set(); a._enemySpec = e; a.phases = e.phases || [];
        if (spec.finish) a.koStyle = spec.finish; if (e.minHp != null) a.minHp = e.minHp; if (a.stand) a.stand.summon({ instant: true });
        return a;
      },
      setLead(cid) { return G.party.setLeader(cid, { force: true, silent: true }); },
      fillEnergy(a) { G.combat.gainEnergy(actor(a || W.player), 100, 'story'); },
      step(i) { if (G.hud.steps) G.hud.steps.done = Math.max(G.hud.steps.done || 0, i); this.emit('step', { i }); },
      on(type, fn) { if (!listeners.has(type)) listeners.set(type, new Set()); listeners.get(type).add(fn); return () => listeners.get(type) && listeners.get(type).delete(fn); },
      emit(type, data) { for (const fn of listeners.get(type) || []) fn(data, this); if (!spec.trial && !spec.practice) G.p4Ach?.combatEvent(type, data); },
      end() { outcome = 'win'; },
      fail(text) { this.failText = text; outcome = 'lose'; }
    };

    W.fight = c; W.combat = false; W.free = false; W.stage.x0 = spec.arena[0]; W.stage.x1 = spec.arena[1]; G.party.locked = !spec.swap;
    if (spec.lead) c.setLead(spec.lead);
    if (!saved.some(s => s.a === W.player)) saved.push(capture(W.player));
    const initialPlayer = W.player;
    G.dbg.resetCounts();

    function prepareParty() {
      for (const s of saved) Object.assign(s.a, s.values);
      if (spec.lead) c.setLead(spec.lead);
      if (!members.includes(initialPlayer)) {
        W.player = initialPlayer; G.combat.resetActor(initialPlayer);
        Object.assign(initialPlayer, saved.find(s => s.a === initialPlayer).values);
        initialPlayer.energy = spec.energy.start || 0; initialPlayer.minHp = spec.playerMinHp;
      }
      const allied = new Set(spec.allies || []), bench = typeof spec.bench === 'object' ? spec.bench : { mode: spec.bench || 'stay' };
      for (const a of members) {
        a.follow = null; a.team = a === W.player ? 'player' : allied.has(a.cid) ? 'ally' : 'npc';
        a.visible = a.team !== 'npc' || bench.mode !== 'hide';
        const at = bench.at && bench.at[a.cid]; if (at) { a.x = at[0]; a.y = at[1]; }
        if (a.team !== 'npc' || spec.singleActive) {
          G.combat.resetActor(a); a.energy = spec.energy.start || 0; a.minHp = a === W.player ? spec.playerMinHp : 0;
          if (a.team !== 'npc' && a.stand) a.stand.summon({ instant: true });
        }
      }
      if (spec.singleActive) G.party.rebuildFollow();
      for (const id of [spec.vip, ...(spec.vips || [])].filter(Boolean)) {
        const v = actor(id); if (v) { v.vip = true; v.team = 'npc'; v.hp = spec.vipHp || v.maxHp; v.dead = false; v.remove = false; v.state = 'idle'; }
      }
    }

    function setupHud() {
      G.hud.reset(); G.hud.on = true;
      if (spec.steps) G.hud.steps = Object.assign({ done: 0 }, spec.steps);
      if (spec.timer || spec.survive) { const timer = spec.timer || {}; G.hud.timer = { label: timer.label || '坚持', until: timer.until || spec.survive, t: 0, left: timer.until || spec.survive }; }
      if (spec.gauge) { const q = Object.assign({ max: 100 }, spec.gauge); q.value = q.value == null ? q.max : q.value; q.add = n => { q.value = G.clamp(q.value + n, 0, q.max); }; c.gauge = q; G.hud.gauge = q; }
    }

    function resetAttempt() {
      G.combatStatus?.begin(c);
      attemptStart = G.clk.ui; listeners.clear(); outcome = null; c.attempt = attempt; c.assist = assist; c.assistLevel = assistLevel; c.storyU = false; storyWas = false;
      eventDone = new Set(); hazardTicks = (spec.hazards || []).map(() => 0); reinforceT = 0; reinforceN = 0; phaseBusy = false;
      (spec.skills || G.P5)?.finishSkills?.(c); c.data = {};
      hurt = false; parry = 0;
      // 只有第一、二、五、六、七部（p5_achievements.js）提供 battleWon；第三部使用 G.EXTRA.won → G.ach.emit
      if (G.ach && G.ach.enabled && typeof G.ach.battleWon === 'function') { c.on('hurt', () => { hurt = true; }); c.on('parry', ev => { if (ev.who === W.player) parry++; }); }
      W.fightT = 0; W.shots = []; W.hazards = []; W.slow = 1; W.cine = null; if (W._cines) W._cines.length = 0; G.time.clear(); G.fx.killTag('fight');
      for (const a of managed) { a.remove = true; if (a.stand) a.stand.hide(); }
      prepareParty(); setupHud();
      if (checkpoint) { W.player.x = checkpoint.px; W.player.y = checkpoint.py; W.player.energy = checkpoint.energy; }
      if (adRevived) { adRevived = false; G.combat.gainEnergy(W.player, 100, 'story'); }
      if (G.EXTRA && G.EXTRA.track) G.EXTRA.track(c);
    }

    async function paused(fn, by) {
      if (!active()) return; const tok = G.enterCine ? G.enterCine(W, { by: by || 'fight-event' }) : (W.cine = { by: by || 'fight-event' });
      if (PART === 4) for (const a of W.stage.actors) G.combat.stopRush?.(a);
      try { await guard(fn()); } finally { if (active()) { if (G.leaveCine) G.leaveCine(W, tok); else if (W.cine === tok) W.cine = null; } }
    }

    async function phase(e, i, q) {
      if (phaseBusy || !active()) return; phaseBusy = true; e._phaseDone.add(i); e.atk = null; e.tele = null; e.mem.dash = null; e.state = 'idle'; e.stateT = 0; e.iframe = 999;
      try {
        await paused(async () => {
          G.post.impact('invert', 2 / 60, { force: true });
          if (q.run) await guard(q.run(S, e, c)); if (!active()) return;
          Object.assign(e, q.set || {}); e.phaseI = i + 1; c.emit('phase', { e, index: e.phaseI, boss: e, i: e.phaseI });
          if (spec.onPhase) await guard(spec.onPhase(S, e, e.phaseI, attempt, c));
        }, 'phase');
        if (active() && spec.checkpoint && q.checkpoint) checkpoint = { wave: c.wave, boss: e, i, hp: q.at == null ? e.hp : e.maxHp * q.at, energy: W.player.energy, px: W.player.x, py: W.player.y };
      } finally { if (active()) e.iframe = 0; phaseBusy = false; }
    }

    const tick = dt => {
      if (!active()) return true; if (!W.combat || W.cine || phaseBusy || outcome) return false;
      G.battleScore?.update(c);
      const held = (spec.skills || G.P5)?.skillTick?.(c, dt);
      if (spec.tick && (!held || spec.practice || spec.trial)) spec.tick(c, dt, held);
      if (W.player.hp <= 0 && spec.losable || spec.vip && actor(spec.vip) && actor(spec.vip).hp <= 0 || spec.failWhen && spec.failWhen(c)) { c.fail(); return false; }
      if (spec.endWhen && spec.endWhen(c) || spec.survive && c.t >= spec.survive) { c.end(); return false; }
      if (G.hud.timer) { G.hud.timer.t = c.t; G.hud.timer.left = Math.max(0, G.hud.timer.until - c.t); }
      if (c.gauge) { const q = c.gauge, old = q.value; q.add((q.rate ? q.rate(c) : 0) * dt); if (q.value <= 0 && old > 0) { if (q.onEmpty === 'lose') c.fail(); else if (typeof q.onEmpty === 'function') q.onEmpty(c); } if (q.value >= q.max && old < q.max && q.onFull) q.onFull(c); }
      const special = G.combat.kitOf(W.player).special, story = spec.kitOverride[W.player.cid] && spec.kitOverride[W.player.cid].special;
      c.storyU = !!(story && (!special.window || special.window(c)));
      if (c.storyU && !storyWas) { if (!spec.p5Boss) G.ui.hint(story.prompt || '按 U！'); G.uifx.sfx('U!', W.player); }
      storyWas = c.storyU;
      for (let i = 0; i < (spec.events || []).length; i++) { const e = spec.events[i]; if (!eventDone.has(i) && e.when(c.t, c)) { eventDone.add(i); paused(() => e.run(S, c.enemies(), attempt, c)).catch(G.cancelIgnore); break; } }
      for (const e of c.enemies()) if (alive(e)) for (let i = 0; i < (e.phases || []).length; i++) { const q = e.phases[i]; if (!e._phaseDone.has(i) && (q.when ? q.when(e, c) : e.hp / e.maxHp <= q.at)) { phase(e, i, q).catch(G.cancelIgnore); return false; } }
      (spec.hazards || []).forEach((q, i) => { hazardTicks[i] += dt; if (hazardTicks[i] >= q.every) { hazardTicks[i] -= q.every; const h = q.make(c, Math.floor(c.t / q.every)); if (h) c.hazard(h); } });
      if (spec.reinforce) { const r = spec.reinforce; reinforceT += dt; if (reinforceT >= r.every && c.enemies().filter(alive).length < (r.max || 5)) { reinforceT = 0; const e = r.make(reinforceN++, c); if (e) c.spawn(e); } }
      G.hud.boss = c.boss; return false;
    };
    W.ticks.push(tick);

    async function failed() {
      if (G.TRIAL && G.TRIAL.active) return false;
      W.combat = false; W.cine = { by: 'failure' }; G.slowAll(.3, .5); await guard(G.wait(.5, 'ui')); if (!active()) return false;
      W.player.state = 'down'; W.player.play('down'); G.post.filter('sepia', 1, { dur: .6 }); G.audio.cue('game_over_jingle');
      if (G.ui.notice) await guard(G.ui.notice({ text: c.failText || names(W.player) + '倒下了……', minT: 1.2, auto: true })); else await guard(G.wait(1.2, 'ui'));
      if (!active()) return false;
      const adGuard = async p => { try { return await Promise.race([p, G.until(() => !active()).then(() => null)]); } finally { if (!active() && G.ads && G.ads.cancel) G.ads.cancel(); } };
      const p6Revive = PART === 6 || !!(window.JOJO_PART6 && window.JOJO_PART6.active);
      const arkAdFree = !!(window.__ArkSupport && typeof window.__ArkSupport.adFree === 'function' && window.__ArkSupport.adFree());
      let ad = false;
      if ((p6Revive || attempt + 1 >= G.combat.CFG.assistAfter) && !arkAdFree && G.ads && typeof G.ads.supported === 'function') {
        try { ad = !!(await adGuard(G.ads.supported())); } catch (_) { ad = false; }
        if (!active()) return false;
      }
      for (;;) {
        const opts = ['再来一次', '回到标题'];
        if (p6Revive && (ad || arkAdFree)) opts.push(arkAdFree ? '免广告·全员复活' : '看广告·全员复活');
        else if (attempt + 1 >= G.combat.CFG.assistAfter) opts.push(ad ? '看广告·放水再来' : '放水再来');
        let choice = 1;
        try { choice = await Promise.race([G.ui.openMenu(null, opts), G.until(() => !active()).then(() => 1)]); } catch (e) { if (!G.cancelled(e)) throw e; }
        if (!active() || choice === 1) return false;
        if (choice === 2) {
          if (p6Revive && (ad || arkAdFree)) {
            if (!arkAdFree) {
              let r; try { r = await adGuard(G.ads.watch('trial_revive')); } catch (_) { r = { success: false, reason: 'exception', technical: true }; }
              if (!active()) return false;
              if (!r || !r.success) {
                const msg = r && r.technical ? '本次广告未完成，队伍未复活。' : '广告没有看完，队伍未复活。';
                if (G.ui.notice) await guard(G.ui.notice({ text: msg, minT: 1.2, auto: true }));
                if (!active()) return false;
                continue;
              }
            }
            assist = true; assistLevel++; adRevived = true;
          } else if (ad) {
            let r; try { r = await adGuard(G.ads.watch('assist')); } catch (_) { r = { success: false, reason: 'exception', technical: true }; }
            if (!active()) return false;
            if (r && r.success) { assist = true; assistLevel++; }
            else if (r && r.technical) {
              assist = true; assistLevel++;
              if (G.ui.notice) await guard(G.ui.notice({ text: '广告暂时无法播放，本次免费放水', minT: 1.2, auto: true }));
              if (!active()) return false;
            } else {
              if (G.ui.notice) await guard(G.ui.notice({ text: '广告没有看完，没有放水', minT: 1.2, auto: true }));
              if (!active()) return false;
              continue;
            }
          } else { assist = true; assistLevel++; }
        }
        attempt++; G.post.filter('sepia', null); W.cine = null; if (W._cines) W._cines.length = 0; return true;
      }
    }

    let result = 'ended';
    try {
      while (active()) {
        resetAttempt(); if (attempt && spec.onRetry) await paused(() => spec.onRetry(S, attempt, c)); if (!active()) break;
        const opp = spec.waves[0]?.[0], ecid = opp?.cid || opp?.actor;
        if (!attempt && (spec.vs || spec.vsPortrait)) {
          const vsArg = (PART !== 3 && PART !== 4) || spec.vsPortrait
            ? { key: spec.vs, hero: W.player.cid, heroStand: W.player.standId, enemy: { cid: ecid, stand: opp?.kit?.standId, portrait: spec.vsPortrait, name: opp?.name }, attempt: 0 }
            : { key: spec.vs, hero: W.player.cid, enemy: ecid, attempt: 0 };
          await paused(() => G.uifx.vs(vsArg));
        }
        if (!active()) break; if (spec.vs) G.uifx.vsTag(spec.vs);
        let lost = false, autowinArmed = false;
        for (let wi = checkpoint ? checkpoint.wave : 0; wi < spec.waves.length && active(); wi++) {
          G.combatStatus?.begin(c);
          c.wave = wi; W.combat = false; const spawned = spec.waves[wi].map(e => c.spawn(e));
          if (checkpoint && wi === checkpoint.wave) { const e = checkpoint.boss; e.hp = checkpoint.hp; e.phaseI = checkpoint.i + 1; for (let i = 0; i <= checkpoint.i; i++) { e._phaseDone.add(i); Object.assign(e, e.phases[i].set || {}); } }
          if (spec.onWave) await paused(() => spec.onWave(S, wi, spawned, attempt, c)); if (!active()) break;
          W.combat = true; G.hud.boss = c.boss; G.battleScore?.update(c);
          if (!autowinArmed && G.dbg?.autowin?.has(spec.id)) { autowinArmed = true; c.autowin = true; G.defer(1.0, () => { if (active() && outcome == null) c.end(); }); }
          await guard(G.until(() => outcome || (!phaseBusy && !W.cine && !c.enemies().some(alive)))); if (!active()) break;
          if (outcome === 'lose') { lost = true; break; } if (outcome === 'win') break;
          const waveFinishes = spawned.map(e => e._finishing).filter(Boolean);
          if (waveFinishes.length) { await guard(Promise.all(waveFinishes)); if (!active()) break; }
          if (wi + 1 < spec.waves.length) {
            for (const e of spawned) if (!alive(e)) { e.remove = true; if (e.stand) e.stand.hide(); }
          }
        }
        if (!active()) break;
        if (!spec.waves.length) { W.combat = true; G.battleScore?.update(c); await guard(G.until(() => outcome)); if (!active()) break; lost = outcome === 'lose'; }
        if (lost) { if (spec.trial && PART !== 3) { result = 'failed'; break; } if (await failed()) continue; break; }
        const finishes = c.enemies().map(e => e._finishing).filter(Boolean); if (finishes.length) await guard(Promise.all(finishes)); if (!active()) break;
        result = 'win'; if (G.EXTRA && G.EXTRA.won) G.EXTRA.won(c, attempt, assist);
        if (typeof spec.after === 'function') await guard(spec.after(S, c.enemies(), attempt, c)); else if (spec.after) G.audio.music(spec.after, .5);
        break;
      }
    } finally {
      G.combatStatus?.end(c);
      if (active()) {
        (spec.skills || G.P5)?.finishSkills?.(c);
        W.combat = false; W.free = false;
        if (PART === 3) for (const a of W.stage.actors) G.combat.settleRush(a);
        else if (PART === 4) for (const a of W.stage.actors) G.combat.stopRush?.(a);
        W.free = previous.free; W.cine = null; if (W._cines) W._cines.length = 0; W.stage.x0 = previous.x0; W.stage.x1 = previous.x1; W.shots = []; W.hazards = []; W.slow = 1; G.time.clear();
        for (const a of managed) { if (a.stand) a.stand.recall({ instant: true }); if (a.mem?.buzz?.stop) a.mem.buzz.stop(.05); }
        for (const a of managed) if (a.team === 'object' || a.team === 'npc') a.remove = true;
        for (const s of saved) {
          if (PART === 3) G.combat.kitOf(s.a).onReset?.(s.a);
          for (const k of stateKeys) if (k !== 'x' && k !== 'y') s.a[k] = s.values[k];
          s.a.team = s.a === W.player ? 'player' : s.values.team;
          if (s.a.stand) { if (PART === 3) s.a.stand.skin = null; s.a.stand.recall(); }
        }
        G.party.locked = previous.locked; G.party.rebuildFollow?.(); G.uifx.vsTag(null); G.input.lockOk(.8); G.hud.reset(); G.ui.hints = []; G.battleScore?.finish(c); W.fight = null; G.post.filter('sepia', null);
      }
      listeners.clear(); const i = W.ticks.indexOf(tick); if (i >= 0) W.ticks.splice(i, 1);
    }
    if (result !== 'win') {
      if ((G.TRIAL && G.TRIAL.active) || (spec.trial && result === 'failed')) { const e = new Error(c.failText || '试炼失败'); e.name = 'TrialFailed'; throw e; }
      if (run === G.runId && G.goTitle) await G.goTitle();
      const e = new Error('战斗已经取消，剧情不能继续'); e.name = 'RunCancelled'; throw e;
    }
    if (run === G.runId && !spec.trial && !spec.practice) G.p4Ach?.fightWon(spec.id);
    // 第三部 G.ach 来自 engine/achievements.js，无 battleWon 方法；未守卫会在真实玩家赢下每场剧情战时报错崩溃
    if (!spec.trial && run === G.runId && G.ach && G.ach.enabled && typeof G.ach.battleWon === 'function') G.ach.battleWon(spec.id, { attempt, assist, hurt, parry, losable: spec.losable, freezes: c.data.freezes });
    if (!spec.trial && G.P5) (G.P5.battleResults ||= []).push({ id: spec.id, bossMaxHp: spec.p5MaxHp || raw.waves?.[0]?.[0]?.hp, seconds: G.clk.ui - attemptStart, totalSeconds: G.clk.ui - fightStart, retries: attempt, assist, hp: W.player.hp, result });
    return { result, attempts: attempt + 1 };
  };
})();
