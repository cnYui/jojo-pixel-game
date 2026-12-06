// common.js 按顺序拆成 2 份，这是第 2 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).common || (window.JOJO_PARTS.common = { links: [] });
  const {
    G, fn, clk, px, FX, arrowDown, arrowSide, headImg, sprite, drawBg, paintBase, drawPart, CITIES,
    LABEL, counters,
  } = P;

  G.TPL = {
    CITIES,
    px, sprite, headImg, drawBg,
    count(key) { counters[key] = (counters[key] || 0) + 1; return counters[key]; },
    // 每隔 sec 秒（世界时钟）调一次 f，stop() 为真、换了地图或回了标题就停
    every(sec, f, stop) {
      const runId = G.runId, sid = G.world.stage && G.world.stage.id;
      let acc = 0;
      G.world.ticks.push((dt) => {
        if (runId !== G.runId || !G.world.stage || G.world.stage.id !== sid || (stop && stop())) return true;
        acc += dt;
        if (acc >= sec) { acc -= sec; try { f(); } catch (e) { console.error(e); return true; } }
        return false;
      });
    },
    // 每帧调 f(dt)，返回 true 就停（同样换图 / 回标题自动停）
    tick(f) {
      const runId = G.runId, sid = G.world.stage && G.world.stage.id;
      G.world.ticks.push((dt) => {
        if (runId !== G.runId || !G.world.stage || G.world.stage.id !== sid) return true;
        try { return !!f(dt); } catch (e) { console.error(e); return true; }
      });
    },
    // 按队长分支取文字 / 函数：map = { jotaro: …, joseph: …, _: 默认 }
    by(leader, map) { const c = leader && leader.cid; return map[c] !== undefined ? map[c] : map._; },
    // 章节开始时清计数（main.js 每章开头调）
    resetCounters() { for (const k in counters) delete counters[k]; },

    // ---------------------------------------------------------------- 通用插入画面：底 + 一组零件（零件是普通对象，调用方可以改它的 x / frame / alpha 做动画）
    //   o = { bg, colours, lines, vignette, parts: [{ kind: 'head'|'sprite'|'image', cid, expr, anim, frame, x, y, scale, flip, alpha, jitter, talk, aura }],
    //         draw(wg, t) 额外画, shake, letterbox }
    // 插入画面里自己控制画的顺序时用（o.draw 里先画背景件、再画前景件）：零件格式同 parts
    part(wg, p, t) { drawPart(wg, p, t); },
    async showScene(S, o) {
      await S.loadBg(o.bg);
      return this.show(S, o);
    },
    show(S, o = {}) {
      const parts = o.parts || [];
      const h = {
        parts, o, closed: false,
        close() { if (!h.closed) { h.closed = true; S.insert(null); if (o.letterbox) S.letterbox(false); } },
      };
      if (o.letterbox) S.letterbox(o.letterbox);
      S.insert({
        clock: o.clock || 'world',
        draw: (wg, t) => {
          paintBase(wg, t, o);
          for (const p of parts) drawPart(wg, p, t);
          if (o.draw) o.draw(wg, t);
        },
      });
      return h;
    },
    // 已重画角色的特写使用独立大图，沿用原先的画面占位和演出节奏。
    async closeup4(S, o = {}) {
      o = Object.assign({ bg: 'menace', lines: true, dur: 1.2, impact: true, scale: 4 }, o);
      const parts = (o.heads || [{ cid: o.cid, expr: o.expr }]).map((hd, i, all) => ({
        kind: 'head', cid: hd.cid, expr: hd.expr, talk: hd.talk, scale: o.scale, jitter: 1.5, seed: i * 3,
        portrait: !hd.expr || hd.expr === 'normal' || hd.expr === 'glare' ? 'versus' :
          ['angry', 'rage', 'shock'].includes(hd.expr) ? 'cutin' : null,
        x: all.length > 1 ? 80 + i * 160 : 160, y: o.y || 92, flip: hd.flip,
      }));
      await Promise.all(parts.map(p => p.portrait && G.loadQPortrait?.(p.cid)));
      const h = this.show(S, Object.assign({}, o, { parts }));
      if (o.impact) S.impact('invert', 1 / 24);
      S.shake(2, 0.25);
      if (o.sfx) S.sfx(o.sfx);
      if (o.hold) return h;          // 调用方自己 close
      await S.wait(o.dur);
      h.close();
      return h;
    },
    // 〔特写·全身×3〕：角色精灵 ×3 + 放射 / 迷幻底 + 光环 + glint；o.cap = 压帽阴影（承太郎 pose 帧 1），o.behind = 身后半透明的替身
    async fullbody3(S, o = {}) {
      o = Object.assign({ bg: 'radial', anim: 'pose', frame: null, scale: 3, dur: 1.6, x: 160, y: 172 }, o);
      const parts = [];
      if (o.behind) parts.push({ kind: 'sprite', cid: o.behind.cid, anim: o.behind.anim || 'pose', frame: o.behind.frame, scale: o.scale - 1, x: o.x + (o.behind.dx || 40), y: o.y - 8, alpha: o.behind.alpha != null ? o.behind.alpha : 0.62, flip: o.flip });
      const me = { kind: 'sprite', cid: o.cid, anim: o.anim, frame: o.frame, scale: o.scale, x: o.x, y: o.y, flip: o.flip, aura: o.aura || null };
      parts.push(me);
      const h = this.show(S, Object.assign({}, o, {
        parts,
        draw: (wg, t) => {
          if (o.cap && t > (o.capAt || 0.45)) px(wg, (P) => { const f = FX('cap_shadow'); if (f) f(P, o.x, o.y, t, o.capAt || 0.45, { scale: o.scale, amount: 1 }); });
          if (o.draw) o.draw(wg, t);
        },
      }));
      if (o.glint) G.defer(o.glintAt || 0.5, () => S.fx('glint', { x: o.glint[0], y: o.glint[1], size: 9 }, { space: 'canvas', tag: 'insert' }));
      if (o.hold) return h;
      await S.wait(o.dur);
      h.close();
      return h;
    },
    punchIn(S, a, o) { return S.punchIn(a, o); },
    eyeBand(S, cid, o) { return S.eyeStrip(cid, o); },
    // 〔局部 insert〕：场景局部精灵 ×2–×3（手、前臂、小道具）+ 迷幻底或俯视地面；返回句柄（零件可动）
    insert(S, o = {}) { return this.show(S, Object.assign({ bg: 'menace' }, o)); },
    // 〔POV〕：镜头 z 2.5–3.3 对准物件 + glint
    async pov(S, o = {}) {
      await S.zoom(o.k || 3, o.x, o.y, 0.25);
      S.fx('glint', { x: o.gx != null ? o.gx : o.x, y: o.gy != null ? o.gy : o.y, size: 8 });
      S.sfx('glint', 0.7);
      await S.wait(o.dur || 1.0);
      if (!o.keep) await S.zoom(1, null, null, 0.2);
    },
    nightFace(S, o = {}) { return this.closeup4(S, Object.assign({ bg: '#0a0c24', lines: false, impact: false }, o)); },
    bossCutin(o = {}) { return G.uifx && fn(G.uifx, 'cutin') ? G.uifx.cutin(Object.assign({ enemy: true }, o)) : Promise.resolve(); },
    // 〔替身对轰〕（终章才用）：两边替身头像 ×4 + 光环 + 放射底，各 0.4 s
    async standClash(S, o = {}) {
      for (const side of [o.a, o.b]) {
        if (!side) continue;
        const h = this.show(S, { bg: 'radial', colours: side.colours, spin: 0.9, parts: [{ kind: 'head', cid: side.cid, expr: side.expr, scale: 4, x: 160, y: 92, jitter: 1.5 }] });
        await S.wait(0.4);
        h.close();
      }
    },

    // ---------------------------------------------------------------- 飘起来的小东西（音符、爱心、汗滴、Z）：生成道具角色，上升 + 淡出后删掉
    floater(S, ref, x, y, o = {}) {
      if (!S.exists(ref)) return Promise.resolve();
      const a = S.spawn(ref, x, y, { id: 'fl' + this.count('floater'), z: o.z || 0, shadow: false, standReact: false });
      if (o.frame != null) a.frozen = o.frame;
      const z0 = a.z, dx = o.dx || 0;
      return S.animate(o.dur || 1.0, (k) => {
        a.z = z0 + (o.rise != null ? o.rise : 14) * k;
        a.x = x + dx * k + (o.wave ? Math.sin(k * 7) * o.wave : 0);
        if (k > 0.6) a.alpha = Math.max(0, 1 - (k - 0.6) / 0.4);
        if (k >= 1) a.remove = true;
      });
    },
    // 给“角色身上”放一个跟着走的小符号（怒筋、汗滴）：持续 dur 秒
    stick(S, ref, a, o = {}) {
      a = S.actor(a);
      if (!a || !S.exists(ref)) return Promise.resolve();
      const s = S.spawn(ref, a.x, a.y + 0.5, { id: 'st' + this.count('stick'), shadow: false, standReact: false });
      const top = a.top || 46;
      return S.animate(o.dur || 1.0, (k, dt) => {
        s.x = a.x + (o.dx || 6) * a.facing + (o.shake ? Math.round(Math.sin(k * 60)) : 0);
        s.y = a.y + 0.5;
        s.z = (a.z || 0) + top + (o.dz || -4);
        if (k >= 1) s.remove = true;
      });
    },
    // 道具角色（会动、会被剧情挪的道具）：S.spawn('prop:xxx') 的包装；frame = 状态帧
    prop(S, id, x, y, o = {}) {
      const ref = id.indexOf(':') >= 0 ? id : 'prop:' + id;
      if (!S.exists(ref)) { if (o.alt && S.exists(o.alt)) return this.prop(S, o.alt, x, y, Object.assign({}, o, { alt: null })); return null; }
      // o.alt 只是“这张道具缺图时用哪张顶上”，别传给 Actor（Actor 的 alt 是候选图集数组；2026-10-09 抢漫画因此卡死）
      const so = Object.assign({ id: o.id || id + this.count('prop'), shadow: false, standReact: false }, o);
      delete so.alt;
      const a = S.spawn(ref, x, y, so);
      if (o.frame != null) a.frozen = o.frame;
      if (o.z != null) a.z = o.z;
      a.hold = true;
      return a;
    },
    setFrame(a, n) { if (a) { a.frozen = n; a.hold = true; } },

    // ---------------------------------------------------------------- 说话的小帮手
    // 让地图上的某个角色（NPC）说话：名字取它的 name / G.NAMES
    say(S, a, text, o = {}) {
      a = S.actor(a);
      const cid = a ? a.cid : o.cid;
      return S.say(cid, text, Object.assign({ name: (a && a.name) || S.nameOf(cid), actor: a }, o));
    },
    // 给队伍里的人挂搭话（换图后要重挂）：map = { cid: talk(S, me) }；队长自己不会被搭话
    memberTalk(map) {
      const mem = (G.party && G.party.members) || [];
      for (const a of mem) {
        if (map[a.cid]) { a.talk = map[a.cid]; a.label = a.label || G.S.nameOf(a.cid); } else a.talk = null;
      }
    },
    // NPC 定义的简写
    npc(cid, id, x, y, o = {}) { return Object.assign({ cid, id, x, y, facing: o.facing || -1, label: o.label || G.NAMES[cid] || id }, o); },

    // ---------------------------------------------------------------- 自由走动的目标指引：提示框 + 金色箭头（真人玩家知道下一步去哪）
    //   o = { x, y（目标的世界坐标，地面）, text（提示框文字）, label（箭头旁小字，可省）, done: () => bool,
    //         every: 15（没做到、提示框也没在显示时，隔多少秒再弹一次）, delay: 0（多少秒后才出提示和箭头）, h: 44（箭头离地多高）, dur: 8,
    //         when: () => bool（可省：为真之后才开始计 delay，用来排在前一个目标后面） }
    //   箭头画在 UI 插入层（G.ui.insertUI 空着才占用；剧情演出、对话、战斗、插入画面时不画）：
    //   目标在画面里 = 目标头顶上下跳的 ▼；在画面外 = 屏幕左右边缘的 ► / ◄。done() 为真、换图、回标题都会自己收掉；返回 { stop() }
    goal(S, o = {}) {
      o = Object.assign({ every: 15, delay: 0, h: 44, dur: 8 }, o);
      const runId = G.runId, W = G.world, sid = W.stage && W.stage.id;
      const h = { stopped: false, stop() { this.stopped = true; } };
      const dead = () => h.stopped || runId !== G.runId || !W.stage || W.stage.id !== sid || (o.done && o.done());
      const calm = () => W.free && !(G.S && G.S.busy) && !W.combat && !W.insert && !(G.ui && G.ui.blocking && G.ui.blocking());
      let el = 0, lastHint = -1e9, shown = false, cut = null;
      const mine = {
        t0: clk().ui,
        draw: (g, t) => {
          if (dead()) { if (G.ui && G.ui.insertUI === mine) G.ui.insertUI = null; return; }
          if (!shown || !calm() || !G.cam || !fn(G.cam, 'w2u')) return;
          const p = G.cam.w2u(o.x, o.y - o.h, 0);
          const bob = Math.round(Math.abs(Math.sin(t * 5)) * 4);
          const on = p.x >= 12 && p.x <= 628;
          const F = G.f12;
          g.save();
          if (on) {
            const x = Math.round(p.x), y = Math.round(Math.max(26, p.y)) - bob;
            arrowDown(g, x, y);
            if (o.label && F) F.draw(g, o.label, x, y - 30, '#ffe9a8', { align: 'center', outline: '#1a1020' });
          } else {
            const right = p.x > 628, pl = W.player;
            const py = pl ? G.cam.w2u(pl.x, pl.y - 64, 0).y : 150;      // 比队长头顶再高一点：别和路边的 NPC 叠在一起
            const y = Math.round(G.clamp(py, 40, 300)), x = right ? 626 - bob : 14 + bob;
            arrowSide(g, x, y, right ? 1 : -1);
            if (o.label && F) F.draw(g, o.label, right ? x - 22 : x + 22, y - 7, '#ffe9a8', { align: right ? 'right' : 'left', outline: '#1a1020' });
          }
          g.restore();
        },
      };
      this.tick((dt) => {
        if (dead()) {
          if (G.ui && G.ui.insertUI === mine) G.ui.insertUI = null;
          // 目标达成就收起自己弹的提示（不然接下来的过场里还挂着“去××”）
          const hs = G.ui && G.ui.hints;
          if (o.text && hs && hs.length && hs[0].text === o.text) G.ui.hint(null);
          return true;
        }
        if (o.when && !o.when()) return false;
        el += dt;
        if (el < o.delay) return false;
        if (!shown) { shown = true; if (o.text && calm()) { S.hint(o.text, o.dur); lastHint = el; } }
        if (G.ui && !G.ui.insertUI) { mine.t0 = clk().ui; G.ui.insertUI = mine; }
        const hs = G.ui && G.ui.hints;
        const showing = hs && hs.length && hs[0].t < hs[0].dur;
        const ours = showing && hs[0].text === o.text;
        // 剧情演出 / 对话时收起自己的提示（不然“去××”会挂在过场画面上），回到自由走动 0.8 s 后再弹回来
        if (ours && !calm()) { G.ui.hint(null); cut = el; }
        if (o.text && calm()) {
          if (cut != null && el - cut >= 0.8) { S.hint(o.text, o.dur); lastHint = el; cut = null; }
          else if (cut == null && !showing && el - lastHint >= o.every) { S.hint(o.text, o.dur); lastHint = el; }
        }
        return false;
      });
      return h;
    },

    // ---------------------------------------------------------------- 旅行地图（S.route 的实现，报告 09 §2.6）
    //   stops = ['东京', '香港']；o = { vehicle, day, dur: 2.0, history, left（右上「距离期限：还剩 N 天」）, cut（飞机只走到这个进度就切镜）, view: { k, x, y } }
    async route(S, stops, o = {}) {
      await S.loadBg('world_map');
      o = Object.assign({ vehicle: 'plane', dur: 2.0, t0: 0.35, t1: 1.7 }, o);
      const W = G.world;
      const cut = o.cut != null ? o.cut : 1;
      const tEnd = o.t0 + (o.t1 - o.t0) * cut;
      S.sfx(o.vehicle === 'plane' ? 'plane_engine' : o.vehicle === 'car' ? 'car_engine' : 'wind', 0.5);
      let popped = false, dinged = false;
      S.insert({
        clock: 'world',
        draw: (wg, t) => {
          wg.fillStyle = '#7ca6aa'; wg.fillRect(0, 0, 320, 180);
          drawBg(wg, 'world_map', t);
          px(wg, (P) => {
            const f = FX('draw_route');
            if (f) f(P, stops, Math.min(t, tEnd), o.t0, o.t1, { vehicle: o.vehicle, history: o.history || null, day: null, labels: false });
          });
          if (!popped && t >= o.t0) { popped = true; S.sfx('pop', 0.6); }
          if (!dinged && cut >= 1 && t >= o.t1 + 0.02) { dinged = true; S.sfx('ding', 0.7); }
        },
      });
      S.insertUI((ug, t) => {
        if (!G.f12) return;
        const toU = (x, y) => (G.cam && fn(G.cam, 's2u') ? G.cam.s2u(x, y) : [x * 2, y * 2]);
        const names = new Set([].concat(stops, ...(o.history ? [].concat(o.history) : [])));
        for (const n of names) {
          if (typeof n !== 'string' || !CITIES[n]) continue;
          const [x, y] = CITIES[n], L = LABEL[n] || [3, 0, 'left'];
          const u = toU(x + L[0], y + L[1]);
          const ux = Array.isArray(u) ? u[0] : u.x, uy = Array.isArray(u) ? u[1] : u.y;
          G.f12.draw(ug, n, ux, uy, '#482a18', { align: L[2], outline: '#e2cd98' });
        }
        if (o.day != null && t >= o.t0) {
          const s = typeof o.day === 'number' ? `第${o.day}天` : String(o.day);
          if (G.f16) G.f16.draw(ug, s, 610, 300, '#cc2028', { align: 'right', outline: '#fff0d0' });
        }
        if (o.left != null && G.f12) G.f12.draw(ug, `距离期限：还剩 ${o.left} 天`, 628, 10, '#ffffff', { align: 'right', outline: '#2a1a10' });
      });
      if (o.view) {
        const camx = G.cam ? G.cam.x : 0, camy = G.cam ? G.cam.y : 0;
        S.zoom(o.view.k || 1.9, (o.view.x != null ? o.view.x : 264) + camx, (o.view.y != null ? o.view.y : 66) + camy, o.dur);
      }
      await S.wait(o.dur);
      S.insert(null);
      S.insertUI(null);
      W.zoom = null;
    },

    // ---------------------------------------------------------------- 拔肉芽（序-13；规则 = QTE pluck，画面 = 这里，规划 §5.1.4）
    //   q.m = 准星（白金之星的捏点）相对肉芽的偏移；q.budPos = 肉芽当前的绝对位置（含抖动）；q.pull / q.drill 0..1
    pluckDraw(wg, q) {
      const t = clk().world;
      wg.fillStyle = '#5a4a2a'; wg.fillRect(0, 0, 320, 180);
      if (!drawBg(wg, 'tatami_top', t)) { wg.fillStyle = '#8a7a4a'; wg.fillRect(0, 0, 320, 180); }
      // 肉芽的当前位置 = q.budPos（ui.js 的 pluck 每帧算好的绝对坐标，含抖动和跳）；q.bud 是它的基准点 [160, 70]，
      //   以前把 q.bud 当成偏移再加一次 160 / 70，肉芽和白金之星的手都画到了画面外（只剩准星）
      //   肉芽、手用 G.ui.sheet 按图集 pivot 画（和 ui.js 的兜底画法同一套坐标）：肉芽中心 = budPos，手的捏点 = 准星 aim
      const m = (q && Array.isArray(q.m)) ? q.m : [0, 0];
      const bx = q && q.budPos ? q.budPos.x : 160, by = q && q.budPos ? q.budPos.y : 70;
      const sheet = G.ui && fn(G.ui, 'sheet') ? G.ui.sheet : null;
      sprite(wg, 'scene:s04_kak_face', 'idle', 0, 160, 174, { scale: 4 });
      if (sheet) sheet(wg, 'prop:fleshbud', Math.floor(clk().ui * 8) % 3, bx, by, 3);
      else sprite(wg, 'prop:fleshbud', 'idle', null, bx, by + 31, { scale: 3, t });
      const pinch = q && q.holding != null ? !!q.holding : !!(G.input && fn(G.input, 'isDown') && G.input.isDown('attack'));
      const drill = q ? q.drill || 0 : 0;
      px(wg, (P) => {
        if (drill > 0.01) {
          const f = FX('tendrils');
          const hx = bx + m[0], hy = by + m[1];
          if (f) f(P, [[hx, hy], [hx + 30 * drill, hy + 30 * drill], [hx + 60 * drill, hy + 50 * drill]], t, { colour: '#e070b0', pulses: false, grow: 1 });
          const v = FX('vignette');
          if (v) v(P, drill * 0.6, { colour: '#5a0010' });
        }
      });
      if (sheet) sheet(wg, 'scene:s04_sphand', pinch ? 1 : 0, bx + m[0] + 2, by + m[1] + 22, 2);
      else sprite(wg, 'scene:s04_sphand', 'idle', pinch ? 1 : 0, bx + m[0], by + m[1] + 23, { scale: 2 });
    },
    // 拔肉芽整段（含失败重来时乔瑟夫的那句）
    async pluck(S) {
      await S.loadBg('tatami_top');
      return S.pluck({
        draw: (wg, q) => G.TPL.pluckDraw(wg, q),
        onReset: () => { S.sfx('heartbeat', 0.8); S.hint('乔瑟夫：「别慌！再来一次！」', 2.0); },
      });
    },
  };
})();
