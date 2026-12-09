// 第三部逐章通关入口：复用已有路线，固定 60 Hz 推进，避免快进改变战斗规则。
// NODE_PATH 指向 Playwright 所在目录；node tools/dev/p3_play.js --chapter prologue --out %TEMP%/p3/prologue/fast
// 加 --keyboard 使用真实 DOM 键盘；两种模式均从标题选章，不写血量、剧情旗标或存档。
'use strict';
const fs = require('fs');
const path = require('path');
const os = require('os');
const http = require('http');
const net = require('net');
const { spawn } = require('child_process');
const { chromium } = require('playwright');
const args = process.argv.slice(2);
const opt = (k, d) => args.includes(k) ? args[args.indexOf(k) + 1] : d;
const root = path.resolve(__dirname, '../..');
const chapter = opt('--chapter', 'prologue');
const out = path.resolve(opt('--out', path.join(os.tmpdir(), 'jojo-p3', chapter, args.includes('--keyboard') ? 'keyboard' : 'fast')));
if (out === root || out.startsWith(root + path.sep)) throw new Error('通关输出必须放在仓库外的临时目录');
if (!/^(prologue|ch([1-9]|10|11)|final)$/.test(chapter)) throw new Error('无效章节：' + chapter);
fs.mkdirSync(out, { recursive: true });

// 每帧采样而非只看最后一张快照，防止短暂的战斗、标记和音效孤儿漏报。
function helpers() {
  G.dbg.hold = true;
  const evidence = window.__p3 = { marks: [], fights: [], stages: [], events: [], rushLoops: [], ambientLoops: [], rushLoopLeaks: [], inputs: 0 };
  let lastFight = null, lastStage = null;
  const mark = G.S.mark;
  G.S.mark = function (id) {
    evidence.marks.push({ t: G.clk.ui, id, stage: G.world.stage?.id });
    return mark.apply(this, arguments);
  };
  const ev = G.dbg.ev;
  G.dbg.ev = function (type, data) {
    if (/error|missing|unknown/.test(type)) evidence.events.push({ t: G.clk.ui, type, ...data });
    return ev.apply(this, arguments);
  };
  const rushNames = new Set(Object.values(G.KITS || {}).map(k => k?.rush?.loop).filter(Boolean));
  // 篝火和火焰连打共用音频名，按调用入口辨认环境音，不能只凭名称判漏停。
  let ambientDepth = 0;
  const ambient = G.S.ambient;
  G.S.ambient = function () {
    ambientDepth++;
    try { return ambient.apply(this, arguments); }
    finally { ambientDepth--; }
  };
  let loops = [];
  const loop = G.audio.loop;
  G.audio.loop = function (name) {
    const h = loop.apply(this, arguments);
    if (h?.stop && rushNames.has(name)) {
      const r = { name, h, live: true, t: G.clk.ui, bad: 0,
        scripted: !G.world.combat, stage: G.world.stage?.id };
      const life = { name, opened: r.t, stage: r.stage };
      r.life = life;
      (ambientDepth ? evidence.ambientLoops : evidence.rushLoops).push(life);
      const stop = h.stop;
      h.stop = function () { r.live = false; life.stopped = G.clk.ui; return stop.apply(this, arguments); };
      if (!ambientDepth) loops.push(r);
    }
    return h;
  };
  const channel = new MessageChannel();
  const yieldTask = () => new Promise(resolve => { channel.port1.onmessage = resolve; channel.port2.postMessage(0); });
  window.__p3step = async frames => {
    for (let i = 0; i < frames; i++) {
      G.dbg.tick(1);
      await yieldTask();
      const W = G.world, stage = W.stage?.id || null, fight = W.combat ? W.fight?.id : null;
      if (stage !== lastStage) { evidence.stages.push({ t: G.clk.ui, id: stage }); lastStage = stage; }
      if (fight !== lastFight) {
        if (fight) evidence.fights.push({ t: G.clk.ui, id: fight });
        lastFight = fight;
      }
      const ticking = !W.cine && (W.combat || W.free);
      const owned = new Set((W.stage?.actors || []).filter(a => ticking && a.state === 'rush' && a.rush && !a.hold).map(a => a.rush.loop));
      for (const r of loops) {
        if (!r.live || r.flagged) continue;
        // 剧情欧拉插画自行持有循环句柄；到下一场景、恢复自由移动或章末仍在响才是漏停。
        if (r.scripted && r.stage === stage && !W.free && !G.ui.menu) continue;
        if (owned.has(r.h)) r.bad = 0;
        else if (++r.bad >= 2) {
          r.flagged = true;
          const owner = W.stage?.actors.find(a => a.rush?.loop === r.h);
          evidence.rushLoopLeaks.push({ ...r.life, seen: G.clk.ui, stage, fight,
            owner: owner ? { cid: owner.cid, state: owner.state, stopT: owner.stopT,
              frozen: G.time?.isFrozen(owner), hold: owner.hold, script: !!owner.script } : null,
            cine: W.cine?.by, hitStop: G.hitStopAll_t, advancing: ticking });
        }
      }
      loops = loops.filter(r => r.live);
    }
    return G.clk.ui;
  };
}

(async () => {
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml', '.wav': 'audio/wav', '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2' };
  const server = http.createServer((req, res) => {
    const file = path.resolve(root, '.' + decodeURIComponent(new URL(req.url, 'http://localhost').pathname));
    if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    });
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  let browser;
  const errors = [], consoleErrors = [];
  try {
    const probe = net.createServer();
    await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
    const cdpPort = probe.address().port;
    await new Promise(resolve => probe.close(resolve));
    browser = await chromium.launch({ headless: !args.includes('--headed'), args: ['--autoplay-policy=no-user-gesture-required', `--remote-debugging-port=${cdpPort}`] });
    const context = await browser.newContext({ viewport: { width: 960, height: 540 }, storageState: opt('--storage', undefined) });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push({ kind: 'pageerror', message: e.message, stack: e.stack }));
    page.on('console', m => { if (m.type() === 'error') consoleErrors.push(m.text()); });
    await page.goto(`http://127.0.0.1:${server.address().port}/index.html?touch=0`);
    await page.waitForFunction(() => window.G && G.booted && G.ui.menu, null, { timeout: 60000 });
    await page.keyboard.press('Shift');
    await page.evaluate(helpers);
    const childArgs = ['-B', path.join(__dirname, 'p3_bot.py'), '--ws', `http://127.0.0.1:${cdpPort}`, '--chapter', chapter, '--out', out, '--max-min', opt('--max-min', '45')];
    if (args.includes('--keyboard')) childArgs.push('--keyboard');
    if (args.includes('--no-shots')) childArgs.push('--no-shots');
    const code = await new Promise((resolve, reject) => {
      const child = spawn(opt('--python', 'python'), childArgs, { stdio: 'inherit', env: { ...process.env, PYTHONIOENCODING: 'utf-8' } });
      child.on('error', reject); child.on('exit', resolve);
    });
    const reportPath = path.join(out, 'report.json');
    const report = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : { errors: [{ kind: 'missing_bot_report', code }] };
    const evidence = await page.evaluate(() => ({ ...window.__p3, missingArt: [...(G.dbg.missingArt || [])], progress: G.progress.info(), clock: G.clk.ui }));
    Object.assign(report, { chapter, mode: args.includes('--keyboard') ? 'keyboard' : 'fast', evidence, pageErrors: errors, consoleErrors });
    report.errors.push(...errors, ...consoleErrors.map(message => ({ kind: 'console_error', message })));
    const chapterIndex = chapter === 'prologue' ? 0 : chapter === 'final' ? 12 : Number(chapter.slice(2));
    if (!evidence.progress.done.includes(chapterIndex)) report.errors.push({ kind: 'progress_not_completed', chapterIndex });
    if (report.debug_autowin?.length || Object.keys(report.assist_picked || {}).length || report.final?.assist)
      report.errors.push({ kind: 'unauthorized_assist' });
    if (evidence.rushLoopLeaks.length) report.errors.push({ kind: 'rush_loop_leak', items: evidence.rushLoopLeaks });
    report.ok = code === 0 && report.errors.length === 0;
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    await context.storageState({ path: path.join(out, 'storage.json') });
    console.log(JSON.stringify({ ok: report.ok, chapter, mode: report.mode, errors: report.errors.length, out }));
    process.exitCode = report.ok ? 0 : 1;
  } finally {
    if (browser) await browser.close();
    server.closeAllConnections(); server.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
