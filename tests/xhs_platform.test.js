/* 用手写桥接与时钟复现数据保护边界，不把 Node 结果当作真机验收。 */
'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const root = path.join(__dirname, '..', 'tools', 'xhs');
const tests = [];
function test(name, run) { tests.push({ name, run }); }
const key = 'jojo-test-progress', bundle = 'jojo-test-storage-v1';
const pack = items => JSON.stringify({ v: 1, items });
const plain = value => JSON.parse(JSON.stringify(value));
async function settle() { for (let i = 0; i < 16; i++) await Promise.resolve(); }
function fixture(options = {}) {
  const disk = options.disk || new Map([[bundle, pack({ [key]: '{"max":3}' })]]);
  const old = options.old || new Map();
  const calls = [], legacyCalls = [];
  let now = 100000, nextTimer = 1, reloads = 0;
  const timers = new Map();
  const localStorage = {
    get length() { legacyCalls.push(['length']); return old.size; },
    key(i) { legacyCalls.push(['key', i]); return [...old.keys()][i] || null; },
    getItem(k) { legacyCalls.push(['getItem', k]); return old.has(k) ? old.get(k) : null; },
    setItem(k, v) { legacyCalls.push(['setItem', k]); old.set(k, String(v)); },
    removeItem(k) { legacyCalls.push(['removeItem', k]); old.delete(k); }
  };
  const defaults = {
    getLaunchOptions: () => ({ errMsg: 'getLaunchOptions:ok', miniToolEnv: { buildVersion: options.asyncVersion || 9550001 } }),
    getStorage: ({ key: k }) => ({ errMsg: 'getStorage:ok', data: disk.has(k) ? disk.get(k) : '' }),
    setStorage: ({ key: k, data }) => { disk.set(k, data); return { errMsg: 'setStorage:ok' }; },
    removeStorage: ({ key: k }) => { disk.delete(k); return { errMsg: 'removeStorage:ok' }; },
    getStorageInfo: () => ({ errMsg: 'getStorageInfo:ok', keys: [...disk.keys()] }),
    vibrateShort: () => ({ errMsg: 'vibrateShort:ok' }),
    vibrateLong: () => ({ errMsg: 'vibrateLong:ok' }),
    rewardAuthor: () => ({ errMsg: 'rewardAuthor:ok' }),
    setCloseRetentionEnabled: () => ({ errMsg: 'setCloseRetentionEnabled:ok' }),
    setKeepScreenOn: () => ({ errMsg: 'setKeepScreenOn:ok' }),
    share: () => ({ errMsg: 'share:ok' }),
    interactionOpenApi: () => ({ errMsg: 'interactionOpenApi:ok' }),
    addCloudStorage: ({ items }) => ({ errMsg: 'addCloudStorage:ok', data: items.map((_, i) => ({ id: 'row-' + i, status: 'SUCCESS' })) }),
    updateCloudStorage: ({ items }) => ({ errMsg: 'updateCloudStorage:ok', data: items.map(item => ({ id: item.id, status: 'SUCCESS' })) }),
    queryCloudStorage: () => ({ errMsg: 'queryCloudStorage:ok', items: [] }),
    removeCloudStorage: ({ ids }) => ({ errMsg: 'removeCloudStorage:ok', data: ids.map(id => ({ id, status: 'SUCCESS' })) }),
    submitScore: ({ score }) => ({ errMsg: 'submitScore:ok', score }),
    getRankList: () => ({ errMsg: 'getRankList:ok', data: [] }),
    getMyRank: () => ({ errMsg: 'getMyRank:ok', status: 'NO_SCORE', rank: null, score: null })
  };
  const handlers = Object.assign(defaults, options.methods || {}), miniTool = {};
  Object.keys(handlers).forEach(name => {
    if (handlers[name] === null) return;
    miniTool[name] = function (args) { calls.push({ name, args }); return handlers[name](args); };
  });
  class FakeDate extends Date { static now() { return now; } }
  const notices = [], window = {
    name: options.windowName || '', localStorage, XHS_REWARD: options.reward,
    __XHS_ABIL: Object.assign({ id: 'test', prefix: 'jojo-test-', keyRe: '^jojo-test-', bundleKey: bundle,
      onNotice: message => notices.push(message) }, options.config || {}),
    xhs: options.noXhs ? undefined : { miniTool: options.noMini ? undefined : miniTool,
      launchOptions: options.noSync ? undefined : { miniToolEnv: { buildVersion: options.version === undefined ? 9550001 : options.version } } },
    addEventListener() {}, location: { reload() { reloads++; } }
  };
  const context = vm.createContext({ window, Date: FakeDate, console,
    setTimeout(fn, ms) { const id = nextTimer++; timers.set(id, { at: now + ms, fn }); return id; },
    clearTimeout(id) { timers.delete(id); } });
  function load(file) { vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context, { filename: file }); }
  load('xhs_platform.js'); load('xhs_cloud.js');
  return { window, api: window.XHSPlatform, store: window.XHSStore, haptic: window.XHSHaptic,
    calls, disk, old, legacyCalls, notices, handlers, context, load,
    ready: window.XHSStore.ready,
    count(name) { return calls.filter(call => call.name === name).length; },
    get reloads() { return reloads; },
    async advance(ms) {
      now += ms;
      for (const [id, timer] of [...timers]) if (timer.at <= now) { timers.delete(id); timer.fn(); }
      await settle();
    }
  };
}

test('版本去掉编译序号，异步补读与未知版本都按门槛处理', async () => {
  for (const value of [9462004, '9462999']) {
    const f = fixture({ version: value }); await f.ready;
    assert.strictEqual(f.api.getBuildVersion(), 9462);
    assert(f.api.atLeast(9460)); assert(!f.api.atLeast(9490));
  }
  const f = fixture({ noSync: true, asyncVersion: 9533007 });
  assert.strictEqual(f.api.getBuildVersion(), 0); await f.ready;
  assert.strictEqual(f.api.getBuildVersion(), 9533); assert(f.api.reward.available());
  for (const value of [0, -1, '9.55.0', ' 9550001', 9007199254740992, {}, NaN]) {
    const unknown = fixture({ version: value, methods: { getLaunchOptions: () => { throw Error('不可用'); } } });
    await unknown.ready; assert.strictEqual(unknown.api.getBuildVersion(), 0);
    assert.strictEqual(unknown.store.status().writable, false); assert.strictEqual(unknown.legacyCalls.length, 0);
  }
});

test('各原生能力严格遵守独立版本门槛', async () => {
  const gates = { getStorage: 9460, interactionOpenApi: 9490, vibrateShort: 9500, queryCloudStorage: 9510,
    submitScore: 9510, share: 9530, rewardAuthor: 9533, setCloseRetentionEnabled: 9533, setKeepScreenOn: 9550 };
  for (const [method, minimum] of Object.entries(gates)) {
    const low = fixture({ version: (minimum - 1) * 1000 + 999 }); await low.ready;
    assert.strictEqual(low.api.available(method), false, method);
    const ok = fixture({ version: minimum * 1000 }); await ok.ready;
    assert.strictEqual(ok.api.available(method), true, method);
  }
  const missing = fixture({ methods: { vibrateShort: null, rewardAuthor: null } }); await missing.ready;
  assert(!missing.haptic.fire('hit')); assert(!missing.api.reward.available());
});

test('触感映射、同类合并与每秒十二次上限', async () => {
  const f = fixture(); await f.ready;
  const expected = { tap: 'light', light: 'light', hit: 'medium', hurt: 'heavy', parry: 'heavy', ultimate: 'heavy' };
  for (const [kind, type] of Object.entries(expected)) {
    assert(f.haptic.fire(kind)); assert.deepStrictEqual(plain(f.calls[f.calls.length - 1].args), { type });
  }
  assert(f.haptic.fire('finish')); assert.strictEqual(f.count('vibrateLong'), 1);
  assert(!f.haptic.fire('invalid')); assert(!f.haptic.fire('hit'));
  const rate = fixture(); await rate.ready;
  assert(rate.haptic.fire('hit')); await rate.advance(59); assert(!rate.haptic.fire('hit'));
  await rate.advance(1); assert(rate.haptic.fire('hit'));
  for (let i = 2; i < 12; i++) { await rate.advance(60); assert(rate.haptic.fire('hit')); }
  await rate.advance(60); assert(!rate.haptic.fire('hit')); assert.strictEqual(rate.count('vibrateShort'), 12);
  await rate.advance(340); assert(rate.haptic.fire('hit'));
  const silent = fixture({ methods: { vibrateShort: () => Promise.reject(Error('失败')), vibrateLong: () => { throw Error('失败'); } } });
  await silent.ready; assert.doesNotThrow(() => { silent.haptic.fire('hit'); silent.haptic.fire('finish'); }); await settle();
});

test('读取失败与损坏数据禁止迁移及覆盖，保留本次内存修改', async () => {
  for (const methods of [{ getStorage: () => Promise.reject(Error('读取失败')) },
    { getStorage: () => ({ errMsg: 'getStorage:ok', data: '{broken' }) },
    { getStorage: () => ({ errMsg: 'getStorage:fail denied', data: '' }) }]) {
    const f = fixture({ old: new Map([[key, '{"max":1}']]), methods }); await f.ready;
    const before = f.disk.get(bundle);
    assert.strictEqual(f.store.status().writable, false); assert(f.notices.length);
    assert.strictEqual(await f.store.setItem(key, '{"max":4}'), false);
    assert.strictEqual(f.store.getItem(key), '{"max":4}');
    assert.strictEqual(f.disk.get(bundle), before); assert.strictEqual(f.count('setStorage'), 0);
    assert.strictEqual(f.legacyCalls.length, 0); assert.strictEqual(await f.store.flush(), false);
  }
});

test('未确认的写入不能判成功，失败保留内存并允许显式重试', async () => {
  for (const result of [undefined, {}, { errMsg: 'setStorage:fail quota' }]) {
    const f = fixture({ methods: { setStorage: () => result } }); await f.ready;
    assert.strictEqual(await f.store.setItem(key, '{"max":8}'), false);
    assert.strictEqual(f.store.getItem(key), '{"max":8}'); assert.strictEqual(await f.store.flush(), false);
    assert.strictEqual(f.store.status().write, 'failed'); assert.strictEqual(JSON.parse(f.disk.get(bundle)).items[key], '{"max":3}');
    f.handlers.setStorage = ({ key: k, data }) => { f.disk.set(k, data); return { errMsg: 'setStorage:ok' }; };
    assert.strictEqual(await f.store.retry(), true); assert.strictEqual(await f.store.flush(), true);
  }
});

test('旧浏览器存档只迁移一次，迁移完成及后续修改都不双写', async () => {
  const old = new Map([[key, '{"max":2}']]), disk = new Map();
  const f = fixture({ old, disk }); await f.ready;
  assert.strictEqual(f.store.getItem(key), '{"max":2}'); assert(f.count('getStorage') >= 2);
  assert.strictEqual(f.count('setStorage'), 1); assert.strictEqual(JSON.parse(disk.get(bundle)).migrated, true);
  const reads = f.legacyCalls.length;
  assert(await f.store.setItem(key, '{"max":5}')); assert.strictEqual(f.legacyCalls.length, reads);
  assert.strictEqual(old.get(key), '{"max":2}');
  const again = fixture({ old, disk }); await again.ready;
  assert.strictEqual(again.store.getItem(key), '{"max":5}'); assert.strictEqual(again.legacyCalls.length, 0);
  assert.strictEqual(again.count('setStorage'), 0);
  await again.store.removeItem(key); assert.strictEqual(again.store.getItem(key), null); assert.deepStrictEqual(plain(again.store.keys()), []);
  const third = fixture({ old, disk }); await third.ready; assert.strictEqual(third.store.getItem(key), null); assert.strictEqual(third.legacyCalls.length, 0);
});

test('空档、迁移写入失败与迁移读回不符分别处理', async () => {
  const empty = fixture({ disk: new Map() }); await empty.ready;
  assert.strictEqual(empty.store.status().read, 'empty'); assert(empty.store.status().writable);
  const failed = fixture({ disk: new Map(), old: new Map([[key, '{"max":7}']]), methods: { setStorage: () => undefined } });
  await failed.ready; assert.strictEqual(failed.store.getItem(key), '{"max":7}'); assert(!failed.store.status().writable);
  let reads = 0;
  const wrong = fixture({ disk: new Map(), old: new Map([[key, '{"max":7}']]), methods: {
    getStorage: () => ({ errMsg: 'getStorage:ok', data: ++reads === 1 ? '' : pack({ [key]: '{"max":1}' }) }) } });
  await wrong.ready; assert(!wrong.store.status().writable); assert.strictEqual(wrong.store.getItem(key), '{"max":7}');
});

test('第三部旧整包及四五部 storage-v1 可读取，旧容器数据优先', async () => {
  const disk = new Map([['old-save', JSON.stringify({ v: 1, t: 123, keys: { progress: '{"max":9}' } })]]);
  const f = fixture({ disk, old: new Map([[key, '{"max":1}']]), config: { legacyBundleKeys: ['old-save'] } });
  await f.ready; assert.strictEqual(f.store.getItem(key), '{"max":9}'); assert.strictEqual(f.legacyCalls.length, 0);
  assert(disk.has('old-save')); assert(disk.has(bundle));
  const existing = fixture(); assert.throws(() => existing.store.getItem(key), /ready/); await existing.ready;
  assert.strictEqual(existing.store.getItem(key), '{"max":3}'); assert.strictEqual(existing.legacyCalls.length, 0);
});

test('只有明确旧版本或无 miniTool 才使用浏览器兼容存储', async () => {
  for (const options of [{ version: 9459999 }, { noMini: true }, { noXhs: true }]) {
    const f = fixture(Object.assign({ old: new Map([[key, '{"max":6}']]) }, options)); await f.ready;
    assert.strictEqual(f.store.status().mode, 'legacy'); assert.strictEqual(f.store.getItem(key), '{"max":6}');
    assert(await f.store.setItem(key, '{"max":8}')); assert.strictEqual(f.old.get(key), '{"max":8}'); assert.strictEqual(f.count('setStorage'), 0);
  }
  const missing = fixture({ methods: { getStorage: null } }); await missing.ready;
  assert.strictEqual(missing.legacyCalls.length, 0); assert(!missing.store.status().writable);
});

test('赞赏一次主动调用，显式入口可再用，刷新不重复且不改存档', async () => {
  const f = fixture(); await f.ready; const before = f.disk.get(bundle);
  await Promise.all([f.api.reward.autoPromptOnce(), f.api.reward.autoPromptOnce(), f.api.reward.autoPromptOnce()]);
  assert.strictEqual(f.count('rewardAuthor'), 1); assert.strictEqual(f.disk.get(bundle), before);
  assert(await f.api.enableRetention()); assert.deepStrictEqual(plain(f.calls.filter(c => c.name === 'setCloseRetentionEnabled')[0].args), { enabled: true });
  await f.advance(800); assert(await f.api.reward.open()); assert.strictEqual(f.count('rewardAuthor'), 2);
  const reload = fixture({ windowName: f.window.name }); await reload.ready;
  assert.strictEqual(await reload.api.reward.autoPromptOnce(), false); assert.strictEqual(reload.count('rewardAuthor'), 0);
  const off = fixture({ reward: false }); await off.ready;
  assert(!off.api.reward.available()); assert.strictEqual(await off.api.reward.autoPromptOnce(), false);
  assert.strictEqual(await off.api.enableRetention(), false); assert.strictEqual(off.count('rewardAuthor'), 0);
  const failure = fixture({ methods: { rewardAuthor: () => Promise.reject(Error('失败')) } }); await failure.ready;
  assert.strictEqual(await failure.api.reward.autoPromptOnce(), false); await failure.api.reward.autoPromptOnce(); assert.strictEqual(failure.count('rewardAuthor'), 1);
});

test('常亮只传布尔并静默处理不支持或失败', async () => {
  const f = fixture(); await f.ready;
  assert(await f.api.keepScreenOn(true)); assert(await f.api.keepScreenOn(false));
  assert.strictEqual(await f.api.keepScreenOn(1), false);
  assert.deepStrictEqual(plain(f.calls.filter(c => c.name === 'setKeepScreenOn').map(c => c.args)), [{ keepScreenOn: true }, { keepScreenOn: false }]);
  const low = fixture({ version: 9549999 }); await low.ready; assert.strictEqual(await low.api.keepScreenOn(true), false); assert.strictEqual(low.count('setKeepScreenOn'), 0);
  const failed = fixture({ methods: { setKeepScreenOn: () => { throw Error('失败'); } } }); await failed.ready; assert.strictEqual(await failed.api.keepScreenOn(true), false);
});

test('云端 UNKNOWN 只查询，同次并发、不同载荷及刷新都不重发', async () => {
  const methods = { addCloudStorage: () => ({ errMsg: 'addCloudStorage:ok', data: [{ id: '', status: 'UNKNOWN' }] }) };
  const f = fixture({ methods }); await f.ready;
  const params = { collection: 'save', items: [{ content: { n: 0, c: 1, t: 1, d: { [key]: '{"max":4}' } } }] };
  const results = await Promise.all([f.api.cloud.add(params), f.api.cloud.add(params)]);
  assert.strictEqual(results[0].status, 'UNKNOWN'); assert.strictEqual(results[1].status, 'UNKNOWN');
  assert.strictEqual(f.count('addCloudStorage'), 1); assert(f.count('queryCloudStorage') >= 2);
  const changed = plain(params); changed.items[0].content.t = 2;
  assert.strictEqual((await f.api.cloud.add(changed)).status, 'UNKNOWN'); assert.strictEqual(f.count('addCloudStorage'), 1);
  const reload = fixture({ disk: f.disk, methods }); await reload.ready;
  assert.strictEqual((await reload.api.cloud.add(params)).status, 'UNKNOWN'); assert.strictEqual(reload.count('addCloudStorage'), 0);
});

test('云端 UNKNOWN 可通过内容查询确认成功，2004 同样不得重发', async () => {
  const content = { n: 0, c: 1, t: 2, d: { [key]: '{"max":5}' } };
  const f = fixture({ methods: {
    addCloudStorage: () => Promise.reject({ errCode: 2004, errMsg: 'addCloudStorage:fail unknown' }),
    queryCloudStorage: () => ({ errMsg: 'queryCloudStorage:ok', items: [{ id: 'confirmed', content }] })
  } }); await f.ready;
  const params = { collection: 'save', items: [{ content }] };
  assert.strictEqual((await f.api.cloud.add(params)).status, 'SUCCESS');
  assert.strictEqual((await f.api.cloud.add(params)).data[0].id, 'confirmed'); assert.strictEqual(f.count('addCloudStorage'), 1);
});

test('云写入逐项检查，删除部分失败不报成功，查询按 nextCursor 超过五页', async () => {
  const f = fixture({ methods: {
    removeCloudStorage: () => ({ errMsg: 'removeCloudStorage:ok', data: [{ id: 'a', status: 'SUCCESS' }, { id: 'b', status: 'FAILED' }] }),
    queryCloudStorage: args => {
      const page = Number(args.cursor || 0);
      return { errMsg: 'queryCloudStorage:ok', items: [{ id: 'p' + page }], hasMore: false, nextCursor: page < 7 ? String(page + 1) : undefined };
    }
  } }); await f.ready;
  const result = await f.api.cloud.remove({ collection: 'save', ids: ['a', 'b'] });
  assert.strictEqual(result.status, 'FAILED'); assert.strictEqual(result.data[0].status, 'SUCCESS');
  assert.strictEqual((await f.api.cloud.queryAll({ collection: 'save', limit: 20 })).length, 8);
  assert.strictEqual(f.count('queryCloudStorage'), 8);
  await assert.rejects(f.api.cloud.remove({ collection: 'save', ids: ['a', 'a'] }), /重复/);
});

test('云档恢复等本机确认后刷新，写失败不刷新', async () => {
  let acknowledge;
  const f = fixture({ methods: { setStorage: ({ key: k, data }) => new Promise(resolve => {
    acknowledge = () => { f.disk.set(k, data); resolve({ errMsg: 'setStorage:ok' }); };
  }) } }); await f.ready;
  const snapshot = { complete: true, t: 99, d: { [key]: '{"max":9}' } };
  const restoring = f.api.cloudSave.restore(snapshot); await settle();
  assert.strictEqual(f.reloads, 0); assert(acknowledge); acknowledge(); assert.strictEqual(await restoring, true); assert.strictEqual(f.reloads, 1);
  const failure = fixture({ methods: { setStorage: () => undefined } }); await failure.ready;
  assert.strictEqual(await failure.api.cloudSave.restore(snapshot), false); assert.strictEqual(failure.reloads, 0);
  assert.strictEqual(failure.store.getItem(key), '{"max":9}');
});

test('未授权云存储和排行榜隐藏入口，不把查询失败当空档', async () => {
  const f = fixture({ methods: { queryCloudStorage: () => Promise.reject({ errCode: 1006 }), getRankList: () => Promise.reject({ errCode: 1005 }) } }); await f.ready;
  await assert.rejects(f.api.cloud.queryAll({ collection: 'save' })); assert(!f.api.cloud.available());
  await assert.rejects(f.api.ranking.list()); assert(!f.api.ranking.available());
  await assert.rejects(f.api.ranking.list()); assert.strictEqual(f.count('getRankList'), 1);
  assert.strictEqual(f.count('addCloudStorage'), 0);
});

test('不同云档与不完整分片不自动覆盖，重复分片不能冒充完整', async () => {
  const content = { n: 0, c: 1, t: 1, d: { [key]: '{"max":8}' } };
  for (const rows of [[{ id: 'a', content }], [{ id: 'a', content: Object.assign({}, content, { c: 2 }) }],
    [{ id: 'a', content }, { id: 'b', content }]]) {
    const f = fixture({ methods: { queryCloudStorage: () => ({ errMsg: 'queryCloudStorage:ok', items: rows }) } }); await f.ready;
    await f.api.cloudSave.start(); await f.store.setItem(key, '{"max":4}'); await f.advance(30000);
    assert.strictEqual(f.count('addCloudStorage'), 0); assert.strictEqual(f.count('updateCloudStorage'), 0);
    assert.strictEqual(f.reloads, 0);
  }
});

test('各部配置隔离前缀和图片，完整版只换展示配置，损坏业务 JSON 锁住写入', async () => {
  for (const part of ['p3', 'p4', 'p5', 'p6']) {
    const window = { XHS_PART: part, XHS_VARIANT: 'full' };
    vm.runInNewContext(fs.readFileSync(path.join(root, 'xhs_abil_cfg.js'), 'utf8'), { window });
    const cfg = window.__XHS_ABIL, businessKey = cfg.prefix + 'progress';
    assert.strictEqual(cfg.prefix, 'jojo-' + part + '-first-');
    assert.strictEqual(window.__XHS_ILLUSTRATION_DATA.subtitle, '完整版');
    assert(window.__XHS_ILLUSTRATION_DATA.image.indexOf('./assets/share_art/') === 0);
    const damaged = fixture({ config: cfg, disk: new Map([[cfg.bundleKey, pack({ [businessKey]: 'not-json' })]]) });
    await damaged.ready; assert.strictEqual(damaged.store.status().read, 'corrupt');
    assert.strictEqual(damaged.count('setStorage'), 0);
  }
});

test('薄层 G.store 桥接保留 JSON、hydrate、flush 与恢复通知', async () => {
  const f = fixture(); await f.ready; const gameStore = f.api.createGameStore();
  assert.deepStrictEqual(plain(gameStore.get('progress', null)), { max: 3 });
  assert.strictEqual(gameStore.get('missing', 8), 8);
  assert(await gameStore.set('progress', { max: 7 })); assert(await gameStore.flush());
  assert.strictEqual(gameStore.status().xhs, true); assert.strictEqual(gameStore.status().local, null);
  let notifications = 0; gameStore.onLoad(() => notifications++);
  await f.store.replace({ [key]: '{"max":9}' }); assert.strictEqual(notifications, 1);
  assert.strictEqual(gameStore.get('progress', null).max, 9);
  await gameStore.remove('progress'); assert.strictEqual(gameStore.get('progress', null), null);
  const cyclic = {}; cyclic.self = cyclic; assert.strictEqual(await gameStore.set('progress', cyclic), false);
});

test('读取超时不会碰旧存储或覆盖，云日志落盘失败不发送远端请求', async () => {
  const waiting = fixture({ methods: { getStorage: () => new Promise(() => {}) } });
  await settle(); await waiting.advance(5000); await waiting.ready;
  assert.strictEqual(waiting.store.status().read, 'read-error');
  assert.strictEqual(await waiting.store.setItem(key, '{}'), false);
  assert.strictEqual(waiting.count('setStorage'), 0); assert.strictEqual(waiting.legacyCalls.length, 0);
  const f = fixture({ methods: { setStorage: () => undefined } }); await f.ready;
  await assert.rejects(f.api.cloud.add({ collection: 'save', items: [{ content: { test: 1 } }] }), /持久化/);
  assert.strictEqual(f.count('addCloudStorage'), 0);
});

test('云删除 UNKNOWN 与更新缺项只查询对账，失败查询不能冒充空结果', async () => {
  const f = fixture({ methods: {
    removeCloudStorage: () => ({ errMsg: 'removeCloudStorage:ok', data: [{ id: 'a', status: 'UNKNOWN' }] }),
    queryCloudStorage: () => Promise.reject(Error('离线'))
  } }); await f.ready;
  const params = { collection: 'save', ids: ['a'] };
  assert.strictEqual((await f.api.cloud.remove(params)).status, 'UNKNOWN');
  assert.strictEqual((await f.api.cloud.remove(params)).status, 'UNKNOWN'); assert.strictEqual(f.count('removeCloudStorage'), 1);
  const update = fixture({ methods: { updateCloudStorage: () => ({ errMsg: 'updateCloudStorage:ok', data: [] }) } }); await update.ready;
  const updateParams = { collection: 'save', items: [{ id: 'a', content: { changed: true } }] };
  assert.strictEqual((await update.api.cloud.update(updateParams)).status, 'UNKNOWN');
  await update.api.cloud.update(updateParams); assert.strictEqual(update.count('updateCloudStorage'), 1);
});

test('界面重复挂载不重复赞赏，保留分享与评论入口', async () => {
  function node(tag) {
    return { tagName: tag, children: [], style: {}, listeners: {}, textContent: '',
      appendChild(child) { this.children.push(child); child.parentNode = this; return child; },
      removeChild(child) { this.children.splice(this.children.indexOf(child), 1); child.parentNode = null; },
      setAttribute(name, value) { this[name] = value; },
      addEventListener(name, callback) { (this.listeners[name] || (this.listeners[name] = [])).push(callback); },
      click() { (this.listeners.click || []).forEach(fn => fn({ stopPropagation() {} })); }
    };
  }
  const body = node('body');
  function all(el) { return [el].concat(...el.children.map(all)); }
  const document = { body, readyState: 'complete', createElement: node, addEventListener() {},
    querySelector() { return null; }, getElementById(id) { return all(body).find(el => el.id === id) || null; } };
  const f = fixture(); await f.ready; f.window.document = document; f.context.document = document;
  f.window.__XHS_SHARE_ART = { poster: () => Promise.resolve('data:image/jpeg;base64,AA=='),
    preview: () => node('img'), present: () => Promise.resolve(), reveal() {} };
  f.api.cloudSave.start = async () => false;
  f.load('xhs_abilities.js'); await settle(); f.api.ui.mount(); await settle();
  assert.strictEqual(f.count('rewardAuthor'), 1); assert.strictEqual(f.count('setCloseRetentionEnabled'), 1);
  assert(document.getElementById('xhs-reward-btn')); assert(document.getElementById('xhs-rank-btn'));
  f.api.ui.menu(); all(body).find(el => el.textContent === '分享给好友').click(); await settle();
  assert.strictEqual(f.count('share'), 1);
  f.api.ui.menu(); all(body).find(el => el.textContent === '发评论').click(); await settle();
  assert.strictEqual(f.count('interactionOpenApi'), 1);
  assert.strictEqual(f.calls.filter(call => call.name === 'interactionOpenApi')[0].args.payload.action, 'post_comment');
});

test('完整云档链路可备份、更新、缩减分片、换设备恢复', async () => {
  const remote = new Map(); let sequence = 0;
  const methods = {
    queryCloudStorage: args => ({ errMsg: 'queryCloudStorage:ok', items: [...remote].filter(([id]) => !args.ids || args.ids.indexOf(id) >= 0)
      .map(([id, content]) => ({ id, collection: 'save', content })) }),
    addCloudStorage: ({ items }) => ({ errMsg: 'addCloudStorage:ok', data: items.map(item => {
      const id = 'cloud-' + ++sequence; remote.set(id, plain(item.content)); return { id, status: 'SUCCESS' };
    }) }),
    updateCloudStorage: ({ items }) => ({ errMsg: 'updateCloudStorage:ok', data: items.map(item => {
      remote.set(item.id, plain(item.content)); return { id: item.id, status: 'SUCCESS' };
    }) }),
    removeCloudStorage: ({ ids }) => ({ errMsg: 'removeCloudStorage:ok', data: ids.map(id => { remote.delete(id); return { id, status: 'SUCCESS' }; }) })
  };
  const f = fixture({ methods }); await f.ready;
  assert(await f.api.cloudSave.start()); assert.strictEqual(remote.size, 1);
  await f.store.setItem('jojo-test-bag-a', JSON.stringify('a'.repeat(30000)));
  await f.store.setItem('jojo-test-bag-b', JSON.stringify('b'.repeat(30000)));
  assert(await f.api.cloudSave.push()); assert.strictEqual(remote.size, 2);
  assert((await f.api.cloudSave.latest()).complete);
  await f.store.removeItem('jojo-test-bag-a'); await f.store.removeItem('jojo-test-bag-b');
  await f.store.setItem(key, '{"max":10}'); assert(await f.api.cloudSave.push()); assert.strictEqual(remote.size, 1);
  assert.strictEqual(f.count('removeCloudStorage'), 1);
  const other = fixture({ methods, disk: new Map([[bundle, pack({})]]) }); await other.ready;
  assert(await other.api.cloudSave.start()); assert.strictEqual(other.reloads, 1);
  assert.strictEqual(other.store.getItem(key), '{"max":10}'); assert.strictEqual(await other.store.flush(), true);
});

test('批量部分失败再次提交只重试 FAILED 项，不重发已成功项', async () => {
  let attempts = 0;
  const f = fixture({ methods: { addCloudStorage: ({ items }) => {
    attempts++;
    if (attempts === 1) return { errMsg: 'addCloudStorage:ok', data: [{ id: 'first', status: 'SUCCESS' }, { id: '', status: 'FAILED' }] };
    assert.strictEqual(items.length, 1); assert.strictEqual(items[0].content.item, 2);
    return { errMsg: 'addCloudStorage:ok', data: [{ id: 'second', status: 'SUCCESS' }] };
  } } }); await f.ready;
  const params = { collection: 'test', items: [{ content: { item: 1 } }, { content: { item: 2 } }] };
  assert.strictEqual((await f.api.cloud.add(params)).status, 'FAILED');
  const retry = await f.api.cloud.add(params);
  assert.strictEqual(retry.status, 'SUCCESS'); assert.deepStrictEqual(plain(retry.data.map(item => item.id)), ['first', 'second']);
  await f.api.cloud.add(params); assert.strictEqual(f.count('addCloudStorage'), 2);
});

test('真实游戏存在 #loading 遮罩时，等标题页就绪再主动弹出赞赏，容器拦截非手势调用时首次点按兜底拉起', async () => {
  function node(tag) {
    return { tagName: tag, children: [], style: {}, listeners: {}, textContent: '',
      appendChild(child) { this.children.push(child); child.parentNode = this; return child; },
      removeChild(child) { this.children.splice(this.children.indexOf(child), 1); child.parentNode = null; },
      contains(target) { return target === this || this.children.some(c => c.contains && c.contains(target)); },
      setAttribute(name, value) { this[name] = value; },
      addEventListener(name, callback) { (this.listeners[name] || (this.listeners[name] = [])).push(callback); }
    };
  }
  const body = node('body'), loading = node('div'); loading.id = 'loading'; body.appendChild(loading);
  const docListeners = new Map();
  function all(el) { return [el].concat(...el.children.map(all)); }
  const document = { body, readyState: 'complete', createElement: node,
    addEventListener(name, fn) { (docListeners.get(name) || (docListeners.set(name, []), docListeners.get(name))).push(fn); },
    removeEventListener(name, fn) { const list = docListeners.get(name) || []; const i = list.indexOf(fn); if (i >= 0) list.splice(i, 1); },
    querySelector() { return null; }, getElementById(id) { return all(body).find(el => el.id === id) || null; } };
  let rewardTries = 0;
  const f = fixture({ methods: { rewardAuthor: () => (++rewardTries === 1 ? Promise.reject(Error('need gesture')) : { errMsg: 'rewardAuthor:ok' }) } });
  await f.ready; f.window.document = document; f.context.document = document; f.window.G = { booted: false };
  f.api.cloudSave.start = async () => false;
  f.load('xhs_abilities.js'); await settle();
  assert.strictEqual(f.count('rewardAuthor'), 0);
  body.removeChild(loading); f.window.G.booted = true;
  await f.advance(120); await f.advance(250);
  assert.strictEqual(f.count('rewardAuthor'), 1);
  await f.advance(850);
  (docListeners.get('click') || []).slice().forEach(fn => fn({ target: body }));
  await settle();
  assert.strictEqual(f.count('rewardAuthor'), 2);
  (docListeners.get('click') || []).slice().forEach(fn => fn({ target: body }));
  await settle();
  assert.strictEqual(f.count('rewardAuthor'), 2);
});

const deadline = setTimeout(() => { console.error('自测未在十秒内全部完成'); process.exitCode = 1; }, 10000);
(async function () {
  for (const item of tests) { await item.run(); console.log('通过：' + item.name); }
  clearTimeout(deadline);
  console.log(tests.length + ' 项自测通过');
})().catch(error => { clearTimeout(deadline); console.error(error); process.exitCode = 1; });
