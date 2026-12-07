// 隔离图片时序，验证真正的 UI 入口不会把旧战斗的异步结果插回世界。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const read = file => fs.readFileSync(path.resolve(__dirname, '../engine', file), 'utf8');

function runtime() {
  let complete, fail, loads = 0, legacy = 0;
  const image = { complete: true, naturalWidth: 300, naturalHeight: 152 };
  const spec = { image: 'figure', x: 0, y: 0, w: 150, h: 152 };
  const G = { runId: 1, clk: { ui: 0 }, KITS: { actor: { standId: 'spirit' } },
    world: { fight: { attempt: 0 }, insert: null },
    D: { img: { figure: 'fixture' }, heroes: { actor: { stand: 'spirit' } }, chars: {}, stands: { enemySpirit: { owner: 'alias' } },
      pixelCutins: { actors: { actor: 'shared', alias: 'shared' }, files: { shared: { cutin: spec, vs: { ...spec, h: 128 } } } } },
    res: { loadPack() { loads++; return new Promise((res, rej) => { complete = res; fail = rej; }); } },
    image: () => image, ready: im => !!im?.complete,
    loadRemasteredPortrait() { legacy++; return null; },
    remasteredPortrait: () => null,
    mkCanvas: () => ({ g: context() }) };
  vm.runInNewContext(read('pixel-cutins.js') + read('ui_cards.js'), { window: { G }, console });
  return { G, complete: () => complete(), fail: () => fail(Error('模拟图片包失败')), counts: () => ({ loads, legacy }) };
}
function context() {
  const calls = [];
  return new Proxy({ calls, imageSmoothingEnabled: true }, { get(target, key) {
    return key in target ? target[key] : (...args) => calls.push([key, ...args]);
  } });
}
const flush = async () => { for (let i = 0; i < 16; i++) await Promise.resolve(); };
const options = { cid: 'actor', hero: 'actor', enemy: 'alias', portrait: 'actor' };
async function test() {
  for (const method of ['cutin', 'enemyCutin', 'vs']) {
    const input = method === 'vs' ? options : { ...options, enemy: undefined };
    for (const change of ['结束', '换战斗', '换章', '重试', '清场']) {
      const r = runtime(), G = r.G, old = G.world.fight;
      const pending = G.uifx[method](input);
      if (change === '结束') G.world.fight = null;
      if (change === '换战斗') G.world.fight = {};
      if (change === '换章') G.runId++;
      if (change === '重试') old.attempt++;
      if (change === '清场') G.uifx.clear();
      const lock = G.world.cine = { by: '后续剧情' };
      r.complete(); await pending;
      assert.equal(G.uifx.cut, null); assert.equal(G.uifx.ecut, null); assert.equal(G.uifx.vsCur, null);
      assert.equal(G.world.insert, null); assert.equal(G.world.cine, lock);
    }
    const r = runtime(), G = r.G;
    const pending = G.uifx[method](input);
    r.complete(); await flush();
    const scene = G.uifx[method === 'cutin' ? 'cut' : method === 'vs' ? 'vsCur' : 'ecut'];
    assert.ok(method === 'vs' ? scene.heroPixel && scene.enemyPixel : scene.pixel);
    assert.equal(r.counts().loads, 1, '共用基名只加载一次');
    assert.equal(G.pixelCutins.resolve('spirit').base, 'shared');
    assert.equal(G.pixelCutins.resolve('enemySpirit').base, 'shared', '敌方替身按元数据本体回退');
    const g = context();
    G.pixelCutins.draw(g, method === 'vs' ? scene.heroPixel : scene.pixel, 5.4, 7.9, true, 1.8);
    assert.equal(g.imageSmoothingEnabled, false);
    assert.ok(g.calls.some(c => c[0] === 'scale' && c[1] === -1));
    assert.ok(g.calls.some(c => c[0] === 'translate' && c[1] === 5 && c[2] === 8));
    if (method === 'cutin') {
      scene.A = { draw() { throw Error('合成立绘不得再画旧替身'); } };
      G.uifx.renderCutin(scene, .3);
    }
    const nextInsert = G.world.insert = { by: '后续剧情' };
    G.world.fight = null; G.uifx.update(0);
    await pending;
    assert.equal(G.world.insert, nextInsert, '不能清掉后续剧情的插入画面');
    G.world.insert = null;
    const fallback = G.uifx[method]({ cid: 'missing', portrait: 'missing', hero: 'missing', enemy: method === 'vs' ? 'missing' : undefined });
    await flush();
    const legacy = G.uifx[method === 'cutin' ? 'cut' : method === 'vs' ? 'vsCur' : 'ecut'];
    assert.ok(legacy); assert.ok(!legacy.pixel && !legacy.heroPixel && !legacy.enemyPixel);
    assert.ok(r.counts().legacy > 0);
    if (method === 'cutin') {
      let drawn = 0;
      legacy.A = { has: () => true, draw() { drawn++; } };
      G.uifx.renderCutin(legacy, .3);
      assert.equal(drawn, 1, '缺图时保留原替身画法');
    }
    G.uifx.clear(); await fallback;
    const failed = runtime(), f = failed.G;
    const failedTask = f.uifx[method](input);
    failed.fail(); await flush();
    const failureScene = f.uifx[method === 'cutin' ? 'cut' : method === 'vs' ? 'vsCur' : 'ecut'];
    assert.ok(failureScene && !failureScene.pixel && !failureScene.heroPixel && !failureScene.enemyPixel);
    assert.ok(failed.counts().legacy > 0);
    f.uifx.clear(); await failedTask;
  }
  console.log('像素立绘：三种入口、新旧画法、共享加载、替身回退、整数镜像、15 种迟到与播放中取消全部通过');
}
test().catch(error => { console.error(error); process.exitCode = 1; });
