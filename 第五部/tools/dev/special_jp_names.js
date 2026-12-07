// 固定时钟走正式战斗入口，记录实际绘制文字，避免只检查翻译表。
'use strict';
(() => {
  const G = window.G;
  G.dbg.hold = true;
  const channel = new MessageChannel();
  const drawn = [];
  let inStrip = false;
  for (const name of ['drawCutUI', 'drawEnemyCut', 'drawSpecialName']) {
    if (!G.uifx[name]) continue;
    const original = G.uifx[name];
    G.uifx[name] = function (...args) {
      const previous = inStrip; inStrip = true;
      try { return original.apply(this, args); } finally { inStrip = previous; }
    };
  }
  const bake = G.Font.prototype.bake;
  G.Font.prototype.bake = function (str, ...args) {
    if (inStrip) drawn.push({ text: str, ui: G.clk.ui, phase: G.uifx.cut ? 'cutin' : G.uifx.ecut ? 'enemy' : 'cast' });
    return bake.call(this, str, ...args);
  };
  window.JpNames = {
    async step(n) {
      for (let i = 0; i < n; i++) {
        G.dbg.tick(1, 1 / 60, false);
        await new Promise(resolve => { channel.port1.onmessage = resolve; channel.port2.postMessage(0); });
      }
      G.render();
    },
    async prepare(id) {
      const previous = G.world.fight;
      const practice = ['doppio', 'koichi', 'jotaro', 'kakyoin', 'avdol', 'joseph', 'polnareff', 'iggy', 'taxi'].includes(id) ? 'giorno' : id;
      if (id === 'requiem') G.store.set('p5-stand-arrow', true);
      G.startPractice(practice);
      for (let i = 0; i < 1800; i++) {
        if (G.world.fight !== previous && G.world.fight?.id === 'training_' + practice && G.world.combat && !G.world.cine) break;
        await this.step(3);
        // 外部图片解码需要真实任务时间，不能只推进逻辑时钟。
        await new Promise(resolve => setTimeout(resolve, 10));
      }
      if (G.world.fight?.id !== 'training_' + practice) throw Error('训练场未启动');
      const c = G.world.fight;
      if (!G.P5.roster[id]) {
        const cid = id === 'taxi' ? 'koichi' : id;
        G.party.add(cid); c.setLead(cid);
        const p = G.world.player;
        p.kit = G.KITS[cid]; p.setStand(G.KITS[cid].standId || G.D.heroes[cid]?.stand);
        c.spec.kitOverride = { [cid]: { ...G.KITS[cid] } };
        if (id === 'doppio') c.spec.kitOverride[cid].special = G.P5.heroSpecial(cid, 'kingcrimson');
        if (id === 'koichi' || id === 'taxi') {
          // 从剧情函数取得原始出租车必杀对象，不在测试里复制招式字段。
          let spec;
          const S = { actor: () => c.boss, fight: o => { spec = o; return new Promise(() => {}); } };
          G.P5PRO.fightTaxi(S);
          c.spec.kitOverride[cid].special = spec.kitOverride.koichi.special;
          Object.assign(c.data, { freezes: 0 });
        }
      }
      const p = G.world.player;
      for (const a of G.party.members) if (a !== p) { a.team = 'npc'; a.hold = true; }
      G.combat.resetActor(p); p.energy = 100; p._specialCd = 0; p.hold = false;
      p.x = 140; p.y = 151; p.facing = 1;
      Object.assign(c.boss, { x: 174, y: 151, hp: 99999, maxHp: 99999, minHp: 1, hold: true, armor: true });
      c.boss.brain = () => true;
      G.ui.reset(); G.world.insert = null; G.world.cine = null; G.fadeA = 0;
      await this.step(2);
      drawn.length = 0;
      window.__jpDone = null;
      const special = G.combat.kitOf(p).special;
      return { cid: p.cid, stand: p.standId, id, title: special?.title || null, name: special?.name || null,
        skillText: special?.skillText || null, resolved: G.jpFx.skill(special, p), hasSpecial: !!special };
    },
    sample() {
      const p = G.world.player, cut = G.uifx.cut, enemy = G.uifx.ecut;
      return { cut: !!cut, enemy: !!enemy, text: cut?.o.skillText ?? enemy?.o.skillText ?? null,
        t: cut?.t ?? enemy?.t, phase: p.stand?.pose, cine: !!G.world.cine, done: window.__jpDone,
        drawn: drawn.splice(0), missingGlyph: [...G.dbg.missingGlyph], missingImg: [...G.dbg.missingImg],
        events: G.dbg.events.filter(e => /error|unknown/.test(e.type)) };
    },
    start() {
      G.combat.special(G.world.player).then(value => { window.__jpDone = value; });
    },
    glyphs(text) {
      const font = G.jpFx.font(G.f16, text), canvas = G.mkCanvas(40, 40, true), failures = [];
      const fallback = canvas.g.fillText;
      canvas.g.fillText = str => { failures.push('系统字体回退 ' + str); };
      const stamp = ch => {
        canvas.g.clearRect(0, 0, 40, 40);
        font.raw(canvas.g, ch, 2, 2, '#ffffff');
        return Array.from(canvas.g.getImageData(0, 0, 40, 40).data).filter((_, i) => i % 4 === 3).join(',');
      };
      const square = stamp('□');
      for (const ch of new Set(text)) {
        if (!ch.trim()) continue;
        if (!font.has(ch)) failures.push('字库没有 ' + ch);
        const signature = stamp(ch);
        if (!signature.split(',').some(v => +v)) failures.push('空字形 ' + ch);
        if (signature === square) failures.push('方框字形 ' + ch);
      }
      canvas.g.fillText = fallback;
      return { failures, width: font.bake(text).width, scale: Math.min(2, 608 / font.bake(text).width) };
    },
    bosses() {
      return Object.values(G.P5_EPISODES).flatMap(ep => ep.scenes.filter(scene => scene.fight).map(scene => scene.fight));
    },
    async boss(config, move) {
      await this.prepare('giorno');
      const c = G.world.fight, e = c.boss, made = G.P5.boss.make({ ...config }, config.id);
      Object.assign(e, { cid: made.cid, kit: made.kit, phaseI: 0, hp: 99999, maxHp: 99999 });
      e.atlas = G.atlas(made.cid); e.setStand(made.kit.standId); e.hold = true;
      c.id = config.id; c.spec.arena = [8, 312];
      c.spec.tick = () => {};
      G.P5.boss.init(c, config); c.data.next = Infinity;
      G.world.hazards = []; G.world.shots = [];
      drawn.length = 0;
      const accepted = G.P5.boss.cast(c, move);
      return { accepted, cid: e.cid, stand: config.stand, id: config.id + ':' + move,
        title: null, name: move, resolved: G.jpFx.skill({}, e) };
    },
    async mechanism(config, field) {
      await this.boss(config, 'jab');
      const c = G.world.fight, d = c.data;
      G.world.hazards = []; G.uifx.specialName = null; drawn.length = 0;
      d.nextMechanism = d.eraseNext = d.reverseNext = d.bladeNext = d.counterAt = Infinity;
      if (config.stand === 'blacksabbath') c.boss.phaseI = 1;
      if (field === 'counterAt') c.boss.phaseI = 1;
      if (field === 'clash') { G.P5.finalClash(c).catch(G.cancelIgnore); }
      else { d[field] = 0; G.P5.boss.tick(c, 1 / 60); }
      return { id: config.id + ':' + field, stand: config.stand };
    },
    async ally(id) {
      await this.prepare('giorno');
      const c = G.world.fight, cid = id === 'requiem' ? 'giorno' : id;
      const lead = cid === 'giorno' ? 'bucciarati' : 'giorno';
      if (lead !== G.world.player.cid) { await G.party.add(lead); c.setLead(lead); }
      const actor = await G.party.add(cid), kit = G.KITS[id];
      actor.kit = kit; actor.team = 'ally'; actor.hold = false; actor.setStand(kit.standId);
      actor.energy = 100; actor._specialCd = 0; actor.x = 140; actor.y = 151;
      c.spec.kitOverride[cid] = { ...kit, special: G.P5.heroSpecial(cid, kit.standId) };
      drawn.length = 0;
      G.combat.special(actor).catch(G.cancelIgnore);
      return { id: 'ally_' + id, cid };
    },
    async copy() {
      await this.prepare('abbacchio');
      this.start();
      for (let i = 0; i < 90; i++) { await this.step(1); if (G.world.fight.data.tech?.copy) break; }
      await this.step(12); drawn.length = 0;
      return G.P5.copiedSpecial(G.world.fight);
    },
  };
})();
