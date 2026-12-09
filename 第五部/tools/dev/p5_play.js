// 快进走正式输入队列，--keyboard 走浏览器真实按键；报告和截图可写入临时目录。
// --chapter prologue|ch1|ch2|ch3|ch4|ch5|ch6|ch7|ch8|final；--record 第五部/tools/dev/_out/两章.webm --size 1920x1080 --read 1
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
process.env.NODE_PATH ||= 'D:/CodeWorkSpace/honglou-juan2/node_modules';
require('node:module').Module._initPaths();
const { chromium } = require('playwright');
const { P5Bot } = require('./p5_bot');
const argv = process.argv.slice(2), opt = (k, d) => argv.includes(k) ? argv[argv.indexOf(k) + 1] : d;
// 并行验收会共享浏览器算力，允许延长真实时间预算，不改变机器人和游戏时钟。
const timeout = Number(opt('--timeout', '900'));
assert(Number.isFinite(timeout) && timeout > 0, '--timeout 需要正数秒');
const p5root = path.resolve(__dirname, '../..');
// 测试产物只允许写当前第五部或系统临时目录，避免误落到其他游戏和源码目录。
const outputRoots = [p5root, path.resolve(process.env.TEMP || process.env.TMP || require('node:os').tmpdir())];
const outputPath = value => {
  const full = path.resolve(value);
  const allowed = outputRoots.some(root => {
    const relative = path.relative(root, full);
    return relative === '' || (relative !== '..' && !relative.startsWith('..' + path.sep) && !path.isAbsolute(relative));
  });
  if (!allowed) throw new Error('输出只能写第五部或系统临时目录：' + value);
  return full;
};
const record = opt('--record', null), chapter = opt('--chapter', null);
const keyboard = argv.includes('--keyboard');
const achievements = argv.includes('--achievements');
const extended = argv.includes('--extended');
if (chapter && !['prologue', 'ch1', 'ch2', 'ch3', 'ch4','ch5','ch6','ch7','ch8','final'].includes(chapter)) throw new Error('--chapter 只支持 prologue|ch1|ch2|ch3|ch4|ch5|ch6|ch7|ch8|final');
const recording = record && outputPath(record);
if (extended && (chapter || recording)) throw new Error('--extended 仅用于整线快进验收');
if (recording && !recording.endsWith('.webm')) throw new Error('--record 需要.webm输出路径');
const out = outputPath(opt('--out', path.join(__dirname, '_out', recording ? 'record_' + (chapter || 'all') : 'play' + (chapter ? '_' + chapter : ''))));
const [width, height] = opt('--size', recording ? '1920x1080' : '960x540').split('x').map(Number);
assert(width > 0 && height > 0, '--size 宽x高');
const report = { ok: false, mode: recording ? 'record' : keyboard ? 'keyboard' : 'fast', chapter: chapter || 'all', size: [width, height], errors: [], requests: [], marks: [], dialogs: [], fights: [], shots: [], missing: {}, rushLoopLeaks: [] };
const read = () => {
  // 战斗对象先于 Boss 生成；采样等双方就绪，免得测试驱动自己抛空引用。
  const s = G.dbg.snapshot(), c = G.world.fight, h = c?.data?.charge?.h, hint = c?.boss ? c.spec.testHint?.(c) : null;
  return { ...s, clk: G.clk.ui, scene: G.scene?.name, cine: !!G.world.cine, attempt: c?.attempt,
    gameHint: G.P5.gameHint && {...G.P5.gameHint,id:G.P5.gameScene}, exploreHint: G.P5.exploreHint, currentChapter: G.CHAPTERS[G.curChapter]?.key, battleResults:G.P5.battleResults,
    choiceState:G.ui.choiceBox && {options:G.ui.choiceBox.options,idx:G.ui.choiceBox.idx},
    qteState:G.ui.qte && {type:G.ui.qte.type,m:G.ui.qte.m,t:G.ui.qte.t,zone:G.ui.qte.zone,result:G.ui.qte.result,notes:G.ui.qte.notes,notesState:G.ui.qte.notesState},
    shots:G.world.shots.filter(q=>!q.dead&&q.side==='enemy').map(q=>({x:q.x,y:q.y,vx:q.vx,vy:q.vy})),
    hero:G.world.player?.cid, scale:G.world.player?.scale,
    energy: G.world.player?.energy, facing: G.world.player?.facing, menuIdx: G.ui.menu?.idx, fightHint: hint, vs: !!G.uifx.vsCur,
    // 出租车是道具而非 Boss；由战斗初始化标志决定何时采样，不沿用 Boss 就绪判断。
    taxi: c?.id === 'b_pro1_taxi' && c.data.ready ? { x: G.S.actor('taxi')?.x, z: G.S.actor('taxi')?.z, warnLeft: h?.phase === 'warn' ? h.warn - h.t : -1, active: h?.phase === 'active', ...s.fightHint } : null,
    marks: window.__p5marks.splice(0), tbc: G.uifx.misc.some(x => x.kind === 'tbc' && x.t >= x.hit), errors: G.dbg.events.filter(e => /error|api_missing/.test(e.type)) };
};
async function main() {
  fs.mkdirSync(out, { recursive: true });
  if (recording) fs.mkdirSync(path.dirname(recording), { recursive: true });
  const server = spawn(process.env.PYTHON || 'python', [path.join(__dirname, 'p5_serve.py'), '--port', '0'], { windowsHide: true, env: { ...process.env, PYTHONUTF8: '1', PYTHONDONTWRITEBYTECODE: '1' }, stdio: ['ignore', 'pipe', 'pipe'] });
  let browser, page, stderr = '', bot, recorderStarted = false;
  server.stderr.on('data', b => { stderr += b; });
  const ready = new Promise((resolve, reject) => {
    let text = ''; const timer = setTimeout(() => reject(new Error('服务启动超时 ' + stderr)), 15000);
    server.once('error', reject);
    server.stdout.on('data', b => { text += b; if (text.includes('\n')) { clearTimeout(timer); resolve(JSON.parse(text.split('\n')[0]).url); } });
  });
  try {
    const url = await ready;
    browser = await chromium.launch({ headless: !argv.includes('--headed'), args: ['--autoplay-policy=no-user-gesture-required'] });
    page = await browser.newPage({ viewport: { width, height }, hasTouch: extended });
    page.on('pageerror', e => report.errors.push(e.stack || String(e)));
    page.on('console', m => { if (['warning', 'error'].includes(m.type())) report.errors.push(m.text()); });
    page.on('requestfailed', r => report.requests.push(r.url() + ' ' + r.failure()?.errorText));
    page.on('response', r => { if (r.status() >= 400) report.requests.push(r.status() + ' ' + r.url()); });
    if (recording) {
      report.recFiles = {};
      await page.exposeFunction('__recSave', (kind, b64) => {
        const file = kind === 'full' ? recording : recording.replace(/\.webm$/, '_' + kind + '.webm');
        report.recFiles[kind] = file; fs.appendFileSync(file, Buffer.from(b64, 'base64'));
      });
      for (const suffix of ['', '_bgm', '_sfx']) { const file = recording.replace(/\.webm$/, suffix + '.webm'); if (fs.existsSync(file)) fs.unlinkSync(file); }
    }
    if (achievements) await page.goto(url + '?touch=0');
    else await page.goto(url + '?autotest=1&touch=0');
    await page.waitForFunction(() => window.G?.booted && G.ui.menu?.t > .2);
    await page.keyboard.press('Shift');
    await page.evaluate(real => {
      G.dbg.hold = !real; window.__p5marks = [];
      const old = G.S.mark;
      G.S.mark = function (mark) { window.__p5marks.push({ mark, t: G.clk.ui, bossHp: G.S.actor('bucciarati')?.hp }); return old.call(this, mark); };
      // 只读追踪循环音效的归属，过场、死亡或切场后仍在响必须报错。
      const rushNames = new Set(Object.values(G.KITS || {}).map(k => k?.rush?.loop).filter(Boolean));
      window.__rushLoops = [];
      const loop = G.audio.loop;
      G.audio.loop = function (name) {
        const handle = loop.apply(this, arguments);
        if (rushNames.has(name) && handle?.stop) {
          const entry = { name, handle, live: true, bad: 0 };
          const stop = handle.stop;
          handle.stop = function () { entry.live = false; return stop.apply(this, arguments); };
          window.__rushLoops.push(entry);
        }
        return handle;
      };
      window.__rushLeaks = () => {
        const w = G.world, ticking = !w.cine && (w.combat || w.free);
        const owned = new Set((w.stage?.actors || []).filter(a => ticking && a.state === 'rush' && a.rush && !a.hold).map(a => a.rush.loop));
        const leaks = [];
        for (const entry of window.__rushLoops) {
          if (!entry.live) continue;
          if (owned.has(entry.handle)) { entry.bad = 0; continue; }
          if (++entry.bad === 2) leaks.push({ name: entry.name, stage: w.stage?.id, fight: w.fight?.id, t: G.clk.ui });
        }
        window.__rushLoops = window.__rushLoops.filter(entry => entry.live);
        return leaks;
      };
      const channel = new MessageChannel();
      const yieldTask = () => new Promise(r => { channel.port1.onmessage = r; channel.port2.postMessage(0); });
      window.__p5step = async frames => {
        const n0 = window.__p5marks.length;
        // 每步仍按60Hz结算与让出异步剧情，绘制合并到本次键盘采样末尾以缩短回归等待。
        for (let n = 0; n < frames; n++) { G.dbg.tick(1,1/60,false); await yieldTask(); if (window.__p5marks.length !== n0) break; }
        G.render();
      };
    }, !!recording);
    if (recording) {
      await page.evaluate(() => { window.__recCleanUI = false; });
      await page.addScriptTag({ path: path.resolve(__dirname, '../../../tools/dev/record/recorder.js') });
      recorderStarted = true;
      report.capture = await page.evaluate(() => ({ canvas: [G.screen.width, G.screen.height], streams: Object.fromEntries(Object.entries(window.__recs).map(([k, r]) => [k, r.stream.getTracks().map(t => t.kind)])) }));
      await page.waitForTimeout(2500);
    }
    bot = new P5Bot(page, { record: !!recording, keyboard, chapter, read: Number(opt('--read', recording ? '1' : '.08')) });
    const seen = new Set();
    const shot = async name => {
      if (seen.has(name)) return;
      seen.add(name); if (!recording) await bot.step(/card/.test(name) ? 28 : 2);
      const file = String(report.shots.length + 1).padStart(2, '0') + '_' + name + '.png';
      await page.screenshot({ path: path.join(out, file) }); report.shots.push(file);
    };
    if (!recording) bot.options.streetLife = async (id, phase) => {
      // 让开场提示自然消退，避免底部文字框挡住花盆和贴地小道具。
      if (id === 'vine' && phase === 'before') await bot.step(720);
      await shot('life_' + id + '_' + phase);
      const state = await page.evaluate(() => ({
        gravel: G.S.actor('gravel').visible, key: G.S.actor('key').visible,
        frog: !!G.S.actor('frog')?.visible, bench: G.S.actor('bench').visible,
        benchY: G.S.actor('bench').y, playerY: G.world.player.y,
      }));
      report.life ||= {}; report.life[id + '_' + phase] = state;
      assert(state.bench && state.benchY < state.playerY, '长椅应在主角脚底纵深之后');
      if (id === 'frog') { assert.equal(state.gravel, phase === 'before'); assert.equal(state.frog, phase === 'after'); }
      if (id === 'butterfly') assert.equal(state.key, phase === 'before');
    };
    await shot('title');
    const resumeTargets = new Map([['b_p5_ch5_2','ch5_2'],['b_p5_final_5','final_5']]);
    if (extended) report.resumed = {};
    const t0 = Date.now(); let progressT = 0;
    for (let i = 0; i < 120000; i++) {
      const s = await page.evaluate(read); report.last = s;
      report.rushLoopLeaks.push(...await page.evaluate(() => window.__rushLeaks()));
      if (Date.now() - progressT > 10000) { progressT = Date.now(); console.log('进度', s.clk.toFixed(1), s.stage, s.hp, s.fightId, s.attempt, s.fightHint?.bossHp); fs.writeFileSync(path.join(out, 'state.json'), JSON.stringify(s, null, 2)); }
      for (const m of s.marks) { report.marks.push(m); if (!/hit$|collision$|jabs$|^p5_move_/.test(m.mark)) { if(!seen.has(m.mark))console.log(m.mark); await shot(m.mark); } }
      if(s.gameHint){const h=s.gameHint;await shot('game_'+h.id+'_'+h.type);
        if(h.type==='flame')for(const key of ['warn','wind','guard'])if(h[key])await shot('game_'+h.id+'_'+key);
        if(h.type==='restore'&&h.mode==='input')await shot('game_'+h.id+'_input');
        if(h.type==='runner'&&h.t>15)await shot('game_'+h.id+'_middle');
      }
      if(s.combat&&s.fightHint){const h=s.fightHint;
        if(h.poison)await shot('poison_'+s.fightId);
        if(h.ventLeft>0)await shot('vent_'+s.fightId+'_phase'+h.phase);
        if(s.energy>=100)await shot('energy_full_'+s.fightId);
      }
      if (s.chapter) await shot('chapter_card_' + (s.stage || 'start'));
      if (s.vs) await shot('vs_card_' + s.fightId);
      if (s.tbc) await shot('to_be_continued_' + s.stage);
      if (s.hint?.includes('出租车在右边')) await shot('hall_45s_arrow');
      if (s.stage === 'street_ch1' && bot.streetSpot >= 5 && Math.abs(s.px - 340) < 5) await shot('bench_front_occlusion');
      if (s.dlg && !report.dialogs.some(d => d.text === s.dlg)) report.dialogs.push({ who: s.dwho, text: s.dlg, pages: s.dlen });
      if (s.fightId) {
        report.fights.push({ id: s.fightId, t: s.clk, attempt: s.attempt, hp: s.hp, ...s.taxi, ...s.fightHint });
        if (s.hp <= 0) await shot('idle_loss_' + s.fightId);
        if (s.attempt === 1 && s.combat) await shot('retry_' + s.fightId);
      }
      for (const field of ['missingImg', 'missingGlyph', 'missingHead', 'missingSfx', 'fallbacks']) if (s[field]?.length) report.missing[field] = [...new Set([...(report.missing[field] || []), ...s[field]])];
      if (s.errors.length || report.errors.length) throw new Error('游戏运行报错 ' + JSON.stringify(s.errors));
      if (extended && s.combat && !s.cine && s.fightHint?.bossHp > 0 && resumeTargets.has(s.fightId)) {
        const stage = resumeTargets.get(s.fightId);
        if (!report.resumed[stage]) {
          await bot.keys(); await bot.tap('Escape'); await bot.step(16);
          for (const label of ['返回标题', '继续游戏']) {
            let menu = await page.evaluate(read);
            assert(menu.menuItems?.includes(label), '缺少续玩路径菜单项：' + label);
            while (menu.menuItems[menu.menuIdx] !== label) {
              await bot.choose(menu, label); menu = await page.evaluate(read);
            }
            await bot.tap('Enter'); await bot.step(16);
          }
          // 只读回正式存档；战斗必须重新开放操作后才算续玩通过。
          report.resumed[stage] = { checkpoint: await page.evaluate(() => G.P5.checkpoint.read()?.scene), ready: false };
          assert.equal(report.resumed[stage].checkpoint, stage);
          continue;
        }
        report.resumed[stage].ready = s.stage === stage;
      }
      if (await bot.act(s)) break;
      await bot.step(8);
      if (Date.now() - t0 > (recording ? 3600000 : timeout * 1000)) throw new Error('试玩超时');
    }
    report.battles=await page.evaluate(()=>G.P5.battleResults||[]);
    report.games=await page.evaluate(()=>G.P5.gameResults);
    report.earned=await page.evaluate(()=>G.ach.list().filter(d=>G.ach.has(d.id)).map(d=>d.id));
    report.chapterTimes={};for(const mark of report.marks){if(mark.mark.endsWith('_clear')||mark.mark==='p5_prologue_end'||mark.mark==='p5_ch1_end'){const key=mark.mark.replace(/^p5_/, '').replace(/_clear$|_end$/, '');const prev=Object.values(report.chapterTimes).reduce((a,b)=>a+b,0);report.chapterTimes[key]=mark.t-prev;}}
    await bot.keys(); const end = await page.evaluate(read);
    assert(bot.finished && end.scene === 'title', '应完成所选章节并回标题');
    const marks = new Set(report.marks.map(m => m.mark)), expected = [];
    if (!chapter || chapter === 'prologue') expected.push('p5_map_stamp', 'p5_echoes_card', 'p5_taxi_freeze', 'p5_taxi_win', 'p5_banknote', 'p5_goldexp_card', 'p5_frog_hop', 'p5_prologue_end');
    if (!chapter || chapter === 'ch1') expected.push('p5_life_unneeded', 'p5_life_vine', 'p5_life_frog', 'p5_life_butterfly', 'p5_ch1_talk_passer_m', 'p5_ch1_talk_passer_f', 'p5_luca_cry', 'p5_luca_attack', 'p5_luca_reflect', 'p5_luca_down', 'p5_funicular_station', 'p5_bucciarati_cards', 'p5_zip_punch', 'p5_zip_dive', 'p5_zip_reappear', 'p5_ch1_1_win', 'p5_tracking_fly', 'p5_zip_hole', 'p5_zip_ankle', 'p5_muda_start', 'p5_muda_end', 'p5_ch1_2_win', 'p5_harbor_alliance', 'p5_ch1_end');
    for (const mark of expected) assert(marks.has(mark), '缺关键节拍 ' + mark);
    if (!recording) {
      for (const id of new Set(report.fights.map(f => f.id).filter(id => !id.startsWith('b_p5_')))) {
        assert(bot.losses.has(id), id + '不操作应该输并重试');
        const retry = report.fights.find(f => f.id === id && f.attempt === 1);
        assert(retry && retry.hp === (id === 'b_pro1_taxi' ? 100 : 130), id + '重试满血');
        if (id !== 'b_pro1_taxi') assert.equal(retry.bossHp, id === 'b_ch1_1' ? 720 : 760, id + '重试恢复对手血量');
      }
      if (!chapter || chapter === 'prologue') {
        assert(bot.arrowSeen, '45秒后出现出口箭头');
        for (const id of ['info', 'flight', 'passer_m', 'passer_f', 'belt']) assert(marks.has('p5_inspect_' + id), '未调查 ' + id);
        assert(report.fights.some(f => f.id === 'b_pro1_taxi' && f.attempt === 1 && f.dodges > 0 && f.freezes > 0), '出租车K闪避与U冻结');
      }
    }
    if (!chapter || chapter === 'ch1') {
      const one = report.fights.filter(f => f.id === 'b_ch1_1');
      assert(report.marks.some(m => m.mark === 'p5_ch1_1_win' && m.bossHp === 288) && one.filter(f => f.bossHp != null).every(f => f.bossHp >= 288), '车厢40%转场');
      assert(report.marks.some(m => m.mark === 'p5_ch1_2_win' && m.bossHp === 0), '广场击败布加拉提');
      const start = report.marks.find(m => m.mark === 'p5_muda_start'), stop = report.marks.find(m => m.mark === 'p5_muda_end');
      assert(stop.t > start.t, '黄金体验连拳有起手和收招');
    }
    if (!chapter) {
      const episodes = await page.evaluate(() => Object.entries(G.P5_EPISODES).map(([key, ep]) => ({
        key, battles: ep.scenes.flatMap((scene, i) => scene.fight ? [scene.fight.id] : []),
      })));
      assert.deepEqual(episodes.map(e => e.key), ['ch2','ch3','ch4','ch5','ch6','ch7','ch8','final']);
      for (const ep of episodes) {
        assert(marks.has('p5_' + ep.key + '_clear'), '没有打完 ' + ep.key);
        for (const id of ep.battles) assert(marks.has(id + '_win'), '没打赢 ' + id);
      }
      assert(marks.has('p5_campaign_special'), '新章节必杀键未触发');
      if (!recording) assert(bot.campaignRetry, '没有重试新增战斗');
      assert.deepEqual(await page.evaluate(() => G.store.get('p5-progress', null)), { v: 1, max: 9, last: 9, clear: true });
      await shot('returned_title');
      await page.reload();
      await page.waitForFunction(() => G.booted && G.scene?.name === 'title');
      assert.deepEqual(await page.evaluate(() => ({ max: G.progress.max, clear: G.progress.clear })), { max: 9, clear: true });
      if (extended) for (const stage of resumeTargets.values()) assert.equal(report.resumed[stage]?.ready, true, stage + '未从真实检查点回到战斗');
    }
    // 时长下限是节奏参考，不应把合法打法的提前获胜判成不能通关；上限仍用于捕捉卡战。
    report.rhythmNotes = report.battles.filter(battle => battle.seconds < (/^b_p5_/.test(battle.id) ? 45 : 20));
    for(const battle of report.battles){
      const limit=/^b_p5_/.test(battle.id)?120:60;
      assert(battle.seconds>0&&battle.seconds<=limit,battle.id+' 胜利尝试超过时限 '+limit+' 秒或计时异常：'+battle.seconds);
    }
    for(const key of ['ch2','ch3','ch4','ch5','ch6','ch7','ch8','final'])if(report.chapterTimes[key]!=null)assert(report.chapterTimes[key]>=210,key+' 游戏时间应不少于210秒：'+report.chapterTimes[key]);
    if(!chapter||['ch8','final'].includes(chapter)){
      for(const key of chapter?[chapter]:['ch8','final']){
        for(let n=1;n<=(key==='final'?3:2);n++)assert(marks.has(key+'_g'+n+'_win'),key+' 新小游戏未完成：'+n);
        const scene=key==='ch8'?'ch8_1':'final_3';
        for(let n=0;n<3;n++)assert(marks.has(scene+'_clue'+n+'_inspect'),key+' 未调查：'+n);
        if(achievements&&Object.entries(report.games).filter(([id])=>id.startsWith(key+'_g')).every(([,r])=>r.attempts===1))assert(report.earned.includes('games_'+key),key+' 完美小游戏成就未触发');
      }
      const required=chapter==='ch8'?['p5_iron_hidden','p5_foresight','p5_aerosmith_reveal','p5_blade_escape']:chapter==='final'?['p5_helicopter_drop','p5_secco_quiet_reveal','p5_time_erased','p5_epitaph_counter','p5_requiem_clash_win']:['p5_iron_hidden','p5_foresight','p5_aerosmith_reveal','p5_blade_escape','p5_helicopter_drop','p5_secco_quiet_reveal','p5_time_erased','p5_epitaph_counter','p5_requiem_clash_win'];
      for(const mark of required)assert(marks.has(mark),'新机制未经过：'+mark);
      if(chapter!=='ch8')assert.equal(report.marks.filter(m=>m.mark==='p5_requiem_clash_win').length,1,'第三阶段成功clash只执行一次');
      for(const b of report.battles.filter(b=>['b_p5_ch8_2','b_p5_final_1','b_p5_final_2','b_p5_final_5'].includes(b.id)))assert(!b.assist,'新增四战成功尝试不得放水：'+b.id);
    }
    if (!chapter || /^ch[567]$/.test(chapter)){
      const wanted=chapter?[chapter]:['ch5','ch6','ch7'];
      for(const key of wanted)for(const n of [1,2])assert(marks.has(key+'_g'+n+'_win'),key+' 小游戏'+n+'未通过');
      const required={ch5:['p5_ice_pickup','p5_hook_bent'],ch6:['p5_cube_disguise','p5_cube_reveal','p5_ice_vent'],ch7:['p5_shark_surface','p5_reverse_active','p5_time_erased']};
      for(const key of wanted)for(const mark of required[key])assert(marks.has(mark),'专属机制未经过：'+mark);
    }
    if (chapter && /^(ch[2345678]|final)$/.test(chapter)) {
      assert(marks.has('p5_'+chapter+'_clear'),'应完成指定章节');
      const fights = await page.evaluate(key => G.P5_EPISODES[key].scenes.flatMap(scene => scene.fight ? [scene.fight.id] : []), chapter);
      for (const id of fights) assert(marks.has(id + '_win'), '没打赢 ' + id);
    }
    assert(report.battles.every(battle => !battle.assist), '成功战斗不得放水');
    if (achievements) {
      report.achievements = await page.evaluate(() => ({
        got: G.ach.list().filter(def => G.ach.has(def.id)).map(def => def.id),
        story: G.ach.list('story').map(def => def.id), battles: G.ach.list('battle').map(def => def.id),
        progress: G.store.get('p5-achievements', null), part3: G.store.get('ach', null),
      }));
      const { got, story, battles, progress, part3 } = report.achievements;
      assert.equal(part3, null, '第五部不应使用第三部存档');
      const earned = new Set(got);
      const needed = chapter === 'ch1' ? ['chapter_ch1', 'b_ch1_1', 'b_ch1_2', 'life_pair'] :
        chapter === 'prologue' ? ['chapter_prologue', 'b_pro1_taxi', 'taxi_freeze'] :
          [...story, ...battles, 'life_pair', 'three_clues', 'taxi_freeze'];
      if (!recording) needed.push('retry_win');
      for (const id of needed) assert(earned.has(id), '未解锁真实游玩成就 ' + id);
      assert(got.every(id => progress.got[id] > 0), '新成就应有真实解锁时间');
    }
    // 待补美术按原始 ID 留在报告；缺字、头像、音效和动作回退仍然阻断验收。
    const { missingImg, ...blockingMissing } = report.missing;
    assert.deepEqual(blockingMissing, {}, '缺字、头像、音效或动作回退');
    assert.deepEqual(report.rushLoopLeaks, [], '连打拳声漏停');
    assert(report.dialogs.every(d => d.text.trim().length > 0), '对白不能为空');
    assert(report.dialogs.every(d => d.pages === 1), '对话不应拆页');
    assert.deepEqual(report.errors, []); assert.deepEqual(report.requests, []);
    report.save = await page.evaluate(() => ({ p5: G.store.get('p5-progress', null), p4: G.store.get('p4-progress', null), overlays: G.P5.layers.length }));
    assert.equal(report.save.p4, null); assert.equal(report.save.overlays, 0, '回标题清理特效');
    if (extended) {
      // 保存真实通关所得的浏览器存档，额外模式失败时可以原样重试，无需伪造解锁。
      await page.context().storageState({ path: path.join(out, 'cleared-storage.json') });
      await require('./p5_mode_checks')({ page, read, report, out });
    }
    assert.deepEqual(report.errors, []); assert.deepEqual(report.requests, []);
    await shot('returned_title'); report.realSeconds = (Date.now() - t0) / 1000; report.gameSeconds = end.clk; report.ok = true;
    console.log('PASS：' + report.mode + ' 模式通关并回标题，剧情标记齐全，控制台0错误。');
  } catch (e) {
    report.failure = e.stack || String(e);
    if (page) { report.last = await page.evaluate(() => window.G?.dbg?.snapshot()).catch(() => null); await page.screenshot({ path: path.join(out, 'failure.png') }).catch(() => {}); }
    throw e;
  } finally {
    if (page && recorderStarted) {
      await page.evaluate(() => window.__recStop()); await page.waitForFunction(() => window.__recPending === 0, null, { timeout: 120000 });
      report.recBytes = Object.fromEntries(Object.entries(report.recFiles).map(([k, f]) => [k, fs.statSync(f).size])); console.log('录像已写入', JSON.stringify(report.recBytes));
    }
    fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify(report, null, 2));
    if (browser) await browser.close();
    if (server.exitCode === null) { const closed = new Promise(r => server.once('exit', r)); server.kill(); await closed; }
  }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
