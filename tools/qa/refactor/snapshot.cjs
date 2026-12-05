// 导出干净启动的注册表；函数按完整源码摘要比较，避免 JSON 静默漏掉剧情与大招。
'use strict';
const { execFileSync } = require('node:child_process');
const C = require('./common.cjs');
async function main() {
  const out = C.inside(process.argv[2] || C.path.join(C.root, 'tools/dev/refactor/_out/snapshot'));
  const browser = await C.playwright().chromium.launch({ headless: true });
  const { server, base } = await C.serve();
  const report = { revision: execFileSync('git', ['rev-parse', 'HEAD'], { cwd: C.root }).toString().trim(), parts: {} };
  try {
    for (const [part, folder] of Object.entries(C.parts)) {
      const context = await browser.newContext();
      const page = await context.newPage();
      const errors = [], failedRequests = [];
      page.on('pageerror', e => errors.push(e.message));
      page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
      page.on('requestfailed', r => failedRequests.push(r.url()));
      try {
        await page.goto(C.url(base, folder));
        await page.waitForFunction(() => window.G?.booted && G.ui.menu, { timeout: 30000 });
        await page.evaluate(() => { G.dbg.hold = true; });
        const snapshot = C.compact(await page.evaluate(C.snapshotInPage));
        C.write(C.path.join(out, part + '.json'), snapshot);
        await page.screenshot({ path: C.path.join(out, part + '-title.png') });
        report.parts[part] = { errors, failedRequests, sha256: C.sha(JSON.stringify(snapshot)),
          counts: Object.fromEntries(['KITS', 'MOVES', 'STAGES', 'STORY'].map(key => [key, Object.keys(snapshot[key]).length])) };
      } catch (error) { report.parts[part] = { failure: String(error), errors, failedRequests }; }
      finally { await context.close(); }
    }
    C.write(C.path.join(out, 'report.json'), report);
    console.log(JSON.stringify(report, null, 2));
    if (Object.values(report.parts).some(p => p.failure || p.errors.length || p.failedRequests.length)) process.exitCode = 1;
  } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
