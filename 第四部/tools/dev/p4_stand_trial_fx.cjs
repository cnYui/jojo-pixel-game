// 运行正式试炼分支与命中管线；默认只断言，--browser 另写 Edge 截图和验收记录。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const game = path.resolve(__dirname, '../../游戏');
const source = file => {
  const local = path.join(game, file);
  return fs.readFileSync(fs.existsSync(local) ? local : path.resolve(game, '../..', file.replace(/^engine\//, 'engine/shared/')), 'utf8');
};
let checks = 0;
function check(name, fn) { if (process.argv.includes('--browser-only')) return; fn(); checks++; console.log('通过：' + name); }

function setup(id = 'harvest', options = {}) {
  const samples = [], atlasCalls = [], events = [], pixels = new Map();
  let transform = { x: 0, y: 0, rot: 0, sx: 1, sy: 1 }, stack = [];
  const g = { globalAlpha: 1, save() { stack.push({ ...transform, alpha: this.globalAlpha }); },
    restore() { const value = stack.pop(); this.globalAlpha = value.alpha; transform = value; },
    translate(x, y) { transform.x += x; transform.y += y; }, rotate(rot) { transform.rot += rot; },
    scale(sx, sy) { transform.sx *= sx; transform.sy *= sy; },
    drawImage(image, ...rect) { samples.push({ ...transform, alpha: this.globalAlpha, image, rect }); },
    beginPath() {}, moveTo() {}, lineTo() {}, stroke() {}, fillRect() {} };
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
  const fxSpawns = [], wordCalls = [], fontCalls = [], fallbackGlyphs = [];
  const canvas = () => ({ width: 0, height: 0, getContext() { return {
    createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {},
  }; } });
  const context = vm.createContext({ window: { G }, console, document: { createElement: canvas } });
  if (options.pixel !== undefined) {
    if (options.pixel) vm.runInContext(fs.readFileSync(path.resolve(game, '../../engine/shared/vendor/pixelfx-jojo.js'), 'utf8'), context);
    vm.runInContext(source('engine/jojo-pixelfx.js'), context);
    const fx = context.window.JojoFx, spawn = fx.spawn;
    fx.spawn = (id, o) => { const h = spawn(id, o); if (h) fxSpawns.push({ id, o, h, frame: s.frame }); return h; };
  }
  if (options.words) {
    G.D.ui = { sfx: {} };
    G.f16 = { size: 16 };
    G.jpFx = { hitWord() {}, skill: value => value.skillText, font(base, text) {
      fontCalls.push({ base, text }); return { lh: 18, width: text => text.length * 16,
        has: ch => !'ヴ総背後の囁'.includes(ch), adv: () => 16, draw() {} };
    } };
    G.cam = { w2u: (x, y) => ({ x: x * 2, y: y * 2 }) };
    G.uifx = { words: [], drawWord() {}, sfx(word, at, o) {
      const w = { word, wx: at.wx, wy: at.wy, t: 0, ...o }; this.words.push(w); wordCalls.push(w); return w;
    } };
    const mk = G.mkCanvas;
    G.mkCanvas = (...args) => { const cv = mk(...args); cv.g.strokeText = () => {};
      cv.g.fillText = ch => fallbackGlyphs.push(ch); return cv; };
  }
  vm.runInContext(source('engine/combat.js'), context);
  vm.runInContext(source('engine/stand-trial-fx.js'), context);
  // 仅在测试沙箱导出私有函数，生产模块不增加调试入口。
  vm.runInContext(source('story/p4_modes.js').replace('  function enemy(stage) {',
    '  M.__cast = cast; M.__enemy = enemy;\n  function enemy(stage) {'), context);
  const s = { G, c, e, p, g, samples, atlasCalls, events, pixels, frame: 0,
    fx: context.window.JojoFx, fxSpawns, wordCalls, fontCalls, fallbackGlyphs };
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
check('pixelfx依赖顺序、MIT原文和第四部发行登记', () => {
  const html = source('index.html'), files = ['../../engine/shared/vendor/pixelfx-jojo.js', '../../engine/shared/jojo-pixelfx.js', 'engine/stand-trial-fx.js'];
  files.forEach(file => assert.equal(html.split('src="' + file + '"').length - 1, 1));
  assert(html.indexOf(files[0]) < html.indexOf(files[1]) && html.indexOf(files[1]) < html.indexOf(files[2]));
  const license = source('engine/vendor/pixelfx-LICENSE.txt');
  assert(license.includes('Copyright (c) 2026 Patch') && license.includes('Copyright (c) 2026 Hugo Duprez'));
  assert(license.includes('Permission is hereby granted, free of charge'));
  const release = fs.readFileSync(path.resolve(game, '../../tools/release/build_final_1205.py'), 'utf8');
  assert(release.includes("if part == 'p4':") && release.includes("files['engine/vendor/pixelfx-LICENSE.txt']"));
});
for (const id of ['harvest', 'cheaptrick']) {
  check(id + ' 真库每招最多3个、按拍触发一次、配色/尺寸/落点与镜像正确', () => {
    for (const strong of [false, true]) for (const dir of [-1, 1]) {
      const s = setup(id, { pixel: true }); s.e.facing = dir;
      const h = s.cast(strong ? 3 : 0)[0]; s.p.x += 80; s.e.x += 80;
      let peak = 0;
      for (let i = 0; i < 105; i++) {
        s.step(); peak = Math.max(peak, s.fx.count()); assert(s.fx.count() <= 3);
        s.render();
      }
      assert(peak > 0); assert.equal(s.fx.count(), 0);
      const expected = id === 'harvest' ? strong ? ['nature/spore-burst', 'impacts/hit-spark'] :
        Array(3).fill('impacts/hit-spark') : strong ? ['arcane/blink-in', 'impacts/hit-spark'] :
        ['arcane/blink-in', 'status/confused'];
      assert.deepEqual(s.fxSpawns.map(v => v.id), expected);
      const times = id === 'harvest' && !strong ? [51, 73, 95] : [39, strong ? 51 : 39];
      assert.deepEqual(s.fxSpawns.map(v => v.frame), times);
      for (const { id: effect, o } of s.fxSpawns) {
        assert.equal(o.x, h.x); assert.equal(o.flip, dir < 0); assert.equal(o.palette.length, 6);
        assert.equal(o.palette[0], id === 'harvest' ? '#2a1c00' : '#1a1024');
        assert(o.scale <= (id === 'harvest' ? effect === 'nature/spore-burst' ? .25 : .2 : effect === 'status/confused' ? .25 : .3));
        assert.equal(o.y, h.y + (effect === 'nature/spore-burst' ? 1 : effect === 'arcane/blink-in' ? -10 :
          effect === 'status/confused' ? -27 : id === 'cheaptrick' ? -6 : 0));
      }
    }
  });
  check(id + ' 真库/日文字在慢放、演出暂停、时停中冻结，免疫规则不变', () => {
    const s = setup(id, { pixel: true, words: true }); s.cast(3); s.step(53);
    const fx = s.fxSpawns.at(-1).h, word = s.G.uifx.words[0], time = fx.t, wt = word.t;
    s.G.world.cine = {}; s.step(60); s.render(); assert.equal(fx.t, time); assert.equal(word.t, wt);
    s.G.world.cine = null; s.G.time.flowScale = () => 0; s.step(60); assert.equal(fx.t, time);
    s.G.time.immune.add(s.e); s.G.world.slow = .5; s.step(2);
    assert(Math.abs(fx.t - time - 1 / 60) < 1e-7); assert(Math.abs(word.t - wt - 1 / 60) < 1e-7);
  });
  check(id + ' 特效和喊字随换章/换战/结束/失败/击杀/移除/换敌/重试清空', () => {
    const changes = [s => s.G.runId++, s => { s.G.world.fight = { ...s.c }; }, s => s.c.end(), s => s.c.fail(),
      s => { s.e.hp = 0; }, s => { s.e.dead = true; }, s => { s.e.remove = true; },
      s => { s.G.world.combat = false; }, s => { s.c.boss = { ...s.e }; },
      s => { s.c.data = {}; }, s => s.c.attempt++, s => { s.G.world.stage.actors = [s.p]; }];
    for (const change of changes) {
      const s = setup(id, { pixel: true, words: true }); s.cast(3); s.step(53);
      assert(s.fx.count() > 0 && s.G.uifx.words.length === 1);
      change(s); s.step(); assert.equal(s.fx.count(), 0); assert.equal(s.G.uifx.words.length, 0);
    }
    const s = setup(id, { pixel: true, words: true }); s.cast(3); s.step(53); s.cast();
    assert.equal(s.fx.count(), 0); assert.equal(s.G.uifx.words.length, 0);
  });
  check(id + ' 缺库/缺适配器/适配器异常仍保留原三拍及15伤害强化', () => {
    for (const pixel of [undefined, false, true]) for (const strong of [false, true]) {
      const s = setup(id, { pixel });
      if (pixel) s.fx.spawn = () => { throw Error('可选库异常'); };
      s.cast(strong ? 3 : 0); s.step(105); s.render();
      assert.equal(s.p.hp, 985); assert.equal(s.hits().length, strong ? 1 : 3);
      assert.equal(s.fx?.count() || 0, 0);
    }
  });
  check(id + ' 仅强化51帧调用日文喊字与独立字体，缺字黑体补绘且文字在脸上方', () => {
    const s = setup(id, { pixel: true, words: true }); s.cast(); s.step(105); assert.equal(s.wordCalls.length, 0);
    const h = s.cast(3)[0]; s.step(50); assert.equal(s.wordCalls.length, 0); s.step();
    const name = id === 'harvest' ? 'ハーヴェスト・総出' : 'チープ・トリック・背後の囁き';
    assert.equal(s.wordCalls.length, 1); assert.equal(s.wordCalls[0].word, name);
    assert.equal(s.fontCalls[0].text, name); assert(s.fallbackGlyphs.length > 0);
    const w = s.G.uifx.words[0]; assert.equal(w.wx, h.x); assert.equal(w.wy, h.y - 72);
    s.G.uifx.drawWord(s.g, w); assert.equal(s.samples.at(-1).image, w.trialImage);
    s.step(31); assert.equal(s.G.uifx.words.length, 0);
  });
}
check('适配器世界坐标只减相机一次，翻转按原点对齐且继承透明度', () => {
  for (const flip of [false, true]) {
    const s = setup('harvest', { pixel: true }), fx = s.fx;
    const h = fx.spawn('impacts/hit-spark', { x: 120, y: 155, scale: .2, flip, alpha: .5, layer: 'probe' });
    const update = h.inst.update; let updates = 0;
    h.inst.update = dt => { updates++; return update(dt); };
    fx.update(0, 'probe'); assert.equal(updates, 0);
    fx.update(.05, 'probe'); s.g.globalAlpha = .6; fx.draw(s.g, 'probe', 30, 10);
    const sample = s.samples.at(-1);
    assert.equal(sample.x, 0); assert.equal(sample.y, 0); assert.equal(sample.alpha, .3);
    // 参数由 drawImage 独立记录，避免把世界原点误当成画布左上角。
    assert.equal(h.OX, flip ? h.W - 44 : 44); assert.equal(s.g.globalAlpha, .6);
    assert.deepEqual(sample.rect, [Math.round(120 - 30 - h.OX * .2), Math.round(155 - 10 - h.OY * .2),
      Math.round(h.W * .2), Math.round(h.H * .2)]);
    fx.clear('other'); assert.equal(fx.count(), 1); fx.clear('probe'); assert.equal(fx.count(), 0); assert(h.dead);
    assert.equal(fx.spawn('missing/effect', {}), null);
  }
});
if (checks) console.log('第四部非人形试炼轻量QA：' + checks + '项通过');

// 可选真浏览器验收：仅跳过前置试炼，目标关卡仍走原入口、AI、数值及第四次强化。
async function browserCheck() {
  const { chromium } = require(process.env.PLAYWRIGHT_PATH || 'playwright');
  const { serve } = require('./serve');
  const { srv, url } = await serve();
  const out = path.resolve(game, '../../docs/ai/context/20261207-p4-trial-pixelfx');
  fs.mkdirSync(out, { recursive: true });
  const report = { browser: 'Edge', route: '测试内跳过前置关卡，目标关卡使用原试炼入口与数值', battles: [], errors: [] };
  let browser, currentPage;
  try {
    browser = await chromium.launch({ channel: 'msedge', headless: true });
    for (const id of ['b09_harvest', 'b17_cheaptrick']) {
      const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
      currentPage = page;
      page.on('pageerror', error => report.errors.push(error.message));
      page.on('console', message => { if (message.type() === 'error') report.errors.push(message.text()); });
      await page.route('**/story/p4_modes.js', async route => {
        const response = await route.fetch(), text = await response.text();
        const loop = 'for (let i = 0; i < stages.length; i++) {';
        assert.equal(text.split(loop).length - 1, 1);
        await route.fulfill({ response, body: text.replace(loop, 'for (let i = window.__trialStart || 0; i < stages.length; i++) {') });
      });
      await page.goto(url); await page.waitForFunction(() => G.booted, null, { timeout: 60000 });
      await page.evaluate(id => {
        window.__trialStart = G.P4.modes.stages.findIndex(stage => stage.id === id);
        window.__trialQ = null;
        G.P4.modes.unlocked = () => true;
        window.__trialVisual = { casts: [], spawns: [], peak: 0, words: [] };
        const cast = G.standTrialFx.cast;
        G.standTrialFx.cast = (...args) => {
          const q = cast(...args); window.__trialQ = q;
          __trialVisual.casts.push({ strong: q.strong, damage: q.hazards.map(h => h.dmg) }); return q;
        };
        const spawn = JojoFx.spawn;
        JojoFx.spawn = (id, o) => {
          const h = spawn(id, o); __trialVisual.spawns.push({ id, scale: o.scale, ok: !!h });
          __trialVisual.peak = Math.max(__trialVisual.peak, JojoFx.count()); return h;
        };
        const sfx = G.uifx.sfx;
        G.uifx.sfx = function (word, at, o) {
          if (word.includes('・')) __trialVisual.words.push(word);
          return sfx.call(this, word, at, o);
        };
        G.playTrial(['josuke', 'okuyasu']);
      }, id);
      await page.waitForFunction(() => G.ui.noticeBox?.t > .7);
      console.log('Edge进入提示：', await page.evaluate(() => G.ui.state()));
      await page.keyboard.press('Enter', { delay: 45 });
      await page.waitForFunction(id => G.world.fight?.id === id && !G.world.cine, id, { timeout: 30000 });
      await page.keyboard.down('l');
      // 在实际强化火花和招式名共存的帧冻结模拟，截图不受机器速度影响。
      await page.waitForFunction(() => {
        if (__trialQ?.strong && __trialQ.t >= .9 && __trialQ.t < 1.2) { G.scene.frozen = true; return true; }
        return false;
      }, null, { polling: 'raf', timeout: 30000 });
      const screenshot = path.join(out, id + '-strong.png');
      await page.screenshot({ path: screenshot });
      const result = await page.evaluate(() => ({ ...__trialVisual,
        frame: Math.round(__trialQ.t * 60), fight: G.world.fight.id, hp: G.world.player.hp,
        name: G.uifx.words.find(w => w.trialFx)?.word,
        missing: [...G.dbg.missingGlyph], missingImages: [...G.dbg.missingImg],
        active: JojoFx.count(), fontReady: document.fonts.check('bold 16px "Yu Gothic"') }));
      assert.equal(result.fight, id); assert.equal(result.casts.length, 4);
      assert(result.casts[3].strong); assert.deepEqual(result.casts[3].damage, [15]);
      assert(result.spawns.every(fx => fx.ok)); assert(result.peak > 0 && result.peak <= 3);
      assert.equal(result.name, id === 'b09_harvest' ? 'ハーヴェスト・総出' : 'チープ・トリック・背後の囁き');
      await page.evaluate(() => { G.scene.frozen = false; });
      await page.waitForFunction(() => __trialQ.stopped, null, { timeout: 5000 });
      assert.deepEqual(await page.evaluate(() => ({ fx: JojoFx.count(), words: G.uifx.words.filter(w => w.trialFx).length })), { fx: 0, words: 0 });
      report.battles.push({ ...result, screenshot });
      await page.keyboard.up('l'); await page.close();
    }
    assert.deepEqual(report.errors, []);
    console.log('Edge两场第四次强化、火花与日文字截图通过：' + out);
  } catch (error) {
    report.errors.push(error.message);
    if (currentPage && !currentPage.isClosed()) {
      report.failure = await currentPage.evaluate(() => ({ scene: G.scene.name, ui: G.ui.state(), fight: G.world.fight?.id,
        cine: !!G.world.cine, stage: G.world.stage?.id, debug: document.body.innerText.slice(-300), start: window.__trialStart }));
      await currentPage.screenshot({ path: path.join(out, 'failure.png') });
      console.error(report.failure);
    }
    throw error;
  } finally {
    if (browser) await browser.close(); srv.close();
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
  }
}
if (process.argv.includes('--browser') || process.argv.includes('--browser-only'))
  browserCheck().catch(error => { console.error(error); process.exitCode = 1; });
