// 第四部序章整章自动试玩（Node + Playwright，用容器里预装的 Chromium）：标题 → 序章 → 「序章　完」。
//   默认“快进”模式：G.dbg.hold 停住主循环，一帧一帧 G.dbg.tick 推进，每帧之间让出一次事件循环（剧情的 await 照常接上），
//   所以几分钟就能跑完一整章，结果和实时玩一样。--record 换成实时模式，同时注入录屏脚本录下画面和声音。
//   用法：
//     node 第四部/tools/dev/p4_play.js --out 输出目录 [--read 0.25] [--fail-chase 2] [--size 960x540]
//     node 第四部/tools/dev/p4_play.js --record 输出目录/序章.webm --size 1920x1080 --read 1
//     node 第四部/tools/dev/p4_play.js --chapter ch2 --out 输出目录      只跑一章（标题停一下就直接进这一章，打完回标题）
//     加 --keyboard：通过 Playwright 键盘事件从标题选章；--through ch1 连续走「继续下一章」。
//     --keyboard --trial --storage 实际通关存档.json --url 同源预览地址：实际完成十八场试炼。
//     加 --clean（和 --record 一起用）：画面上藏掉对话框、旁白、操作提示和目标箭头，录宣传片素材用；--read 0.25 让对白读得快
//   加 --fail-enigma 2：第 10 章谜之战最后一段故意输几次，验证重试以后还打得赢。
//   加 --achievements 用独立浏览器上下文走正式版成就逻辑，把解锁写入报告。
//   输出：剧情标记截图（编号_标记.png）、report.json（标记、战斗、机器人日志、报错、缺图缺字、连打拳声漏停 rushLoopLeaks）。
//   这一章在 G.STORY.<章>.marks 里列了应有的剧情标记时，缺的记在 missingMarks。
//   退出码：整章打完、没报错、没缺图缺字、没漏停、标记齐 → 0，否则 1（最后一行写着哪里不对）。
//   各章机器人的任务单和打法在 p4_bot_<章>.js，这里自动注入（第四部/docs/分章开发约定.md）。
'use strict';
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { serve } = require('./serve');

const argv = process.argv.slice(2);
const opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const flag = (k) => argv.indexOf(k) >= 0;
const RECORD = opt('--record', null);
const OUT = path.resolve(opt('--out', RECORD ? path.dirname(RECORD) : 'p4_play_out'));
const READ = parseFloat(opt('--read', RECORD ? '1' : '0.25'));
const FAIL_CHASE = parseInt(opt('--fail-chase', '0'), 10);
const FAIL_ENIGMA = parseInt(opt('--fail-enigma', '0'), 10);
const [VW, VH] = opt('--size', RECORD ? '1920x1080' : '960x540').split('x').map(Number);
const MAX_GAME_MIN = parseFloat(opt('--max-min', '45'));
const SHOTS = !flag('--no-shots');
const TITLE_WAIT = parseFloat(opt('--title-wait', RECORD ? '4' : '0.5'));
const STOP_AFTER = parseFloat(opt('--stop-after', '0'));      // 试录用：实时模式下录这么多秒就停
const DLG_SHOTS = parseInt(opt('--dlg-shots', '0'), 10);        // 每隔几句对白截一张（看对白框的排版）
const CHAPTER = opt('--chapter', null);                          // 只跑一章：ch1 … ch11、final（不给就从标题选「从序章开始」）
const THROUGH = opt('--through', null);                         // 从起始章按「继续下一章」连续玩到指定章。
const ACHIEVEMENTS = flag('--achievements');
const KEYBOARD = flag('--keyboard');
const URL = opt('--url', null);
const TRIAL = flag('--trial');
const STORAGE = opt('--storage', undefined);
const KEYS = { left: 'ArrowLeft', right: 'ArrowRight', up: 'ArrowUp', down: 'ArrowDown', attack: 'j',
  dodge: 'k', guard: 'l', special: 'u', swap: 'q', technique: 'i', ok: 'Enter', pause: 'Escape' };
if (KEYBOARD && RECORD) throw new Error('--keyboard 不支持实时录屏');
if (TRIAL && (!KEYBOARD || !STORAGE || CHAPTER)) throw new Error('试炼需 --keyboard --trial --storage 已实际通关的存档，且不指定章节');
const REC_JS = path.resolve(__dirname, '..', '..', '..', 'tools', 'dev', 'record', 'recorder.js');

fs.mkdirSync(OUT, { recursive: true });
const report = { started: new Date().toISOString(), mode: KEYBOARD ? 'keyboard' : RECORD ? 'record' : 'fast', read: READ, failChase: FAIL_CHASE,
  marks: [], stages: [], fights: [], notes: [], errors: [], console: [], missing: {}, rushLoopLeaks: [], end: null };
const log = (...a) => console.log('[' + ((Date.now() - T0) / 1000).toFixed(1) + 's]', ...a);
const T0 = Date.now();

// 页面里的小工具：标记钩子 + 快进推进器
const PAGE_HELPERS = (withAchievements) => {
  window.__marks = [];
  const om = G.S.mark;
  G.S.mark = function (n) { window.__marks.push([Math.round(G.clk.ui * 10) / 10, n]); return om.apply(this, arguments); };
  if (withAchievements) {
    window.__achievementIds = () => (G.store.get('p4-ach', null) || {}).unlocked || [];
    window.__achievementFailures = [];
    const draw = G.f12.draw;
    G.f12.draw = function (g, text) {
      if (text === '成就解锁') window.__achievementToast = true;
      return draw.apply(this, arguments);
    };
    const menu = G.ui.openMenu;
    G.ui.openMenu = function (title, options) {
      if (G.world.fight && options.includes('再来一次')) {
        const id = G.world.fight.id;
        if (window.__achievementIds().includes(id)) window.__achievementFailures.push(id);
      }
      return menu.apply(this, arguments);
    };
  }
  // 连打拳声漏停（用户实测：欧拉 / 多拉的拳声停不下来）：记下每条连打用的循环音效，谁都不在连打了它还在响就记一笔
  const rushNames = new Set(Object.values(G.KITS || {}).map((k) => k && k.rush && k.rush.loop).filter(Boolean));
  window.__rushLoops = [];
  const ol = G.audio.loop;
  G.audio.loop = function (name) {
    const h = ol.apply(this, arguments);
    if (rushNames.has(name) && h && h.stop) {
      const rec = { name, h, t: Math.round(G.clk.ui * 10) / 10, live: true, flagged: false };
      const os = h.stop; h.stop = function () { rec.live = false; return os.apply(this, arguments); };
      window.__rushLoops.push(rec);
    }
    return h;
  };
  window.__rushLeaks = () => {
    // 算“正在连打”的只有 rushTick 这一帧跑得到的：人在 rush 状态、没被定住、没有演出、在战斗里或自由走动。
    //   过场里人还摆着 rush 状态也算漏（rushTick 不跑，拳声就一直响到下一场战斗）
    const W = G.world, st = W.stage, ticking = !W.cine && (W.combat || W.free);
    const owned = new Set((st ? st.actors : []).filter((a) => ticking && a.state === 'rush' && a.rush && !a.hold).map((a) => a.rush.loop));
    const out = [];
    for (const r of window.__rushLoops) {
      if (!r.live || r.flagged) continue;
      if (owned.has(r.h)) { r.bad = 0; continue; }
      // 连着两次看到才算：演出开始、战斗结束可能刚好落在这一帧之后，引擎下一帧自己会收
      if ((r.bad = (r.bad || 0) + 1) < 2) continue;
      r.flagged = true;
      out.push({ name: r.name, opened: r.t, seen: Math.round(G.clk.ui * 10) / 10, stage: st ? st.id || null : null, fight: G.world.fight ? G.world.fight.id : null });
    }
    window.__rushLoops = window.__rushLoops.filter((r) => r.live);
    return out;
  };
  const ch = new MessageChannel();
  const yieldTask = () => new Promise((r) => { ch.port1.onmessage = () => r(); ch.port2.postMessage(0); });
  // 推进 frames 帧；途中出了新的剧情标记就提前停（好让外面截图截到那一刻）
  window.__run = async (frames) => {
    G.dbg.hold = true;
    const n0 = window.__marks.length;
    for (let i = 0; i < frames; i++) {
      G.dbg.tick(1);
      await yieldTask();
      if (window.__marks.length !== n0) return i + 1;
    }
    return frames;
  };
  window.__runKeyboard = async (frames) => {
    const bot = window.__bot;
    const count = window.__marks.length;
    for (let i = 0; i < frames; i++) {
      if (!window.__keysPending) bot.decide();
      if (bot.keys?.length) {
        window.__keysPending = true;
        return bot.keys.splice(0);
      }
      window.__keysPending = false;
      G.dbg.tick(1);
      await yieldTask();
      if (window.__marks.length !== count) break;
    }
    return null;
  };
};
const STATE = () => {
  const s = G.dbg.snapshot(), b = window.__bot || {};
  return {
    clk: Math.round(G.clk.ui * 10) / 10, scene: s.scene, stage: s.stage, free: s.free, busy: s.busy, combat: s.combat,
    fightId: s.fightId, fightHint: s.fightHint || (G.world.fight?.spec.trial ? {
      bossHp: G.world.fight.boss?.hp, lead: G.world.player?.cid,
      party: G.party.members.map(a => [a.cid, Math.round(a.hp)]),
    } : null), hp: s.hp, leader: s.leader, px: s.px, py: s.py, dlg: s.dlg, ddone: s.ddone, narr: s.narr, notice: s.notice,
    menu: s.menu, menuItems: s.menuItems, qte: s.qte && s.qte.type, hint: s.hint, timer: s.timer, gauge: s.gauge,
    missingImg: s.missingImg, missingArt: [...(G.dbg.missingArt || [])], missingGlyph: s.missingGlyph, missingHead: s.missingHead, missingSfx: s.missingSfx, fallbacks: s.fallbacks,
    evTotals: s.evTotals, loopErrors: (G.dbg.events || []).filter((e) => /error/.test(e.type)).map((e) => e.type + ':' + (e.msg || e.where || '')),
    marks: window.__marks.splice(0), botNotes: (b.notes || []).splice(0), botErr: b.err || null, finished: !!b.finished, fps: s.fps,
    rushLeaks: window.__rushLeaks ? window.__rushLeaks() : [],
  };
};

(async () => {
  const { srv, url } = URL ? { srv: null, url: URL.replace(/\/?$/, '/') } : await serve();
  const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const page = await browser.newPage({ viewport: { width: VW, height: VH }, storageState: STORAGE });
  page.on('console', (m) => { if (m.type() === 'error') { report.console.push(m.text()); log('[console.error]', m.text()); } });
  page.on('pageerror', (e) => { report.errors.push(String(e.stack || e.message)); log('[pageerror]', e.message); });
  let recFiles = null;
  if (RECORD) {
    recFiles = {};
    await page.exposeFunction('__recSave', (k, b64) => {
      const fp = k === 'full' ? RECORD : RECORD.replace(/\.webm$/, '') + '_' + k + '.webm';
      recFiles[k] = fp;
      fs.appendFileSync(fp, Buffer.from(b64, 'base64'));
    });
    for (const fp of [RECORD, RECORD.replace(/\.webm$/, '') + '_bgm.webm', RECORD.replace(/\.webm$/, '') + '_sfx.webm']) if (fs.existsSync(fp)) fs.unlinkSync(fp);
  }
  await page.goto(url + (ACHIEVEMENTS || KEYBOARD ? 'index.html' : 'index.html?autotest=1'));
  await page.waitForFunction(() => window.G && G.booted && G.ui.menu, null, { timeout: 60000 });
  if (TRIAL && !await page.evaluate(() => G.progress.clear)) throw new Error('没有终章通关记录');
  // 声音要一次真的按键才解锁（input.js 在 keydown 里 unlock）：按一下 Shift，不对应任何动作
  await page.keyboard.press('Shift');
  await page.waitForTimeout(300);
  await page.evaluate(PAGE_HELPERS, ACHIEVEMENTS);
  await page.evaluate((c) => { window.__botCfg = c; if (c.keyboard) G.dbg.hold = true; },
    { read: READ, failChase: FAIL_CHASE, failEnigma: FAIL_ENIGMA, assist: true, titleWait: TITLE_WAIT, chapter: CHAPTER, through: THROUGH, keyboard: KEYBOARD, trial: TRIAL });
  await page.addScriptTag({ path: path.join(__dirname, 'p4_bot.js') });
  for (const f of fs.readdirSync(__dirname).filter((n) => /^p4_bot_.+\.js$/.test(n)).sort()) await page.addScriptTag({ path: path.join(__dirname, f) });
  if (RECORD) {
    // --clean：录宣传片素材，画面上藏掉对话框、旁白、操作提示和目标箭头（状态不动，机器人照常读快照）
    await page.evaluate((c) => { window.__recCleanUI = c; }, flag('--clean'));
    await page.addScriptTag({ path: REC_JS });
    log('录屏开始', RECORD);
  }
  let shotN = 0, lastStage = null, lastFight = null, lastProgress = 0, lastProgressT = 0;
  const shot = async (name) => {
    if (!SHOTS) return;
    const fp = path.join(OUT, String(++shotN).padStart(2, '0') + '_' + name.replace(/[^\w一-龥-]/g, '_') + '.png');
    await page.screenshot({ path: fp });
  };
  if (!RECORD) await shot('title');
  if (CHAPTER && !KEYBOARD) {
    // 只跑一章：标题停一会儿（录像要看得到标题），再直接进这一章
    if (RECORD) await page.waitForTimeout(TITLE_WAIT * 1000); else await page.evaluate((n) => window.__run(n), Math.max(1, Math.round(TITLE_WAIT * 60)));
    const ok = await page.evaluate((k) => {
      const i = G.CHAPTERS.findIndex((c) => c.key === k);
      if (i < 0 || !G.CHAPTERS[i].run) return false;
      window.__bot.started = true; G.playFrom(i); return true;
    }, CHAPTER);
    if (!ok) throw new Error('没有 ' + CHAPTER + ' 这一章，或者还没注册 G.STORY.' + CHAPTER);
    log('直接进章', CHAPTER);
  }
  const t0 = Date.now();
  const physical = new Map();
  async function keyboardStep() {
    for (let i = 0; i < 32; i++) {
      const keys = await page.evaluate(() => window.__runKeyboard(30));
      if (!keys) break;
      for (const [kind, action, source] of keys) {
        const key = KEYS[action];
        if (!key) throw new Error('未绑定的测试键位：' + action);
        if (kind === 'tap') {
          await page.keyboard.press(key);
        } else {
          const id = action + ':' + source;
          const physicalKey = source === 'botp' && action === 'guard' ? 'c' : key;
          if (kind === 'press' && !physical.has(id)) {
            physical.set(id, physicalKey);
            await page.keyboard.down(physicalKey);
          } else if (kind === 'release' && physical.delete(id)) await page.keyboard.up(physicalKey);
        }
      }
    }
  }
  for (;;) {
    if (RECORD) await page.waitForTimeout(250);
    else if (KEYBOARD) await keyboardStep();
    else await page.evaluate((n) => window.__run(n), 30);
    const s = await page.evaluate(STATE);
    for (const n of s.botNotes) { report.notes.push(n); if (!/^(menu|task|task_done)$/.test(n.k)) log('bot', JSON.stringify(n)); }
    if (s.botErr && !report.botErr) { report.botErr = s.botErr; log('BOT ERROR', s.botErr); }
    for (const [t, m] of s.marks) {
      report.marks.push({ t, mark: m, stage: s.stage });
      log('mark', m, '@', t);
      lastProgress = s.clk; await shot(m);
    }
    if (s.stage !== lastStage) { lastStage = s.stage; report.stages.push({ t: s.clk, stage: s.stage }); log('stage', s.stage); lastProgress = s.clk; }
    if (s.fightId !== lastFight) {
      if (s.fightId) { report.fights.push({ t: s.clk, id: s.fightId }); log('fight', s.fightId); await shot(s.fightId + '_start'); }
      lastFight = s.fightId; lastProgress = s.clk;
    }
    if (RECORD && Date.now() - (report.fpsT || 0) > 10000) { report.fpsT = Date.now(); (report.fpsLog = report.fpsLog || []).push([s.clk, s.fps]); log('fps', JSON.stringify(s.fps), 'stage', s.stage); }
    if (s.fightId && s.clk - lastProgressT > 10) { lastProgressT = s.clk; log('  ', s.fightId, JSON.stringify(s.fightHint), 'hp', s.hp, 'gauge', JSON.stringify(s.gauge), 'timer', s.timer); }
    if (s.dlg || s.narr) lastProgress = Math.max(lastProgress, s.clk - 0);   // 对话在走也算进展
    if (DLG_SHOTS && s.dlg && s.ddone && s.dlg !== report.lastDlg) {
      report.lastDlg = s.dlg; report.dlgN = (report.dlgN || 0) + 1;
      if (report.dlgN % DLG_SHOTS === 1) await shot('dlg' + report.dlgN);
    }
    // 拟声字没有专门的图时引擎用字库画（ui_cards.js drawWord），不算缺图
    for (const k of ['missingImg', 'missingGlyph', 'missingHead', 'missingSfx', 'fallbacks']) {
      const v = (s[k] || []).filter((x) => !/^ui\/sfx\//.test(x));
      if (v.length) report.missing[k] = v;
    }
    // 已登记的占位图另有集合，导出它才能完整交接待补美术，不改变通关判定。
    report.missingArt = [...new Set([...(report.missingArt || []), ...s.missingArt])].sort();
    if (s.loopErrors.length) report.loopErrors = s.loopErrors;
    for (const r of s.rushLeaks) { report.rushLoopLeaks.push(r); log('连打拳声漏停', JSON.stringify(r)); }
    if (s.finished && s.scene === 'title') { report.end = { ok: true, t: s.clk }; log('结束：回到标题'); break; }
    if (STOP_AFTER && (Date.now() - t0) / 1000 > STOP_AFTER) { report.end = { ok: false, why: 'stop_after', t: s.clk }; log('试录到点'); break; }
    if (s.clk > MAX_GAME_MIN * 60) { report.end = { ok: false, why: 'max_time', state: s }; log('超时'); break; }
    if (s.clk - lastProgress > 150) { report.end = { ok: false, why: 'stall', state: s }; log('卡住', JSON.stringify(s)); await shot('stall'); break; }
  }
  report.gameSeconds = (await page.evaluate(() => G.clk.ui));
  report.realSeconds = (Date.now() - t0) / 1000;
  if (RECORD) {
    await page.waitForTimeout(1500);
    await page.evaluate(() => window.__recStop());
    await page.waitForFunction(() => window.__recPending === 0, null, { timeout: 120000 });
    report.recFiles = recFiles;
    log('录屏结束', JSON.stringify(recFiles));
  }
  report.hair = await page.evaluate(() => G.store.get('p4-hair', []));
  if (ACHIEVEMENTS) {
    report.achievementIds = await page.evaluate(() => window.__achievementIds());
    report.achievementFailures = await page.evaluate(() => window.__achievementFailures);
    report.achievementToast = await page.evaluate(() => !!window.__achievementToast);
    await page.reload();
    await page.waitForFunction(() => window.G && G.booted && G.ui.menu);
    report.achievementReopened = await page.evaluate(() => (G.store.get('p4-ach', null) || {}).unlocked || []);
  }
  report.chapter = TRIAL ? 'trial' : CHAPTER || 'prologue';
  report.expectedMarks = TRIAL ? null : await page.evaluate(({ chapter, through }) => {
    const start = G.CHAPTERS.findIndex(c => c.key === chapter), end = through ? G.CHAPTERS.findIndex(c => c.key === through) : start;
    if (end < start) throw new Error('连续路线的终点章无效');
    return G.CHAPTERS.slice(start, end + 1).flatMap(c => G.STORY[c.key]?.marks || []);
  }, { chapter: report.chapter, through: THROUGH });
  report.through = THROUGH;
  if (TRIAL) report.trialRecord = await page.evaluate(() => G.store.get('p4-trial', null));
  if (report.expectedMarks) { const seen = new Set(report.marks.map((m) => m.mark)); report.missingMarks = report.expectedMarks.filter((m) => !seen.has(m)); }
  const bad = [];
  if (!report.end || !report.end.ok) bad.push('没打完：' + (report.end ? report.end.why : '?'));
  if (report.errors.length + report.console.length) bad.push('报错 ' + (report.errors.length + report.console.length));
  if (report.botErr) bad.push('机器人出错');
  if (Object.keys(report.missing).length) bad.push('缺图缺字 ' + Object.keys(report.missing).join(','));
  if (report.loopErrors) bad.push('主循环报错');
  if (report.rushLoopLeaks.length) bad.push('拳声漏停 ' + report.rushLoopLeaks.length);
  if (report.missingMarks && report.missingMarks.length) bad.push('缺标记 ' + report.missingMarks.join(','));
  if (TRIAL && (!report.trialRecord?.clears || !report.notes.some(note => note.k === 'trial_clear'))) bad.push('没有完成本轮试炼');
  if (ACHIEVEMENTS && !report.achievementIds.includes('chapter_' + report.chapter)) bad.push('缺章节成就 ' + report.chapter);
  if (ACHIEVEMENTS && report.achievementFailures.length) bad.push('失败时提前解锁 ' + report.achievementFailures.join(','));
  if (ACHIEVEMENTS && !report.achievementToast) bad.push('未画出解锁提示');
  if (ACHIEVEMENTS && JSON.stringify(report.achievementIds) !== JSON.stringify(report.achievementReopened)) bad.push('重开后成就不一致');
  report.ok = !bad.length; report.bad = bad;
  // 路线已真实抵达终点时保存自然产生的存档，便于战后试炼接续回归；失败详情仍单独留在 report.json。
  if (report.end?.ok && KEYBOARD && !TRIAL) await page.context().storageState({ path: path.join(OUT, 'route-storage.json') });
  fs.writeFileSync(path.join(OUT, 'report.json'), JSON.stringify(report, null, 2));
  log('报告', path.join(OUT, 'report.json'), '标记', report.marks.length, '报错', report.errors.length + report.console.length, '拳声漏停', report.rushLoopLeaks.length);
  log(report.ok ? '通过' : '没通过：' + bad.join('；'));
  process.exitCode = report.ok ? 0 : 1;
  await browser.close();
  srv?.close();
})().catch((e) => { console.error(e); process.exit(1); });
