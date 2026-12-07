// 直接运行正式试炼分支与危险区/命中管线；只输出断言结果，不写截图、存档或构建产物。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const game = path.resolve(__dirname, '../../游戏');
const source = file => fs.readFileSync(path.join(game, file), 'utf8');
let checks = 0;
function check(name, fn) { fn(); checks++; console.log('通过：' + name); }

function setup(id = 'harvest', options = {}) {
  const samples = [], atlasCalls = [], events = [], pixels = new Map();
  let transform = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 }, stack = [];
  const g = { globalAlpha: 1, save() { stack.push({ ...transform, alpha: this.globalAlpha }); },
    restore() { const value = stack.pop(); this.globalAlpha = value.alpha; transform = value; },
    translate(x, y) { transform.x += x; transform.y += y; }, rotate(rot) { transform.rot += rot; },
    scale(sx, sy) { transform.sx *= sx; transform.sy *= sy; },
    drawImage(image) { samples.push({ ...transform, alpha: this.globalAlpha, image }); },
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {} };
  const actor = (cid, uid, team, x) => ({ cid, uid, team, x, y: 157, z: 0, hp: 1000, maxHp: 1000,
    facing: 1, visible: true, alpha: 1, scale: 1, kit: {}, mem: {}, energy: 0, invuln: 0, iframe: 0,
    rootT: 0, stunT: 0, breakT: 0, chainT: 0, armor: team === 'enemy', state: 'idle', poiseMax: 0,
    play() {}, draw() { samples.push({ original: true }); } });
  const p = actor('josuke', 1, 'player', 115), e = actor(id, 2, 'enemy', 160);
  const G = { runId: 7, D: { ck: 1, stands: { harvest: { aura: '#f1c324' }, cheaptrick: { aura: '#987abc' } } },
    clk: { world: 0, ui: 0 }, KITS: {}, MOVES: {}, P4: {},
    P4CH10: { cid: { yuya: () => 'yuya', mikitaka: () => 'mikitaka' } },
    clamp: (v, lo, hi) => Math.max(lo, Math.min(hi, v)),
    time: { immune: new Set(), flowScale: () => 1, isFrozen: () => false },
    mkCanvas(w, h) { return { width: w, height: h, g: {
      createImageData: () => ({ data: new Uint8ClampedArray(w * h * 4) }),
      putImageData() {}, fillRect() {} } }; },
    atlas(cid) { return { frameAt: (row, t) => Math.floor(t * 6) % 2, pix(row, frame, flip) {
      atlasCalls.push({ cid, row, frame, flip });
      const key = cid + '/' + row + '/' + frame;
      if (!pixels.has(key)) {
        const w = cid === 'harvest' ? 43 : 65, h = cid === 'harvest' ? 32 : 49;
        pixels.set(key, { w, h, ox: 20, oy: 25, u32: new Uint32Array(w * h).fill(0xffabcdef) });
      }
      return pixels.get(key);
    } }; },
  };
  const c = { spec: { trial: true, arena: [10, 430], dmgScale: options.scale ?? 1 }, data: { cycle: 0 },
    attempt: 0, boss: e, player: p, end() {}, fail() {},
    emit(type, detail) { events.push({ type, detail, frame: Math.round(G.clk.world * 60) }); },
    hazard: value => G.combat.hazard(value) };
  G.world = { player: p, fight: c, combat: true, slow: 1, cine: null, stage: { actors: [p, e] }, hazards: [] };
  const context = vm.createContext({ window: { G }, console });
  vm.runInContext(source('engine/combat.js'), context);
  vm.runInContext(source('engine/stand-trial-fx.js'), context);
  // 仅在测试沙箱导出私有函数，生产模块不增加调试入口。
  vm.runInContext(source('story/p4_modes.js').replace('  function enemy(stage) {',
    '  M.__cast = cast; M.__enemy = enemy;\n  function enemy(stage) {'), context);
  const s = { G, c, e, p, g, samples, atlasCalls, events, pixels, frame: 0 };
  s.cast = (cycle = 0) => {
    c.data.cycle = cycle;
    G.P4.modes.__cast(c, e, G.world.player, { pattern: id === 'harvest' ? 'swarm' : 'back' });
    return G.world.hazards.slice();
  };
  s.step = (frames = 1, before) => {
    for (let i = 0; i < frames; i++) {
      s.frame++; G.clk.world += 1 / 60; G.clk.ui += 1 / 60;
      for (const a of G.world.stage.actors) {
        a.invuln = Math.max(0, a.invuln - 1 / 60); a.iframe = Math.max(0, a.iframe - 1 / 60);
      }
      before?.(s);
      G.combat.updateHazards(1 / 60);
    }
  };
  s.render = () => { samples.length = 0; e.draw(g, 0, 0); return samples; };
  s.hits = () => events.filter(ev => ev.type === 'hit');
  return s;
}

check('依赖加载与发行收集器包含新模块', () => {
  const html = source('index.html'), name = 'engine/stand-trial-fx.js';
  assert.equal(html.split('src="' + name + '"').length - 1, 1);
  assert(html.indexOf('src="engine/stand-remaster.js"') < html.indexOf('src="' + name + '"'));
  assert(html.indexOf('src="' + name + '"') < html.indexOf('src="main.js"'));
  const release = fs.readFileSync(path.resolve(game, '../../tools/release/build_final_1205.py'), 'utf8');
  assert(release.includes("['data','engine','story','src']") && release.includes(".rglob('*.js')"));
});
for (const id of ['harvest', 'cheaptrick']) {
  const damage = id === 'harvest' ? [4, 4, 7] : [4, 5, 6];
  check(id + ' 三窗、分段去重、原始伤害15及0/0/14击退', () => {
    const s = setup(id), original = s.e.draw, h = s.cast();
    assert.deepEqual(h.map(v => v.dmg), damage);
    assert.deepEqual(h.map(v => v.push), [0, 0, 14]);
    h.forEach((v, i) => {
      assert(Math.abs(v.warn * 60 - (51 + 22 * i)) < 1e-5);
      assert.equal(v.dur, 2 / 60); assert.equal(v.rx, 28); assert.equal(v.ry, 10);
      assert.equal(v.guard, 'normal'); assert.equal(v.parry, false); assert.equal(v.once, true);
      assert.equal(v.colour, s.G.D.stands[id].aura); assert.equal(v.accent, v.colour);
      for (const name of ['root', 'burn', 'guardFromOwner', 'guardSourceX', 'fxActive']) assert.equal(v[name], undefined);
    });
    s.step(105);
    assert.deepEqual(s.hits().map(v => v.frame), [51, 73, 95]);
    assert.deepEqual(s.hits().map(v => v.detail.dmg), damage);
    assert.equal(s.p.hp, 985); assert.equal(s.p._push.mag, 14);
    assert.equal(s.G.world.hazards.length, 0); assert.equal(s.e.draw, original);
  });
  check(id + ' 第四次替换为15伤害单次强化，第82帧收招', () => {
    const s = setup(id), original = s.e.draw;
    for (let cycle = 0; cycle < 8; cycle++) {
      s.p.invuln = 0;
      const oldCount = s.G.world.stage.actors.length, h = s.cast(cycle), strong = cycle % 4 === 3;
      assert.deepEqual(h.map(v => v.dmg), strong ? [15] : damage);
      if (strong) { assert.equal(h[0].push, 14); assert.equal(h[0].dur, .18); }
      const before = s.hits().length, hp = s.p.hp;
      s.step(strong ? 82 : 105);
      assert.equal(s.hits().length - before, strong ? 1 : 3); assert.equal(hp - s.p.hp, 15);
      assert.equal(s.e.draw, original); assert.equal(s.G.world.stage.actors.length, oldCount);
    }
  });
  check(id + ' 两个朝向均全向格挡，普通弹反窗不弹反', () => {
    for (const facing of [-1, 1]) for (const strong of [false, true]) {
      const s = setup(id); s.p.facing = facing; s.p.state = 'guard'; s.p.parryUntil = Infinity;
      s.cast(strong ? 3 : 0); s.step(105);
      assert(s.hits().every(v => v.detail.guard)); assert.equal(s.events.filter(v => v.type === 'parry').length, 0);
      assert.equal(s.p.hp, 997); assert.equal(s.p.facing, facing);
    }
  });
  check(id + ' 沿用试炼伤害倍率与取整', () => {
    const scale = id === 'harvest' ? 1.18 : 1.32;
    for (const strong of [false, true]) for (const guard of [false, true]) {
      const s = setup(id, { scale }); if (guard) s.p.state = 'guard';
      s.cast(strong ? 3 : 0); s.step(105);
      assert.equal(1000 - s.p.hp, Math.round(15 * scale * (guard ? .2 : 1)));
    }
  });
  check(id + ' 第二帧仍可命中；K无敌、受击无敌不被清除', () => {
    for (const timer of ['iframe', 'invuln']) {
      const s = setup(id); s.cast();
      s.step(105, state => {
        if (state.frame === 51) state.p[timer] = 1 / 60;
        if (state.frame === 73 || state.frame === 95) state.p[timer] = 3 / 60;
      });
      assert.deepEqual(s.hits().map(v => v.frame), [52]);
      assert.equal(s.p.hp, 1000 - damage[0]);
    }
  });
  check(id + ' K闪避全窗与圈外均不受伤，椭圆边界不扩大', () => {
    for (const mode of ['K', 'x外', 'y外', '角外']) {
      const s = setup(id), h = s.cast()[0];
      if (mode === 'K') s.p.iframe = 10;
      else {
        s.p.x = h.x + (mode === 'y外' ? 0 : mode === '角外' ? 22 : 28.01);
        s.p.y = h.y + (mode === 'y外' ? 10.01 : mode === '角外' ? 8 : 0);
      }
      s.step(105); assert.equal(s.p.hp, 1000); assert.equal(s.hits().length, 0);
    }
  });
  check(id + ' 落点按原公式夹边、锁定，后续移动与换人不追踪', () => {
    for (const x of [-20, 115, 500]) for (const facing of [-1, 1]) {
      const s = setup(id); s.p.x = x; s.p.facing = facing; s.e.facing = facing;
      const h = s.cast(), side = id === 'harvest' ? s.e.facing : -s.p.facing;
      const expected = s.G.clamp(x + side * 18, 24, 416);
      h.forEach(v => { assert.equal(v.x, expected); assert.equal(v.y, 157); });
      s.p.x = expected; s.e.x += 80; s.e.facing *= -1;
      const next = { ...s.p, uid: 3, mem: {}, hp: 1000, team: 'player' };
      s.p.team = 'npc'; s.G.world.player = next; s.G.world.stage.actors.push(next);
      s.step(105); assert.equal(next.hp, 985); assert.equal(s.p.hp, 1000);
      h.forEach(v => assert.equal(v.x, expected));
    }
  });
  check(id + ' 换章节/换战斗/同章结束/失败/击杀/移除/换敌/重试立即取消', () => {
    const mutations = [s => s.G.runId++, s => { s.G.world.fight = { ...s.c }; },
      s => s.c.end(), s => s.c.fail(), s => { s.e.hp = 0; }, s => { s.e.dead = true; },
      s => { s.e.remove = true; }, s => { s.G.world.combat = false; },
      s => { s.c.boss = { ...s.e }; }, s => { s.c.data = { cycle: 0 }; }, s => s.c.attempt++,
      s => { s.G.world.stage.actors = [s.p]; }];
    for (const strong of [false, true]) for (const mutate of mutations) {
      const s = setup(id), original = s.e.draw, h = s.cast(strong ? 3 : 0);
      s.step(50); mutate(s); s.step();
      assert(h.every(v => v.dead)); assert.equal(s.e.draw, original);
      s.G.world.fight = s.c; s.G.world.combat = true; s.step(100);
      assert.equal(s.p.hp, 1000);
    }
  });
  check(id + ' 命中回调内结束战斗后不继续打其他目标', () => {
    const s = setup(id); s.cast();
    const ally = { ...s.p, uid: 4, team: 'ally', mem: {} }; s.G.world.stage.actors.push(ally);
    const emit = s.c.emit; s.c.emit = (type, data) => { emit(type, data); if (type === 'hit') s.c.end(); };
    s.step(105); assert.equal(s.hits().length, 1); assert.equal(ally.hp, 1000);
  });
  check(id + ' 演出跟随危险区的慢放/演出暂停/时停时钟', () => {
    const s = setup(id), h = s.cast();
    s.G.world.cine = {}; s.step(70); assert.equal(h[0].t, 0); assert.equal(s.hits().length, 0);
    s.G.world.cine = null; s.G.time.flowScale = () => 0; s.step(70); assert.equal(h[0].t, 0);
    s.G.time.immune.add(s.e); s.G.world.slow = .5; s.step(102);
    assert.equal(s.hits().length, 1); assert.equal(h[0].phase, 'active');
  });
}
check('丰收三拍为3/6/9只，walk/walk/carry，位移与倾转达到设计峰值', () => {
  const s = setup(); s.cast();
  const expected = [[39, 3, 'walk'], [61, 6, 'walk'], [83, 9, 'carry']];
  for (const [frame, count, row] of expected) {
    s.step(frame - s.frame);
    const gathered = s.render().filter(v => !v.image.g.fillStyle); assert.equal(gathered.length, count);
    const before = gathered.map(v => ({ x: v.x, y: v.y }));
    assert.equal(s.atlasCalls.at(-1).row, row);
    s.step(12);
    const contact = s.render().filter(v => !v.image.g.fillStyle); assert.equal(contact.length, count);
    if (count === 3) {
      assert.equal(contact[1].x - before[1].x, 12); assert(Math.abs(contact[1].rot - Math.PI / 12) < 1e-8);
    } else if (count === 6) {
      assert.deepEqual(contact.map(v => v.y), [151, 151, 151, 163, 163, 163]);
      assert(Math.abs(contact[0].rot + 12 * Math.PI / 180) < 1e-8);
    } else { assert.equal(contact[4].x - before[4].x, 8); assert(Math.abs(contact[4].sy - 1.12) < 1e-8); }
    s.step(9); const reset = s.render().filter(v => !v.image.g.fillStyle);
    assert(reset.every(v => Math.abs(v.rot) < 1e-8 && Math.abs(v.sy - 1) < 1e-8));
  }
  assert([...s.pixels.values()].every(v => v.u32.every(n => n === 0xffabcdef)));
});
check('廉价把戏三拍talk/idle/look，仅一只实体和至多两层残影，形变不重复缩放', () => {
  const s = setup('cheaptrick'); s.cast();
  for (const [frame, row] of [[51, 'talk'], [73, 'idle'], [95, 'look']]) {
    s.step(frame - s.frame); const stamps = s.render(), real = stamps.filter(v => !v.image.g.fillStyle);
    assert.equal(real.length, 1); assert(stamps.length <= 3); assert.equal(s.atlasCalls.at(-1).row, row);
    if (row === 'talk') assert.equal(real[0].x, 103);
    if (row === 'idle') { assert.equal(real[0].y, 139); assert(Math.abs(real[0].sx - .85) < 1e-8); }
    if (row === 'look') { assert(Math.abs(real[0].sy - 1.1) < 1e-8); assert(Math.abs(real[0].rot - 25 * Math.PI / 180) < 1e-8); }
  }
});
check('左右镜像与强化51/11/20帧分段，12只丰收或一只廉价把戏', () => {
  for (const id of ['harvest', 'cheaptrick']) for (const strong of [false, true]) {
    const left = setup(id), right = setup(id); left.e.facing = -1;
    left.cast(strong ? 3 : 0); right.cast(strong ? 3 : 0);
    for (const frame of strong ? [1, 17, 34, 50, 51, 61, 62, 81] : [39, 51, 61, 73, 83, 95, 104]) {
      left.step(frame - left.frame); right.step(frame - right.frame);
      const a = left.render(), b = right.render(); assert.equal(a.length, b.length);
      assert.equal(a.filter(v => !v.image.g.fillStyle).length, id === 'cheaptrick' ? 1 : strong ? 12 : frame < 61 ? 3 : frame < 83 ? 6 : 9);
      if (id === 'cheaptrick') assert(a.length <= 3);
      a.forEach((v, i) => { assert(Math.abs(v.rot + b[i].rot) < 1e-8); assert.equal(v.sx, -b[i].sx); assert.equal(v.sy, b[i].sy); });
    }
  }
});
check('原AI仍每2.5秒一次cast，每第四次替换，其他pattern不调用特效模块', () => {
  const s = setup(), stage = s.G.P4.modes.stages.find(v => v.id === 'b09_harvest');
  const brain = s.G.P4.modes.__enemy(stage).kit.brain;
  let time = 0, calls = 0; Object.defineProperty(s.c, 't', { get: () => time });
  s.G.AI.approach = () => {}; s.c.data.next = 0; s.e.phaseI = 0;
  const cast = s.G.standTrialFx.cast;
  s.G.standTrialFx.cast = (...args) => { calls++; return cast(...args); };
  for (const now of [0, 1, 2.5, 3, 5, 6, 7.5]) { time = now; brain(s.e, 1 / 60, s.c); }
  assert.equal(calls, 4); assert.equal(s.c.data.cycle, 4); assert.equal(s.c.data.next, 10);
  assert.equal(s.G.world.hazards.filter(v => !v.dead).length, 1);
  s.G.AI.tele = () => {}; s.G.MOVES.TEST = { body: 'idle' }; s.e.atlasFor = () => ({ has: () => true });
  s.G.P4.modes.__cast(s.c, s.e, s.p, { moves: ['TEST'] }); assert.equal(calls, 4);
});
console.log('第四部非人形试炼轻量QA：' + checks + '项通过');
