// 独立运行：node tools/dev/full/test_status_core.cjs。用最小调用方检验契约，不冒充角色实战。
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');
const core = require('../../../engine/status-core.js');
const actor = (extra = {}) => ({ hp: 100, maxHp: 100, team: 'enemy', ...extra });
const self = { event: 'self', success: true };
const hit = { hit: { dmg: 10 } };
const icons = (s, a) => s.snapshot(a).icons.map(i => i.id);
const age = (s, a, id) => s.snapshot(a).icons.find(i => i.id === id)?.ageMs;
const tick = (s, a, dt) => s.step(a, { dt, displayMs: dt * 1000 });
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-8, a + ' ≠ ' + b);
function battle(extra) {
  const logs = [], ko = [], interrupt = [];
  const s = core.create({
    onDot(e) {
      logs.push(e);
      const a = e.target;
      a.hp = Math.max(a.minHp || 0, a.hp - e.damage);
      if (!a.hp) ko.push(e.owner);
    },
    onInterrupt(a) { interrupt.push(a); if (!a.armor) a.atk = null; },
    ...extra
  });
  return { s, logs, ko, interrupt, a: actor(), b: actor({ team: 'player' }) };
}
const grant = (s, a, cast, extra = {}) => s.apply(a, 'shield', { ...self, paid: true, cast, ...extra });

test('普通脚本与 CommonJS 导出相同，全程无需游戏、画布或定时器', () => {
  const env = {};
  vm.runInNewContext(readFileSync(require.resolve('../../../engine/status-core.js'), 'utf8'), env);
  assert.deepEqual(Object.keys(env), ['JojoStatusCore']);
  assert.deepEqual(Array.from(env.JojoStatusCore.ids), core.ids);
  assert.deepEqual(core.ids, ['atk_up','speed_up','shield','slow','def_down','poison','freeze','stun','root','burn']);
  assert.equal(env.JojoStatusCore.create().speed(actor()), 1);
});

test('空挥、格挡、排队、免疫、非战斗对象和失败切态不建状态', () => {
  const { s, a } = battle({ eligible: t => !t.cinematic });
  for (const flag of ['guard','parry','invuln','evade','miss','immune','queued','blocked']) {
    assert.equal(s.apply(a, 'slow', { hit: { dmg: 2, [flag]: true } }), false);
  }
  for (const o of [{}, { hit: { dmg: 0 } }, { event: 'self', success: false }, { ...self, immune: true }]) {
    assert.equal(s.apply(a, 'slow', o), false);
  }
  for (const t of [null, {}, actor({ hp: 0 }), actor({ team: 'object' }), actor({ breakable: {} }),
    actor({ isStand: true }), actor({ cinematic: true }), actor({ _cloneOf: a }), actor({ remove: true })]) {
    assert.equal(s.apply(t, 'slow', hit), false);
  }
  assert.equal(s.apply(a, 'ghost', hit), false);
  assert.equal(s.apply(a, 'slow', { hit: { dmg: 4, t: actor() } }), false);
  assert.equal(s.apply(a, 'slow', { ...hit, factor: 1.5 }), false);
  assert.equal(s.apply(a, 'def_down', { ...hit, seconds: NaN }), false);
  assert.deepEqual(icons(s, a), []);
});

test('同一人连续触发、轮询和慢放不重弹；解除重获重新计龄', () => {
  const { s, a } = battle();
  s.apply(a, 'atk_up', self);
  for (const ms of [2600, 200, 200]) {
    s.step(a, { dt: .1, displayMs: ms });
    s.sync(a);
    s.apply(a, 'atk_up', self);
  }
  const shot = s.snapshot(a);
  assert.equal(shot.icons[0].ageMs, 3000);
  assert.equal(s.direct(a, null), 1.2);
  assert.throws(() => { shot.shieldHp = 500; }, TypeError);
  assert.throws(() => { shot.icons[0].ageMs = 0; }, TypeError);
  assert.throws(() => shot.icons.push({}), TypeError);
  s.remove(a, 'atk_up');
  assert.deepEqual(icons(s, a), []);
  s.apply(a, 'atk_up', self);
  assert.equal(age(s, a, 'atk_up'), 0);
  assert.equal(shot.icons[0].ageMs, 3000);
});

test('玩家和 AI 主动步进：40→50/28，控制结束回原值，不改基础速度', () => {
  const { s, a, b } = battle();
  for (const t of [a, b]) {
    t.speed = 80;
    const walk = () => t.speed * .5 * s.speed(t);
    assert.equal(walk(), 40);
    s.apply(t, 'speed_up', self);
    assert.equal(walk(), 50);
    tick(s, t, 3);
    assert.equal(walk(), 40);
    s.apply(t, 'slow', hit);
    assert.equal(walk(), 28);
    s.apply(t, 'speed_up', self);
    assert.equal(walk(), 35);
    tick(s, t, 2);
    assert.equal(walk(), 50);
    tick(s, t, 1);
    assert.equal(walk(), 40);
    assert.equal(t.speed, 80);
  }
});

test('同类取强、不同源独立到期和解除，旧风速只补差、不突破剧情限速', () => {
  const { s, a } = battle();
  s.apply(a, 'slow', { ...hit, source: 'weak' });
  tick(s, a, .2);
  s.apply(a, 'slow', { ...hit, factor: .1, seconds: .5, source: 'strong' });
  near(s.speed(a), .35);
  tick(s, a, .5);
  near(s.speed(a), .7);
  assert.equal(age(s, a, 'slow'), 700);
  s.sync(a, { slow: .36 });
  near(.36 * s.speed(a), .36);
  s.apply(a, 'slow', { ...hit, factor: .2, source: 'strong' });
  near(.36 * s.speed(a), .35);
  s.sync(a, { slow: .15 });
  near(.15 * s.speed(a), .15);
  s.remove(a, 'slow', 'strong');
  s.sync(a);
  near(s.speed(a), .7);
  s.remove(a, 'slow', 'weak');
  s.apply(a, 'speed_up', { ...self, factor: 3 });
  assert.equal(s.speed(a), 1.5);
});

test('同招直伤 20→24/25，原换甲和破绽已算的倍率不再乘，伤后只过盾一次', () => {
  const { s, a, b } = battle();
  const damage = (base = 20) => Math.round(base * s.direct(b, a));
  assert.equal(damage(), 20);
  s.apply(b, 'atk_up', self);
  assert.equal(damage(), 24);
  tick(s, b, 3);
  assert.equal(damage(), 20);
  s.apply(a, 'def_down', hit);
  assert.equal(damage(), 25);
  assert.equal(s.direct(a, b), 1);
  s.apply(b, 'atk_up', self);
  assert.equal(damage(), 30);
  s.sync(b, { atk_up: 1.2, speed_up: 1.25 });
  s.sync(a, { def_down: 1.5 });
  assert.equal(damage(20 * 1.2 * 1.5), 36);
  assert.equal(s.speed(b), 1);
  s.sync(a, { def_down: 1.1 });
  near(s.direct(b, a) * 1.1, 1.25);
  tick(s, a, 2.5);
  assert.equal(s.direct(b, a), 1);
  assert.deepEqual(icons(s, a), ['def_down']);
  s.sync(a);
  assert.deepEqual(icons(s, a), []);
});

test('盾满血可见、提示淡完仍有效：100+20 → 100+8 → 95+0；剧情绕开吸收池', () => {
  const { s, a } = battle();
  assert.ok(grant(s, a, 'init'));
  tick(s, a, 3.1);
  assert.equal(age(s, a, 'shield'), 3100);
  assert.equal(s.snapshot(a).shieldHp, 20);
  assert.equal(s.absorb(a, 999, 'story'), 999);
  a.hp -= s.absorb(a, 12, 'direct');
  assert.deepEqual([a.hp, s.snapshot(a).shieldHp], [100, 8]);
  a.hp -= s.absorb(a, 13, 'direct');
  assert.deepEqual([a.hp, s.snapshot(a).shieldHp, a.maxHp], [95, 0, 100]);
  assert.deepEqual(icons(s, a), []);
  assert.ok(grant(s, a, 'another'));
  assert.equal(s.absorb(a, 999, 'dot'), 979);
});

test('盾不叠池、换甲不刷新、同一施放多段不可补盾；过期、重授和冷却', () => {
  const { s, a } = battle();
  a.maxHp = 103;
  assert.equal(grant(s, a, null), false);
  assert.equal(grant(s, a, 0, { paid: false }), false);
  assert.ok(grant(s, a, 1, { paid: false, cooldown: 6 }));
  s.absorb(a, 17, 'direct');
  assert.equal(grant(s, a, 1), false);
  assert.equal(grant(s, a, 2), false);
  assert.equal(s.snapshot(a).shieldHp, 3);
  tick(s, a, 5);
  assert.equal(s.snapshot(a).shieldHp, 0);
  assert.equal(grant(s, a, 3), false);
  tick(s, a, 1);
  for (const id of [1, 2, 3]) assert.equal(grant(s, a, id), false);
  assert.ok(grant(s, a, 4));
  assert.equal(age(s, a, 'shield'), 0);
  s.remove(a, 'shield');
  assert.equal(grant(s, a, 4), false);
});

test('毒整秒末跳与低帧等价，持续伤害不走直伤、硬直或回能路径', () => {
  for (const deltas of [[1,1,1,1], [4], [2.5,1.5], Array(240).fill(1/60)]) {
    const { s, a, b, logs, interrupt } = battle();
    s.apply(b, 'atk_up', self);
    s.apply(a, 'def_down', hit);
    s.apply(a, 'poison', { ...hit, owner: b });
    const hp = [a.hp];
    for (const dt of deltas) { tick(s, a, dt); hp.push(a.hp); }
    if (deltas.length === 4) assert.deepEqual(hp, [100,98,96,94,92]);
    assert.equal(a.hp, 92);
    assert.equal(interrupt.length, 0);
    assert.equal(logs.length, 4);
    assert.ok(logs.every(e => e.owner === b && e.damage === 2 && e.id === 'poison'));
    assert.deepEqual(icons(s, a), []);
  }
});

test('每 0.2 秒刷新毒不重置首跳；同周期最强来源退出后归属回退', () => {
  const { s, a, b, logs } = battle();
  for (let i = 0; i < 10; i++) {
    s.apply(a, 'poison', { ...hit, owner: b });
    tick(s, a, .2);
  }
  assert.equal(a.hp, 96);
  assert.equal(age(s, a, 'poison'), 2000);
  const c = actor();
  s.apply(a, 'poison', { ...hit, owner: c, damage: 4, seconds: 1 });
  tick(s, a, 5);
  assert.deepEqual(logs.map(e => e.damage), [2,2,4,2,2]);
  assert.deepEqual(logs.map(e => e.owner === c), [false,false,true,false,false]);
  assert.deepEqual(icons(s, a), []);
});

test('毒火共用一份盾，低帧按时序处理，盾与末跳同刻先扣盾', () => {
  const { s, a, b, logs } = battle();
  grant(s, a, 1, { seconds: 1 });
  s.absorb(a, 15, 'direct');
  for (const id of ['poison', 'burn']) s.apply(a, id, { ...hit, owner: b });
  tick(s, a, 4);
  assert.deepEqual(logs.map(e => [e.id, e.damage]), [['burn',1],['burn',2],['poison',2],['poison',2],['poison',2]]);
  assert.equal(a.hp, 91);
});

test('跳伤前重新检查剧情免伤，不扣盾，不积压，解除后只结算下一跳', () => {
  const { s, a, b, logs } = battle({ allowDot: t => !t.protected });
  grant(s, a, 1);
  s.apply(a, 'poison', { ...hit, owner: b });
  a.protected = true;
  tick(s, a, 3.5);
  assert.equal(s.snapshot(a).shieldHp, 20);
  a.protected = false;
  tick(s, a, .5);
  assert.equal(s.snapshot(a).shieldHp, 18);
  assert.deepEqual(icons(s, a), ['shield']);
  assert.equal(logs.length, 0);
});

test('旧燃烧、定身只读；接管后无第二条计时器，普通受击不产生眩晕', () => {
  const { s, a, b, logs } = battle();
  s.apply(a, 'burn', { ...hit, owner: b });
  a.burn = Object.freeze({ until: 8, _next: 1, owner: b });
  a.rootT = .6; a.rootImmuneT = 1; a.stunT = .4;
  s.sync(a);
  assert.equal(s.apply(a, 'burn', { ...hit, owner: b }), false);
  assert.equal(s.apply(a, 'root', hit), false);
  assert.deepEqual(icons(s, a), ['root','burn']);
  assert.deepEqual(s.control(a), { move: false, act: true });
  assert.equal(s.speed(a), 0);
  tick(s, a, 4);
  assert.deepEqual([a.rootT, a.burn._next, logs.length], [.6,1,0]);
  a.rootT = 0; a.burn = null;
  s.sync(a);
  tick(s, a, 3);
  assert.deepEqual(icons(s, a), []);
  assert.equal(a.hp, 100);
  s.sync(a, { stun: true, poison: true });
  assert.deepEqual(icons(s, a), ['poison','stun']);
  assert.equal(s.apply(a, 'poison', { ...hit, owner: b }), false);
  tick(s, a, 4);
  assert.equal(logs.length, 0);
});

test('冰冻只限本体移动与新出招；显式眩晕仅中断一次，尊重首领免控', () => {
  const { s, a, b, interrupt } = battle({ immune: (t, id) => t.boss && ['freeze','stun'].includes(id) });
  a.atk = 'combo'; b.boss = true;
  for (const id of ['freeze','stun']) assert.equal(s.apply(b, id, hit), false);
  s.apply(a, 'freeze', hit);
  assert.deepEqual(s.control(a), { move: false, act: false });
  assert.equal(a.atk, 'combo');
  assert.deepEqual(s.control(b), { move: true, act: true });
  tick(s, a, .8);
  assert.deepEqual(s.control(a), { move: true, act: true });
  s.apply(a, 'stun', hit);
  s.apply(a, 'stun', hit);
  assert.equal(a.atk, null);
  assert.equal(interrupt.length, 1);
  tick(s, a, .5);
  a.armor = true; a.atk = 'protected';
  s.apply(a, 'stun', hit);
  assert.equal(a.atk, 'protected');
});

test('战斗秒与展示毫秒分离，暂停全停、剧情和时停不偷跳不补墙钟', () => {
  const { s, a, b } = battle();
  s.apply(a, 'poison', { ...hit, owner: b });
  s.step(a, { dt: 4, displayMs: 4000, paused: true });
  assert.equal(age(s, a, 'poison'), 0);
  s.step(a, { dt: 4, displayMs: 800, stopped: true });
  s.step(a, { dt: 4, displayMs: 900, locked: true });
  assert.equal(age(s, a, 'poison'), 1700);
  tick(s, a, .9);
  assert.equal(a.hp, 100);
  tick(s, a, .1);
  assert.equal(a.hp, 98);
});

test('单帧击败一次，剧情保底、回调换波和无效实例', () => {
  const { s, a, b, ko, logs } = battle();
  a.hp = 2;
  for (const id of ['poison','burn']) s.apply(a, id, { ...hit, owner: b });
  tick(s, a, 10);
  assert.deepEqual(ko, [b]);
  assert.equal(logs.length, 1);
  a.hp = 2; a.minHp = 1;
  assert.deepEqual(icons(s, a), []);
  s.apply(a, 'poison', { ...hit, owner: b });
  tick(s, a, 5);
  assert.equal(a.hp, 1);
  assert.equal(ko.length, 1);
  let count = 0;
  const next = core.create({ onDot() { count++; next.clear(a); } });
  next.apply(a, 'burn', { ...hit, owner: b });
  tick(next, a, 3);
  assert.equal(count, 1);
});

test('同 cid 不串人，不同战斗不串部；换波、重试和旧回调', () => {
  const { s, a, b } = battle();
  a.cid = b.cid = 'same';
  s.apply(a, 'speed_up', self);
  assert.equal(s.speed(b), 1);
  const other = core.create();
  assert.deepEqual(icons(other, a), []);
  s.clear(a);
  assert.deepEqual(icons(s, a), []);
  grant(s, a, 1);
  s.end();
  assert.equal(s.apply(a, 'speed_up', self), false);
  assert.equal(s.snapshot(a).shieldHp, 0);
  assert.equal(grant(other, a, 1), true);
});

test('无归属或缺少结算回调不能仅挂图，十态同屏源序稳定', () => {
  const { s, a, b } = battle();
  assert.equal(s.apply(a, 'poison', hit), false);
  assert.equal(core.create().apply(a, 'burn', { ...hit, owner: b }), false);
  assert.equal(core.create().apply(a, 'stun', hit), false);
  a.rootT = .5;
  s.sync(a);
  for (const id of [...core.ids].reverse()) {
    if (id === 'shield') grant(s, a, 1);
    else if (id !== 'root') assert.ok(s.apply(a, id, { ...hit, owner: b }));
  }
  assert.deepEqual(icons(s, a), core.ids);
});

// 调用模型只替代非跟随云在原采样点的结算，不创建云、不改变移动或触发时机。
function touch(s, a, owner, cloud, strike) {
  if (cloud.follow) return false;
  const result = s.firstHit(a, cloud, () => {
    if (strike) return strike();
    a.hp -= s.absorb(a, 4, 'direct');
    return { dmg: 4, t: a };
  });
  return !!result && s.apply(a, 'poison', { hit: result, owner, period: .4, damage: 4, seconds: 2.4 });
}

test('福葛 I：同云出入、末跳后再入不重打；两目标各自 4 + 6×4 = 28，U 不接', () => {
  const { s, a, b, logs } = battle();
  const c = actor(), q = Object.freeze({ follow: false, start: 0, end: 2.8 });
  assert.equal(touch(s, a, b, { follow: true }), false);
  assert.equal(touch(s, a, b, q, () => ({ invuln: true, dmg: 0 })), false);
  assert.equal(a.hp, 100);
  for (const t of [a, c]) assert.ok(touch(s, t, b, q));
  tick(s, c, 2.8);
  const curve = [a.hp];
  for (let i = 0; i < 6; i++) {
    tick(s, a, .4);
    if (i === 2 || i === 5) assert.equal(touch(s, a, b, q, () => assert.fail('同云重击')), false);
    curve.push(a.hp);
  }
  assert.deepEqual(curve, [96,92,88,84,80,76,72]);
  assert.equal(c.hp, 72);
  assert.equal(logs.length, 12);
  assert.ok(logs.every(e => e.owner === b && e.damage === 4));
  assert.deepEqual(icons(s, a), []);
});

test('福葛 I：新云单独首击、刷新不改 0.4 秒下一跳，不叠毒，不改通用毒', () => {
  const { s, a, b, logs } = battle();
  const q1 = {}, q2 = {};
  touch(s, a, b, q1);
  tick(s, a, .7);
  assert.equal(a.hp, 92);
  touch(s, a, b, q2);
  assert.equal(a.hp, 88);
  assert.equal(age(s, a, 'poison'), 700);
  tick(s, a, .1);
  assert.equal(a.hp, 84);
  assert.deepEqual(icons(s, a), ['poison']);
  tick(s, a, 2.3);
  assert.equal(a.hp, 64);
  assert.equal(logs.length, 7);
  assert.deepEqual(icons(s, a), []);
  s.apply(a, 'poison', { ...hit, owner: b });
  tick(s, a, 4);
  assert.equal(a.hp, 56);
  assert.equal(s.apply(a, 'poison', { ...hit, owner: b, period: 0 }), false);
});

test('晚进云、离云、短时停与低帧：按目标计时，最后一跳可在云消失后', () => {
  const { s, a, b, logs } = battle();
  const q = { start: 0, end: 2.8 };
  tick(s, a, 2.4);
  touch(s, a, b, q);
  tick(s, a, .4);
  assert.equal(a.hp, 92);
  s.step(a, { dt: 3, stopped: true, displayMs: 3000 });
  assert.equal(a.hp, 92);
  tick(s, a, 2);
  assert.equal(a.hp, 72);
  assert.equal(logs.length, 6);
});
