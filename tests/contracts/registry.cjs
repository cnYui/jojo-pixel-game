// 用独立小数据验证失败路径，避免真实旧表的历史缺项把契约测试变成只检查启动。
'use strict';
const assert = require('node:assert/strict');
const { createRegistry } = require('../../engine/shared/registry.js');
require('../../engine/shared/registry-validators.js');
const { importLegacy, exportLegacy } = require('../../engine/shared/legacy-g-adapter.js');
let count = 0;
function test(name, run) { run(); count++; console.log('PASS：' + name); }
const asset = { id: 'hero_front', kind: 'portrait', path: 'assets/front.png', source: 'test', license: 'test', reuseScope: 'part_only' };
const move = { id: 'hero_j1', ownerId: 'hero', slot: 'J1', kind: 'melee', windupMs: 100, activeMs: 60, recoveryMs: 140, range: [0, 40], damage: 10, energy: 2 };
const hero = { id: 'hero', name: '主角', role: 'hero', partyOrder: 1, standId: 'stand', portraitFront: 'hero_front', spriteSet: 'hero_front', stats: { hp: 130, speed: 64 }, moveIds: ['hero_j1'] };
function valid() {
  const r = createRegistry({ strict: true });
  r.register('asset', asset); r.register('hero', hero); r.register('move', move);
  r.register('stand', { id: 'stand', name: '替身', ownerIds: ['hero'] });
  return r;
}
test('有效实体与双向引用', () => assert(valid().assertValid({ assetExists: p => p === asset.path })));
test('同类型重复 ID 报错', () => assert.throws(() => valid().register('hero', hero), /重复 ID/));
test('不同类型可以共用 ID', () => {
  const r = createRegistry({ strict: true }); r.register('story', { id: 'same', run() {} });
  r.register('renderer', { id: 'same', draw() {} }); assert(r.assertValid());
});
test('宽容模式保留首条并收集重复错误', () => {
  const r = createRegistry(); r.register('story', { id: 'story', run() {} });
  assert.equal(r.register('story', { id: 'story', run() {} }), null);
  assert(r.validate().some(e => e.code === 'duplicate'));
});
test('登记记录深冻结但输入保持可写', () => {
  const input = { id: 'hero', stats: { hp: 10, speed: 1 }, nested: [[1]], run() {} };
  const r = createRegistry(), copy = r.register('kit', input);
  assert(Object.isFrozen(copy) && Object.isFrozen(copy.stats) && Object.isFrozen(copy.nested[0]));
  input.stats.hp = 20; assert.equal(copy.stats.hp, 10); assert(!Object.isFrozen(input.run));
  assert.throws(() => { copy.stats.hp = 30; }, TypeError);
});
test('缺少引用失败', () => {
  const r = createRegistry(); r.register('move', move);
  assert(r.validate().some(e => e.code === 'reference' && e.target === 'hero'));
  assert.throws(() => r.assertValid(), /缺少引用/);
});
test('素材路径缺字段或物理文件缺失均失败', () => {
  const r = valid(); assert(r.validate({ assetExists: () => false }).some(e => e.code === 'asset_path'));
  const bad = createRegistry(); const { path, ...missing } = asset; bad.register('asset', missing);
  assert(bad.validate().some(e => e.field === 'path'));
});
test('素材拒绝越界与绝对路径', () => {
  for (const path of ['../outside.png', 'C:/outside.png', '/outside.png', 'assets/../outside.png']) {
    const r = createRegistry(); r.register('asset', { ...asset, path }); assert(r.validate().some(e => e.field === 'path'));
  }
});
test('缺少字段及负数、无穷值、倒置范围失败', () => {
  for (const patch of [{ windupMs: -1 }, { activeMs: Infinity }, { range: [40, 0] }, { damage: -1 }, { energy: NaN }]) {
    const r = createRegistry(); r.register('move', { ...move, ...patch }); assert(r.validate().some(e => e.code === 'field'));
  }
  const r = createRegistry(); r.register('hero', { id: 'bad', stats: { hp: 0, speed: -1 } });
  assert(r.validate().filter(e => e.code === 'field').length > 2);
});
test('缺 ID、未知类型与新 ID 格式失败', () => {
  assert.throws(() => createRegistry({ strict: true }).register('hero', {}), /缺少/);
  const r = createRegistry(); r.register('unknown', { id: 'UPPER' }); assert(r.validate().length);
  const u = createRegistry(); u.register('story', { id: 'UPPER', run() {} }); assert(u.validate().some(e => e.field === 'id'));
});
test('HUD 正面与发布横屏规则', () => {
  const r = createRegistry(); r.register('hud', { id: 'battle', portraitView: 'side' });
  r.register('release', { id: 'release', orientation: 'portrait' });
  assert(r.validate().some(e => e.field === 'portraitView')); assert(r.validate().some(e => e.field === 'orientation'));
});
test('旧表完整导入导出，秒转换只作用于副本', () => {
  const fn = () => 1, G = { KITS: { hero: { hp: 130, speed: 64, combo: ['UPPER'], special: { run: fn } } },
    MOVES: { UPPER: { dur: .4, active: [.1, .2], dmg: 10, reach: [0, 40] } }, STAGES: {}, STORY: { prologue: fn },
    CHAPTERS: [{ key: 'prologue', title: '序章', run: fn }], P5_EPISODES: { ch2: { scenes: [{ id: 'scene' }] } }, D: {} };
  const before = JSON.stringify(G), r = createRegistry(); importLegacy(G, r);
  const result = exportLegacy(r); for (const key of ['KITS', 'MOVES', 'STAGES', 'STORY', 'CHAPTERS', 'P5_EPISODES']) assert.deepEqual(result[key], G[key]);
  assert.equal(JSON.stringify(G), before); assert(!Object.isFrozen(G.KITS.hero));
  assert.equal(r.get('move', 'UPPER').windupMs, 100); assert.equal(r.get('move', 'UPPER').activeMs, 100);
  assert.equal(r.get('move', 'UPPER').recoveryMs, 200); assert.equal(G.MOVES.UPPER.dur, .4);
  G.KITS.hero.hp = 999; assert.equal(r.get('kit', 'hero').legacy.value.hp, 130);
  assert.equal(r.get('kit', 'hero').legacy.value.special.run, fn); assert(r.assertValid());
});
test('特殊键不会污染原型，循环值可复制', () => {
  const value = JSON.parse('{"id":"special","__proto__":{"polluted":true}}'); value.self = value;
  const r = createRegistry(), copy = r.register('kit', value);
  assert.equal({}.polluted, undefined); assert.equal(copy.self, copy); assert(Object.isFrozen(copy));
});
test('旧无命中窗口哨兵不换算成负收招', () => {
  const r = createRegistry(), raw = { dur: 2 / 3, melee: false, active: [99, 99] };
  importLegacy({ MOVES: { BACK: raw } }, r);
  const record = r.get('move', 'BACK');
  assert.equal(record.recoveryMs, undefined); assert.equal(record.windupMs, undefined);
  assert.deepEqual(record.legacy.value.active, [99, 99]); assert(r.assertValid());
});
console.log('PASS：' + count + ' 项契约测试。');
