// 正式入口验证快照、兼容导出与历史缺项；历史问题独立留证，不让运行时变成硬门禁。
'use strict';
const assert = require('node:assert/strict');
const C = require('./common.cjs');
const { pathToFileURL } = require('node:url');
require('./sync-runtime.cjs');
async function main() {
  const baseline = C.path.resolve(process.argv[2] || 'tools/dev/refactor/_out/before');
  const out = C.inside(process.argv[3] || C.path.join(C.root, 'tools/dev/refactor/_out/contracts'));
  const browser = await C.playwright().chromium.launch({ headless: true });
  const { server, base } = await C.serve();
  const report = { ok: false, parts: {} };
  const knownDiagnostics = JSON.parse(C.fs.readFileSync(C.path.join(C.root, 'tests/contracts/legacy-diagnostics.json')));
  try {
    for (const [part, folder] of Object.entries(C.parts)) {
      const context = await browser.newContext(), page = await context.newPage();
      const errors = [], requests = [], versions = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => {
        if (m.type() === 'error') errors.push(m.text());
        if (m.text().startsWith('[JoJo.registry]')) versions.push(m.text());
      });
      page.on('requestfailed', r => requests.push(r.url()));
      try {
        await page.goto(C.url(base, folder));
        await page.waitForFunction(() => window.G?.booted && G.ui.menu);
        await page.evaluate(() => { G.dbg.hold = true; });
        const snapshot = C.compact(await page.evaluate(C.snapshotInPage));
        const imported = C.compact(await page.evaluate('(' + C.snapshotInPage.toString() + ')(JoJo.legacy.exportLegacy(JoJo.data))'));
        const expected = JSON.parse(C.fs.readFileSync(C.path.join(baseline, part + '.json')));
        assert.deepEqual(snapshot, expected, part + ' 改动前后注册表不同');
        assert.deepEqual(imported, snapshot, part + ' 兼容导出丢失旧字段');
        const state = await page.evaluate(() => ({
          result: JoJo.legacy.result, diagnostics: JoJo.data.validate(),
          assets: JoJo.data.list('asset').map(r => ({ id: r.id, path: r.path })),
          frozen: ['KITS', 'MOVES', 'STAGES', 'STORY'].every(key => !Object.isFrozen(G[key]) && Object.values(G[key]).every(v => typeof v === 'function' || !Object.isFrozen(v))),
          recordsFrozen: JoJo.data.types().every(t => JoJo.data.list(t).every(Object.isFrozen)),
        }));
        const missingPaths = state.assets.filter(a => !C.fs.existsSync(C.path.resolve(folder, a.path)));
        assert.deepEqual(state.result.errors, [], part + ' 导入异常');
        assert.deepEqual(state.diagnostics, knownDiagnostics[part], part + ' 出现未登记的契约问题');
        assert.deepEqual(missingPaths, [], part + ' 素材路径缺失');
        assert(state.frozen && state.recordsFrozen, '冻结范围不正确');
        assert.deepEqual(errors, [], part + ' console/pageerror'); assert.deepEqual(requests, [], part + ' 网络失败');
        assert.equal(versions.length, 1, '启动应打印一次注册表版本');
        C.write(C.path.join(out, part + '.json'), snapshot);
        report.parts[part] = { ok: true, snapshotEqual: true, legacyRoundTripEqual: true, errors, requests, versions,
          counts: state.result.counts, diagnostics: state.diagnostics, assetPathsChecked: state.assets.length, missingPaths };
        // 人为制造错误仍能刷新到标题，证明诊断不会让游戏启动失败。
        await context.addInitScript(() => document.addEventListener('DOMContentLoaded', () => {
          JoJo.data.register('move', { id: 'bad_move', ownerId: 'missing', windupMs: -1 });
          JoJo.data.register('move', { id: 'bad_move' });
        }));
        await page.reload(); await page.waitForFunction(() => G.booted && G.ui.menu);
        assert(await page.evaluate(() => JoJo.data.validate().some(e => e.code === 'duplicate')));
        assert.deepEqual(errors, [], part + ' 错误记录影响了启动');
        report.parts[part].invalidRecordsDoNotBlockBoot = true;
        const offlineContext = await browser.newContext(), offline = await offlineContext.newPage();
        try {
          offline.on('pageerror', e => errors.push(e.message));
          offline.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
          await offline.goto(pathToFileURL(C.path.join(folder, 'index.html')).href);
          await offline.waitForFunction(() => window.G?.booted && G.ui.menu);
          assert.deepEqual(errors, [], part + ' file:// 启动错误');
          report.parts[part].offlineBoot = true;
        } finally { await offlineContext.close(); }
        console.log('PASS：' + part + ' 快照及兼容导出一致、无头启动与容错启动无错误；历史诊断 ' + state.diagnostics.length + ' 项。');
      } finally { await context.close(); }
    }
    report.ok = true;
  } finally {
    C.write(C.path.join(out, 'report.json'), report);
    await browser.close(); await new Promise(resolve => server.close(resolve));
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
